"""Continuous ASL to English with the published Qwen3-VL-2B LoRA adapter.

This is the only module here that produces an English sentence, and the only
one whose quality can be quoted from a real evaluation. Both facts are reported
with the answer: the sentence, and the authors' own published metrics, which are
low enough that nobody should treat the output as an interpreter.
"""

from __future__ import annotations

import time
from pathlib import Path
from typing import Any, Dict, List, Optional

from ..registry import MODELS

PROMPT = (
    "This video shows a person signing in American Sign Language. "
    "Translate the signing into one natural English sentence. "
    "Reply with the sentence only, with no explanation, quotation marks or notes. "
    "If the signing is not visible or cannot be understood, reply exactly: UNCLEAR."
)


class TranslateLoader:
    key = "slt_qwen3vl"

    def __init__(self, settings):
        self.settings = settings
        self.notes: List[str] = []
        self.model = None
        self.processor = None
        self.quality: Dict[str, float] = {}

    # ---------------------------------------------------------------- load
    def load(self) -> None:
        entry = MODELS[self.key]
        root = self.settings.model_dir / entry["dir"]
        adapter = root / entry["adapter"]
        if not (adapter / "adapter_model.safetensors").exists():
            raise FileNotFoundError(
                f"{adapter} has no adapter weights — run scripts/install_models.py --module translate"
            )

        import torch
        from peft import PeftModel
        from transformers import AutoProcessor

        try:
            from transformers import Qwen3VLForConditionalGeneration as ModelClass
        except ImportError as error:
            raise RuntimeError(
                "transformers here has no Qwen3-VL support; install transformers>=4.57.0"
            ) from error

        device = self.settings.resolved_device
        if device == "cpu" and not self.settings.translate_on_cpu:
            raise RuntimeError(
                "continuous translation needs a GPU; set ASL_TRANSLATE_ON_CPU=1 to run it slowly on CPU anyway"
            )

        # The install script puts the backbone beside the adapter, so a server
        # with no internet access can still start.
        local_base = root / "base"
        source = str(local_base) if (local_base / "config.json").exists() else self.settings.base_model
        revision = self.settings.base_model_revision or None
        self.processor = AutoProcessor.from_pretrained(
            source, revision=revision, token=self.settings.hf_token or None
        )

        dtype = torch.bfloat16 if device in {"cuda", "mps"} else torch.float32
        base = ModelClass.from_pretrained(
            source,
            revision=revision,
            dtype=dtype,
            token=self.settings.hf_token or None,
            low_cpu_mem_usage=True,
        )
        self.model = PeftModel.from_pretrained(base, str(adapter))
        self.model.eval()
        if device != "cpu":
            self.model.to(device)

        self.quality = {key: float(value) for key, value in (entry.get("accuracy") or {}).items() if isinstance(value, (int, float))}
        self.notes.append(
            "Published metrics: BLEU-4 1.64, chrF 17.42, WER 112.5% on the authors' own custom split. "
            "The output is fluent but frequently about the wrong thing."
        )
        self.notes.append("Trained on How2Sign and OpenASL (instructional and open-domain signing), not conversation.")

        # A real generation, so a broken adapter cannot pass as loaded.
        self._generate([self._blank_frame()], max_new_tokens=4)

    @staticmethod
    def _blank_frame():
        from PIL import Image

        return Image.new("RGB", (224, 224), (0, 0, 0))

    # ------------------------------------------------------------- inference
    def _generate(self, frames: List[Any], max_new_tokens: int) -> str:
        import torch

        content: List[Dict[str, Any]] = [{"type": "video", "video": frames}]
        content.append({"type": "text", "text": PROMPT})
        messages = [{"role": "user", "content": content}]

        text = self.processor.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)

        images, videos, video_kwargs = None, None, {}
        try:
            from qwen_vl_utils import process_vision_info

            images, videos, video_kwargs = process_vision_info(
                messages, return_video_kwargs=True, image_patch_size=16, return_video_metadata=True
            )
        except ImportError as error:
            raise RuntimeError("qwen-vl-utils is required to prepare video input") from error

        inputs = self.processor(
            text=[text], images=images, videos=videos, padding=True, return_tensors="pt", **video_kwargs
        )
        device = next(self.model.parameters()).device
        inputs = {key: (value.to(device) if hasattr(value, "to") else value) for key, value in inputs.items()}

        with torch.no_grad():
            generated = self.model.generate(**inputs, max_new_tokens=max_new_tokens, do_sample=False)

        trimmed = [output[len(entry) :] for entry, output in zip(inputs["input_ids"], generated)]
        return self.processor.batch_decode(
            trimmed, skip_special_tokens=True, clean_up_tokenization_spaces=False
        )[0].strip()

    def translate(self, frames: List[Any]) -> Dict[str, Any]:
        if self.model is None:
            raise RuntimeError("the translation model is not loaded")

        started = time.perf_counter()
        sentence = self._generate(frames, self.settings.translate_max_new_tokens)
        elapsed = int((time.perf_counter() - started) * 1000)

        unclear = sentence.strip().upper().startswith("UNCLEAR")
        return {
            "translated": bool(sentence) and not unclear,
            "sentence": "" if unclear else sentence,
            "latency_ms": elapsed,
            "reason": "the model could not read this clip" if unclear else "",
        }