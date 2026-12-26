"""Video in, model inputs out.

One decode pass per upload. The clip is written to a temporary file only because
OpenCV needs a path, is decoded there, and is removed before the response is
built. No recording is kept, stored, or logged.

Two different views come out of the same pass:

* pose keypoints (55 per frame) for the isolated-word model;
* hand landmarks (21 per hand) for the landmark contract and the handshape model;
* a small set of RGB frames for the video-language model.
"""

from __future__ import annotations

import tempfile
from typing import Any, Dict, List, Tuple

import numpy as np

# 33 pose points, then 11 from each hand: the layout the isolated model is fed.
POSE_POINTS = 33
HAND_SAMPLE = (0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20)
KEYPOINTS = POSE_POINTS + len(HAND_SAMPLE) * 2

# A 2B video-language model cannot look at a hundred frames at once; a spread of
# evenly spaced ones keeps the clip's meaning without exhausting memory.
MAX_PIL_FRAMES = 16


def decode_clip(data: bytes, fps: int, max_seconds: int) -> Tuple[List[np.ndarray], float]:
    """Bytes → evenly sampled BGR frames, plus the clip's real duration."""
    import cv2

    if not data:
        raise ValueError("the uploaded file is empty")

    frames: List[np.ndarray] = []
    with tempfile.NamedTemporaryFile(suffix=".mp4", delete=True) as handle:
        handle.write(data)
        handle.flush()
        capture = cv2.VideoCapture(handle.name)
        if not capture.isOpened():
            raise ValueError("this file could not be opened as a video (mp4, mov or webm)")

        source_fps = capture.get(cv2.CAP_PROP_FPS) or 0
        if source_fps <= 0 or source_fps > 240:
            source_fps = 30.0

        step = max(1, int(round(source_fps / max(1, fps))))
        limit = max(1, fps) * max(1, max_seconds)
        index = 0
        while len(frames) < limit:
            ok, frame = capture.read()
            if not ok:
                break
            if index % step == 0:
                frames.append(frame)
            index += 1
        capture.release()

    if not frames:
        raise ValueError("no frames could be read from this file")

    seconds = round(len(frames) / max(1, fps), 2)
    return frames, seconds


def _hands_to_list(landmarks) -> List[float] | None:
    if landmarks is None:
        return None
    values: List[float] = []
    for point in landmarks.landmark:
        values.extend([float(point.x), float(point.y), float(point.z)])
    return values


def analyse(frames: List[np.ndarray]) -> Dict[str, Any]:
    """Run pose + hand tracking once, and return every view the models need."""
    import mediapipe as mp

    holistic_module = mp.solutions.holistic
    hands: List[Dict[str, Any]] = []
    poses: List[np.ndarray] = []
    pil_frames: List[Any] = []

    from PIL import Image

    with holistic_module.Holistic(
        static_image_mode=False, model_complexity=1, smooth_landmarks=True, min_detection_confidence=0.4
    ) as holistic:
        for index, frame in enumerate(frames):
            rgb = frame[:, :, ::-1]
            result = holistic.process(rgb)

            row = np.zeros((KEYPOINTS, 2), dtype=np.float32)
            if result.pose_landmarks is not None:
                for point_index, point in enumerate(result.pose_landmarks.landmark[:POSE_POINTS]):
                    row[point_index] = (point.x, point.y)
            left = _hands_to_list(result.left_hand_landmarks)
            right = _hands_to_list(result.right_hand_landmarks)
            for hand_index, values in enumerate((left, right)):
                if values is None:
                    continue
                for offset in range(len(HAND_SAMPLE)):
                    x = values[HAND_SAMPLE[offset] * 3]
                    y = values[HAND_SAMPLE[offset] * 3 + 1]
                    row[POSE_POINTS + hand_index * len(HAND_SAMPLE) + offset] = (x, y)
            poses.append(row)

            hands.append({"t": index * 1000.0 / 8.0, "l": left, "r": right})

    step = max(1, len(frames) // MAX_PIL_FRAMES)
    for frame in frames[::step][:MAX_PIL_FRAMES]:
        pil_frames.append(Image.fromarray(frame[:, :, ::-1]))

    return {
        "poses": np.stack(poses) if poses else np.zeros((0, KEYPOINTS, 2), dtype=np.float32),
        "hands": hands,
        "frames": pil_frames,
        "keypoint_layout": "33 pose + 11 left hand + 11 right hand (reconstructed, not published)",
    }


def render_hand_image(landmarks: List[float] | None, size: int = 64) -> np.ndarray:
    """21 landmarks → the 64x64 image the handshape model expects.

    White joints and bones on black, normalised to 0..1. This reproduces the
    described input rather than copying the training renderer, so a letter read
    from it stays unverified and is never asserted to a user.
    """
    import cv2
    import mediapipe as mp

    canvas = np.zeros((size, size, 3), dtype=np.uint8)
    if not landmarks:
        return (canvas.astype(np.float32) / 255.0)[None, ...]

    points = np.asarray(landmarks, dtype=np.float32).reshape(21, 3)[:, :2]
    points = np.clip(points, 0.0, 1.0) * (size - 1)
    pixels = points.astype(int)

    for start, end in mp.solutions.hands.HAND_CONNECTIONS:
        cv2.line(canvas, tuple(pixels[start]), tuple(pixels[end]), (255, 255, 255), 2, cv2.LINE_AA)
    for x, y in pixels:
        cv2.circle(canvas, (int(x), int(y)), 2, (255, 255, 255), -1, cv2.LINE_AA)

    return (canvas.astype(np.float32) / 255.0)[None, ...]