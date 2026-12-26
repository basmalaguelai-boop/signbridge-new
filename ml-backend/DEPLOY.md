# Deploying the backend

You need a machine with a GPU (the continuous translation model is 2B
parameters) and a public HTTPS address. **Hugging Face Spaces** is the shortest
path: free to start, GPU by the hour, and it gives you a URL automatically.

Everything below is done on the host, not in Base44. Base44 only stores the two
values at the end.

---

## 1. Get the files onto your computer

In the Base44 editor, open the `ml-backend` folder and download it, or from a
terminal in the project:

```bash
cd ml-backend
python scripts/bundle.py          # writes dist/signbridge-ml-backend.zip
```

Weights are not in the archive — they are downloaded on the host, so the file
stays small and always matches the pinned revisions.

## 2. Create the Space

1. Sign in at <https://huggingface.co> and open **New → Space**.
2. Name it, choose **Docker** as the SDK, and pick a **GPU** hardware tier
   (`Nvidia T4 - small` is enough for the 2B model in bfloat16).
3. Choose **Private**. A public Space would let anyone call your endpoint.

## 3. Upload the backend

In the Space, **Files → Add file → Upload files**, and upload the contents of
`ml-backend` (not the folder itself): `app/`, `scripts/`, `models/`,
`requirements.txt`, `Dockerfile`, `entrypoint.sh`.

`Dockerfile` must sit at the root of the Space. That is what it builds.

## 4. Set the Space's variables and secrets

**Settings → Variables and secrets.**

| Name | Type | Value |
| --- | --- | --- |
| `ASL_API_KEY` | secret | a long random string you invent, e.g. `openssl rand -hex 32` |
| `ASL_INSTALL_ON_START` | variable | `1` |
| `ASL_REQUIRE_MODELS` | variable | `translate` |
| `ASL_ISOLATED_VARIANT` | variable | `asl100` (or `asl2000` for the larger vocabulary) |
| `HF_TOKEN` | secret | a Hugging Face read token — only needed if a download rate-limits |

`ASL_REQUIRE_MODELS=translate` means the container **refuses to start** unless
the translation model actually loads. That is deliberate: a service that answers
with nothing is worse than one that is honestly down.

The first boot downloads about 5 GB and takes 10–20 minutes. Watch **Logs**; you
should see:

```
[start] installing pinned model weights
[start] verifying models
[OK  ] translate    Qwen3-VL-2B + LoRA — continuous ASL to English
[OK  ] isolated     TGCN on WLASL — one isolated word
[OK  ] fingerspell  ASL fingerspelling, hand landmarks (TFLite)
```

If a line says `FAIL`, the reason is printed under it — usually a missing file
or a host without enough memory. Nothing is faked past that point.

## 5. Find your endpoint URL

It is shown at the top of the Space as **Embed this Space**:

```
https://<your-username>-<your-space-name>.hf.space
```

Test it from a terminal:

```bash
curl -s https://<your-username>-<your-space-name>.hf.space/health \
  -H "Authorization: Bearer $ASL_API_KEY"
```

A healthy answer lists each module with `"state": "loaded"` and, for each one,
what it cannot do. If you get `{"detail":"invalid token"}` the key in the header
does not match the Space's `ASL_API_KEY`.

## 6. Connect the app

In Base44 open **Settings → Secrets** (left sidebar of the app dashboard) and add:

| Name | Value |
| --- | --- |
| `ASL_INFERENCE_URL` | `https://<your-username>-<your-space-name>.hf.space/v1/translate/video` |
| `ASL_INFERENCE_KEY` | the same string you put in `ASL_API_KEY` |

Save. Secrets reach the preview within seconds; a published app picks them up on
its next publish.

## 7. Test it

Open **/translate-test** in the app, press **Check the backend**, then upload a
short clip (5–10 seconds, one signer, upper body in frame, MP4/MOV/WebM, under
25 MB).

You will get one of three answers, and the page never invents a fourth:

- a sentence, with the model's published accuracy shown beside it;
- `the model could not read this clip` when it answers `UNCLEAR`;
- the exact reason it could not run, when the backend is not connected.

## Running it somewhere else

The same image works anywhere Docker runs. On RunPod, Modal, Fly.io or your own
server:

```bash
docker build -t signbridge-asl .
docker run --gpus all -p 7860:7860 \
  -e ASL_API_KEY=your-key \
  -e ASL_REQUIRE_MODELS=translate \
  -v signbridge-models:/srv/models \
  signbridge-asl
```

Mount a volume at `/srv/models` (or set `ASL_INSTALL_ON_START=1`) so the weights
survive a restart. Put it behind HTTPS — the app will not send a key over plain
HTTP. Then use `https://your-host/v1/translate/video` as `ASL_INFERENCE_URL`.

**CPU only?** It starts, but the translation module refuses to load unless you
set `ASL_TRANSLATE_ON_CPU=1`, and then a 6-second clip can take minutes. That is
why the default is off.

## Troubleshooting

| Symptom | Cause |
| --- | --- |
| Container exits on boot | `ASL_REQUIRE_MODELS` names a module that failed; read the `FAIL` line |
| `no TFLite runtime is installed` | the image was built without `ai-edge-litert` |
| `transformers here has no Qwen3-VL support` | the image cached an old `transformers`; rebuild with `--no-cache` |
| `the clip could not be processed` | the upload is not a video OpenCV can decode, or the signer is out of frame |
| Space sleeps after inactivity | free CPU Spaces do; GPU Spaces stay warm while billed |
