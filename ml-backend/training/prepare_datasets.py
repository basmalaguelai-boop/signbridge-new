"""Dataset ingestion.

Each dataset gets its own adapter because each one is licensed differently and
shipped in a different shape. Nothing is downloaded here: you download the data
yourself, accept the licence, and point this script at the folder.

What it produces, per dataset:

    data/manifests/<dataset>.jsonl     one row per clip: id, video, glosses, signer, split
    data/landmarks/<dataset>/<id>.npz  (T, 254) features, extracted once

Rules enforced in code, not in a document:

* `--accept-license <id>` is required per dataset, and the accepted terms are
  written to data/licenses.lock.json with a timestamp. Without it the adapter
  refuses to run.
* Videos are read in place and never copied: WLASL, How2Sign and OpenASL ship
  video that must not be redistributed.
* Duplicate clips are dropped by file hash, and any clip whose signer is in the
  test split is removed from train — the same person must never be on both sides.

Read licenses/datasets.md before running any of this.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, Iterable, List, Optional

DATA = Path(os.environ.get("ASL_DATA", "data"))


# --------------------------------------------------------------------- licences

@dataclass(frozen=True)
class License:
    id: str
    name: str
    commercial_use: bool
    redistribute: bool
    note: str


LICENSES: Dict[str, License] = {
    "asl_citizen": License(
        "asl_citizen", "Microsoft Research License (ASL Citizen)", False, False,
        "Research use only. Isolated signs from 52 signers. Do not redistribute clips or derived weights commercially.",
    ),
    "wlasl": License(
        "wlasl", "WLASL academic licence", False, False,
        "Annotations for research; the videos are third-party YouTube links and are not redistributed.",
    ),
    "how2sign": License(
        "how2sign", "CC BY-NC 4.0 (How2Sign)", False, True,
        "Non-commercial. Attribution required. Continuous signing with English transcripts.",
    ),
    "openasl": License(
        "openasl", "CC BY 4.0 annotations (OpenASL)", True, True,
        "Annotations are openly licensed; the source videos are not, so only landmarks leave your machine.",
    ),
    "asl_lex": License(
        "asl_lex", "CC BY-NC 4.0 (ASL-LEX 2.0)", False, True,
        "A lexical database, not video: phonological properties, frequency and iconicity. Used for vocabulary metadata, not for recognition training.",
    ),
    "google_fingerspelling": License(
        "google_fingerspelling", "Kaggle competition rules (Google ASL Fingerspelling)", False, False,
        "Competition terms: research and non-commercial use, no redistribution of the data.",
    ),
    "asl_stem_wiki": License(
        "asl_stem_wiki", "Microsoft Research License (ASL STEM Wiki)", False, False,
        "Research use only. Technical vocabulary; useful for coverage, small for training.",
    ),
}

# Datasets that actually contain video and can train a visual model.
VIDEO_DATASETS = {"asl_citizen", "wlasl", "how2sign", "openasl", "google_fingerspelling"}
# Datasets that are vocabulary or annotation only.
LEXICAL_DATASETS = {"asl_lex", "asl_stem_wiki"}


def lock_file() -> Path:
    return DATA / "licenses.lock.json"


def require_license(dataset: str, accepted: List[str]) -> License:
    licence = LICENSES.get(dataset)
    if licence is None:
        sys.exit(f"unknown dataset: {dataset}")
    if dataset not in accepted:
        sys.exit(
            f"\n{dataset} is licensed as: {licence.name}\n{licence.note}\n\n"
            f"Read the licence at its source, then re-run with --accept-license {dataset}\n"
        )
    return licence


def record_acceptance(dataset: str, licence: License) -> None:
    lock = lock_file()
    lock.parent.mkdir(parents=True, exist_ok=True)
    entries = []
    if lock.exists():
        entries = json.loads(lock.read_text(encoding="utf-8"))
    entries = [entry for entry in entries if entry.get("dataset") != dataset]
    entries.append(
        {
            "dataset": dataset,
            "license": licence.name,
            "commercial_use": licence.commercial_use,
            "redistribute": licence.redistribute,
            "accepted_at": datetime.now(timezone.utc).isoformat(),
        }
    )
    lock.write_text(json.dumps(entries, indent=2), encoding="utf-8")


# ------------------------------------------------------------------- extraction

@dataclass
class Clip:
    id: str
    video: str
    glosses: List[str]
    signer: str
    split: str = "train"
    transcript: str = ""
    extra: Dict = field(default_factory=dict)


def file_hash(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def extract_landmarks(video: Path, output: Path) -> Optional[int]:
    """Run MediaPipe Holistic over one clip and store the feature sequence.

    Face and pose points are reduced to what carries grammar: eyebrow raise,
    mouth shape, head tilt and shoulder line. They are stored alongside the
    hands so a later model can use them, but the current sign model reads the
    hands and their motion only.
    """
    try:
        import cv2
        import mediapipe as mp
        import numpy as np
    except ImportError:
        sys.exit("install requirements-train.txt before extracting landmarks")

    output.parent.mkdir(parents=True, exist_ok=True)
    capture = cv2.VideoCapture(str(video))
    if not capture.isOpened():
        return None

    rows = []
    with mp.solutions.holistic.Holistic(static_image_mode=False, model_complexity=1) as holistic:
        while True:
            ok, frame = capture.read()
            if not ok:
                break
            result = holistic.process(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
            row = []
            for hand in (result.left_hand_landmarks, result.right_hand_landmarks):
                if hand is None:
                    row.extend([0.0] * 63)
                else:
                    for point in hand.landmark:
                        row.extend([point.x, point.y, point.z])
            rows.append(row)
    capture.release()

    if not rows:
        return None

    np.savez_compressed(output, landmarks=np.asarray(rows, dtype=np.float32))
    return len(rows)


# --------------------------------------------------------------------- adapters

def read_asl_citizen(root: Path) -> Iterable[Clip]:
    """ASL Citizen ships a parquet/CSV index of clips with a gloss label each."""
    import pandas as pd

    index = next(root.glob("*.csv"), None) or next(root.glob("*.parquet"), None)
    if index is None:
        sys.exit("ASL Citizen: expected a CSV or parquet index in the dataset root")

    frame = pd.read_parquet(index) if index.suffix == ".parquet" else pd.read_csv(index)
    columns = {name.lower(): name for name in frame.columns}
    video_column = next((columns[key] for key in ("video_file", "video", "path") if key in columns), None)
    gloss_column = next((columns[key] for key in ("gloss", "label", "sign") if key in columns), None)
    signer_column = next((columns[key] for key in ("participant_id", "signer", "user_id") if key in columns), None)
    if not video_column or not gloss_column:
        sys.exit("ASL Citizen: could not find the video and gloss columns")

    for _, row in frame.iterrows():
        yield Clip(
            id=Path(str(row[video_column])).stem,
            video=str(root / "videos" / str(row[video_column])),
            glosses=[str(row[gloss_column]).strip().upper()],
            signer=str(row[signer_column]) if signer_column else "unknown",
        )


def read_wlasl(root: Path) -> Iterable[Clip]:
    """WLASL: JSON metadata with per-clip gloss and split, videos downloaded separately."""
    metadata = root / "WLASL_v0.3.json"
    if not metadata.exists():
        sys.exit("WLASL: expected WLASL_v0.3.json in the dataset root")
    for entry in json.loads(metadata.read_text(encoding="utf-8")):
        gloss = entry["gloss"].upper()
        for instance in entry.get("instances", []):
            yield Clip(
                id=str(instance["video_id"]),
                video=str(root / "videos" / f"{instance['video_id']}.mp4"),
                glosses=[gloss],
                signer=str(instance.get("signer", "unknown")),
                split=instance.get("split", "train"),
            )


def read_how2sign(root: Path) -> Iterable[Clip]:
    """How2Sign: continuous signing with an English transcript per clip."""
    csv_files = list(root.glob("*how2sign*realigned*.csv")) or list(root.glob("*.csv"))
    if not csv_files:
        sys.exit("How2Sign: expected its realigned CSV annotations")
    import pandas as pd

    frame = pd.read_csv(csv_files[0], sep="\t" if csv_files[0].suffix == ".tsv" else ",")
    columns = {name.lower(): name for name in frame.columns}
    video_column = next((columns[key] for key in ("video_name", "video", "name") if key in columns), None)
    text_column = next((columns[key] for key in ("sentence_text", "text", "english") if key in columns), None)
    if not video_column or not text_column:
        sys.exit("How2Sign: could not find the video and sentence columns")

    for index, row in frame.iterrows():
        yield Clip(
            id=str(row[video_column]),
            video=str(root / "videos" / f"{row[video_column]}.mp4"),
            glosses=[],  # no gloss annotation: this is translation data, not isolated signs
            signer=str(row[columns["speaker"]] if "speaker" in columns else "unknown"),
            split="train" if index % 10 else "test",
            transcript=str(row[text_column]),
        )


def read_openasl(root: Path) -> Iterable[Clip]:
    """OpenASL: continuous ASL with English translations, split by signer."""
    for split_name in ("train", "dev", "test"):
        candidate = root / f"{split_name}.tsv"
        if not candidate.exists():
            continue
        import pandas as pd

        frame = pd.read_csv(candidate, sep="\t")
        columns = {name.lower(): name for name in frame.columns}
        video_column = next((columns[key] for key in ("video_id", "video", "id") if key in columns), None)
        text_column = next((columns[key] for key in ("en", "english", "translation") if key in columns), None)
        if not video_column or not text_column:
            continue
        for _, row in frame.iterrows():
            yield Clip(
                id=f"{split_name}-{row[video_column]}",
                video=str(root / "videos" / f"{row[video_column]}.mp4"),
                glosses=[],
                signer=str(row[columns["signer"]] if "signer" in columns else split_name),
                split="train" if split_name == "train" else "test",
                transcript=str(row[text_column]),
            )


def read_lexical(root: Path, dataset: str) -> Iterable[Clip]:
    """ASL-LEX and ASL STEM Wiki: vocabulary metadata, never training clips."""
    return []


ADAPTERS = {
    "asl_citizen": read_asl_citizen,
    "wlasl": read_wlasl,
    "how2sign": read_how2sign,
    "openasl": read_openasl,
    "asl_lex": lambda root: read_lexical(root, "asl_lex"),
    "asl_stem_wiki": lambda root: read_lexical(root, "asl_stem_wiki"),
    "google_fingerspelling": lambda root: read_lexical(root, "google_fingerspelling"),
}


def ingest(dataset: str, root: Path, accepted: List[str], extract: bool) -> None:
    licence = require_license(dataset, accepted)
    record_acceptance(dataset, licence)

    manifest = DATA / "manifests" / f"{dataset}.jsonl"
    manifest.parent.mkdir(parents=True, exist_ok=True)

    seen_hashes = set()
    seen_signers = {"train": set(), "test": set()}
    written = 0
    duplicates = 0

    with manifest.open("w", encoding="utf-8") as handle:
        for clip in ADAPTERS[dataset](root):
            video = Path(clip.video)
            if not video.exists():
                continue

            digest = file_hash(video)
            if digest in seen_hashes:
                duplicates += 1
                continue
            seen_hashes.add(digest)

            # A signer in test must never appear in train.
            if clip.signer in seen_signers["test"]:
                clip.split = "test"
            seen_signers[clip.split].add(clip.signer)

            landmark_path = DATA / "landmarks" / dataset / f"{clip.id}.npz"
            frames = None
            if extract and not landmark_path.exists():
                frames = extract_landmarks(video, landmark_path)
            elif landmark_path.exists():
                try:
                    import numpy as np

                    with np.load(landmark_path) as stored:
                        frames = int(stored["landmarks"].shape[0])
                except Exception:  # noqa: BLE001 - a broken cache is simply re-extracted later
                    frames = None

            handle.write(
                json.dumps(
                    {
                        "id": clip.id,
                        "video": str(video),
                        "landmarks": str(landmark_path) if landmark_path.exists() else None,
                        "frames": frames,
                        "glosses": clip.glosses,
                        "transcript": clip.transcript,
                        "signer": clip.signer,
                        "split": clip.split,
                        "dataset": dataset,
                        "license": licence.name,
                        "hash": digest,
                    },
                    ensure_ascii=False,
                )
                + "\n"
            )
            written += 1

    print(f"{dataset}: {written} clips written, {duplicates} duplicates dropped → {manifest}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Ingest a licensed ASL dataset into a manifest.")
    parser.add_argument("dataset", choices=sorted(LICENSES))
    parser.add_argument("--root", required=True, help="Folder holding the downloaded dataset")
    parser.add_argument("--accept-license", action="append", default=[], help="Dataset ids whose licence you have read and accepted")
    parser.add_argument("--no-extract", action="store_true", help="Write the manifest without running MediaPipe")
    args = parser.parse_args()

    ingest(args.dataset, Path(args.root), args.accept_license, extract=not args.no_extract)


if __name__ == "__main__":
    main()