"""The model catalogue: what is installed, and what each model may claim.

Every entry below was checked against its public repository and pinned to the
exact commit that was inspected, so an install is reproducible and a later
change upstream cannot silently alter what runs here.

Two rules are enforced by this file:

* a field that could not be verified stays empty, and the service reports the
  gap verbatim instead of filling it in;
* `can` / `cannot` are the limits of the *model*, not of the app. Nothing in
  the app may describe an isolated-sign model as understanding a conversation.

Licences are recorded as each repository declares them. They are not legal
advice: a deployment that serves paying users must confirm each one itself.
"""

from typing import Any, Dict

CHECKED_ON = "2026-12-26"

MODELS: Dict[str, Dict[str, Any]] = {
    # ------------------------------------------------------------------ words
    "tgcn_wlasl": {
        "module": "isolated",
        "title": "TGCN on WLASL — one isolated word",
        "dir": "isolated",
        "repo": "sharonn18/tgcn-wlasl",
        "revision": "dacb4568719caa03c44764034f599a9f8a0f63f4",
        "license": "MIT",
        "weights": "checkpoints/{variant}/pytorch_model.bin",
        "config": "checkpoints/{variant}/config.ini",
        "code": ["tgcn_model.py", "configs.py"],
        "variants": {"asl100": 100, "asl300": 300, "asl1000": 1000, "asl2000": 2000},
        "input": "55 pose keypoints x 50 frames, x/y only",
        # The repository documents "55 MediaPipe pose keypoints", but MediaPipe
        # Pose emits 33. The order is therefore reconstructed here, not known.
        "input_contract": "assumed",
        "labels": "unavailable",
        "accuracy": None,
        "can": "score one isolated word from a 1-2 second clip, as a class index",
        "cannot": "read a sentence, follow a conversation, or name a sign until a label map is supplied",
        "notes": [
            "Weights are MIT; the WLASL data they were trained on is research-only, so treat the model as research-use.",
            "The class -> word map is not published with the weights. Without models/isolated/labels.json the service reports class indices only.",
            "The checkpoint's keypoint order and normalisation are not documented; accuracy is unmeasured here.",
        ],
    },
    # -------------------------------------------------------------- letters
    "fingerspell_tflite": {
        "module": "fingerspell",
        "title": "ASL fingerspelling, hand landmarks (TFLite)",
        "dir": "fingerspell",
        "repo": "ColdSlim/ASL-TFLite-Edge",
        "revision": "8acad61950ec3b4183ebfcbc8e6207fac6b03fcd",
        "license": "Apache-2.0",
        "weights": "model.tflite",
        "code": ["inference_args.json", "tflite_inference.py"],
        "variants": {"default": 59},
        "input": "64x64 RGB image rendered from 21 hand landmarks",
        "input_contract": "assumed",
        "labels": "unavailable",
        "accuracy": None,
        "can": "score one static handshape as one of 59 classes",
        "cannot": "read a moving sign, hold a sentence, or name a letter until a label map is supplied",
        "notes": [
            "The model card states the output must be mapped back with the training char_to_num table, which is not published.",
            "The landmark-to-64x64 renderer is reproduced here, not copied from the training pipeline: letter accuracy is unverified.",
        ],
    },
    # ------------------------------------------------------------ sentences
    "slt_qwen3vl": {
        "module": "translate",
        "title": "Qwen3-VL-2B + LoRA — continuous ASL to English",
        "dir": "translate",
        "repo": "mamounyosef/sign-language-bridge",
        "revision": "8315997afd45c703d2fb6dcb4dfc96821464fcea",
        "license": "Apache-2.0",
        "base_model": "Qwen/Qwen3-VL-2B-Instruct",
        "adapter": "adapter",
        "weights": "adapter/adapter_model.safetensors",
        "config": "adapter/adapter_config.json",
        "variants": {"default": 0},
        "input": "a clip of continuous signing, as video frames",
        "input_contract": "documented",
        "labels": "n/a",
        "accuracy": {
            "bleu_1": 19.76,
            "bleu_4": 1.64,
            "chrf": 17.42,
            "rouge_l": 10.43,
            "wer_percent": 112.51,
            "split": "custom 90/5/5 stratified split, not the official How2Sign test partition",
        },
        "can": "produce a fluent English sentence from a few seconds of continuous signing",
        "cannot": "be trusted as an interpreter: word overlap with the reference is low and some sentences are about the wrong topic",
        "notes": [
            "Published metrics are the authors' own and were measured on a custom split; they are not comparable to official How2Sign numbers.",
            "Needs a GPU: the 2B backbone plus the adapter is about 4.3 GB in bfloat16.",
            "Trained on How2Sign and OpenASL, which are instructional and open-domain signing, not conversation.",
        ],
    },
}

MODULES = ("isolated", "fingerspell", "translate")


def for_module(module: str) -> Dict[str, Dict[str, Any]]:
    return {key: entry for key, entry in MODELS.items() if entry["module"] == module}


def files_for(key: str, variant: str | None = None) -> list[str]:
    """Every file this model needs, relative to its own directory."""
    entry = MODELS[key]
    chosen = variant or next(iter(entry["variants"]))
    files = []
    if "weights" in entry:
        files.append(entry["weights"].format(variant=chosen))
    if "config" in entry:
        files.append(entry["config"].format(variant=chosen))
    files.extend(entry.get("code", []))
    return files