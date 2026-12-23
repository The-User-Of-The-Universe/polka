"""Configure the local, unpacked Chrome build. Only the public client ID is used."""
import json
from pathlib import Path
import re
import sys

def configure(manifest, client):
    if not re.fullmatch(r"[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com",client):
        raise ValueError("Expected a Chrome Extension OAuth client ID")
    if "identity" not in manifest["permissions"]:
        manifest["permissions"].append("identity")
    manifest["oauth2"] = {
        "client_id": client,
        "scopes": ["https://www.googleapis.com/auth/calendar.calendarlist.readonly",
                   "https://www.googleapis.com/auth/calendar.events.readonly"]
    }

if __name__ == "__main__":
    path = Path(sys.argv[1]) / "manifest.json"
    manifest = json.loads(path.read_text(encoding="utf8"))
    if manifest.get("chrome_url_overrides",{}).get("newtab") != "newtab/index.html" or manifest.get("action",{}).get("default_title")!="Save to Polka":
        raise ValueError("Select the Polka extension directory")
    client = input("Chrome Extension OAuth Client ID: ").strip()
    configure(manifest, client)
    path.write_text(json.dumps(manifest,indent=2),encoding="utf8")
    print("Reload Polka at chrome://extensions")
