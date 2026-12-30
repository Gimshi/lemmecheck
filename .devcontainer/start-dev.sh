#!/usr/bin/env bash
# Start the Vite dev server once when a cloud workspace boots.
set -euo pipefail

cd "$(dirname "$0")/.."

if curl -fsS -o /dev/null http://127.0.0.1:5173/ 2>/dev/null; then
  echo "lemmecheck dev server is already running on port 5173."
  exit 0
fi

nohup npm run dev > /tmp/lemmecheck-dev.log 2>&1 &
echo "Started lemmecheck dev server on port 5173. Log: /tmp/lemmecheck-dev.log"
echo "If it does not start, run: npm run dev"
