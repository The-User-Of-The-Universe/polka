# Polka

**[0.1.50 · Using Polka](docs/0.1.50/en.md)**

[Overview](#overview) · [Features](#features) · [Install](#installation) · [Search](#search) · [Backups](#backups) · [Covers](#covers) · [Plugins](#plugins) · [Hub](#optional-components) · [Updates](#updates) · [Русский](README.ru.md) · [Deutsch](README.de.md)

**[0.1.49 · Cover packs](docs/0.1.49/en.md)** · [Русский](docs/0.1.49/ru.md) · [English](docs/0.1.49/en.md) · [Deutsch](docs/0.1.49/de.md) · [Français](docs/0.1.49/fr.md) · [Italiano](docs/0.1.49/it.md) · [Español](docs/0.1.49/es.md) · [简体中文](docs/0.1.49/zh.md)

Choose from 42 built-in covers or install more from the gallery in the extension. New collections appear when you open the catalog. Installed covers work offline.

**[0.1.48 · Files and folders](docs/0.1.48/en.md)** · [Русский](docs/0.1.48/ru.md) · [English](docs/0.1.48/en.md) · [Deutsch](docs/0.1.48/de.md) · [Français](docs/0.1.48/fr.md) · [Italiano](docs/0.1.48/it.md) · [Español](docs/0.1.48/es.md) · [简体中文](docs/0.1.48/zh.md)

Drag files or folders from File Explorer into a group to create links with names and icons. Paste the path if Polka cannot identify it. On Windows, Polka Helper 1.1.1 lets you open folders and supported documents from Polka in Chrome and Firefox.

## Overview

![Polka in English with a winter cover, five profile tabs and groups for work, cloud services and a home lab](docs/preview.png)

Polka is a browser start page for the links you use every day. Keep work projects, household bills and a home lab in separate profiles. Search your bookmarks, open a favorite or save the current tab without leaving the browser.

**[Add Polka to Firefox](https://addons.mozilla.org/firefox/addon/polka-new-tab-bookmarks/)**

**[Download Polka](https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/polka.zip)** · [Set up a new tab](#new-tab-in-chrome-and-edge) · [Release notes](CHANGELOG.md) · [☕ Support Polka on Ko-fi](https://ko-fi.com/tuotu)

Open `polka.html` to start. Bookmarks, profiles and local search work offline without an account or server. **Polka Hub and its Linux collectors are optional.**

## Features

| Area | What you can do |
| --- | --- |
| Profiles | Switch between tabs, rename or reorder profiles and choose a different cover for each one. |
| Groups | Pick colors and icons, arrange one to six columns and limit visible rows. Scroll within long groups to reach the remaining links. |
| Bookmarks | Mark favorites, filter by star, edit or delete links, hide addresses, use site icons or supply your own. Choose the current tab or a new one per link. |
| Order | Arrange items by hand or show the links you open most often in Polka first. Turn off usage sorting to return to manual order. |
| Import | Preview a browser folder, include subfolders, select by last opened date and skip duplicates across profiles. |
| Search | Filter the active profile as you type. The search bar stays visible as you scroll. Search Google, Bing or Yandex from the same box. |
| Previews | Hover to see a title, description and image when the site provides them. Adjust the delay or turn previews off. |
| Appearance | Customize the greeting and clock, use light, dark or system theme, or gradually follow daylight by city or coordinates. |
| Languages | English, Russian, German, French, Italian, Spanish and Simplified Chinese. English is the default. |
| Data | Save compact JSON backups, restore on another computer, connect a local JSON file for autosave or download a personal HTML snapshot. |
| Extra blocks | Add news, stocks, local lists and custom JSON plugins. Optionally display Linux metrics beside a bookmark. |

### Organize by dragging

![Moving Shared files into Cloud and tools, moving Home lab to the middle and reordering the Photography profile](docs/organize-en.gif)

Drag a **bookmark** within its group or into another one. Drag a **group heading** to change columns or drop it on a profile tab to move the entire group. Drag a **profile tab** to reorder it. The insertion line marks the drop position.

### Profile color and bookmark status

Open **Settings → Appearance** and drag the hue slider to preview the active profile’s color. Add a status at the end of a bookmark name, for example `Inbox [Work]`. Hover over the bookmark to reveal edit, delete and favorite actions in place of the status.

![Changing the profile color and adding a Work status to Inbox](docs/style-en.gif)

## Installation

### Open a local page

1. [Download polka.zip](https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/polka.zip) and **extract the entire archive** into a permanent folder such as `Documents/polka`. Keep `covers/` beside `polka.html`.
2. Double-click **polka.html**. Click **Add**, name the first group and save a bookmark.
3. Use the arrow beside **Add** to create another group or profile, import bookmarks or add a plugin.

### New tab in Chrome and Edge

1. If you already use the local page, save a [JSON backup](#backups). The extension has its own storage.
2. Open `chrome://extensions` or `edge://extensions`. Disable any other new tab extension.
3. Enable **Developer mode**, select **Load unpacked** and choose the extracted folder containing `manifest.json`.
4. Open a new tab with **Ctrl+T** or **⌘T**. Confirm the change if prompted. Restore your JSON backup if needed.

Pin Polka to the toolbar. On an HTTP or HTTPS page, click its icon, review the title and select a destination profile and group. You can create a group here. Saving leaves the active profile unchanged.

For other browsers, open **Settings → Open Polka in new tabs** for browser-specific instructions.

**Music in the extension**. Start a track in a separate web player tab. Open **Settings → Music**, choose a service and allow access. Click the service name on the banner to switch players or turn the remote off. Choose Apple Music, YouTube Music, Yandex Music, Spotify or SoundCloud. Available commands depend on the page and device. Changes to player layouts can affect controls. The remote works without Hub and does not control apps on other devices. Hover over the compact controls or use Tab to reveal the track, service selector and volume. Set the expanded panel transparency from 0 to 100% in Music settings. If Chrome clears data on exit, you can allow the selected site to keep data at chrome://settings/content/siteData. Polka does not copy cookies. The provider may still require a new sign-in.

### Import bookmarks

Choose **Add ▾ → Import bookmarks**. In the extension, allow bookmark access when prompted. Alternatively, select an HTML file exported by the browser's bookmark manager. Choose the source folder and destination group, then review the selection before copying.

- Include subfolders or filter by the last 30, 90, 180 or 365 days when dates are available. HTML files may supply `LAST_VISIT`. Polka does not request browsing history.
- Duplicate checks ignore tracking tags and query parameter order. Among new duplicates Polka keeps the most recently opened copy when known.
- Hover over an imported bookmark or edit it to see its original folder. Deleting it in Polka leaves the browser bookmark intact.

### Move or delete several items

Click a link or group icon to toggle selection. Ctrl-click (⌘-click on macOS) selects individual links or group headings. Shift-click extends a range of visible items. Drag the selection to another group or profile, or use **Move** to choose a profile and group. Press Esc to clear the selection. Removing a group also removes links hidden by a filter.

### Export to browser bookmarks

In the Chrome or Edge extension, choose **Add ▾ → Export to browser bookmarks**. Allow access and select a destination folder. Each profile becomes a folder containing a subfolder for each bookmark group. The export includes all saved link names and URLs, including hidden addresses. It skips plugin blocks.

- **Merge, keep existing bookmarks** is the default. URLs are compared within each matching group folder.
- **Merge, update titles by URL** replaces the browser title with the Polka title for matching URLs.
- **Replace all folder contents** requires a second confirmation. It deletes every old bookmark and subfolder in the chosen folder, including unrelated items. Use a dedicated folder and back up your bookmarks first.

This is a one-time export. Your browser may sync the changes to other devices.

Choose **Add ▾ → New profile**. Import a browser folder with the option to create a separate group for each folder. In this example, Maps and Guides become groups in Travel. Exporting to a separate Polka backup folder saves all profiles.

![Creating a profile, importing two folders as groups and exporting all profiles back to browser bookmarks](docs/bookmarks-en.gif)

## Search

| Key | Action |
| --- | --- |
| Alt+Shift+F | Open Polka with search focused (Option+Shift+F on Mac). Change at chrome://extensions/shortcuts. |
| `/` | Focus search if the browser gave the page keyboard focus. |
| `↑` / `↓` | Select a suggestion. |
| `Enter` | Open the selected suggestion or the only matching bookmark URL. With zero or multiple matches, search the web. |
| `Ctrl+Enter` | With **Open the matching bookmark with Ctrl+Enter** enabled, open the unique match. Enter alone searches the web. |
| `Esc` | Dismiss suggestions. |

The search arrow always runs a web search. If Chrome keeps focus in the address bar on Windows, press **Ctrl+F6** to move to the page.

**Online suggestions** are optional and enabled per search engine. In the extension or a signed-in Hub page, enabling them sends text to the provider starting at two characters. Local HTML offers bookmark matches.

**Link previews** are off by default. After you enable them, hovering for 800 ms requests page metadata and an optional image. Choose 200 to 5000 ms in Settings. The extension asks for HTTPS access. If the site blocks the request or you're offline, the card can still show local details. See [Privacy](PRIVACY.md) for network requests and storage.

## Backups

Polka stores your collection in the current browser. **Back up before moving the folder, clearing site data or switching to the extension.**

| Settings → JSON | When to use it |
| --- | --- |
| Save JSON backup | Make a compact copy of your profiles, groups and links. |
| Restore from JSON | Transfer a collection. Confirmation replaces the current data. |
| JSON autosave | On supported browsers, keep a selected file up to date after edits. |

### Two-way WebDAV sync

Use the extension to sync profiles, covers, groups and bookmarks without a Hub. Language, active profile, clock, music and usage counts stay local.

1. Back up each browser separately and disconnect JSON autosave. Keep the old file as a backup.
2. Create a private folder in Nextcloud. Append its name to the WebDAV URL in Files settings, for example `https://cloud.example/remote.php/dav/files/alex/Polka/`. Generate an app password for each browser.
3. Open **Settings → Data & backups → WebDAV · Nextcloud** on the primary device. Enter the folder URL, username and app password. Choose **Connect and merge**, allow access and wait for confirmation before connecting the second device to the same folder.
4. First connection combines existing collections. A stale collection can bring back old links. Use an empty browser profile to start from the server alone. Leave `polka-sync.json` to Polka. The server must support HTTPS, strong ETags and conditional PUT.

Offline edits stay local until the next successful sync. The visible page checks about once per minute and on focus or reconnect. After the first sync, deletes propagate unless the other browser edited the same object. Conflicting bookmark edits keep both copies. For conflicting profile or group fields the server wins. Download recovery copies from the last five saved states before disconnecting. Disconnect removes the connection and recovery history from this browser, leaving local bookmarks and the server file. Use a trusted server with versioning. [Privacy](PRIVACY.md)

JSON backups and autosave include themes, profile colors, text sizes, the greeting and name, clock settings, player panel transparency and saved daylight coordinates. Keep the file private. Linked custom covers need the same file in covers/ on each device. Upload a picture through Polka to embed it instead.

**Using Nextcloud or another synced folder**. Keep autosave on the primary device. Back up local bookmarks on the second device, wait for the file to sync and choose **Connect JSON as read-only**. Confirming replaces the local collection. Polka checks for updates on opening, on focus and every 30 seconds while visible. Switching profiles does not pause updates. Editing the collection locally pauses incoming changes. Save a separate copy before reconnecting.

**Connect existing JSON** enables writes. Nextcloud can take time to deliver changes from other devices. There is no automatic merge. Use only one writer per shared file.

**Download HTML** creates a personal snapshot containing bookmarks. To share a clean installation, send the [release archive](https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/polka.zip) instead. Both personal HTML and JSON can contain private URLs.

## Covers

Click the picture icon on the banner. Choose from **42 built-in covers, 22 from Switzerland and 20 from Canada**, apply one to all profiles or give each its own. Switching profiles fades between covers where supported. Polka respects reduced motion.

Choose a symbol, emoji and cover in the profile editor. Use the picture button on the banner to adjust its height for all profiles. Each group can have its own picture from either collection, independent of the profile cover.

To protect a group, open its menu and set a separate password of at least 4 characters. The group title remains visible. Links lock on profile change, reload or five minutes of inactivity. Search and browser bookmark export skip protected links. JSON, standalone HTML and WebDAV retain the encrypted contents. Old copies may still contain readable links. Keep your password safe. Polka cannot recover it.

| Method | What travels with the JSON |
| --- | --- |
| Gallery | A path to a bundled WebP. |
| Use a file in covers | A relative path such as `covers/my-snow.webp`. Copy the file to each device. |
| Upload your own image | An embedded copy of the picture. The JSON will be larger. |

For local HTML or an unpacked extension, prepare a **1920 × 640 WebP** (3:1), ideally under 250 KB. Leave space on the left for the greeting. Put the file in `covers/` beside `polka.html`. Use a unique name with lowercase letters, numbers, hyphens or underscores. Reload the extension, select **Use a file in covers** and enter just the filename. Keep these files when updating.

## Plugins

Choose **Add ▾ → Plugin block**. Use a template or import a [JSON example](polka/examples/). Local lists work offline. Online blocks refresh asynchronously after you allow requests.

- **News** supports political and financial feeds, RSS, Atom and JSON Feed. Paste a public HTTPS feed or drag its link onto the page.
- **Stocks** can show bid, ask, last price and volume for up to 20 symbols when the provider supplies them.
- **Custom blocks** can use local data, browser-accessible endpoints or a named Hub source. Keep API secrets out of plugin files.

[Plugin guide and data formats](docs/PLUGINS.md)

## Optional components

**Polka Hub** is an optional Python service for a Linux host or LXC. It polls only the hosts you add, over SSH every five minutes. A small **collector** on each selected machine reports CPU use, memory, disk space and uptime. You can also use Hub for configured feeds and remote read access.

[Install Hub on Linux or LXC](hub/INSTALL.md) · [Download bootstrap-hub.sh](https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/bootstrap-hub.sh)

A green check in **Settings → Polka Hub** means the Hub responded, even with no hosts. Hover over a red cross to see the connection problem. Each server has its own status. Keep administration private and use [token-based read access](docs/PLUGINS.md) for remote dashboards.

## Updates

When an update is available, settings show **What's new** across skipped releases in your language. **All versions** includes the history from 0.1.0. Installed changes are available offline. Dismiss a release or mute notifications separately from daily checks. Manual checks remain available. This browser tracks installed versions starting with 0.1.32.

Polka checks for releases once a day when online. An orange **!** on the settings icon marks an available update. Turn off automatic checks in Settings at any time.

Save a JSON backup, [download the latest archive](https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/polka.zip) and extract it into the same folder. Preserve your custom covers. Reload the extension without uninstalling it. [SHA-256 checksums](https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/sha256sums.txt)

## Development

The [start page](polka/) uses HTML, CSS and JavaScript. Node.js 22+ is used for builds and Playwright tests. [Hub](hub/) runs separately.

[Contributing](CONTRIBUTING.md) · [Release process](docs/RELEASE.md) · [Privacy](PRIVACY.md) · [Changelog](CHANGELOG.md)

No open-source license has been selected. Ask the project owner before redistributing or modifying the code beyond permissions already granted.
