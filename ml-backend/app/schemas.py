"""Wire formats shared by the app and the service.

The landmark frame format is deliberately narrow: 21 landmarks per hand, three
numbers each. The video endpoint accepts a clip because the pretrained models
need pixels or full pose, and it returns the same honesty contract: what was
used, what could not be read, and what is not known.
"""

from typing import Dict, List, Literal, Optional

from pydantic import BaseModel, Field, field_validator

HAND_DIM = 21 * 3


class Frame(BaseModel):
    """One sampled video frame, landmarks only."""

    t: float = Field(description="Timestamp in milliseconds, from the app's clock.")
    l: Optional[List[float]] = Field(default=None, description="Left hand, 63 numbers, wrist first.")
    r: Optional[List[float]] = Field(default=None, description="Right hand, 63 numbers, wrist first.")

    @field_validator("l", "r")
    @classmethod
    def _right_length(cls, value: Optional[List[float]]) -> Optional[List[float]]:
        if value is not None and len(value) != HAND_DIM:
            raise ValueError(f"a hand needs {HAND_DIM} numbers")
        return value


class RecognizeRequest(BaseModel):
    frames: List[Frame] = Field(min_length=1, max_length=240)
    fps: float = Field(default=30.0, gt=0, le=120)
    dominance: Literal["left", "right"] = "right"
    context: List[str] = Field(default_factory=list, max_length=4)


class SignPrediction(BaseModel):
    gloss: str
    confidence: float
    start: int = Field(description="First frame index of the segment.")
    end: int = Field(description="Last frame index of the segment.")
    uncertain: bool = False


class FingerspellingRun(BaseModel):
    text: str
    confidence: float
    start: int
    end: int


class RecognizeResponse(BaseModel):
    ready: bool
    model: Optional[str] = None
    signs: List[SignPrediction] = Field(default_factory=list)
    fingerspelling: List[FingerspellingRun] = Field(default_factory=list)
    unknown: int = Field(default=0, description="Segments that matched no supported sign.")
    latency_ms: int = 0
    note: str = ""


class ModuleStatus(BaseModel):
    """What one installed model can and cannot do, in the service's own words."""

    model: str
    title: str
    state: Literal["loaded", "unavailable"]
    reason: str = ""
    repo: str = ""
    revision: str = ""
    license: str = ""
    labels: str = "unavailable"
    can: str = ""
    cannot: str = ""
    notes: List[str] = Field(default_factory=list)


class HealthResponse(BaseModel):
    ready: bool = Field(description="True when at least one pretrained module is loaded.")
    device: str = "cpu"
    modules: Dict[str, ModuleStatus] = Field(default_factory=dict)
    # The landmark contract is a separate capability: it needs its own
    # checkpoint, so its readiness is reported on its own line.
    landmark_ready: bool = False
    landmark_reason: str = ""
    reason: str = ""


class TranslationResponse(BaseModel):
    """One uploaded clip, translated, with the evidence behind the answer."""

    translated: bool
    sentence: str = ""
    confidence: Optional[float] = Field(
        default=None,
        description="Null on purpose: this model publishes no calibrated confidence.",
    )
    modules_used: List[str] = Field(default_factory=list)
    frames: int = 0
    seconds: float = 0.0
    latency_ms: int = 0
    # Words the isolated model recognised, if a labelled checkpoint is installed.
    signs: List[SignPrediction] = Field(default_factory=list)
    fingerspelling: List[FingerspellingRun] = Field(default_factory=list)
    quality: Dict[str, float] = Field(default_factory=dict)
    warnings: List[str] = Field(default_factory=list)
    reason: str = ""