"""Runtime configuration, read once from the environment.

Every value has a safe default so the container starts and can report why it is
not ready, rather than crashing on a missing variable.
"""

import os
from dataclasses import dataclass
from pathlib import Path


def _int(name: str, default: int) -> int:
    try:
        return int(os.environ.get(name, default))
    except ValueError:
        return default


def _float(name: str, default: float) -> float:
    try:
        return float(os.environ.get(name, default))
    except ValueError:
        return default


def _bool(name: str, default: bool = False) -> bool:
    raw = os.environ.get(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class Settings:
    # Shared secret. The app sends it as `Authorization: Bearer <key>`.
    api_key: str = os.environ.get("ASL_API_KEY", "")
    model_dir: Path = Path(os.environ.get("ASL_MODEL_DIR", "models"))
    device: str = os.environ.get("ASL_DEVICE", "auto")

    # Which WLASL variant the isolated-sign loader opens.
    isolated_variant: str = os.environ.get("ASL_ISOLATED_VARIANT", "asl100")

    # Longest window the landmark recogniser will look at, in frames.
    max_frames: int = _int("ASL_MAX_FRAMES", 120)
    min_frames: int = _int("ASL_MIN_FRAMES", 8)

    # A segment shorter than this many frames is treated as a transition, not a sign.
    min_segment_frames: int = _int("ASL_MIN_SEGMENT_FRAMES", 3)
    # Below this mean probability a sign is reported as uncertain.
    uncertain_below: float = _float("ASL_UNCERTAIN_BELOW", 0.55)
    # Below this it is reported as unknown and left out of the sentence.
    unknown_below: float = _float("ASL_UNKNOWN_BELOW", 0.30)

    # --- uploaded video -----------------------------------------------------
    # A test clip, not a recording service: the file is decoded in memory and
    # never written anywhere.
    max_upload_mb: int = _int("ASL_MAX_UPLOAD_MB", 25)
    video_fps: int = _int("ASL_VIDEO_FPS", 8)
    video_max_seconds: int = _int("ASL_VIDEO_MAX_SECONDS", 12)

    # --- continuous translation --------------------------------------------
    base_model: str = os.environ.get("ASL_BASE_MODEL", "Qwen/Qwen3-VL-2B-Instruct")
    base_model_revision: str = os.environ.get("ASL_BASE_MODEL_REVISION", "")
    translate_max_new_tokens: int = _int("ASL_TRANSLATE_MAX_NEW_TOKENS", 48)
    # The 2B model on CPU answers in minutes and can exhaust a small host, so it
    # is only loaded on CPU when the operator explicitly asks for it.
    translate_on_cpu: bool = _bool("ASL_TRANSLATE_ON_CPU", False)
    hf_token: str = os.environ.get("HF_TOKEN", "")

    # --- startup verification ----------------------------------------------
    # "", "all", or a comma separated list of modules. Anything named here must
    # load, or the service refuses to start.
    require_models: str = os.environ.get("ASL_REQUIRE_MODELS", "")

    @property
    def resolved_device(self) -> str:
        if self.device != "auto":
            return self.device
        try:
            import torch

            if torch.cuda.is_available():
                return "cuda"
            if getattr(torch.backends, "mps", None) and torch.backends.mps.is_available():
                return "mps"
        except Exception:  # noqa: BLE001 - no torch means CPU, not a crash
            pass
        return "cpu"

    @property
    def required_modules(self) -> list[str]:
        raw = self.require_models.strip().lower()
        if not raw:
            return []
        if raw == "all":
            return ["isolated", "fingerspell", "translate"]
        return [part.strip() for part in raw.split(",") if part.strip()]

    @property
    def islr_checkpoint(self) -> Path:
        return self.model_dir / "islr.pt"

    @property
    def fingerspelling_checkpoint(self) -> Path:
        return self.model_dir / "fingerspelling.pt"

    @property
    def vocab_file(self) -> Path:
        return self.model_dir / "vocab.json"


settings = Settings()