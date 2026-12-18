#!/bin/sh
set -eu
umask 077
cd "$(dirname "$0")"
test "$(id -u)" != 0 || { echo "Run as an ordinary Linux user"; exit 1; }
case "${1:-}" in
  ""|--no-service) ;;
  *) echo "Usage: sh install-user.sh [--no-service]"; exit 1 ;;
esac
test -s ../dist/index.html || { echo "Download bootstrap-hub.sh again"; exit 1; }
for cmd in python3 ssh ssh-keygen; do
  command -v "$cmd" >/dev/null || { echo "Missing $cmd"; exit 1; }
done
python3 -c 'import sys; sys.exit(sys.version_info < (3, 10))' || { echo "Python 3.10+ required"; exit 1; }
base="$HOME/.local/share/polka-hub"
conf="$HOME/.config/polka-hub"
units="$HOME/.config/systemd/user"
mkdir -p "$base/data" "$base/hub" "$base/dist" "$conf"
chmod 700 "$base" "$base/data" "$conf"
if ! test -x "$base/venv/bin/python"; then
  if python3 -I -c "import sys,uvicorn,fastapi; assert sys.prefix == sys.base_prefix" 2>/dev/null; then
    python3 -m venv --without-pip --system-site-packages "$base/venv"
  elif command -v uv >/dev/null 2>&1; then
    uv venv --python "$(command -v python3)" "$base/venv"
  else
    python3 -m venv "$base/venv" || {
      echo "Python venv unavailable. Supply a Python with venv and pip on PATH."
      exit 1
    }
  fi
fi
py="$base/venv/bin/python"
if ! "$py" -c "import fastapi, uvicorn" 2>/dev/null; then
  if "$py" -m pip --version >/dev/null 2>&1; then
    "$py" -m pip install 'fastapi>=0.100,<1' 'uvicorn>=0.23,<1'
  elif command -v uv >/dev/null 2>&1; then
    uv pip install --python "$py" 'fastapi>=0.100,<1' 'uvicorn>=0.23,<1'
  else
    echo "Provide Python with pip or install uv in your home directory."
    exit 1
  fi
fi
install -m 600 server.py feeds.py hub.css hub.js deploy.py install-target-user.py probe.py run-user.sh "$base/hub/"
install -m 600 ../dist/index.html "$base/dist/"
mkdir -p "$base/dist/covers"
install -m 600 ../dist/covers/*.webp "$base/dist/covers/"
if [ ! -e "$conf/hub.env" ]; then
  "$py" - "$conf/hub.env" <<'PY'
import secrets, sys
with open(sys.argv[1], "x") as f:
    print("POLKA_BIND=127.0.0.1", file=f)
    print("POLKA_PORT=8787", file=f)
    for role in ("ADMIN","VIEWER"):
        print("POLKA_" + role + "=" + secrets.token_urlsafe(32), file=f)
PY
fi
chmod 600 "$conf/hub.env"
key="$base/data/id_ed25519"
if [ ! -e "$key" ]; then
  ssh-keygen -q -t ed25519 -N '' -C polka-hub -f "$key"
fi
chmod 600 "$key"
ssh-keygen -y -f "$key" > "$key.pub.new"
mv "$key.pub.new" "$key.pub"
echo "Settings and credentials: $conf/hub.env"
echo "Hub public key:"
cat "$key.pub"
if test "${1:-}" = "--no-service"; then
  echo "Start with sh \"$base/hub/run-user.sh\""
  exit 0
fi
mkdir -p "$units"
install -m 600 polka-hub-user.service "$units/polka-hub.service"
if ! systemctl --user show-environment >/dev/null 2>&1; then
  echo "No user systemd session. Foreground command: sh \"$base/hub/run-user.sh\""
  exit 42
fi
if systemctl --user daemon-reload && systemctl --user enable polka-hub.service &&
   systemctl --user restart polka-hub.service; then
  echo "Check: systemctl --user status polka-hub"
else
  echo "Service failed. Check journalctl --user -u polka-hub -n 30"
  exit 1
fi
