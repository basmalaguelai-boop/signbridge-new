# The pretrained models, and what each one may claim

Checked against each public repository on **2026-12-26** and pinned to the commit
below. Every file is downloaded from that commit by `scripts/install_models.py`;
nothing here is a guess, and nothing is written into `models/` unless the
download succeeded.

| Module | Repository (pinned) | Weights | Licence | Input | Output |
| --- | --- | --- | --- | --- | --- |
| `isolated` | [`sharonn18/tgcn-wlasl`](https://huggingface.co/sharonn18/tgcn-wlasl) @ `dacb4568` | `checkpoints/asl100/pytorch_model.bin` (~14 MB) | MIT | 55 pose keypoints × 50 frames | 100 class scores |
| `fingerspell` | [`ColdSlim/ASL-TFLite-Edge`](https://huggingface.co/ColdSlim/ASL-TFLite-Edge) @ `8acad619` | `model.tflite` (~36 MB) | Apache-2.0 | 64×64 RGB rendered from 21 hand landmarks | 59 class scores |
| `translate` | [`mamounyosef/sign-language-bridge`](https://huggingface.co/mamounyosef/sign-language-bridge) @ `8315997a` | `adapter/adapter_model.safetensors` (~140 MB) on `Qwen/Qwen3-VL-2B-Instruct` (~4.3 GB) | Apache-2.0 | a clip of continuous signing | one English sentence |

## Continuous ASL → English (the priority)

This is the only module that produces language, and it is a genuine
pretrained fine-tune: Qwen3-VL-2B-Instruct adapted with a multi-tier LoRA on
OpenASL and How2Sign, published with its adapter config and its own evaluation.

The authors publish these numbers, on **their own custom 90/5/5 split**, not the
official How2Sign test partition:

| BLEU-1 | BLEU-4 | chrF | ROUGE-L | WER |
| --- | --- | --- | --- | --- |
| 19.76 | 1.64 | 17.42 | 10.43 | 112.5 % |

Read that honestly: the English is fluent and on-topic often enough to be
useful for a demo, and a WER above 100 % means it is frequently saying something
the signer did not sign. It is **not an interpreter**, and the app says so next
to every result. Medical, legal and emergency use is out of the question.

## Isolated words

TGCN trained on WLASL, which is word-level: one sign, filmed alone, no grammar.
It is the correct model for "what single sign is this" and the wrong model for a
conversation. Two limits are reported with every reading:

- **No label map.** The class → word table is not published with the weights.
  The service therefore returns class indices, not words, unless you place a
  `labels.json` in `models/isolated/` that you are licensed to use (the WLASL
  split files are distributed under the dataset's research terms).
- **Undocumented input contract.** The card says "55 MediaPipe pose keypoints",
  but MediaPipe Pose emits 33. The 55-point layout and the normalisation used in
  training are reconstructed in `app/loaders/tgcn.py`, not known. The weights
  load and the graph runs; its accuracy on this mapping is **unmeasured**.

## Fingerspelling / handshapes

A TFLite classifier over hand landmarks. It loads and scores, and it has the
same two gaps: the class → letter table is not published (the card tells you to
use the training `char_to_num` table, which is not in the repository), and the
landmark → 64×64 renderer here is a reproduction of the described input, not the
training pipeline. No letter is ever asserted to a user from this module.

## What was rejected, and why

- **WLASL's own TGCN/I3D checkpoints** — published as a Google Drive archive,
  no stable revision, and the download cannot be verified or pinned. The
  Hugging Face mirror above serves the same architecture from a fixed commit.
- **How2Sign / OpenASL baseline checkpoints** — the datasets are research-licensed
  and the released baselines are training code, not distributable weights.
- **Image-only ASL alphabet classifiers** — they need a static, cropped picture
  of a hand; they cannot read a moving sign or a sentence, so they would repeat
  the gap this phase exists to close.

## Licence note

The model licences above are the ones each repository declares. The **data**
behind them is not covered by those licences: WLASL, How2Sign and OpenASL are
research corpora with their own terms. Serving this commercially means checking
both. Nothing here is legal advice.
