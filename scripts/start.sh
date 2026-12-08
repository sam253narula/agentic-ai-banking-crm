#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
command -v uv >/dev/null || { echo "Install uv: https://docs.astral.sh/uv/getting-started/installation/"; exit 1; }
command -v npm >/dev/null || { echo "Install Node.js 22 or newer: https://nodejs.org/"; exit 1; }
if [ ! -f .env ]; then cp .env.example .env; fi
uv sync --frozen
npm --prefix frontend ci --no-audit --no-fund
npm --prefix frontend run build
echo "Branch is ready at http://127.0.0.1:8000"
exec .venv/bin/python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
