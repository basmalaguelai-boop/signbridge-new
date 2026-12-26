"""Landmark → model input.

Everything here is deliberately lossless where it matters and normalised where
it does not: the model should not care how far the signer stands from the
camera, where in the frame they are, or which hand they lead with.

Feature layout per frame (254 numbers):

    0:63    left hand, wrist at the origin, scaled to unit size
    63:126  right hand, same treatment
    126     left hand present
    127     right hand present
    128:191 left hand velocity
    191:254 right hand velocity

A missing hand is zeros plus a zero presence flag, which is how the model
learns that a one-handed sign has one hand in it and a two-handed sign does not.
"""

from typing import Dict, List, Optional

import numpy as np

HAND_POINTS = 21
HAND_DIM = HAND_POINTS * 3
FEATURE_DIM = HAND_DIM * 2 + 2 + HAND_DIM * 2

LEFT = slice(0, HAND_DIM)
RIGHT = slice(HAND_DIM, HAND_DIM * 2)
LEFT_PRESENT = HAND_DIM * 2
RIGHT_PRESENT = HAND_DIM * 2 + 1
LEFT_VELOCITY = slice(HAND_DIM * 2 + 2, HAND_DIM * 3 + 2)
RIGHT_VELOCITY = slice(HAND_DIM * 3 + 2, FEATURE_DIM)

MIRROR = np.array([-1.0, 1.0, 1.0], dtype=np.float32)


def _hand(points: Optional[List[float]]) -> Optional[np.ndarray]:
    if not points or len(points) != HAND_DIM:
        return None
    array = np.asarray(points, dtype=np.float32).reshape(HAND_POINTS, 3)
    if not np.isfinite(array).all():
        return None
    return array


def _normalize(hand: np.ndarray) -> Optional[np.ndarray]:
    """Wrist at the origin, scaled so the farthest joint sits at distance one.

    Scale is taken from the hand itself, not from the image, so a signer at the
    far side of a room produces the same vector as one at the camera.
    """
    centred = hand - hand[0]
    scale = float(np.linalg.norm(centred, axis=1).max())
    if scale < 1e-5:
        return None
    return centred / scale


def frame_row(frame: Dict, mirror: bool = False) -> np.ndarray:
    left = _hand(frame.get("l"))
    right = _hand(frame.get("r"))

    if mirror:
        left, right = right, left

    row = np.zeros(FEATURE_DIM, dtype=np.float32)

    if left is not None:
        normalized = _normalize(left)
        if normalized is not None:
            if mirror:
                normalized = normalized * MIRROR
            row[LEFT] = normalized.reshape(-1)
            row[LEFT_PRESENT] = 1.0

    if right is not None:
        normalized = _normalize(right)
        if normalized is not None:
            if mirror:
                normalized = normalized * MIRROR
            row[RIGHT] = normalized.reshape(-1)
            row[RIGHT_PRESENT] = 1.0

    return row


def build_sequence(frames: List[Dict], dominance: str = "right") -> np.ndarray:
    """(T, 254) array for one window of frames.

    A left-handed signer is mirrored into right-handed space rather than trained
    as a separate distribution: the same sign, seen in a mirror, is the same sign.
    """
    if not frames:
        return np.zeros((0, FEATURE_DIM), dtype=np.float32)

    mirror = dominance == "left"
    rows = np.stack([frame_row(frame, mirror=mirror) for frame in frames])

    # Velocity over one frame, on the presence-masked hands only.
    velocity = np.zeros_like(rows)
    if len(rows) > 1:
        delta = np.diff(rows, axis=0)
        velocity[1:] = delta
        velocity[1:, LEFT_VELOCITY] *= rows[1:, LEFT_PRESENT:LEFT_PRESENT + 1]
        velocity[1:, RIGHT_VELOCITY] *= rows[1:, RIGHT_PRESENT:RIGHT_PRESENT + 1]

    rows[:, LEFT_VELOCITY] = velocity[:, LEFT_VELOCITY]
    rows[:, RIGHT_VELOCITY] = velocity[:, RIGHT_VELOCITY]
    return rows.astype(np.float32)


def resample(sequence: np.ndarray, target: int) -> np.ndarray:
    """Linear resample to a fixed length, so signing speed does not change the shape.

    A sign made slowly and the same sign made quickly become the same tensor;
    the decoder still receives the original frame indices, so timings stay real.
    """
    length = len(sequence)
    if length == 0:
        return np.zeros((target, FEATURE_DIM), dtype=np.float32)
    if length == target:
        return sequence
    positions = np.linspace(0, length - 1, target)
    low = np.floor(positions).astype(int)
    high = np.minimum(low + 1, length - 1)
    weight = (positions - low).astype(np.float32)[:, None]
    return (sequence[low] * (1 - weight) + sequence[high] * weight).astype(np.float32)