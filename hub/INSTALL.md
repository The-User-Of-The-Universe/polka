# Install Polka Hub on Linux

## System bootstrap from GitHub Releases

On Debian with systemd, run the following inside the LXC. Omit sudo when logged in as root.

```sh
curl -fL https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/bootstrap-hub.sh -o bootstrap-hub.sh
sh bootstrap-hub.sh --check
sudo sh bootstrap-hub.sh
sudo systemctl status polka-hub --no-pager
sudo grep '^POLKA_ADMIN=' /etc/polka-hub/hub.env
```

The script verifies its embedded ZIP and installs dependencies from Debian repositories. The service runs as polka-hub from /opt/polka-hub. Running the next release restarts the service and preserves /etc/polka-hub and /var/lib/polka-hub. Follow section 2 for a tunnel and sign in with the value of POLKA_ADMIN. For an existing user without sudo choose `sh bootstrap-hub.sh --user` instead. Use only one installation per port.

## Quick start from the release ZIP

Use a regular Linux account with the prerequisites below. From the computer holding the ZIP, run `scp Polka-Hub.zip user@hub:~/` and then `ssh -L 127.0.0.1:8787:127.0.0.1:8787 user@hub`. In the remote shell run `python3 ~/Polka-Hub.zip`. Keep the tunnel open. Without a systemd user session the Hub runs in the foreground. Use `--foreground` to choose this explicitly on first install.

In a second terminal, run `ssh user@hub "grep '^POLKA_ADMIN=' ~/.config/polka-hub/hub.env"` privately. Sign in at http://127.0.0.1:8787/ with the value after the equals sign. Click **Install collector**. From your downloads directory run `scp polka-collector.py user@target:~/`, then `ssh user@target "python3 ~/polka-collector.py"` using a regular SSH account on the monitored Linux host. Verify SSH identities before connecting.

Paste the final JSON line into **Add server** and check the address and port reachable from Hub, especially with NAT. Manual fields are available if no JSON is printed. Saving triggers a first sample. **Check now** requests a new sample between five-minute polls. **Refresh** reads existing results.

[Русская инструкция](INSTALL.ru.md)

For the optional news and stocks modules and remote tokens, read PLUGINS.md in the Hub release or docs/PLUGINS.md in the source tree. Keep the full interface private. Only the two token-protected routes belong on an optional public HTTPS proxy.

Polka Hub serves the start page and monitoring API on the same origin. It polls only the Linux machines you add, including VPS instances, LXC containers and virtual machines. No Proxmox account or API token is required. Bookmarks stay in each browser.

## 1. Choose a Hub installation

Use one installation method per Hub. A small unprivileged Debian 13 LXC with 1 vCPU, 512 MiB RAM and 4 GiB disk is a reasonable starting point. Keep it on a private network or VPN. Allow outbound SSH to the selected targets. Run these commands inside the guest.

Use **Polka-Hub.zip** for a prebuilt page. If using a source checkout, run `npm run build` on a development machine then run `python3 hub/packaging/build-bootstrap.py`. Use the files in `hub-release/` or the extracted `bundle/`.

### Existing account without sudo

You need Linux, Python 3.10+, OpenSSH client tools, coreutils and either Python venv with pip or uv. The installer can also reuse system Python packages if FastAPI and Uvicorn are already available. Downloading missing packages requires network access.

```sh
mkdir -p "$HOME/polka-release"
cd "$HOME/polka-release"
python3 -m zipfile -e "$HOME/Polka-Hub.zip" .
sh hub/install-user.sh
systemctl --user status polka-hub --no-pager
```

The systemd user service normally starts when you log in. Check `loginctl show-user "$(id -un)" -p Linger`. To keep the service running after logout and start it at boot, use `loginctl enable-linger` if permitted. Some hosts require an administrator to allow this.

For a foreground process instead, use these commands in the extracted release directory. Keep the terminal open. The flag skips service registration and does not stop existing services.

```sh
sh hub/install-user.sh --no-service
sh "$HOME/.local/share/polka-hub/hub/run-user.sh"
```

The application and Python environment live in `~/.local/share/polka-hub/`. The user settings file is sourced by the shell. Keep it private and use simple shell-safe values.

### Dedicated system service on Debian

Run the following as root in a new working directory. The installer creates the service account, installs Debian dependencies and runs the service as `polka-hub`.

```sh
apt-get update
apt-get install -y unzip
mkdir /root/polka-release
cd /root/polka-release
unzip /root/Polka-Hub.zip
sh hub/install.sh
systemctl status polka-hub --no-pager
```

| Item | User installation | System installation |
| --- | --- | --- |
| Settings and passwords | `~/.config/polka-hub/hub.env` | `/etc/polka-hub/hub.env` |
| Database and SSH keys | `~/.local/share/polka-hub/data/` | `/var/lib/polka-hub/` |
| Restart | `systemctl --user restart polka-hub` | `systemctl restart polka-hub` |
| Logs | `journalctl --user -u polka-hub -n 60` | `journalctl -u polka-hub -n 60` |

## 2. Connect to the Hub

The initial listener is 127.0.0.1 on port 8787. Read the generated settings file privately. Use **POLKA_ADMIN** to manage hosts and download collectors. **POLKA_VIEWER** gives read access to the names and measurements of every configured host. Sessions expire after 24 hours or when the Hub restarts.

### SSH tunnel for one computer

From a computer with SSH access to the Hub, replace the example account and host.

```sh
ssh -N -L 127.0.0.1:8787:127.0.0.1:8787 user@hub.example.org
```

Open http://127.0.0.1:8787/ while the tunnel is active.

### Private HTTPS with NPMPlus or another reverse proxy

Use a dedicated hostname. Proxy the entire site, including `/api/v1/`, to the listener over HTTP. Use a browser-trusted certificate, redirect HTTP to HTTPS, forward cookies and the X-Polka header, and disable API caching. Network logins require HTTPS.

If the proxy runs on the same machine, keep the loopback binding. Otherwise, restrict inbound TCP 8787 to the proxy before changing POLKA_BIND to the Hub’s private IP. Restart the service. Use a protected network or encrypted tunnel between machines because the upstream HTTP hop carries credentials. Keep the Hub off the public internet. The user installation also supports POLKA_PORT for an alternate unprivileged port.

## 3. Install a collector on each selected host

Choose one of the following methods. The target needs an existing SSH service with public-key authentication, an Ed25519 host key and Python 3.10+ at `/usr/bin/python3`. For a user installation, choose a non-root SSH account with permission to manage its own `~/.ssh/authorized_keys`. The installer expects a normal local home path without spaces or symlinks. No background collector service is needed.

### A. Send from the Hub over SSH

From the Hub terminal, use your regular trusted SSH login. Verify the target host fingerprint through a trusted console on first connection and exit that session before running deploy.py. The deployment tool requires a previously verified known_hosts entry. The restricted monitoring key cannot perform installation.

```sh
ssh -p 22 alex@server.example.org
python3 "$HOME/.local/share/polka-hub/hub/deploy.py" alex@server.example.org -p 22
```

For a system Hub, give the operator a copy of **only** `/var/lib/polka-hub/id_ed25519.pub` and run the following from the operator account.

```sh
python3 /opt/polka-hub/hub/deploy.py alex@server.example.org --public-key "$HOME/polka-hub.pub"
```

### B. Download from the administrator dashboard

Choose **Sign in to Hub → Install collector → ↓ polka-collector.py**. Copy the generated file to the target and review it. It contains the collector code and the Hub public key. Run it as the target SSH user.

```sh
python3 polka-collector.py
```

### C. Use Polka-Target.zip

Copy the Hub's **id_ed25519.pub** from its data directory to `~/polka-hub.pub` on the target. The private key stays on the Hub. Extract the archive in a fresh directory and run the installer.

```sh
mkdir -p "$HOME/polka-target"
cd "$HOME/polka-target"
python3 -m zipfile -e "$HOME/Polka-Target.zip" .
python3 hub/install-target-user.py "$HOME/polka-hub.pub"
```

All three methods install `~/.local/share/polka-probe/probe.py` and append a single restricted, forced-command entry to authorized_keys. Existing entries are preserved. Running the installer again with the same key updates the collector. A conflicting entry for that key stops installation.

### D. Dedicated account on a Debian or Ubuntu target

As root, extract Polka-Target.zip and run `sh hub/install-target.sh /root/polka-hub.pub` with the copied Hub public key. This creates a managed account called `polka` and installs `/usr/local/bin/polka-metrics`. Existing unrelated accounts are left untouched. Reinstalling replaces the managed account’s authorized key.

## 4. Add the server in Polka

1. Copy the target's public host key from the installer output. Confirm it using the target console or your administrator. Use the full ssh-ed25519 line from `/etc/ssh/ssh_host_ed25519_key.pub`, not a SHA256 fingerprint or the Hub key.
2. Sign in as administrator, click **Add server** and enter a name, DNS name or IP without a URL scheme, SSH username, port and target public host key. Replace the suggested username with your actual account for user installations.
3. The first poll starts automatically. Use the pencil to edit or remove a server. For daily use, sign out and sign back in with the viewer password.
4. Edit a bookmark and select its server under **Polka Hub · Monitoring**. Click the Monitoring heading to collapse the panel.

Each target is polled every 300 seconds with a 20-second timeout and up to five concurrent connections. The dashboard reads cached results every 30 seconds while visible. **Refresh** reads the cache. The authenticated endpoint is `GET /api/v1/status`. The latest successful reading is retained on failure and marked stale after ten minutes without a fresh sample.

CPU is sampled over about one second. RAM and root filesystem usage are reported in bytes, uptime in seconds. Container measurements depend on the cgroup v2 and proc data visible to the guest. Check LXCFS and resource limits if figures reflect the host. The database holds the most recent measurement per host.

## 5. Maintenance and recovery

- To move bookmarks to a new address, use **Save JSON backup** on the previous page and **Restore from JSON** on the new one. Back up any destination data first. The Hub does not synchronize bookmarks.
- For SSH errors, check the username, firewall, port, public keys and the service logs. Confirm any host key change independently before editing the pin. Keep host verification enabled.
- For invalid metrics, run `/usr/bin/python3 -I "$HOME/.local/share/polka-probe/probe.py"` as the target user, or `runuser -u polka -- /usr/local/bin/polka-metrics` for the dedicated account. Expect one line of JSON.
- To rotate a password, generate a fresh value with `python3 -c 'import secrets; print(secrets.token_urlsafe(32))'`, change the corresponding setting and restart. Use distinct values for the two roles.
- Before upgrading, stop the service and privately back up the settings and data directories. Extract the new release separately and repeat the chosen installation. Switching between system and user installations does not migrate data.
- To revoke a collector, remove the host from the dashboard and remove only the matching forced-command entry for that Hub key from the target's authorized_keys. For a dedicated account this is `/var/lib/polka-probe/.ssh/authorized_keys`. Disable the user service with `systemctl --user disable --now polka-hub`.

See [OpenSSH key restrictions](https://man.openbsd.org/sshd.8), [host verification](https://man.openbsd.org/ssh_config.5), [loginctl](https://man7.org/linux/man-pages/man1/loginctl.1.html) and [cgroup v2](https://docs.kernel.org/admin-guide/cgroup-v2.html).
