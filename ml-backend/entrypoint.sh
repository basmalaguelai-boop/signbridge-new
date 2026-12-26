#!/usr/bin/env bash
# Start the service, but only after the models are known to be usable.
#
# ASL_INSTALL_ON_START=1 downloads the pinned weights on first boot (useful on a
# host with no shell). ASL_REQUIRE_MODELS names the modules that must load: if
# one of them does not, the container exits instead of serving half a service.
set -euo pipefail

cd "$(dirname "$0")"

if [ "${ASL_INSTALL_ON_START:-0}" = "1" ]; then
  echo "[start] installing pinned model weights"
  python scripts/install_models.py || echo "[start] install reported a failure; verification will say what is missing"
fi

echo "[start] verifying models"
python scripts/verify_models.py --require "${ASL_REQUIRE_MODELS:-}" || {
  if [ -n "${ASL_REQUIRE_MODELS:-}" ]; then
    echo "[start] a required model did not load; refusing to start"
    exit 1
  fi
  echo "[start] starting without the models that failed (health will report them)"
}

exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-7860}" --workers 1