# SignBridge ASL inference service

A deployable FastAPI service that turns a clip of signing into English, using
**pretrained** models. Nothing here trains from scratch.

> **Status, stated plainly.** The three models this service uses are public,
> pinned and downloadable, and `scripts/verify_models.py` proves they load before
> anything is served. They are **not** installed in this repository: weights are
> fetched on the host, so `models/` is empty until you run the installer. Until
> then `/health` reports every module as `unavailable` with its reason, and the
> endpoints answer 503 instead of inventing a reading. No accuracy number here
> is estimated; the one quoted (BLEU-4 1.64) is the authors' own published
> result, and it is low.

Read [`MODELS.md`](MODELS.md) for what each model is, what it may claim, and
what could not be verified. Read [`DEPLOY.md`](DEPLOY.md) for the deployment
walkthrough.

---

## 1. Install the weights

```bash
pip install -r requirements.txt
python scripts/install_models.py                  # all three modules
python scripts/install_models.py --module translate
python scripts/install_models.py --check          # re-hash what is on disk
```

Every file comes from the repository and commit recorded in `app/registry.py`,
through `huggingface_hub`, with a sha256 written to `models/manifest.json`. If a
download fails, the script says which file and exits non-zero — it never leaves a
placeholder behind.

## 2. Verify that they load

```bash
python scripts/verify_models.py --require translate
```

This is not a file check. Each loader imports the architecture that ships with
the weights, loads the checkpoint into it, and runs a real forward pass (the
translator runs a real short generation). The result is printed and written to
`models/verification.json`. Exit code 1 means something did not load.

`--require` also works as an environment variable, `ASL_REQUIRE_MODELS`; the
container calls the same script on boot and refuses to start if a required
module fails.

## 3. Run it

```bash
ASL_API_KEY=dev-key ASL_REQUIRE_MODELS=translate uvicorn app.main:app --port 7860
```

## 4. API

Everything except `/health` requires `Authorization: Bearer $ASL_API_KEY`.

### `GET /health`

```json
{
  "ready": true,
  "device": "cuda",
  "modules": {
    "translate": {
      "state": "loaded",
      "title": "Qwen3-VL-2B + LoRA — continuous ASL to English",
      "license": "Apache-2.0",
      "labels": "n/a",
      "can": "produce a fluent English sentence from a few seconds of continuous signing",
      "cannot": "be trusted as an interpreter…",
      "notes": ["Published metrics: BLEU-4 1.64…"]
    },
    "isolated": { "state": "loaded", "labels": "unavailable", "…": "…" },
    "fingerspell": { "state": "loaded", "labels": "unavailable", "…": "…" }
  }
}
```

### `POST /v1/translate/video`

`multipart/form-data` with one field, `file`: an MP4/MOV/WebM clip under
`ASL_MAX_UPLOAD_MB` (25 MB by default). The clip is decoded in memory, sampled at
`ASL_VIDEO_FPS`, and discarded.

```json
{
  "translated": true,
  "sentence": "Today I'm going to show you how to do that.",
  "confidence": null,
  "modules_used": ["translate", "isolated", "fingerspell"],
  "frames": 48,
  "seconds": 6.0,
  "latency_ms": 1840,
  "signs": [],
  "fingerspelling": [],
  "quality": { "bleu_4": 1.64, "chrf": 17.42, "wer_percent": 112.51 },
  "warnings": ["Published metrics: BLEU-4 1.64…"],
  "reason": ""
}
```

`confidence` is `null` on purpose: this model publishes no calibrated confidence,
and a made-up number would be worse than none. When the model cannot read the
clip it answers `translated: false` with a reason, rather than a plausible
sentence.

### `POST /v1/recognize` and `WS /v1/stream`

The landmark contract from the previous phase (21 landmarks per hand, no video).
It has **no weights yet** — no pretrained landmark-trained ASL checkpoint exists
that this service could verify — so it answers 503 with that reason. The code
stays for the day a landmark checkpoint is available; it is not a fallback.

## 5. What runs, in order

```
clip ──► OpenCV decode (in memory)
     ──► MediaPipe Holistic, one pass per frame
           ├─ 55 pose keypoints  ──► TGCN (WLASL)      → class scores
           ├─ 21 hand landmarks  ──► TFLite handshape  → class scores
           └─ 16 RGB frames      ──► Qwen3-VL + LoRA   → English sentence
```

## 6. Layout

```
app/
  registry.py        the pinned models: repo, commit, licence, limits
  loaders/           one adapter per model family, each with a real load check
  video.py           clip → pose / landmarks / frames
  main.py            the API
  model.py, decoder.py, features.py
                     the landmark contract from the previous phase (unweighted)
scripts/
  install_models.py  download the pinned weights, hash them, write the manifest
  verify_models.py   prove they load and produce output
  bundle.py          build dist/signbridge-ml-backend.zip
training/            the from-scratch pipeline, kept but no longer the plan
```

## 7. Privacy

The landmark endpoints never see pixels. The video endpoint does see the clip you
upload, decodes it in memory, keeps no copy, and writes nothing to disk beyond
the temporary file OpenCV needs while it is open. Uploads are for testing a
recording, not for collecting a dataset.
