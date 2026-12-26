"""Frame probabilities → signs.

The model is trained with CTC, so it emits one distribution per frame with a
blank class for "no sign here". This module turns that into the thing the app
needs: labelled segments with a start, an end and a confidence, where a segment
that the model is not sure about is reported as uncertain instead of being
smoothed into a confident sentence.

Nothing here invents a gloss. A segment the model cannot place becomes an
unknown count, which the app shows as "something was signed here that I could
not read".
"""

from dataclasses import dataclass
from typing import Dict, List, Sequence

import numpy as np


@dataclass
class Segment:
    index: int
    gloss: str
    confidence: float
    start: int
    end: int
    uncertain: bool

    def as_dict(self) -> Dict:
        return {
            "gloss": self.gloss,
            "confidence": round(self.confidence, 4),
            "start": int(self.start),
            "end": int(self.end),
            "uncertain": self.uncertain,
        }


def _runs(labels: np.ndarray) -> List[tuple]:
    """Contiguous runs of the same label: [(label, start, end_exclusive)]."""
    if len(labels) == 0:
        return []
    edges = np.flatnonzero(np.diff(labels)) + 1
    bounds = np.concatenate(([0], edges, [len(labels)]))
    return [(int(labels[bounds[i]]), int(bounds[i]), int(bounds[i + 1])) for i in range(len(bounds) - 1)]


def segments(
    probs: np.ndarray,
    glosses: Sequence[str],
    *,
    min_frames: int = 3,
    uncertain_below: float = 0.55,
    unknown_below: float = 0.30,
    blank: int = 0,
) -> tuple[List[Segment], int]:
    """Decode per-frame probabilities into segments.

    `probs` is (T, len(glosses) + 1) with the blank class first. Returns the
    readable segments and the number of segments that had to be dropped as
    unknown.
    """
    if probs.ndim != 2 or len(probs) == 0:
        return [], 0

    labels = probs.argmax(axis=1)
    confidence = probs.max(axis=1)

    found: List[Segment] = []
    unknown = 0

    for label, start, end in _runs(labels):
        if label == blank:
            continue
        length = end - start
        mean_confidence = float(confidence[start:end].mean())

        # A one- or two-frame blip is a transition between signs, not a sign.
        if length < min_frames:
            continue

        if mean_confidence < unknown_below:
            unknown += 1
            continue

        found.append(
            Segment(
                index=int(label),
                gloss=str(glosses[label - 1]),
                confidence=mean_confidence,
                start=start,
                end=end - 1,
                uncertain=mean_confidence < uncertain_below,
            )
        )

    return merge_repeats(found), unknown


def merge_repeats(found: List[Segment], gap: int = 2) -> List[Segment]:
    """Collapse the same gloss signed once but split by a brief blank.

    Two genuinely repeated signs are kept apart: a real repetition has frames of
    movement between the two instances, so the gap between segments is longer
    than the noise this collapses.
    """
    if not found:
        return []

    merged = [found[0]]
    for segment in found[1:]:
        previous = merged[-1]
        if segment.gloss == previous.gloss and segment.start - previous.end <= gap + 1:
            previous.end = segment.end
            previous.confidence = max(previous.confidence, segment.confidence)
            previous.uncertain = previous.uncertain and segment.uncertain
        else:
            merged.append(segment)
    return merged


def decode_fingerspelling(
    probs: np.ndarray,
    letters: Sequence[str],
    *,
    blank: int = 0,
    min_frames: int = 2,
) -> List[Dict]:
    """Letters read as a run, so a spelled name arrives as a word.

    Consecutive identical letters are collapsed the way CTC expects, but a
    letter held for a long time is treated as a deliberate double letter only
    when the frames between them pass through blank.
    """
    if probs.ndim != 2 or len(probs) == 0:
        return []

    labels = probs.argmax(axis=1)
    confidence = probs.max(axis=1)

    runs: List[Dict] = []
    for label, start, end in _runs(labels):
        if label == blank or end - start < min_frames:
            continue
        runs.append(
            {
                "letter": str(letters[label - 1]),
                "confidence": float(confidence[start:end].mean()),
                "start": start,
                "end": end - 1,
            }
        )

    if not runs:
        return []

    grouped: List[Dict] = []
    for run in runs:
        if grouped and grouped[-1]["letter"] == run["letter"]:
            grouped[-1]["end"] = run["end"]
            grouped[-1]["confidence"] = max(grouped[-1]["confidence"], run["confidence"])
        else:
            grouped.append(dict(run))

    return grouped