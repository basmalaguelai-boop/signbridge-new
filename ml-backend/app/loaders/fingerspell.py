"""Static handshape scoring with the published fingerspelling TFLite model.

The model takes a 64x64 RGB image rendered from 21 hand landmarks and returns
59 class scores. Two honest limits travel with every result: the renderer here
is a reproduction of the described input, not the training pipeline, and the
class -> letter table is not published with the weights.
"""

from __future__ import annotations

import importlib
from typing import Any, Dict, List, Optional

import numpy as np

from ..registry import MODELS

RUNTIMES = (
    ("ai_edge_litert.interpreter", "Interpreter"),
    ("tensorflow.lite", "Interpreter"),
    ("tflite_runtime.interpreter", "Interpreter"),
)


def _interpreter_class():
    for module_name, attribute in RUNTIMES:
        try:
            module = importlib.import_module(module_name)
            return getattr(module, attribute)
        except Exception:  # noqa: BLE001 - try the next runtime
            continue
    raise RuntimeError("no TFLite runtime is installed (pip install ai-edge-litert)")


class FingerspellLoader:
    key = "fingerspell_tflite"

    def __init__(self, settings):
        self.settings = settings
        self.notes: List[str] = []
        self.interpreter: Optional[Any] = None
        self.num_classes = 0
        self.size = 64
        self.labels: List[str] = []

    def load(self) -> None:
        entry = MODELS[self.key]
        root = self.settings.model_dir / entry["dir"]
        weights = root / entry["weights"]
        if not weights.exists():
            raise FileNotFoundError(f"{weights} is missing — run scripts/install_models.py --module fingerspell")

        interpreter_class = _interpreter_class()
        self.interpreter = interpreter_class(model_path=str(weights), num_threads=1)
        self.interpreter.allocate_tensors()

        shape = self.interpreter.get_input_details()[0]["shape"]
        self.size = int(shape[1])
        outputs = self.interpreter.get_output_details()[0]["shape"]
        self.num_classes = int(np.prod(outputs[1:])) if len(outputs) > 1 else int(outputs[0])

        # A real forward pass proves the file is a working graph, not a stub.
        probe = np.zeros((1, self.size, self.size, 3), dtype=np.float32)
        self.interpreter.set_tensor(self.interpreter.get_input_details()[0]["index"], probe)
        self.interpreter.invoke()
        result = self.interpreter.get_tensor(self.interpreter.get_output_details()[0]["index"])
        if result.size != self.num_classes:
            raise RuntimeError(f"the model returned {result.size} values, expected {self.num_classes}")

        self.notes.append(
            "The landmark-to-image renderer is reproduced from the model card, not from the training pipeline."
        )
        self.notes.append(
            "The class -> letter table is not published with the weights, so a letter is never asserted."
        )

    def predict(self, image: np.ndarray, top_k: int = 5) -> Dict[str, Any]:
        if self.interpreter is None:
            raise RuntimeError("the fingerspelling model is not loaded")

        batch = np.asarray(image, dtype=np.float32)
        if batch.shape != (1, self.size, self.size, 3):
            raise ValueError(f"image must be (1, {self.size}, {self.size}, 3), got {batch.shape}")

        self.interpreter.set_tensor(self.interpreter.get_input_details()[0]["index"], batch)
        self.interpreter.invoke()
        scores = np.asarray(self.interpreter.get_tensor(self.interpreter.get_output_details()[0]["index"]))[0]

        # The graph may already end in softmax; only normalise when it does not.
        total = float(scores.sum())
        if total > 0 and abs(total - 1.0) > 0.01:
            scores = np.exp(scores - scores.max())
            scores = scores / scores.sum()

        order = np.argsort(scores)[::-1][:top_k]
        return {
            "model": self.key,
            "named": bool(self.labels),
            "top": [
                {
                    "label": self.labels[int(index)] if self.labels else f"class_{int(index):02d}",
                    "class_index": int(index),
                    "confidence": round(float(scores[index]), 4),
                }
                for index in order
            ],
            "caveat": "The class -> letter table is not published with these weights.",
        }