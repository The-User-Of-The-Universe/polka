"""Build the single-file Hub release installer from a clean Hub ZIP."""
import base64
import hashlib
from pathlib import Path
import sys
import zipfile


def build(archive):
    with zipfile.ZipFile(archive) as bundle:
        for member in ("hub/install.sh", "hub/polka-hub.service", "hub/install-user.sh",
                       "__main__.py", "dist/index.html"):
            if not bundle.getinfo(member).file_size:
                raise ValueError(member)
        if bundle.testzip():
            raise ValueError("Invalid Hub ZIP")
    data = archive.read_bytes()
    template = Path(__file__).with_name("bootstrap-hub.sh.in").read_text(encoding="utf-8")
    script = template.replace("@SHA256@", hashlib.sha256(data).hexdigest()).replace(
        "@PAYLOAD@", base64.encodebytes(data).decode("ascii").rstrip())
    output = archive.with_name("bootstrap-hub.sh")
    output.write_bytes(script.encode("utf-8"))
    print(output)


if __name__ == "__main__":
    build(Path(sys.argv[1]))
