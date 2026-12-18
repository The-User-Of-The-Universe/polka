#!/bin/sh
set -eu
umask 077
test "$(id -u)" != 0 || exit 1
base="$HOME/.local/share/polka-hub"
cd "$base/hub"
set -a
. "$HOME/.config/polka-hub/hub.env"
set +a
export POLKA_DATA="$base/data"
exec "$base/venv/bin/python" -m uvicorn server:app --host "$POLKA_BIND" --port "$POLKA_PORT" --workers 1 --no-proxy-headers
