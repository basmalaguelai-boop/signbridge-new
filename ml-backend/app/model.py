"""The temporal recognition model and its loader.

Architecture (trained by training/train_islr.py, served here):

    (T, 254) landmarks
      → 3 × [Conv1d + BatchNorm + GELU + residual]      local handshape motion
      → 2-layer bidirectional GRU                        longer movement over time
      → LayerNorm + Linear                               one distribution per frame
      → CTC                                             signs and blanks in order

It is trained on landmark sequences rather than pixels: the same weights work on
any camera, need no video to leave the device, and run on CPU at interactive
latency.

Serving accepts either an exported TorchScript module (`models/islr.pt`, the
default) or an ONNX graph (`models/islr.onnx`). Both produce the same (T, V+1)
logit array. If neither file is present the service reports itself not ready
instead of guessing.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import List, Optional, Sequence

import numpy as np

from .features import FEATURE_DIM

try:  # torch is only needed by the serving image, not by the app
    import torch
    import torch.nn as nn
except ImportError:  # pragma: no cover - reported through health()
    torch = None
    nn = None


def build_network(vocab_size: int, hidden: int = 384, layers: int = 2):
    """The trainable network. Only defined when torch is installed."""

    class TemporalSignNet(nn.Module):
        def __init__(self) -> None:
            super().__init__()
            self.input = nn.Conv1d(FEATURE_DIM, hidden // 2, kernel_size=5, padding=2)
            self.blocks = nn.ModuleList(
                nn.Sequential(
                    nn.Conv1d(hidden // 2, hidden // 2, kernel_size=5, padding=2, groups=4),
                    nn.BatchNorm1d(hidden // 2),
                    nn.GELU(),
                    nn.Conv1d(hidden // 2, hidden // 2, kernel_size=1),
                    nn.BatchNorm1d(hidden // 2),
                )
                for _ in range(3)
            )
            self.activation = nn.GELU()
            self.recurrent = nn.GRU(
                hidden // 2,
                hidden // 2,
                num_layers=layers,
                batch_first=True,
                bidirectional=True,
                dropout=0.2 if layers > 1 else 0.0,
            )
            self.norm = nn.LayerNorm(hidden)
            self.head = nn.Linear(hidden, vocab_size + 1)  # +1 for the CTC blank

        def forward(self, x):  # (B, T, 254)
            x = x.transpose(1, 2)                     # (B, 254, T)
            x = self.activation(self.input(x))
            for block in self.blocks:
                x = self.activation(x + block(x))
            x = x.transpose(1, 2)                     # (B, T, hidden/2)
            x, _ = self.recurrent(x)
            return self.head(self.norm(x))            # (B, T, V+1)

    return TemporalSignNet()


class Recognizer:
    """Loads weights once and answers with per-frame logits."""

    def __init__(self, model_dir: Path, device: str = "cpu") -> None:
        self.model_dir = Path(model_dir)
        self.device = device
        self.glosses: List[str] = []
        self.letters: List[str] = []
        self.model = None
        self.backend: Optional[str] = None
        self.name: Optional[str] = None
        self.reason = "not loaded"

    # ---------------------------------------------------------------- loading

    def load(self) -> "Recognizer":
        self._load_vocab()

        torchscript = self.model_dir / "islr.pt"
        onnx_file = self.model_dir / "islr.onnx"

        if torch is not None and torchscript.exists():
            try:
                self.model = torch.jit.load(str(torchscript), map_location=self.device).eval()
                self.backend = "torchscript"
                self.name = torchscript.name
                self.reason = ""
                return self
            except Exception as error:  # noqa: BLE001 - surfaced through health()
                self.reason = f"torchscript failed to load: {error}"

        if onnx_file.exists():
            try:
                import onnxruntime as ort

                options = ort.SessionOptions()
                options.intra_op_num_threads = 2
                self.model = ort.InferenceSession(str(onnx_file), options, providers=["CPUExecutionProvider"])
                self.backend = "onnx"
                self.name = onnx_file.name
                self.reason = ""
                return self
            except Exception as error:  # noqa: BLE001
                self.reason = f"onnx failed to load: {error}"

        if not self.glosses:
            self.reason = "no vocabulary at models/vocab.json"
        elif self.reason == "not loaded":
            self.reason = "no model weights at models/islr.pt or models/islr.onnx"
        return self

    def _load_vocab(self) -> None:
        vocab_file = self.model_dir / "vocab.json"
        if not vocab_file.exists():
            return
        try:
            data = json.loads(vocab_file.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            return
        # Index 0 is the CTC blank, so the gloss list starts at 1.
        self.glosses = [str(item) for item in data.get("glosses", [])]
        self.letters = [str(item) for item in data.get("letters", [])]

    # ------------------------------------------------------------- inference

    @property
    def ready(self) -> bool:
        return self.model is not None and bool(self.glosses)

    def logits(self, sequence: np.ndarray) -> np.ndarray:
        """(T, 254) landmarks → (T, V+1) probabilities."""
        if not self.ready:
            raise RuntimeError(self.reason or "model not ready")

        batch = sequence[None, ...].astype(np.float32)

        if self.backend == "torchscript":
            with torch.no_grad():
                tensor = torch.from_numpy(batch)
                output = self.model(tensor)
                if isinstance(output, tuple):
                    output = output[0]
                return torch.log_softmax(output, dim=-1)[0].cpu().numpy()

        name = self.model.get_inputs()[0].name
        output = self.model.run(None, {name: batch})[0][0]
        shifted = output - output.max(axis=-1, keepdims=True)
        return shifted - np.log(np.exp(shifted).sum(axis=-1, keepdims=True))

    def letter_logits(self, sequence: np.ndarray) -> Optional[np.ndarray]:
        """Fingerspelling head, when a separate checkpoint was trained."""
        if not self.letters:
            return None
        # The fingerspelling model shares the encoder in the reference setup; a
        # deployment that trains it separately exports models/fingerspelling.pt
        # and is loaded here the same way as the sign model.
        checkpoint = self.model_dir / "fingerspelling.pt"
        if torch is None or not checkpoint.exists():
            return None
        if getattr(self, "_letters_model", None) is None:
            self._letters_model = torch.jit.load(str(checkpoint), map_location=self.device).eval()
        with torch.no_grad():
            output = self._letters_model(torch.from_numpy(sequence[None, ...].astype(np.float32)))
            if isinstance(output, tuple):
                output = output[0]
            return torch.log_softmax(output, dim=-1)[0].cpu().numpy()


def export_torchscript(network, path: Path, frames: int = 96) -> None:
    """Write a deployment artifact the service can load without the training code."""
    if torch is None:
        raise RuntimeError("torch is required to export")
    network.eval()
    example = torch.zeros(1, frames, FEATURE_DIM, dtype=torch.float32)
    with torch.no_grad():
        traced = torch.jit.trace(network, example, strict=False)
    path.parent.mkdir(parents=True, exist_ok=True)
    traced.save(str(path))


def vocabulary_size(glosses: Sequence[str]) -> int:
    return len(glosses)