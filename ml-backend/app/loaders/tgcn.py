"""Isolated word recognition with the published TGCN / WLASL checkpoint.

What this loader verifies, and what it does not:

* it verifies that the architecture file shipped with the weights builds, that
  the checkpoint's tensors land on that architecture, and that a forward pass
  returns one score per class;
* it does not verify the keypoint convention, because the repository does not
  document one. The mapping is reconstructed (see `pose_tensor`) and every
  response that uses this model carries that caveat.
"""

from __future__ import annotations

import importlib.util
import json
import sys
from pathlib import Path
from typing import Any, Dict, List

import numpy as np

from ..registry import MODELS

KEYPOINTS = 55


def _import_file(path: Path, name: str):
    if not path.exists():
        raise FileNotFoundError(f"{path} is missing — run scripts/install_models.py --module isolated")
    spec = importlib.util.spec_from_file_location(name, path)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"{path} could not be imported")
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


class TGCNLoader:
    key = "tgcn_wlasl"

    def __init__(self, settings):
        self.settings = settings
        self.notes: List[str] = []
        self.model = None
        self.num_classes = 0
        self.frames = 50
        self.labels: List[str] = []
        self.variant = settings.isolated_variant

    # ---------------------------------------------------------------- load
    def load(self) -> None:
        import torch

        entry = MODELS[self.key]
        if self.variant not in entry["variants"]:
            raise ValueError(f"unknown variant {self.variant!r}; pick one of {sorted(entry['variants'])}")

        root = self.settings.model_dir / entry["dir"]
        weights = root / entry["weights"].format(variant=self.variant)
        config_path = root / entry["config"].format(variant=self.variant)

        arch = _import_file(root / "tgcn_model.py", "signbridge_tgcn_model")
        configs = _import_file(root / "configs.py", "signbridge_tgcn_configs")
        config = configs.Config(str(config_path))

        self.num_classes = entry["variants"][self.variant]
        self.frames = int(config.num_samples)
        self.model = arch.GCN_muti_att(
            input_feature=self.frames * 2,
            hidden_feature=int(config.hidden_size),
            num_class=self.num_classes,
            p_dropout=float(config.drop_p),
            num_stage=int(config.num_stages),
        )

        try:
            state = torch.load(weights, map_location="cpu", weights_only=True)
        except TypeError:  # torch < 2.0 has no weights_only
            state = torch.load(weights, map_location="cpu")
        except Exception:
            state = torch.load(weights, map_location="cpu", weights_only=False)
        if isinstance(state, dict) and "state_dict" in state:
            state = state["state_dict"]
        state = {key[len("module.") :] if key.startswith("module.") else key: value for key, value in state.items()}

        report = self.model.load_state_dict(state, strict=False)
        total = len(self.model.state_dict())
        missing = len(report.missing_keys)
        if missing > max(2, int(total * 0.02)):
            raise RuntimeError(
                f"{missing} of {total} tensors are absent from the checkpoint; "
                "it does not belong to this architecture"
            )
        if missing:
            self.notes.append(f"{missing} of {total} tensors were not in the checkpoint and stay random.")
        if report.unexpected_keys:
            self.notes.append(f"{len(report.unexpected_keys)} tensors in the checkpoint are unused.")

        self.model.eval()
        with torch.no_grad():
            probe = self.model(torch.zeros(1, KEYPOINTS, self.frames * 2))
        if tuple(probe.shape) != (1, self.num_classes):
            raise RuntimeError(f"the model returned {tuple(probe.shape)}, expected (1, {self.num_classes})")

        self.labels = self._labels(root)
        if not self.labels:
            self.notes.append(
                "No label map: the checkpoint publishes scores, not words. Readings stay as class indices "
                "until models/isolated/labels.json is supplied."
            )

    def _labels(self, root: Path) -> List[str]:
        path = root / "labels.json"
        if not path.exists():
            return []
        try:
            values = json.loads(path.read_text("utf-8"))
        except Exception:
            return []
        if isinstance(values, dict):
            values = [values[str(index)] for index in range(self.num_classes) if str(index) in values]
        if not isinstance(values, list) or len(values) != self.num_classes:
            self.notes.append(f"labels.json does not hold exactly {self.num_classes} names; it was ignored.")
            return []
        return [str(value) for value in values]

    # -------------------------------------------------------------- predict
    def pose_tensor(self, poses: np.ndarray) -> Any:
        """(T, 55, 2) pose keypoints → the (1, 55, frames*2) tensor the graph wants.

        The graph has a fixed frame count and standardises its input; the exact
        normalisation used in training is not published, so the same per-clip
        standardisation is applied here and the result is marked unvalidated.
        """
        import torch

        array = np.asarray(poses, dtype=np.float32)
        if array.ndim != 3 or array.shape[1] != KEYPOINTS or array.shape[2] != 2:
            raise ValueError(f"poses must be (T, {KEYPOINTS}, 2), got {array.shape}")

        length = len(array)
        if length == 0:
            raise ValueError("no pose frames")
        if length != self.frames:
            positions = np.linspace(0, length - 1, self.frames)
            low = np.floor(positions).astype(int)
            high = np.minimum(low + 1, length - 1)
            weight = (positions - low)[:, None, None].astype(np.float32)
            array = array[low] * (1 - weight) + array[high] * weight

        flat = array.reshape(-1, KEYPOINTS * 2)
        mean = flat.mean(axis=0, keepdims=True)
        std = flat.std(axis=0, keepdims=True) + 1e-6
        flat = (flat - mean) / std

        tensor = torch.from_numpy(flat.T[None, :, :].astype(np.float32))  # (1, 55, frames*2)
        return tensor

    def predict(self, poses: np.ndarray, top_k: int = 5) -> Dict[str, Any]:
        import torch

        with torch.no_grad():
            logits = self.model(self.pose_tensor(poses))
            probabilities = torch.softmax(logits, dim=1)[0]
        values, indices = torch.topk(probabilities, k=min(top_k, self.num_classes))

        ranked = []
        for score, index in zip(values.tolist(), indices.tolist()):
            name = self.labels[index] if self.labels else f"class_{index:04d}"
            ranked.append({"label": name, "class_index": index, "confidence": round(float(score), 4)})

        return {
            "model": self.key,
            "variant": self.variant,
            "named": bool(self.labels),
            "top": ranked,
            "caveat": (
                "The keypoint order and normalisation this checkpoint expects are not published; "
                "the mapping used here is reconstructed."
            ),
        }