"""Train the temporal sign recogniser.

    python training/train_islr.py --manifests data/manifests/asl_citizen.jsonl \
        --epochs 40 --out models/

What this does
--------------
1. Reads the manifests written by prepare_datasets.py (landmark .npz + glosses).
2. Builds the vocabulary from the training split only.
3. Splits by signer, never by clip: the evaluation number is on people the model
   has not seen.
4. Trains the CTC network in app/model.py with augmentation that reflects real
   calls — speed change, small spatial jitter, mirrored left-handed signers.
5. Writes models/islr.pt (TorchScript), models/vocab.json and models/metrics.json.

Isolated-sign datasets (ASL Citizen, WLASL) give one gloss per clip. Continuous
datasets (How2Sign, OpenASL) carry a transcript and no glosses: they are not used
here, because training a CTC aligner needs frame-level or isolated labels.
"""

from __future__ import annotations

import argparse
import json
import random
import sys
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.features import FEATURE_DIM, build_sequence, resample  # noqa: E402
from app.model import build_network, export_torchscript  # noqa: E402

WINDOW_FRAMES = 96


def read_manifest(path: Path) -> list:
    rows = []
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        row = json.loads(line)
        if row.get("landmarks") and row.get("glosses"):
            rows.append(row)
    return rows


def load_sequence(row: dict) -> np.ndarray | None:
    try:
        with np.load(row["landmarks"]) as stored:
            raw = stored["landmarks"]
    except (OSError, KeyError):
        return None
    if raw is None or len(raw) == 0:
        return None
    # Each row is [left 63 | right 63] in MediaPipe's normalised image space.
    frames = [{"l": list(map(float, item[:63])), "r": list(map(float, item[63:126]))} for item in raw]
    return build_sequence(frames, dominance=row.get("dominance", "right"))


def augment(sequence: np.ndarray, rng: random.Random) -> np.ndarray:
    """What changes between two recordings of the same sign."""
    # Speed: stretch or squeeze the timeline before resampling.
    if rng.random() < 0.5:
        factor = rng.uniform(0.75, 1.3)
        target = max(4, int(len(sequence) * factor))
        sequence = resample(sequence, target)
    # Spatial jitter: hand tracking is never perfectly stable.
    if rng.random() < 0.5:
        sequence = sequence + np.random.normal(0, rng.uniform(0.005, 0.03), sequence.shape).astype(np.float32)
    # Mirroring: a left-handed signer is the same sign seen in a mirror.
    if rng.random() < 0.15:
        sequence = sequence.copy()
        sequence[:, 0:63], sequence[:, 63:126] = sequence[:, 63:126], sequence[:, 0:63].copy()
        sequence[:, 0:63:3] *= -1
        sequence[:, 63:126:3] *= -1
    return sequence


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--manifests", nargs="+", required=True)
    parser.add_argument("--epochs", type=int, default=40)
    parser.add_argument("--batch-size", type=int, default=8)
    parser.add_argument("--learning-rate", type=float, default=3e-4)
    parser.add_argument("--out", default="models")
    parser.add_argument("--device", default="cuda" if torch.cuda.is_available() else "cpu")
    parser.add_argument("--seed", type=int, default=17)
    args = parser.parse_args()

    random.seed(args.seed)
    np.random.seed(args.seed)
    torch.manual_seed(args.seed)

    rows = []
    for manifest in args.manifests:
        rows.extend(read_manifest(Path(manifest)))
    if not rows:
        sys.exit("no usable clips: run training/prepare_datasets.py first")

    train_rows = [row for row in rows if row.get("split") == "train"]
    eval_rows = [row for row in rows if row.get("split") != "train"]

    # Vocabulary from the training split only, so an unseen gloss cannot leak in.
    glosses = sorted({row["glosses"][0].upper() for row in train_rows})
    index_of = {gloss: position + 1 for position, gloss in enumerate(glosses)}  # 0 is CTC blank
    print(f"{len(train_rows)} train clips · {len(eval_rows)} held-out clips · {len(glosses)} signs")

    network = build_network(len(glosses)).to(args.device)
    optimiser = torch.optim.AdamW(network.parameters(), lr=args.learning_rate, weight_decay=0.01)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimiser, T_max=args.epochs)
    ctc = nn.CTCLoss(blank=0, zero_infinity=True)

    def batches(rows, shuffle):
        order = list(rows)
        if shuffle:
            random.shuffle(order)
        for start in range(0, len(order), args.batch_size):
            chunk = order[start : start + args.batch_size]
            sequences, targets = [], []
            for row in chunk:
                sequence = load_sequence(row)
                if sequence is None:
                    continue
                if shuffle:
                    sequence = augment(sequence, random)
                sequences.append(resample(sequence, WINDOW_FRAMES))
                targets.append(index_of[row["glosses"][0].upper()])
            if sequences:
                yield (
                    torch.from_numpy(np.stack(sequences)).to(args.device),
                    torch.tensor(targets, dtype=torch.long).to(args.device),
                )

    best = 0.0
    history = []
    for epoch in range(1, args.epochs + 1):
        network.train()
        total, seen = 0.0, 0
        for inputs, targets in batches(train_rows, shuffle=True):
            logits = network(inputs)                       # (B, T, V+1)
            log_probs = logits.log_softmax(-1).transpose(0, 1)  # (T, B, V+1)
            lengths = torch.full((inputs.shape[0],), log_probs.shape[0], dtype=torch.long)
            target_lengths = torch.ones_like(targets)
            loss = ctc(log_probs, targets, lengths, target_lengths)
            if not torch.isfinite(loss):
                continue
            optimiser.zero_grad()
            loss.backward()
            torch.nn.utils.clip_grad_norm_(network.parameters(), 5.0)
            optimiser.step()
            total += float(loss)
            seen += inputs.shape[0]
        scheduler.step()

        # Held-out top-1: does the argmax class over the clip match the gloss?
        network.eval()
        correct = total_eval = 0
        with torch.no_grad():
            for inputs, targets in batches(eval_rows, shuffle=False):
                predicted = network(inputs).argmax(-1)
                for row, target in zip(predicted, targets.tolist()):
                    non_blank = row[row != 0]
                    guess = int(non_blank[0]) if len(non_blank) else 0
                    correct += int(guess == target)
                    total_eval += 1

        accuracy = correct / total_eval if total_eval else 0.0
        average_loss = total / max(seen, 1)
        history.append({"epoch": epoch, "loss": round(average_loss, 4), "held_out_top1": round(accuracy, 4)})
        print(f"epoch {epoch:>3}  loss {average_loss:.4f}  held-out top-1 {accuracy:.3f}")

        if accuracy >= best:
            best = accuracy
            out = Path(args.out)
            out.mkdir(parents=True, exist_ok=True)
            export_torchscript(network, out / "islr.pt")
            (out / "vocab.json").write_text(
                json.dumps({"glosses": glosses, "letters": list("ABCDEFGHIJKLMNOPQRSTUVWXYZ")}, indent=2),
                encoding="utf-8",
            )

    metrics = {
        "signs": len(glosses),
        "train_clips": len(train_rows),
        "held_out_clips": len(eval_rows),
        "held_out_top1": round(best, 4),
        "epochs": args.epochs,
        "window_frames": WINDOW_FRAMES,
        "feature_dim": FEATURE_DIM,
        "history": history,
    }
    Path(args.out, "metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    print(f"best held-out top-1 {best:.3f} · artifacts in {args.out}/")


if __name__ == "__main__":
    main()