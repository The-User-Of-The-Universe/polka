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
if len(covers) != 20:
    raise ValueError("Expected 20 gallery covers")
# MV3 extension pages load only packaged scripts. Keep the standalone HTML intact.
scripts = []
def externalize(match):
    scripts.append(match.group(1))
    return '<script src="app.js"></script>' if len(scripts) == 1 else ''

tab = re.sub(r'<script>(.*?)</script>', externalize, page.decode("utf-8"), flags=re.S)
tab = tab.replace("script-src 'unsafe-inline'", "script-src 'self'").replace("connect-src https:", "connect-src 'self' https:")
icons = {str(n): f"icons/{n}.png" for n in (16, 24, 32, 48, 128)}
manifest = {
    "manifest_version": 3,
    "name": "Polka",
    "version": json.loads((root / "package.json").read_text(encoding="utf8"))["version"],
    "description": "Open Polka in new tabs with optional search suggestions.",
    "chrome_url_overrides": {"newtab": "newtab/index.html"},
    "icons": icons,
    "action": {
        "default_title": "Save to Polka",
        "default_icon": icons,
        "default_popup": "newtab/save.html",
    },
    "background": {"service_worker": "newtab/commands.js"},
    "commands": {
        "open-search": {
            "suggested_key": {"default": "Alt+Shift+F"},
            "description": "Open Polka with search focused",
        }
    },
    "permissions": ["activeTab"],
    "optional_permissions": ["bookmarks", "scripting"],
    "optional_host_permissions": [
        "https://*/*",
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
    archive.writestr("newtab/permissions.html", tab)
    archive.writestr("newtab/app.js", "\n;\n".join(scripts))
    for icon in icons.values():
        archive.write(source / icon, icon)
    popup = tab.replace("<body>", '<body class="quickSave">', 1)
    archive.writestr("newtab/save.html", popup + '<script src="quick-save.js"></script>')
    archive.write(source / "js/quick-save.js", "newtab/quick-save.js")
    archive.write(source / 'js/commands.js', 'newtab/commands.js')
    archive.write(source / 'start.txt', 'start.txt')
    archive.writestr('covers/gallery.html', gallery.replace('"covers/', '"'))
    for name in covers:
        archive.write(source / 'covers' / name, 'covers/' + name)

# Share the same user-facing notes with people running older builds.
entry = json.loads((source / "changes.json").read_text(encoding="utf8"))[manifest["version"]]
notes = ["Latest downloads / Последняя версия · [polka.zip](https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/polka.zip) · [bootstrap-hub.sh](https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/bootstrap-hub.sh) · [SHA-256](https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/sha256sums.txt)"]
labels = json.loads((source / "locales/translations.json").read_text(encoding="utf8"))
names = ["Русский", "English", "Deutsch", "Français", "Italiano", "Español", "简体中文"]
for language in [1, 0, 2, 3, 4, 5, 6]:
    notes.extend(["", "## " + names[language]])
    for category, label in [("features", "releaseFeatures"), ("fixes", "releaseFixes")]:
        if entry.get(category):
            notes.extend(["", "### " + labels[label][language], ""])
            notes.extend("- " + row[language] for row in entry[category])
(output / "notes.md").write_text("\n".join(notes) + "\n", encoding="utf8")
