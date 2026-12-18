"""Assemble the user download from the standalone page and listed covers."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import re
import json

source = Path(__file__).resolve().parent
root = source.parent
page = (root / 'dist/polka.html').read_bytes()
if b'id="snapshot" type="application/json">{"id":"clean-1"}</script>' not in page or b'const demos = [];' not in page:
    raise ValueError("Build the empty start page first")
gallery = (source / 'polka-covers.html').read_text(encoding='utf-8')
covers = sorted(set(re.findall(r'src="covers/([a-z0-9-]+\.webp)"', gallery)))
if len(covers) != 13:
    raise ValueError("Expected 13 gallery covers")
# MV3 extension pages load only packaged scripts. Keep the standalone HTML intact.
scripts = []
def externalize(match):
    scripts.append(match.group(1))
    return '<script src="app.js"></script>' if len(scripts) == 1 else ''

tab = re.sub(r'<script>(.*?)</script>', externalize, page.decode("utf-8"), flags=re.S)
tab = tab.replace("script-src 'unsafe-inline'", "script-src 'self'").replace("connect-src https:", "connect-src 'self' https:")
manifest = {
    "manifest_version": 3,
    "name": "Polka",
    "version": json.loads((root / "package.json").read_text(encoding="utf8"))["version"],
    "description": "Open Polka in new tabs with optional search suggestions.",
    "chrome_url_overrides": {"newtab": "newtab/index.html"},
    "optional_permissions": ["bookmarks"],
    "optional_host_permissions": [
        "https://suggestqueries.google.com/*",
        "https://api.bing.com/*",
        "https://suggest.yandex.ru/*",
    ],
}
output = root / 'release'
output.mkdir(exist_ok=True)
with ZipFile(output / 'polka.zip', 'w', ZIP_DEFLATED) as archive:
    archive.writestr('polka.html', page)
    archive.writestr("manifest.json", json.dumps(manifest, indent=2))
    archive.writestr("newtab/index.html", tab)
    archive.writestr("newtab/import.html", tab)
    archive.writestr("newtab/app.js", "\n;\n".join(scripts))
    archive.write(source / 'start.txt', 'start.txt')
    archive.writestr('covers/gallery.html', gallery.replace('"covers/', '"'))
    for name in covers:
        archive.write(source / 'covers' / name, 'covers/' + name)
