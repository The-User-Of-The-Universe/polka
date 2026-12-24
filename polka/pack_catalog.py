"""Run python polka/pack_catalog.py build/pages/packs/v1 after adding ZIPs.
Each new pack.json needs a permanent two-letter uppercase code and name.en.
Publish catalog.json, SHA256SUMS.txt and the ZIPs together on gh-pages.
"""
import base64
import hashlib
import json
from pathlib import Path
import re
import sys
from zipfile import ZipFile, ZIP_STORED


def build(folder):
    codes = dict(venice="VE", moscow="MS", petersburg="SP", barnaul="BA",
                 geometry="GE", russia="RU", japan="JP")
    entries = {}
    for path in sorted(folder.glob("*.zip")):
        slug = path.stem
        if not re.fullmatch("[a-z0-9][a-z0-9-]{0,47}", slug) or path.stat().st_size > 32*1024**2:
            raise ValueError(path)
        with ZipFile(path) as archive:
            meta = json.loads(archive.read("pack.json"))
            code = codes.get(slug, meta.get("code",""))
            if code in ("CH","CA") or code in entries or not re.fullmatch("[A-Z]{2}",code):
                raise ValueError(f"Invalid or duplicate code for {slug}")
            if meta["id"] != slug or not meta["name"]["en"] or len(meta["covers"]) != 20:
                raise ValueError(slug)
            expected = [f"{part}/{slug}-{i:02}.webp" for i in range(1,21)
                        for part in ("covers","previews")]
            if archive.namelist() != expected + ["pack.json"]:
                raise ValueError(f"Unexpected ZIP order in {slug}")
            for name in expected:
                item = archive.getinfo(name)
                if item.compress_type != ZIP_STORED or item.flag_bits & 9 or archive.read(name)[8:12] != b"WEBP":
                    raise ValueError(name)
            sample = base64.b64encode(archive.read(expected[1])).decode()
            if len(sample)>65536:
                raise ValueError("Thumbnail too large")
        entries[code] = dict(slug=slug, name=meta["name"], sample=sample,
                             sha=hashlib.sha256(path.read_bytes()).hexdigest(), bytes=path.stat().st_size)
    data = json.dumps(dict(version=1,packs=entries), ensure_ascii=False, indent=2)
    if len(data.encode()) > 2*1024**2 or len(entries)>100 or not entries:
        raise ValueError("Invalid catalog size")
    (folder/"catalog.json").write_text(data,encoding="utf8",newline="\n")
    (folder/"SHA256SUMS.txt").write_text("".join(
        item["sha"]+"  "+item["slug"]+".zip\n" for item in entries.values()), encoding="utf8",newline="\n")


if __name__ == "__main__":
    build(Path(sys.argv[1]))
