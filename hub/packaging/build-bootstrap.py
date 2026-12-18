"""Build the single-file Hub release installer from a clean Hub ZIP."""
import base64
import hashlib
from pathlib import Path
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


def package():
    root = Path(__file__).resolve().parents[2]
    hub = root / "hub"
    page = root / "dist/index.html"
    if 'id="snapshot" type="application/json">{"id":"clean-1"}</script>' not in page.read_text(encoding="utf8"):
        raise ValueError("Build the clean dashboard first")
    release = root / "hub-release"
    release.mkdir(exist_ok=True)
    archive = release / "Polka-Hub.zip"
    files = {
        "": "INSTALL.md INSTALL.ru.md server.py feeds.py deploy.py",
        "collector": "probe.py install-target.sh install-target-user.py",
        "systemd": "polka-hub.service polka-hub-user.service",
        "static": "hub.js hub.css",
        "install": "install.sh install-user.sh run-user.sh",
    }
    with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as bundle:
        bundle.write(page, "dist/index.html")
        bundle.write(hub / "packaging/__main__.py", "__main__.py")
        bundle.write(root / "docs/PLUGINS.md", "PLUGINS.md")
        for name in "reading-list milestones politics financial-news stocks-hub stocks-offline".split():
            bundle.write(root / "polka/examples" / (name + ".json"), "examples/" + name + ".json")
        for folder, names in files.items():
            for name in names.split():
                bundle.write(hub / folder / name, "hub/" + name)
    build(archive)
    with zipfile.ZipFile(archive) as bundle:
        bundle.extractall(root / "bundle")


if __name__ == "__main__":
    package()
