#!/usr/bin/env bash

set -Eeuo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"
: "${JWT_SECRET:?JWT_SECRET is required}"

export NODE_ENV=production
export HOST=0.0.0.0
export SERVE_FRONTEND=true
export PORT="${PORT:-10000}"
export AI_SERVICE_URL="http://127.0.0.1:8000"

echo "Applying database migrations..."

cd /app/backend

node node_modules/prisma/build/index.js migrate deploy

cd /app

echo "Starting FinWise AI Service..."

python -m uvicorn app.main:app \
    --app-dir /app/ai-service \
    --host 127.0.0.1 \
    --port 8000 \
    --workers 1 &

AI_PID=$!

echo "Starting FinWise Backend..."

node /app/backend/dist/index.js &

API_PID=$!

cleanup() {
    kill -TERM "$AI_PID" "$API_PID" 2>/dev/null || true
    wait "$AI_PID" "$API_PID" 2>/dev/null || true
}

trap cleanup EXIT
trap 'exit 143' TERM
trap 'exit 130' INT

wait -n "$AI_PID" "$API_PID"

echo "A FinWise service stopped unexpectedly."
exit 1
