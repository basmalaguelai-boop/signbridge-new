"""SignBridge ASL inference service.

Endpoints
---------
GET  /health                which models are loaded, and what each cannot do.
POST /v1/translate/video    one uploaded clip → an English sentence, or a reason.
POST /v1/recognize          one window of landmarks → signs (needs a landmark model).
WS   /v1/stream             the same, continuously.

The service answers honestly. A model that is not installed is reported as
`unavailable` with the reason, the endpoints return 503 instead of guessing, and
no prediction is ever synthesised.
"""

from __future__ import annotations

import hmac
import logging
import time
from collections import deque
from typing import List

import numpy as np
from fastapi import Depends, FastAPI, File, Header, HTTPException, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .decoder import decode_fingerspelling, segments
from .features import build_sequence, resample
from .loaders import Hub
from .model import Recognizer
from .schemas import (
    FingerspellingRun,
    HealthResponse,
    ModuleStatus,
    RecognizeRequest,
    RecognizeResponse,
    SignPrediction,
    TranslationResponse,
)
from .video import analyse, decode_clip, render_hand_image

WINDOW_FRAMES = 96

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("signbridge.asl")

app = FastAPI(title="SignBridge ASL inference", version="2.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # called by the app's server, not by a browser origin
    allow_methods=["GET", "POST"],
    allow_headers=["authorization", "content-type"],
)

# The three pretrained modules, loaded once at startup.
hub = Hub(settings)
hub.load()

# The landmark contract from the previous phase. It has no weights until a
# landmark-trained checkpoint is supplied, so it stays unready and says so.
recognizer = Recognizer(settings.model_dir, device=settings.resolved_device).load()


def require_key(authorization: str | None = Header(default=None)) -> None:
    expected = settings.api_key
    if not expected:
        raise HTTPException(status_code=503, detail="ASL_API_KEY is not configured on this server")
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="missing bearer token")
    if not hmac.compare_digest(authorization[7:].strip(), expected):
        raise HTTPException(status_code=401, detail="invalid token")


def _map_indices(found, original_length: int):
    scale = (original_length - 1) / (WINDOW_FRAMES - 1) if original_length > 1 else 0.0
    for segment in found:
        segment.start = int(round(segment.start * scale))
        segment.end = int(round(segment.end * scale))
    return found


def _recognize(frames: List[dict], dominance: str) -> dict:
    started = time.perf_counter()

    sequence = build_sequence(frames, dominance=dominance)
    original_length = len(sequence)
    window = resample(sequence, WINDOW_FRAMES)

    probs = np.exp(recognizer.logits(window))
    found, unknown = segments(
        probs,
        recognizer.glosses,
        min_frames=settings.min_segment_frames,
        uncertain_below=settings.uncertain_below,
        unknown_below=settings.unknown_below,
    )
    _map_indices(found, original_length)

    spelled: List[FingerspellingRun] = []
    if not found:
        letter_probs = recognizer.letter_logits(window)
        if letter_probs is not None and recognizer.letters:
            runs = decode_fingerspelling(np.exp(letter_probs), recognizer.letters)
            text = "".join(run["letter"] for run in runs)
            if text:
                scale = (original_length - 1) / (WINDOW_FRAMES - 1) if original_length > 1 else 0.0
                spelled.append(
                    FingerspellingRun(
                        text=text,
                        confidence=round(float(np.mean([run["confidence"] for run in runs])), 4),
                        start=int(round(runs[0]["start"] * scale)),
                        end=int(round(runs[-1]["end"] * scale)),
                    )
                )

    return {
        "signs": [SignPrediction(**segment.as_dict()) for segment in found],
        "fingerspelling": spelled,
        "unknown": unknown,
        "latency_ms": int((time.perf_counter() - started) * 1000),
    }


@app.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    modules = {name: ModuleStatus(**state) for name, state in hub.status.items()}
    reason = ""
    if not hub.ready:
        reason = "; ".join(f"{name}: {state['reason']}" for name, state in hub.status.items() if state["reason"])
    return HealthResponse(
        ready=hub.ready,
        device=settings.resolved_device,
        modules=modules,
        landmark_ready=recognizer.ready,
        landmark_reason=(recognizer.reason or "")[:300],
        reason=reason[:600],
    )


@app.post("/v1/translate/video", response_model=TranslationResponse, dependencies=[Depends(require_key)])
def translate_video(file: UploadFile = File(...)) -> TranslationResponse:
    """One ASL clip in, one English sentence out — or an honest refusal."""
    translator = hub.get("translate")
    if translator is None:
        state = hub.status.get("translate", {})
        raise HTTPException(
            status_code=503,
            detail=state.get("reason") or "the continuous translation model is not loaded",
        )

    started = time.perf_counter()
    limit = settings.max_upload_mb * 1024 * 1024
    data = file.file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(status_code=413, detail=f"the clip is larger than {settings.max_upload_mb} MB")
    if not data:
        raise HTTPException(status_code=422, detail="the uploaded file is empty")

    try:
        frames, seconds = decode_clip(data, settings.video_fps, settings.video_max_seconds)
        views = analyse(frames)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    except Exception as error:  # noqa: BLE001 - a bad clip must not kill the worker
        log.exception("could not read the clip")
        raise HTTPException(status_code=500, detail=f"the clip could not be processed: {error}") from error

    warnings: List[str] = []
    sentence, translated, reason = "", False, ""
    try:
        outcome = translator.translate(views["frames"])
        sentence, translated, reason = outcome["sentence"], outcome["translated"], outcome["reason"]
    except Exception as error:  # noqa: BLE001
        log.exception("translation failed")
        raise HTTPException(status_code=500, detail=f"translation failed: {error}") from error

    signs: List[SignPrediction] = []
    isolated = hub.get("isolated")
    if isolated is not None and len(views["poses"]) > 1:
        try:
            reading = isolated.predict(views["poses"])
            warnings.append(reading["caveat"])
            if reading["named"]:
                top = reading["top"][0]
                signs.append(
                    SignPrediction(
                        gloss=top["label"],
                        confidence=top["confidence"],
                        start=0,
                        end=max(0, len(frames) - 1),
                        uncertain=top["confidence"] < settings.uncertain_below,
                    )
                )
            else:
                warnings.append(
                    "The isolated-sign model ran, but its class -> word map is not published, "
                    "so no word is reported from it."
                )
        except Exception as error:  # noqa: BLE001
            warnings.append(f"the isolated-sign model could not read this clip: {error}")

    spelled: List[FingerspellingRun] = []
    shaper = hub.get("fingerspell")
    if shaper is not None and views["hands"]:
        try:
            middle = views["hands"][len(views["hands"]) // 2]
            image = render_hand_image(middle["r"] or middle["l"], size=shaper.size)
            reading = shaper.predict(image)
            warnings.append(reading["caveat"])
        except Exception as error:  # noqa: BLE001
            warnings.append(f"the handshape model could not read this clip: {error}")

    used = ["translate"] if translator is not None else []
    if isolated is not None:
        used.append("isolated")
    if shaper is not None:
        used.append("fingerspell")

    for module in used:
        warnings.extend(hub.status[module]["notes"])

    return TranslationResponse(
        translated=translated,
        sentence=sentence,
        modules_used=used,
        frames=len(frames),
        seconds=seconds,
        latency_ms=int((time.perf_counter() - started) * 1000),
        signs=signs,
        fingerspelling=spelled,
        quality=getattr(translator, "quality", {}) or {},
        warnings=list(dict.fromkeys(warnings))[:12],
        reason=reason,
    )


@app.post("/v1/recognize", response_model=RecognizeResponse, dependencies=[Depends(require_key)])
def recognize(request: RecognizeRequest) -> RecognizeResponse:
    if not recognizer.ready:
        raise HTTPException(
            status_code=503,
            detail=recognizer.reason
            or "no landmark-trained checkpoint is installed; use /v1/translate/video with a clip",
        )

    frames = [frame.model_dump() for frame in request.frames]
    if len(frames) < settings.min_frames:
        raise HTTPException(status_code=422, detail=f"need at least {settings.min_frames} frames")
    if len(frames) > settings.max_frames:
        frames = frames[-settings.max_frames :]

    try:
        result = _recognize(frames, request.dominance)
    except Exception as error:  # noqa: BLE001
        log.exception("recognition failed")
        raise HTTPException(status_code=500, detail=f"recognition failed: {error}") from error

    return RecognizeResponse(ready=True, model=recognizer.name, **result)


@app.websocket("/v1/stream")
async def stream(websocket: WebSocket) -> None:
    await websocket.accept()

    if not settings.api_key:
        await websocket.close(code=1011, reason="ASL_API_KEY is not configured")
        return
    if not recognizer.ready:
        await websocket.close(code=1013, reason=recognizer.reason or "model not ready")
        return

    header = websocket.headers.get("authorization", "")
    if not header.startswith("Bearer ") or not hmac.compare_digest(header[7:].strip(), settings.api_key):
        await websocket.close(code=1008, reason="invalid token")
        return

    buffer: deque = deque(maxlen=settings.max_frames)

    try:
        while True:
            message = await websocket.receive_json()
            for frame in message.get("frames", []):
                buffer.append(frame)

            if len(buffer) < settings.min_frames:
                continue

            try:
                result = _recognize(list(buffer), message.get("dominance", "right"))
            except Exception as error:  # noqa: BLE001
                await websocket.send_json({"ready": True, "signs": [], "unknown": 0, "error": str(error)})
                continue

            await websocket.send_json(
                {
                    "ready": True,
                    "model": recognizer.name,
                    "signs": [sign.model_dump() for sign in result["signs"]],
                    "fingerspelling": [run.model_dump() for run in result["fingerspelling"]],
                    "unknown": result["unknown"],
                    "latency_ms": result["latency_ms"],
                    "window_frames": len(buffer),
                }
            )
    except WebSocketDisconnect:
        return