"""Startup verification: load every model for real and say what happened.

A file on disk is not a working model. This runs each loader, which imports the
architecture shipped with the weights, loads the checkpoint, and performs an
actual forward pass (or, for the translator, an actual short generation). The
result is written to models/verification.json and printed as a table.

    python scripts/verify_models.py
    python scripts/verify_models.py --require all      # exit 1 unless all load
    python scripts/verify_models.py --require translate

Exit code 0 means every required module loaded. Nothing here can pass without
the weights being present and usable.
"""

from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from app.config import settings  # noqa: E402
from app.loaders import Hub  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser(description="Verify that the models actually load.")
    parser.add_argument(
        "--require",
        default=settings.require_models or "",
        help="all, or a comma separated list of modules that must load",
    )
    parser.add_argument("--json", action="store_true", help="print the raw result")
    args = parser.parse_args()

    required = (
        ["isolated", "fingerspell", "translate"]
        if args.require.strip().lower() == "all"
        else [part.strip() for part in args.require.split(",") if part.strip()]
    )

    hub = Hub(settings)
    status = hub.load()

    print(f"\nDevice: {settings.resolved_device}")
    print(f"Model directory: {settings.model_dir.resolve()}\n")
    for module, state in status.items():
        mark = "OK  " if state["state"] == "loaded" else "FAIL"
        print(f"[{mark}] {module:12} {state['title']}")
        if state["state"] != "loaded":
            print(f"         {state['reason']}")
        for note in state["notes"][:3]:
            print(f"         · {note}")
        print()

    missing = [module for module in required if status.get(module, {}).get("state") != "loaded"]

    record = {
        "checked_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "device": settings.resolved_device,
        "required": required,
        "missing": missing,
        "modules": status,
    }
    settings.model_dir.mkdir(parents=True, exist_ok=True)
    (settings.model_dir / "verification.json").write_text(json.dumps(record, indent=2), "utf-8")

    if args.json:
        print(json.dumps(record, indent=2))

    if missing:
        print(f"Required modules not loaded: {', '.join(missing)}")
        return 1

    print("Every required module loaded and produced output.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())