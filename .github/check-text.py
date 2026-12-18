"""Reject U+2014 in tracked text or packaged release files."""
from pathlib import Path
import re
import subprocess
import sys
from zipfile import ZipFile

pattern = re.compile(chr(0x2014) + r"|&(?:mdash|#8212|#x2014);|\\u[2]014", re.I)


def check(name, data):
    if b"\0" in data:
        return
    for number, line in enumerate(data.decode("utf-8").splitlines(), 1):
        if pattern.search(line):
            sys.exit(f"{name}:{number} Replace U+2014 with a hyphen (-)")


if len(sys.argv) == 1:
    for name in subprocess.check_output(["git", "ls-files", "-z"]).decode().split("\0"):
        if name:
            check(name, Path(name).read_bytes())
else:
    for path in Path(sys.argv[1]).rglob("*"):
        if path.suffix == ".zip":
            with ZipFile(path) as archive:
                for member in archive.namelist():
                    check(f"{path}/{member}", archive.read(member))
        elif path.is_file():
            check(path, path.read_bytes())
