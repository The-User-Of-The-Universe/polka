# Polka

A bookmark start page that works offline in your browser. No installation, account or server required.

**[Download Polka with 20 covers](https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/polka.zip)** · [Инструкция на русском](README.ru.md)

Permanent links to the latest release · [bootstrap-hub.sh](https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/bootstrap-hub.sh) · [SHA-256](https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/sha256sums.txt)

1. **Extract the entire ZIP** to a permanent folder such as Documents/polka. On Windows, right-click and choose **Extract All**. On Mac, double-click the ZIP.
2. **Double-click polka.html** in the extracted folder to open it in your browser.
3. **Click Add**, name your first group and save your first bookmark.

**Import bookmarks** from the arrow beside Add. Grant one-time bookmark access in the Chrome or Edge extension or choose an HTML export from your browser. Select a folder, decide whether to include subfolders and choose a group. Polka checks all profiles and the selected folders for duplicates, ignoring tracking tags and query parameter order. It keeps the most recently opened new copy and shows its original folder on the second line of the tooltip and in the editor. The trash button deletes only the Polka copy.

Review the list before copying. Quick selection can keep bookmarks opened in the last 30, 90, 180 or 365 days when dates are known. Polka does not request browsing history. HTML exports can supply dates through LAST_VISIT.

**Layout and order** are adjustable. Choose 1 to 6 group columns in settings. Narrow screens fit fewer columns. In the group editor, select **Most opened in Polka first**. Clear it to restore manual order.

Settings → JSON groups autosave, backup and restore. If Chrome does not ask for bookmark access after updating, reload Polka at chrome://extensions and open a fresh tab.

**Keep custom covers out of JSON**. Prepare a 1920 × 640 WebP (3:1), ideally under 250 KB, with a quiet left side for text. Put it in covers next to polka.html and manifest.json. Use a unique filename such as my-snow.webp with lowercase letters, digits, hyphens or underscores. For an unpacked extension, reload it on the extensions page after adding files. Click the picture icon → Use a file in covers and enter just the filename. Polka saves the path. Copy the image to the same folder on each device and keep it when updating. For a self-contained JSON backup, choose Upload your own image to embed the picture instead.

Autosave and backups write compact JSON. Previously formatted files are updated on the next data change.

**Link previews on hover** are optional. Enable them in settings and grant HTTPS site access in the extension. After 800 ms Polka requests the title, description and image when available. Set the delay from 200 to 5000 ms. Standalone HTML and Hub pages depend on the target’s CORS policy. When unavailable, the preview falls back to local bookmark details.

**Updates** are checked on GitHub daily when online. An orange ! on the settings icon signals a new release. Open settings to view the release or turn off checks. Installation is manual. Save a JSON backup, extract the new ZIP to the same folder and reload the extension without uninstalling it if you use it.

**Change the cover** using the picture icon on the banner. Click a preview or **Upload your own image**. Keep `covers` beside `polka.html` for full resolution. Each profile remembers its cover. Switching profiles blends the backgrounds unless reduced motion is enabled.

**Search** your current profile or the web. Use ↑ and ↓ to pick a bookmark, Enter to open it and Esc to dismiss suggestions. Enter opens the only matching bookmark URL. With zero or several matches it searches the web. Enable **Open the matching bookmark with Ctrl+Enter** in settings to use Enter for web searches even with one match. The search arrow always uses the web. Polka focuses search on load when the browser allows it. If Chrome keeps keyboard focus in the address bar on a new tab, press **Ctrl+F6** on Windows to move focus to the page.

## Open Polka in every Chrome or Edge tab

1. If you already have bookmarks, use **Settings → JSON → Save JSON backup** on the previous page. Extension storage is separate.
2. Visit `chrome://extensions` or `edge://extensions`. Disable any other new tab override.
3. Turn on **Developer mode**, click **Load unpacked** and select the folder containing both `manifest.json` and `polka.html`. Keep that folder in place.
4. Press **Ctrl+T** (**⌘T** on Mac). Confirm the new tab change if prompted. Use **Settings → JSON → Restore from JSON** if needed. Restoring replaces existing data after confirmation.

**Save the current page.** Pin Polka to the browser toolbar from the extensions menu. On an HTTP or HTTPS page, click Polka, review the title, select a profile and group, then click Save. You can create a group here. Saving to another profile keeps the dashboard on your current profile.

**Search suggestions** are off by default. On the new tab, select Google, Bing or Yandex in Polka’s search box, open Settings and enable suggestions for that engine. Approve the browser permission. Starting at two characters, text is sent to that provider before you press Enter. Each engine has its own opt-in.

A local HTML file offers bookmark suggestions. Signed-in users on the hosted Hub page can enable suggestions through the Hub. Local matches remain available when the provider is offline.

![Example start page](docs/preview.png)

Bookmarks stay in your browser. Export a JSON backup in Settings before moving or updating the page. If you already use Polka, keep your previous file in place until you verify your backup.

## Optional features

- [Monitor Linux servers with Polka Hub](hub/INSTALL.md)
- [Plugins and news feeds](docs/PLUGINS.md) · [Examples](polka/examples/)

## Development

[Polka](polka/) uses plain HTML, CSS and JavaScript. Node.js builds the page and Playwright runs browser tests. The optional [Hub](hub/) runs on Python.

[Contributing](CONTRIBUTING.md) · [Releases](docs/RELEASE.md) · [Privacy](PRIVACY.md)

## License

No open-source license has been selected. Ask the project owner before redistributing or modifying the code beyond permissions already granted.
