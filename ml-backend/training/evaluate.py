"""Measure what the deployed model actually does.

    python training/evaluate.py --manifest data/manifests/asl_citizen.jsonl \
        --model models/islr.pt --out reports/

Reports, per sign and in aggregate:

* isolated top-1 accuracy on the held-out signers
* unknown-sign rate: segments the model refused to name
* per-sign recall, so a sign that never works is visible instead of averaged away
* latency percentiles of one window on this machine
* fingerspelling character error rate (CER), when letter references exist
* sentence translation quality, only when you supply predictions produced by the
  running app — this script will not invent a number for a model that was not
  trained.

Nothing here is estimated. A metric with no data is written as null.
"""

from __future__ import annotations

import argparse
import json
import statistics
import sys
import time
from collections import defaultdict
from pathlib import Path

import numpy as np
import torch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.decoder import segments as decode_segments  # noqa: E402
from app.features import build_sequence, resample  # noqa: E402
from app.model import Recognizer  # noqa: E402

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
    frames = [{"l": list(map(float, item[:63])), "r": list(map(float, item[63:126]))} for item in raw]
    return build_sequence(frames, dominance=row.get("dominance", "right"))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--manifest", required=True)
    parser.add_argument("--model", default="models")
    parser.add_argument("--out", default="reports")
    parser.add_argument("--predictions", help="JSONL of {id, reference, prediction} for sentence scoring")
    args = parser.parse_args()

    recognizer = Recognizer(Path(args.model)).load()
    if not recognizer.ready:
        sys.exit(f"model not ready: {recognizer.reason}")

    rows = [row for row in read_manifest(Path(args.manifest)) if row.get("split") != "train"]
    if not rows:
        sys.exit("no held-out clips in this manifest")

    per_sign_total = defaultdict(int)
    per_sign_correct = defaultdict(int)
    unknown = 0
    latencies = []
    evaluated = 0

    for row in rows:
        sequence = load_sequence(row)
        if sequence is None:
            continue
        window = resample(sequence, WINDOW_FRAMES)

        started = time.perf_counter()
        probs = np.exp(recognizer.logits(window))
        latencies.append((time.perf_counter() - started) * 1000)

        found, dropped = decode_segments(probs, recognizer.glosses)
        unknown += dropped
        truth = row["glosses"][0].upper()
        guess = found[0].gloss if found else None

        per_sign_total[truth] += 1
        per_sign_correct[truth] += int(guess == truth)
        evaluated += 1

    if not evaluated:
        sys.exit("nothing could be evaluated")

    correct = sum(per_sign_correct.values())
    latencies.sort()
    percentile = lambda p: round(latencies[min(len(latencies) - 1, int(len(latencies) * p))], 2)  # noqa: E731

    report = {
        "clips_evaluated": evaluated,
        "signers": len({row.get("signer") for row in rows}),
        "held_out_top1": round(correct / evaluated, 4),
        "unknown_rate": round(unknown / evaluated, 4),
        "latency_ms": {
            "median": percentile(0.5),
            "p90": percentile(0.9),
            "p99": percentile(0.99),
        },
        "per_sign": [
            {
                "gloss": gloss,
                "clips": per_sign_total[gloss],
                "recall": round(per_sign_correct[gloss] / per_sign_total[gloss], 4),
            }
            for gloss in sorted(per_sign_total)
        ],
        "fingerspelling_cer": None,
        "translation_bleu": None,
    }

    # Fingerspelling: character error rate, when letter references exist.
    if recognizer.letters:
        try:
            import jiwer

            from app.decoder import decode_fingerspelling

            references, hypotheses = [], []
            for row in rows:
                truth = row["glosses"][0].upper()
                if not truth.isalpha() or len(truth) < 2:
                    continue
                sequence = load_sequence(row)
                if sequence is None:
                    continue
                letter_probs = recognizer.letter_logits(resample(sequence, WINDOW_FRAMES))
                if letter_probs is None:
                    continue
                runs = decode_fingerspelling(np.exp(letter_probs), recognizer.letters)
                references.append(truth)
                hypotheses.append("".join(run["letter"] for run in runs))
            if references:
                report["fingerspelling_cer"] = round(jiwer.cer(references, hypotheses), 4)
        except ImportError:
            report["fingerspelling_cer"] = None

    # Translation: only scored against predictions the running app produced.
    if args.predictions and Path(args.predictions).exists():
        try:
            import sacrebleu

            pairs = [json.loads(line) for line in Path(args.predictions).read_text(encoding="utf-8").splitlines() if line.strip()]
            references = [pair["reference"] for pair in pairs]
            hypotheses = [pair["prediction"] for pair in pairs]
            report["translation_bleu"] = round(sacrebleu.corpus_bleu(hypotheses, [references]).score, 2)
            report["translation_sentences"] = len(pairs)
        except ImportError:
            report["translation_bleu"] = None

    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    (out / "evaluation.json").write_text(json.dumps(report, indent=2), encoding="utf-8")

    print(json.dumps({key: report[key] for key in ("clips_evaluated", "held_out_top1", "unknown_rate", "latency_ms")}, indent=2))
    print(f"full report → {out / 'evaluation.json'}")


if __name__ == "__main__":
    main()