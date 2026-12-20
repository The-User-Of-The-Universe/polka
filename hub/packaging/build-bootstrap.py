"""Build the single-file Hub release installer from a clean Hub ZIP."""
import base64
import hashlib
from pathlib import Path
from io import BytesIO
import zipfile
import json


def build(data, output):
    with zipfile.ZipFile(BytesIO(data)) as bundle:
        for member in ("hub/install.sh", "hub/polka-hub.service", "hub/install-user.sh",
                       "dist/index.html", "dist/css/style.css", "dist/js/polka.js",
                       "dist/icons/32.png", "dist/previews/office.webp"):
            if not bundle.getinfo(member).file_size:
                raise ValueError(member)
        if bundle.testzip():
            raise ValueError("Invalid Hub ZIP")
    template = Path(__file__).with_name("bootstrap-hub.sh.in").read_text(encoding="utf-8")
    script = template.replace("@SHA256@", hashlib.sha256(data).hexdigest()).replace(
        "@PAYLOAD@", base64.encodebytes(data).decode("ascii").rstrip())
    output.write_bytes(script.encode("utf-8"))
    print(output)


def package():
    root = Path(__file__).resolve().parents[2]
    hub = root / "hub"
    page = root / "dist/index.html"
    if 'id="snapshot" type="application/json">{"id":"clean-1"}</script>' not in page.read_text(encoding="utf8"):
        raise ValueError("Build the clean dashboard first")
    release = root / "hub-release"
    release.mkdir(exist_ok=True)
    archive = BytesIO()
    files = {
        "": "INSTALL.md INSTALL.ru.md server.py feeds.py deploy.py",
        "collector": "probe.py install-target.sh install-target-user.py",
        "systemd": "polka-hub.service polka-hub-user.service",
        "static": "hub.js hub.css",
        "install": "install.sh install-user.sh run-user.sh",
    }
    with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as bundle:
        for file in ("index.html", "css/style.css", "js/polka.js", "icons/32.png"):
            bundle.write(root / "dist" / file, "dist/" + file)
        messages = json.loads((root / "polka/locales/translations.json").read_text(encoding="utf8"))
        for key in messages:
            if key.startswith("art_"):
                name = key[4:] + ".webp"
                for directory in ("covers", "previews"):
                    bundle.write(root / "dist" / directory / name, f"dist/{directory}/{name}")
        for folder, names in files.items():
            for name in names.split():
                bundle.write(hub / folder / name, "hub/" + name)
    build(archive.getvalue(), release / "bootstrap-hub.sh")


if __name__ == "__main__":
    package()
