#!/bin/sh
set -eu
cd "$(dirname "$0")"
test "$(id -u)" = 0 || { echo "Run as root"; exit 1; }
test -d /run/systemd/system || { echo "System installation requires systemd"; exit 1; }
test -s ../dist/index.html || { echo "Missing dist/index.html. Download bootstrap-hub.sh again."; exit 1; }
apt-get update
apt-get install -y python3-fastapi python3-uvicorn openssh-client
if ! id polka-hub >/dev/null 2>&1; then
  useradd --system --user-group --home-dir /var/lib/polka-hub --shell /usr/sbin/nologin polka-hub
fi
install -d -m 0755 /opt/polka-hub /opt/polka-hub/hub /opt/polka-hub/dist
install -m 0644 server.py feeds.py hub.css hub.js deploy.py install-target-user.py probe.py /opt/polka-hub/hub/
install -m 0644 ../dist/index.html /opt/polka-hub/dist/
for dir in css js icons covers previews; do
  install -d -m 0755 "/opt/polka-hub/dist/$dir"
done
for asset in css/style.css js/polka.js icons/32.png; do
  install -m 0644 "../dist/$asset" "/opt/polka-hub/dist/$asset"
done
for dir in covers previews; do
  install -m 0644 "../dist/$dir/"*.webp "/opt/polka-hub/dist/$dir/"
done
install -m 0644 polka-hub.service /etc/systemd/system/
if [ -f INSTALL.md ] && [ -f INSTALL.ru.md ]; then
  install -m 0644 INSTALL.md INSTALL.ru.md /opt/polka-hub/hub/
fi
install -d -m 0700 /etc/polka-hub
install -d -m 0700 -o polka-hub -g polka-hub /var/lib/polka-hub
umask 077
if [ ! -e /etc/polka-hub/hub.env ]; then
  python3 - <<'PY'
import secrets
with open("/etc/polka-hub/hub.env", "x") as f:
    print("POLKA_BIND=127.0.0.1", file=f)
    for role in ("ADMIN","VIEWER"):
        print("POLKA_" + role + "=" + secrets.token_urlsafe(32), file=f)
PY
fi
key=/var/lib/polka-hub/id_ed25519
if [ ! -e "$key" ]; then
  runuser -u polka-hub -- ssh-keygen -q -t ed25519 -N '' -C polka-hub -f "$key"
fi
systemctl daemon-reload
systemctl enable polka-hub
systemctl restart polka-hub
sleep 2
systemctl is-active --quiet polka-hub || {
  echo "Hub failed to start. Check journalctl -u polka-hub -n 50" >&2
  exit 1
}
echo "Installed: /opt/polka-hub (service account: polka-hub)"
echo "Data: /var/lib/polka-hub"
echo "Default URL via SSH tunnel: http://127.0.0.1:8787/"
echo "Credentials: /etc/polka-hub/hub.env"
echo "Hub public key for targets:"
cat "$key.pub"
