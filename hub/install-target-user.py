#!/usr/bin/env python3
"""Install a single-purpose Polka probe in the current Linux account."""
import base64
import json
import socket
import os
import re
import stat
import subprocess
import sys
import tempfile
from pathlib import Path

BUNDLE = None


def public_key(text):
    fields = text.strip().split()
    if len(fields) < 2 or fields[0] != "ssh-ed25519":
        raise ValueError("Expected the Hub's Ed25519 public key")
    blob = base64.b64decode(fields[1], validate=True)
    if len(blob) != 51 or not blob.startswith(b"\0\0\0\x0bssh-ed25519\0\0\0 "):
        raise ValueError("Invalid Ed25519 public key")
    return "ssh-ed25519 " + base64.b64encode(blob).decode("ascii")


def addition(previous, key, probe):
    entry = ('restrict,command="/usr/bin/python3 -I ' + str(probe) + '" ' +
             key + ' polka-hub').encode()
    blob = key.split()[1].encode()
    matches = [line for line in previous.splitlines()
               if not line.lstrip().startswith(b"#") and blob in line.split()]
    if matches == [entry]:
        return b""
    if matches:
        raise ValueError("Key already present with different options; no SSH changes made")
    sep = b"\n" if previous and not previous.endswith(b"\n") else b""
    return sep + entry + b"\n"


def authorize(home, uid, key, probe):
    import fcntl
    ssh = home / ".ssh"
    ssh.mkdir(mode=0o700, exist_ok=True)
    for path in (home, ssh):
        st = path.lstat()
        if not stat.S_ISDIR(st.st_mode) or st.st_uid != uid or st.st_mode & 0o022:
            raise ValueError(f"Check ownership and permissions of {path}")
    auth = ssh / "authorized_keys"
    if auth.is_symlink() or (auth.exists() and not auth.is_file()):
        raise ValueError("Expected a regular authorized_keys file")
    fd = os.open(auth, os.O_CREAT | os.O_APPEND | os.O_RDWR | os.O_NOFOLLOW, 0o600)
    with os.fdopen(fd, "a+b") as stream:
        fcntl.flock(fd, fcntl.LOCK_EX)
        info = os.fstat(fd)
        if info.st_uid != uid or info.st_nlink != 1 or info.st_mode & 0o022:
            raise ValueError("Check ownership and permissions of authorized_keys")
        stream.seek(0)
        extra = addition(stream.read(), key, probe)
        if extra:
            stream.write(extra)
            stream.flush()
            os.fsync(fd)


def install(home, uid, key, source):
    if uid == 0:
        raise ValueError("Run as the existing non-root SSH user")
    if not re.fullmatch(r"/[a-zA-Z0-9._/-]+", str(home)):
        raise ValueError("Unsupported home path")
    key = public_key(key)
    folder = home
    for component in (".local", "share", "polka-probe"):
        folder = folder / component
        folder.mkdir(mode=0o700, exist_ok=True)
        info = folder.lstat()
        if not stat.S_ISDIR(info.st_mode) or info.st_uid != uid or info.st_mode & 0o022:
            raise ValueError(f"Check ownership and permissions of {folder}")
    probe = folder / "probe.py"
    if probe.is_symlink() or (probe.exists() and not probe.read_bytes().startswith(
            b"# Managed by Polka Hub\n")):
        raise ValueError("Refusing to overwrite an unmanaged probe")
    with tempfile.NamedTemporaryFile(dir=folder, delete=False) as tmp:
        tmp.write(b"# Managed by Polka Hub\n" + source)
    staged = Path(tmp.name)
    try:
        result = subprocess.check_output(["/usr/bin/python3", "-I", str(staged)], timeout=10)
        authorize(home, uid, key, probe)
        os.replace(staged, probe)
    finally:
        staged.unlink(missing_ok=True)
    print(result.decode().strip())
    print("Installed", probe)
    try:
        pin = public_key(Path("/etc/ssh/ssh_host_ed25519_key.pub").read_text())
        print("Host public key:", pin)
        return pin
    except OSError:
        print("Obtain the host Ed25519 public key from the server administrator.")


def main():
    import pwd
    uid = os.getuid()
    if BUNDLE is None:
        if len(sys.argv) != 2:
            raise ValueError("Usage: python3 install-target-user.py /path/to/hub.pub")
        key = Path(sys.argv[1]).read_text()
        source = Path(__file__).with_name("probe.py").read_bytes()
    else:
        key, source = BUNDLE
    user = pwd.getpwuid(uid)
    pin = install(Path(user.pw_dir), uid, key, source)
    print("SSH user:", user.pw_name)
    if pin:
        parts = os.getenv("SSH_CONNECTION", "").split()
        host, port = parts[2:] if len(parts) == 4 else (socket.gethostname(), "22")
        print("Paste into Polka Hub > Add server. Verify the address and port:")
        print(json.dumps(dict(name=socket.gethostname(), host=host, port=int(port),
                              user=user.pw_name, pin=pin)))


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, subprocess.SubprocessError) as exc:
        sys.exit(str(exc))
