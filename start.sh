#!/usr/bin/env bash
set -euo pipefail
PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$PROJECT_DIR"
PORT="${PORT:-3000}"
export PORT PROJECT_DIR

# Keep startup/build artifacts in the project; metadata is the only worker-side output.
/usr/bin/time -p npm install --no-audit --no-fund
/usr/bin/time -p mkdir -p "$PROJECT_DIR/dist"
/usr/bin/time -p cp index.html app.js style.css "$PROJECT_DIR/dist/"
/usr/bin/time -p mkdir -p /home/runner/work/_temp/omgithub-web
/usr/bin/time -p node --input-type=module -e 'import { writeFileSync } from "node:fs"; writeFileSync("/home/runner/work/_temp/omgithub-web/deployment-output.json", JSON.stringify({ project: process.env.PROJECT_DIR, directory: `${process.env.PROJECT_DIR}/dist` }))'
cd "$PROJECT_DIR/dist"
exec /usr/bin/time -p node "$PROJECT_DIR/server.js"
