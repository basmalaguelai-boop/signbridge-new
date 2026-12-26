"""Build the downloadable archive of this backend.

    python scripts/bundle.py

Writes dist/signbridge-ml-backend.zip. Model weights are left out on purpose:
they are downloaded by scripts/install_models.py from the pinned revisions, so
the archive stays small and always matches the registry.
"""

from __future__ import annotations

import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"

SKIP_DIRS = {"__pycache__", ".git", "dist", "base", "isolated", "fingerspell", "translate", ".pytest_cache"}
SKIP_SUFFIX = {".pyc", ".bin", ".safetensors", ".tflite", ".pt", ".onnx"}


def include(path: Path) -> bool:
    if any(part in SKIP_DIRS for part in path.parts):
        return False
    if path.suffix in SKIP_SUFFIX:
        return False
    return path.is_file()


def main() -> int:
    DIST.mkdir(exist_ok=True)
    target = DIST / "signbridge-ml-backend.zip"

    files = [path for path in ROOT.rglob("*") if include(path.relative_to(ROOT))]
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as archive:
        for path in sorted(files):
            archive.write(path, Path("signbridge-ml-backend") / path.relative_to(ROOT))

    size = target.stat().st_size / 1024
    print(f"{target}  ({len(files)} files, {size:.0f} kB)")
    print("Weights are not included: run scripts/install_models.py after unzipping.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())