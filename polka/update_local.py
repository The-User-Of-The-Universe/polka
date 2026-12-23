"""Update the unpacked development extension without publishing local OAuth settings."""
from pathlib import Path
from zipfile import ZipFile
import json
import os
import tempfile

from calendar_client import configure


def merge_manifest(current, previous, incoming):
    if incoming.get("oauth2") or "identity" in incoming.get("permissions", []):
        raise ValueError("Expected a public build without local OAuth settings")
    expected = dict(previous, permissions=list(previous["permissions"]))
    client = current.get("oauth2", {}).get("client_id")
    if client:
        configure(expected, client)
    if current != expected:
        raise ValueError("Unexpected local manifest changes. Update stopped.")
    merged = dict(incoming, permissions=list(incoming["permissions"]))
    if client:
        configure(merged, client)
    return merged


def replace(path, data):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as stream:
        stream.write(data)
    os.replace(stream.name, path)


def install(target, baseline, release):
    if not target.is_dir() or target.resolve() != target.absolute() or baseline.is_symlink():
        raise ValueError("Unexpected local extension path")
    manifest = target / "manifest.json"
    with ZipFile(baseline) as old, ZipFile(release) as new:
        if new.testzip() or len(set(new.namelist())) != len(new.namelist()):
            raise ValueError("Invalid release archive")
        for name in set(old.namelist()) | set(new.namelist()):
            file = target / name
            if not file.resolve().is_relative_to(target) or file.resolve()!=file.absolute() or ":" in name or "\\" in name or ".." in name.split("/"):
                raise ValueError("Unexpected archive path")
            if name!="manifest.json" and file.exists() and (name not in old.namelist() or file.read_bytes()!=old.read(name)):
                raise ValueError("Unexpected local change in "+name)
        original = manifest.read_bytes()
        current = json.loads(original)
        merged = merge_manifest(current, json.loads(old.read("manifest.json")), json.loads(new.read("manifest.json")))
        if merged.get("name")!="Polka" or merged.get("chrome_url_overrides",{}).get("newtab")!="newtab/index.html":
            raise ValueError("Expected Polka")
        client = current.get("oauth2",{}).get("client_id")
        updated = 0
        for name in new.namelist():
            if client and client.encode() in new.read(name):
                raise ValueError("Local client ID found in public package")
        for name in new.namelist():
            if name=="manifest.json":
                continue
            file = target / name
            data = new.read(name)
            if not file.exists() or file.read_bytes()!=data:
                file.parent.mkdir(parents=True,exist_ok=True)
                replace(file,data)
                updated += 1
            if file.read_bytes()!=data:
                raise IOError(name)
        if manifest.read_bytes()!=original:
            raise ValueError("Manifest changed during update")
        if current!=merged:
            replace(manifest,(json.dumps(merged,indent=2)+"\n").encode())
        if json.loads(manifest.read_bytes())!=merged:
            raise IOError("Manifest verification failed")
        print("Verified",len(new.namelist()),"files. Updated",updated,"assets. Local OAuth preserved:",bool(client))
    replace(baseline,release.read_bytes())


if __name__=="__main__":
    root=Path(__file__).resolve().parent.parent
    install(root.parent/"Polka-Local"/"extension",root/"build/polka-local-json.zip",root/"release/polka.zip")
