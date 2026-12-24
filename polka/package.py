"""Assemble the user download from the standalone page and listed covers."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import re
import json

source = Path(__file__).resolve().parent
root = source.parent
page = (root / 'dist/polka.html').read_bytes()
program = (root / 'dist/js/polka.js').read_text(encoding='utf8')
if b'id="snapshot" type="application/json">{"id":"clean-1"}</script>' not in page or 'const demos = [];' not in program:
    raise ValueError("Build the empty start page first")
gallery = (source / 'polka-covers.html').read_text(encoding='utf-8')
covers = sorted(set(re.findall(r'src="covers/([a-z0-9-]+\.webp)"', gallery)))
if len(covers) != 40 or sum(name.startswith("ca-") for name in covers) != 20:
    raise ValueError("Expected 20 Swiss and 20 Canadian covers")
# MV3 extension pages load only packaged scripts. Keep the standalone HTML intact.
# The standalone document retains all languages. Split only the extension.
def split_resources(app):
    resources = {}
    def extract(name, replacement):
        nonlocal app
        pattern = rf"^const {name} = (.*?);$"
        match = re.search(pattern, app, re.M | re.S)
        if not match:
            raise ValueError("Missing " + name)
        data = json.loads(re.sub(r",\s*\]$", "]", match[1]))
        app = app[:match.start()] + f"const {name} = {replacement};" + app[match.end():]
        return data

    messages = extract("messages", "window.polkaLocale.messages")
    changes = extract("bundledChanges", "window.polkaLocale.changes")
    cities = extract("solarCities", "null")
    # Only the old demo names are used as lookup keys in every language.
    defaults = {k: messages[k][0] for k in (
        "defaultProfile", "demoServer", "bills", "work", "power", "water",
        "globe", "insurance", "mail", "calendar", "drive")}
    for i, lang in enumerate(("ru", "en", "de", "fr", "it", "es", "zh-CN")):
        resources[f"locale-{lang}.json"] = {
            "defaults": defaults,
            "messages": {k: v[i] for k, v in messages.items()},
            "changes": {v: {k: [line[i] for line in lines] for k, lines in entry.items()}
                        for v, entry in changes.items()},
        }
        resources[f"cities-{lang}.json"] = [
            [lat, lon, cc, name, names[i], area] for lat, lon, cc, name, names, area in cities
        ]
    return "document.body.hidden = false;\n" + app, {name: json.dumps(data, ensure_ascii=False, separators=(",", ":"))
                 for name, data in resources.items()}

tab = page.decode("utf8").replace('src="js/polka.js"', 'src="loader.js"')
tab = tab.replace('href="css/style.css"', 'href="../css/style.css"')
tab = tab.replace('href="icons/32.png"', 'href="../icons/32.png"')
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
    "permissions": ["activeTab","storage","alarms"],
    "optional_permissions": ["bookmarks", "scripting", "nativeMessaging"],
    "optional_host_permissions": [
        "https://*/*",
        "https://suggestqueries.google.com/*",
        "https://api.bing.com/*",
        "https://suggest.yandex.ru/*",
    ],
}
import os
if os.environ.get("POLKA_CALENDAR_CLIENT_ID"):
    from calendar_client import configure
    configure(manifest, os.environ["POLKA_CALENDAR_CLIENT_ID"])
output = root / 'release'
output.mkdir(exist_ok=True)
with ZipFile(output / 'polka.zip', 'w', ZIP_DEFLATED) as archive:
    archive.writestr('polka.html', page)
    for asset in ("js/polka.js", "css/style.css"):
        archive.write(root / "dist" / asset, asset)
    archive.writestr("manifest.json", json.dumps(manifest, indent=2))
    archive.write(source / "calendar-help.html", "newtab/calendar-help.html")
    archive.writestr("newtab/index.html", tab)
    archive.writestr("newtab/import.html", tab)
    archive.writestr("newtab/permissions.html", tab)
    app, resources = split_resources(program)
    if os.environ.get("POLKA_BUNDLE_HELPER") == "1":
        helper = root / "build/helper"
        for setup in ("PolkaHelperSetup.exe", "PolkaHelperLocal.exe"):
            archive.write(helper / setup, "newtab/" + setup)
        marker = "const helperPackage = false;"
        if app.count(marker) != 1:
            raise ValueError("Missing helper package flag")
        app = app.replace(marker, "const helperPackage = true;")
    archive.writestr("newtab/app.js", app)
    loader = (source / "js/locker.js").read_bytes() + (source / "js/locale-choice.js").read_bytes() + (source / "js/loader.js").read_bytes()
    archive.writestr("newtab/loader.js", b"(() => {\n" + loader + b"\n})();")
    for name, data in resources.items():
        archive.writestr("newtab/" + name.lower(), data)
    for icon in icons.values():
        archive.write(source / icon, icon)
    popup = tab.replace("<body>", '<body class="quickSave">', 1)
    archive.writestr("newtab/save.html", popup)
    archive.write(source / "js/quick-save.js", "newtab/quick-save.js")
    archive.write(source / 'js/commands.js', 'newtab/commands.js')
    archive.write(source / 'start.txt', 'start.txt')
    archive.writestr('covers/gallery.html', gallery.replace('"covers/', '"'))
    for name in covers:
        archive.write(source / 'covers' / name, 'covers/' + name)
        archive.write(source / 'previews' / name, 'previews/' + name)

# Share the same user-facing notes with people running older builds.
entry = json.loads((source / "changes.json").read_text(encoding="utf8"))[manifest["version"]]
notes = ["Latest downloads / Последняя версия · [polka.zip](https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/polka.zip) · [bootstrap-hub.sh](https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/bootstrap-hub.sh) · [SHA-256](https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/sha256sums.txt)"]
labels = json.loads((source / "locales/translations.json").read_text(encoding="utf8"))
names = ["Русский", "English", "Deutsch", "Français", "Italiano", "Español", "简体中文"]
for language in [1, 0, 2, 3, 4, 5, 6]:
    notes.extend(["", "## " + names[language]])
    guide = ["ru", "en", "de", "fr", "it", "es", "zh"][language]
    version = manifest["version"]
    if (root / "docs" / version / (guide + ".md")).is_file():
        notes.extend(["", f"[{names[language]}](https://github.com/The-User-Of-The-Universe/polka/blob/v{version}/docs/{version}/{guide}.md) · [Polka Helper 1.1.1](https://github.com/The-User-Of-The-Universe/polka/releases/tag/helper-1.1.1)"])
    for category, label in [("features", "releaseFeatures"), ("fixes", "releaseFixes")]:
        if entry.get(category):
            notes.extend(["", "### " + labels[label][language], ""])
            notes.extend("- " + row[language] for row in entry[category])
(output / "notes.md").write_text("\n".join(notes) + "\n", encoding="utf8")
