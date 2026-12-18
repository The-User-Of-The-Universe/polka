#!/bin/sh
set -eu
test "$(id -u)" = 0 || { echo "Run as root"; exit 1; }
test "$#" = 1 || { echo "Pass the path to the HUB PUBLIC key"; exit 1; }
pub=$(realpath "$1")
cd "$(dirname "$0")"
test -s probe.py
test -s /etc/ssh/ssh_host_ed25519_key.pub
key=$(awk 'NR==1 && $1=="ssh-ed25519" && $2 ~ /^[a-zA-Z0-9+\/=]+$/ { print $1, $2 }' "$pub")
test -n "$key" || { echo "Expected ssh-ed25519 public key"; exit 1; }
printf '%s\n' "$key" | ssh-keygen -lf - >/dev/null
home=/var/lib/polka-probe
if id polka >/dev/null 2>&1; then
  test "$(getent passwd polka | cut -d: -f6)" = "$home" && test -f "$home/.polka-managed" ||
    { echo "Existing polka account is not managed by this installer"; exit 1; }
else
  test ! -e "$home" || { echo "Home already exists"; exit 1; }
  useradd --system --user-group --home-dir "$home" --no-create-home --shell /bin/sh polka
fi
install -d -m 0755 "$home" "$home/.ssh"
touch "$home/.polka-managed"
install -m 0755 probe.py /usr/local/bin/polka-metrics
auth="$home/.ssh/authorized_keys"
printf 'restrict,command="/usr/local/bin/polka-metrics" %s\n' "$key" > "$auth.new"
chmod 0644 "$auth.new"
mv "$auth.new" "$auth"
runuser -u polka -- /usr/local/bin/polka-metrics
echo "Host public key for the Hub form:"
cat /etc/ssh/ssh_host_ed25519_key.pub
