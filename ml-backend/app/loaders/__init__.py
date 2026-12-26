"""Loads every installed model once, and reports honestly what happened."""

from __future__ import annotations

import logging
from typing import Any, Dict, List

from ..registry import MODELS
from .fingerspell import FingerspellLoader
from .tgcn import TGCNLoader
from .translate import TranslateLoader

log = logging.getLogger("signbridge.models")

LOADERS = {
    "tgcn_wlasl": TGCNLoader,
    "fingerspell_tflite": FingerspellLoader,
    "slt_qwen3vl": TranslateLoader,
}


class Hub:
    """One place that knows which models are actually usable right now."""

    def __init__(self, settings):
        self.settings = settings
        self.loaded: Dict[str, Any] = {}
        self.status: Dict[str, Dict[str, Any]] = {}

    def load(self) -> Dict[str, Dict[str, Any]]:
        for key, entry in MODELS.items():
            module = entry["module"]
            loader = LOADERS[key](self.settings)
            try:
                loader.load()
                self.loaded[module] = loader
                state, reason = "loaded", ""
                log.info("loaded %s (%s)", key, module)
            except Exception as error:  # noqa: BLE001 - a missing model is a state, not a crash
                state, reason = "unavailable", f"{type(error).__name__}: {error}"[:400]
                log.warning("%s (%s) unavailable: %s", key, module, reason)

            notes: List[str] = list(entry.get("notes", [])) + list(getattr(loader, "notes", []))
            self.status[module] = {
                "model": key,
                "title": entry["title"],
                "state": state,
                "reason": reason,
                "repo": entry["repo"],
                "revision": entry["revision"],
                "license": entry["license"],
                "labels": entry.get("labels", "unavailable"),
                "can": entry["can"],
                "cannot": entry["cannot"],
                "notes": notes,
            }
        return self.status

    def get(self, module: str):
        return self.loaded.get(module)

    @property
    def ready(self) -> bool:
        return bool(self.loaded)

    def missing(self) -> List[str]:
        return [module for module in MODELS_BY_MODULE if module not in self.loaded]


MODELS_BY_MODULE = ("isolated", "fingerspell", "translate")