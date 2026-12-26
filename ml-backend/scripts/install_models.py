"""Download the pinned pretrained weights.

Every file comes from the model repository recorded in app/registry.py, at the
commit that was inspected, through huggingface_hub. No URL is constructed by
hand, and nothing is written to models/ unless the download actually succeeded.

    python scripts/install_models.py                     # every module
    python scripts/install_models.py --module translate
    python scripts/install_models.py --check             # verify what is on disk
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from app.config import settings  # noqa: E402
from app.registry import MODELS, files_for  # noqa: E402

MANIFEST = "manifest.json"


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def load_manifest(root: Path) -> dict:
    path = root / MANIFEST
    if not path.exists():
        return {"installed_at": None, "models": {}}
    try:
        return json.loads(path.read_text("utf-8"))
    except Exception:
        return {"installed_at": None, "models": {}}


def save_manifest(root: Path, manifest: dict) -> None:
    root.mkdir(parents=True, exist_ok=True)
    (root / MANIFEST).write_text(json.dumps(manifest, indent=2), "utf-8")


def install(key: str, variant: str | None, force: bool) -> bool:
    """Download one model's files. Returns True only when every file is on disk."""
    from huggingface_hub import hf_hub_download

    entry = MODELS[key]
    target = settings.model_dir / entry["dir"]
    target.mkdir(parents=True, exist_ok=True)

    wanted = files_for(key, variant or next(iter(entry["variants"])))
    downloaded = {}
    ok = True

    for filename in wanted:
        destination = target / filename
        if destination.exists() and not force:
            print(f"  = {filename} (already present)")
            downloaded[filename] = destination
            continue
        try:
            path = hf_hub_download(
                repo_id=entry["repo"],
                filename=filename,
                revision=entry["revision"],
                local_dir=str(target),
                token=settings.hf_token or None,
            )
            downloaded[filename] = Path(path)
            print(f"  + {filename}")
        except Exception as error:  # noqa: BLE001 - report the exact failure
            ok = False
            print(f"  ! {filename}: {error}")

    if entry.get("base_model"):
        ok = _install_base(entry, target, force) and ok

    if not ok:
        print(f"\n{key}: INCOMPLETE — the files above are missing.")
        return False

    manifest = load_manifest(settings.model_dir)
    manifest["installed_at"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
    manifest["models"][key] = {
        "repo": entry["repo"],
        "revision": entry["revision"],
        "license": entry["license"],
        "variant": variant or next(iter(entry["variants"])),
        "checked_on": "2026-12-26",
        "files": {
            name: {"bytes": path.stat().st_size, "sha256": sha256(path)}
            for name, path in downloaded.items()
            if path.exists()
        },
    }
    save_manifest(settings.model_dir, manifest)
    print(f"{key}: installed at revision {entry['revision'][:12]}")
    return True


def _install_base(entry: dict, target: Path, force: bool) -> bool:
    from huggingface_hub import snapshot_download

    base = target / "base"
    if (base / "config.json").exists() and not force:
        print(f"  = base model {entry['base_model']} (already present)")
        return True
    print(f"  + base model {entry['base_model']} (about 4.3 GB)")
    try:
        snapshot_download(
            repo_id=entry["base_model"],
            revision=settings.base_model_revision or None,
            local_dir=str(base),
            token=settings.hf_token or None,
            allow_patterns=["*.json", "*.safetensors", "*.txt", "*.model"],
        )
        return True
    except Exception as error:  # noqa: BLE001
        print(f"  ! base model: {error}")
        return False


def check() -> int:
    """Recompute every recorded hash. No network."""
    manifest = load_manifest(settings.model_dir)
    if not manifest["models"]:
        print("No manifest: nothing is recorded as installed.")
        return 1

    failures = 0
    for key, record in manifest["models"].items():
        entry = MODELS.get(key)
        if entry is None:
            print(f"{key}: recorded but no longer in the registry")
            continue
        root = settings.model_dir / entry["dir"]
        for name, meta in record["files"].items():
            path = root / name
            if not path.exists():
                print(f"{key}/{name}: MISSING")
                failures += 1
            elif path.stat().st_size != meta["bytes"]:
                print(f"{key}/{name}: SIZE CHANGED")
                failures += 1
            elif sha256(path) != meta["sha256"]:
                print(f"{key}/{name}: HASH MISMATCH")
                failures += 1
            else:
                print(f"{key}/{name}: ok")
    return 0 if failures == 0 else 1


def main() -> int:
    parser = argparse.ArgumentParser(description="Install the pinned pretrained ASL models.")
    parser.add_argument("--module", nargs="*", default=None, help="isolated, fingerspell, translate")
    parser.add_argument("--variant", default=None, help="WLASL variant: asl100, asl300, asl1000, asl2000")
    parser.add_argument("--force", action="store_true", help="download again even when the file exists")
    parser.add_argument("--check", action="store_true", help="verify what is already on disk")
    args = parser.parse_args()

    if args.check:
        return check()

    wanted = args.module or list(MODELS)
    keys = [key for key, entry in MODELS.items() if entry["module"] in wanted]
    if not keys:
        print(f"No model matches {wanted}. Modules: isolated, fingerspell, translate")
        return 2

    results = {}
    for key in keys:
        print(f"\n{key} ({MODELS[key]['repo']} @ {MODELS[key]['revision'][:12]})")
        results[key] = install(key, args.variant, args.force)

    print("\nSummary")
    for key, ok in results.items():
        print(f"  {key}: {'installed' if ok else 'NOT INSTALLED'}")
    return 0 if all(results.values()) else 1


if __name__ == "__main__":
    raise SystemExit(main())