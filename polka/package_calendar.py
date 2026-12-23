"""Attach a production Chrome Extension OAuth client to a separate unsigned ZIP."""
import base64
import hashlib
import json
import re
import sys
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

from calendar_client import configure


def package(source, destination, config, store=False):
    item = (config / "extension-id.txt").read_text(encoding="utf-8-sig").strip()
    client = (config / "client-id.txt").read_text(encoding="utf-8-sig").strip()
    key = (config / "public-key.txt").read_text(encoding="utf-8-sig").strip()
    if not re.fullmatch("[a-p]{32}", item) or "PRIVATE" in key:
        raise ValueError("Use the Chrome Web Store item ID and View public key only")
    key = "".join(key.removeprefix("-----BEGIN PUBLIC KEY-----").removesuffix("-----END PUBLIC KEY-----").split())
    data = base64.b64decode(key, validate=True)
    expected = hashlib.sha256(data).hexdigest()[:32].translate(str.maketrans("0123456789abcdef", "abcdefghijklmnop"))
    if item != expected:
        raise ValueError("Public key does not match the Chrome Web Store item ID")
    if source.resolve()==destination.resolve():
        raise ValueError("Keep the input ZIP separate")
    with ZipFile(source) as src:
        manifest=json.loads(src.read("manifest.json"))
        if manifest.get("chrome_url_overrides",{}).get("newtab")!="newtab/index.html" or manifest.get("manifest_version")!=3:
            raise ValueError("Expected a Polka Chrome build")
        if "oauth2" in manifest or "key" in manifest or "identity" in manifest["permissions"]:
            raise ValueError("Build from a clean package without local login settings")
        if b"gcConnectGoogle" not in src.read("newtab/app.js"):
            raise ValueError("Rebuild Polka with the shared Calendar UI first")
        configure(manifest,client)
        if not store:
            manifest["key"]=key
        with ZipFile(destination,"w",ZIP_DEFLATED) as out:
            for name in src.namelist():
                out.writestr(name, json.dumps(manifest,indent=2) if name=="manifest.json" else src.read(name))


if __name__=="__main__":
    root=Path(__file__).resolve().parent.parent
    config=root/"build"/"calendar-production"
    store=len(sys.argv)==3 and sys.argv[1]=="--store"
    if len(sys.argv)!=1 and not store:
        sys.exit("Usage: python polka/package_calendar.py [--store path/to/clean-polka-chrome.zip]")
    source=Path(sys.argv[2]) if store else root/"release"/"polka.zip"
    destination=root/"release"/("polka-chrome-calendar.zip" if store else "polka-github-calendar.zip")
    for name in ("extension-id.txt","public-key.txt","client-id.txt"):
        if not (config/name).is_file():
            sys.exit(f"Missing {config/name}. Follow docs/CALENDAR-OAUTH.ru.md")
    package(source,destination,config,store)
    print("Built",destination.name)
