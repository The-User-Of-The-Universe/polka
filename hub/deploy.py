#!/usr/bin/env python3
"""Build a public installer or deliver it using the operator's own SSH login."""
import argparse
import base64
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent


COLLECTOR = HERE / "collector" if (HERE / "collector").is_dir() else HERE


def installer(public_file):
    # Never include comments or arbitrary file contents in the download.
    fields = public_file.read_text().strip().split()
    if len(fields) < 2 or fields[0] != "ssh-ed25519":
        raise ValueError("Expected the Hub public key")
    raw = base64.b64decode(fields[1], validate=True)
    if len(raw) != 51 or not raw.startswith(b"\0\0\0\x0bssh-ed25519\0\0\0 "):
        raise ValueError("Invalid Hub key")
    key = "ssh-ed25519 " + base64.b64encode(raw).decode("ascii")
    source = (COLLECTOR / "install-target-user.py").read_bytes()
    if source.count(b"BUNDLE = None") != 1:
        raise ValueError("Invalid installer template")
    payload = repr((key, (COLLECTOR / "probe.py").read_bytes())).encode("ascii")
    return source.replace(b"BUNDLE = None", b"BUNDLE = " + payload)


def main():
    default_key = HERE.parent / "data/id_ed25519.pub"
    if HERE == Path("/opt/polka-hub/hub"):
        default_key = Path("/var/lib/polka-hub/id_ed25519.pub")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("target", help="existing non-root user@host")
    parser.add_argument("-p", "--port", default=22, type=int)
    parser.add_argument("--public-key", type=Path, default=default_key)
    parser.add_argument("--strict", action="store_true",
                        help="Require a known host key, even in an interactive terminal")
    args = parser.parse_args()
    user, _, host = args.target.partition("@")
    if (not re.fullmatch(r"[A-Za-z0-9_][A-Za-z0-9._-]{0,63}", user) or user == "root"
            or not re.fullmatch(r"[A-Za-z0-9:][A-Za-z0-9.:-]*", host)
            or not 1 <= args.port <= 65535):
        parser.error("Use user@host and a valid SSH port")
    try:
        payload = installer(args.public_key)
    except (OSError, ValueError) as exc:
        parser.error(str(exc))
    # SSH asks on /dev/tty, leaving stdin available for the collector script.
    interactive = not args.strict and sys.stdin.isatty()
    if interactive:
        print("For a new host, compare the SHA256 fingerprint with this command on its trusted console:",
              "ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub", sep="\n", file=sys.stderr)
    policy = "ask" if interactive else "yes"
    cmd = ["ssh", "-T", "-o", "StrictHostKeyChecking=" + policy,
           "-o", "HostKeyAlgorithms=ssh-ed25519", "-o", "FingerprintHash=sha256",
           "-o", "ForwardAgent=no",
           "-o", "ClearAllForwardings=yes", "-p", str(args.port), "-l", user, host,
           "/usr/bin/python3 -I -"]
    raise SystemExit(subprocess.run(cmd, input=payload).returncode)


if __name__ == "__main__":
    main()
