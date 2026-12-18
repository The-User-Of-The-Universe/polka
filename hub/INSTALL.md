# Polka Hub on Debian LXC

[Русский](INSTALL.ru.md) · [Download bootstrap-hub.sh](https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/bootstrap-hub.sh)

The optional Hub polls selected Linux hosts over SSH every five minutes. No Proxmox credentials are needed.

## 1. Install the Hub

This command always downloads the latest release. If the download fails, the installer will not run.

On the Hub machine, use an unprivileged Debian 13 LXC with systemd, 1 vCPU, 512 MiB RAM, access to Debian packages and SSH connectivity to the hosts you want to monitor.

```sh
curl -fsSL https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/bootstrap-hub.sh -o bootstrap-hub.sh && sudo sh bootstrap-hub.sh
```

Omit sudo when logged in as root. The script verifies its embedded payload, installs dependencies and starts a systemd service as polka-hub. To check the payload without installing, run `sh bootstrap-hub.sh --check`.

**Without sudo**, omit sudo from the command. The script selects --user and installs Hub in ~/.local/share/polka-hub. Use a regular Linux account with Python 3.10+, the venv module, coreutils and the OpenSSH client including ssh-keygen. If pip and uv are missing, the installer downloads a pinned pip wheel from PyPI over HTTPS, verifies SHA-256 and installs it only in the Hub environment. After an ensurepip failure, repeat the download and installation without sudo. Keep the existing environment. Without a user systemd session the Hub stays in the terminal. Choose `sh bootstrap-hub.sh --foreground` to request this explicitly. Keep that terminal open. To keep a user service running after logout, check `loginctl show-user "$(id -un)" -p Linger` and use `loginctl enable-linger` if needed and permitted.

## 2. Sign in

On the Hub, read the password for your installation. Copy the value after the equals sign.

| Installation | Administrator password |
| --- | --- |
| System | `sudo grep '^POLKA_ADMIN=' /etc/polka-hub/hub.env` |
| User | `grep '^POLKA_ADMIN=' ~/.config/polka-hub/hub.env` |

On your computer, open an SSH tunnel with your Hub login and address.

```sh
ssh -N -L 127.0.0.1:8787:127.0.0.1:8787 user@hub
```

Keep the tunnel open. Visit http://127.0.0.1:8787/ and choose **Sign in to Hub**. For read-only access use POLKA_VIEWER from the same file.

In Polka settings a green check next to Polka Hub means the connection is active, even with no servers. Hover over a red cross for connection error details. A grey circle means disconnected and yellow indicates a pending connection. Individual server errors appear on the server cards.

## 3. Connect a host

The target needs SSH public-key authentication, an Ed25519 host key and Python 3.10+ at /usr/bin/python3. Use a regular account that can update its own ~/.ssh/authorized_keys. Verify the host fingerprint through a trusted console.

1. In the administrator dashboard, click **Install collector** and download `polka-collector.py`. It includes your Hub's public key.
2. In your computer's downloads folder, replace user@target with the target account and address and run these commands.

```sh
scp polka-collector.py user@target:~/
ssh user@target "python3 ~/polka-collector.py"
```

3. Paste the final JSON line into the first field of **Add server**. Check the address and port as seen from the Hub. If JSON is unavailable, fill in the fields manually using the target's `/etc/ssh/ssh_host_ed25519_key.pub`.
4. Save to trigger the first poll. **Check now** requests a fresh sample. **Refresh** reads cached results. To show metrics beside a bookmark, select its server in the link editor.

### Other collector options

- **From the Hub terminal**. Run `python3 ~/.local/share/polka-hub/hub/deploy.py user@target -p 22`. On first contact, compare the SSH fingerprint with `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` on the trusted server console. Type yes only if they match. Paste the final JSON into Add server. No separate login is needed. Changed keys are rejected. Non-interactive runs and --strict require an existing trusted host key. For a system Hub, copy only `/var/lib/polka-hub/id_ed25519.pub` to the operator's `~/polka-hub.pub` and run `python3 /opt/polka-hub/hub/deploy.py user@target --public-key ~/polka-hub.pub`.
- **Dedicated polka account**. Transfer bootstrap-hub.sh and only the public key id_ed25519.pub from the Hub data directory to the Debian target. Save the key as polka-hub.pub. On the target run `sudo sh bootstrap-hub.sh --collector ./polka-hub.pub`. Use the username polka and the printed host key in the dashboard. This replaces the previous Hub's access for the dedicated account.

## 4. Updates and troubleshooting

| | System | User |
| --- | --- | --- |
| Application | /opt/polka-hub | ~/.local/share/polka-hub |
| Settings | /etc/polka-hub/hub.env | ~/.config/polka-hub/hub.env |
| Data and keys | /var/lib/polka-hub | ~/.local/share/polka-hub/data |
| Service | `sudo systemctl status polka-hub` | `systemctl --user status polka-hub` |
| Logs | `sudo journalctl -u polka-hub -n 50` | `journalctl --user -u polka-hub -n 50` |

To upgrade, replace status with stop in the service command or press Ctrl+C in the foreground terminal. Back up settings and data privately. Repeat step 1 with the new script, same mode and same account. The installer preserves settings, keys and the database. Switching modes does not migrate data. Bookmarks stay in the browser. Export JSON before changing address.

- For SSH errors check connectivity from Hub, address, port and user. Independently verify a changed host key before updating it.
- On the target run `/usr/bin/python3 -I ~/.local/share/polka-probe/probe.py` or `sudo -u polka /usr/local/bin/polka-metrics` for the dedicated account. Expect one JSON line.
- To revoke access remove the host in the dashboard and only the matching Hub key entry in the target's authorized_keys. Keep the private id_ed25519 on the Hub.
- For a private HTTPS proxy, forward cookies and X-Polka and disable API caching. If the proxy is on another host, restrict port 8787 to the proxy, set POLKA_BIND to the Hub's private IP and restart. Protect the upstream connection. Keep the dashboard private. For remote reading see [tokens and allowed routes](https://github.com/The-User-Of-The-Universe/polka/blob/main/docs/PLUGINS.md).
