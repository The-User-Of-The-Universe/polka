# Data and privacy

For the Chrome Web Store and Microsoft Edge Add-ons editions, see the [store privacy policy](docs/STORE-PRIVACY.md).

Standalone Polka runs in the browser. The optional self-hosted Hub provides monitoring. Neither edition includes analytics.

## Sessions, AI and link checks

Saving a session requests temporary access to tabs in this window. Private tabs are skipped. Review titles and URLs and optionally strip parameters and fragments. Saved links, tags, notes and AI templates may enter exports, backups and optional WebDAV sync. Local positions and trades can also be synced to your server.

When you submit an AI prompt, the selected service receives it in the URL or Polka copies it to the system clipboard for you to paste. History, logs or clipboard sync can retain text. Avoid secrets. Checking links sends HEAD requests to selected HTTPS sites without cookies or referrers. Sites see paths and parameters. Parameterized links start unchecked. Temporary grants are requested for missing access and released after the check. Existing grants remain.

With your consent, Polka Helper also checks the items selected on the Windows desktop after a drop.

## Optional cover packs in the extension

Opening the pack gallery requests the catalog and previews from GitHub Pages. Only Install downloads the selected archive. GitHub receives your IP address and request details, including the requested path. These requests omit cookies, referrer, bookmarks and profile data. Polka checks the SHA-256 digest before importing WebP images. The catalog and installed images stay in this browser. Backups and sync can include the selection, without the pack files. Remove a collection in the pack gallery. The standalone HTML page does not fetch this catalog.

## Optional WebDAV sync

When you connect, the extension requests access to the HTTPS origin you enter. It sends your username and app password to that server using HTTP Basic authentication over HTTPS. The extension periodically reads and writes polka-sync.json in your chosen folder. This includes all profiles, covers, bookmark titles and URLs, group settings, imported paths, plugin definitions and sync identifiers. The server sees your IP address and request metadata. Without a Polka password, only the bookmarks inside password-protected groups are encrypted. Other data, including group names and settings, remains readable. Use a trusted server, a private folder and a separate revocable app password.

The browser stores the server address, username, app password, merge state and up to five pre-merge recovery snapshots in local IndexedDB. By default, the app password is stored without additional encryption and is excluded from Polka exports and the shared file. Disconnecting removes the connection and recovery history from this browser. It leaves local bookmarks and the server file intact. Revoke the password on your server and remove the file and any versions there separately if needed.

## Optional Hub

The Hub keeps host names, addresses, SSH usernames, ports, public host keys and the most recent measurements in SQLite. Its private key and access passwords stay on the Hub. Protect backups of both /etc/polka-hub and /var/lib/polka-hub. The browser uses an HTTP-only session cookie and fetches status from its own origin. All viewers see all monitored host names and measurements. Server edits require administrator access. Browser bookmarks stay local, and exports can include opaque host identifiers.

## Local storage

Plugins are optional. Their definitions, including local rows and public source addresses, are part of the bookmark data. Request permissions are local to this browser. After approval, browser feeds send requests directly to the selected HTTPS publisher, including selected tickers for a watchlist. Recent public responses can be cached in IndexedDB. Hub feeds run on the server using configured providers. Hub responses are held in memory. Standalone remote access uses a read-only bearer token kept in tab memory. The Hub stores token digests, names and expiry times. Revocation takes effect on subsequent requests. See [plugin privacy and setup](docs/PLUGINS.md).

The page keeps profiles, bookmarks, preferences and cover images in localStorage. The clean distribution uses a different key from the demo build. A downloaded personal HTML copy includes a snapshot and a fresh identifier. Storage behavior for files opened with file:// depends on the browser and file location.

The optional Polka password in the browser extension protects the local collection, the connected writable JSON, managed daily copies in the selected backup folder, new JSON exports, and WebDAV data including its local connection and recovery history. Polka uses AES-256-GCM and a random salt with PBKDF2-HMAC-SHA256 (600,000 iterations). The password is not saved. A derived key in browser session memory is shared by extension tabs until manual lock, session end or the configured inactivity timeout. The extension uses storage and alarms for this feature. A forgotten password cannot be recovered. HTML and browser bookmark exports are unavailable while protected. Previously exported files, disconnected backup folders, other devices, cloud version history, caches, browser permissions, backup handles, file names and timestamps are outside this protection.

Polka stores local paths with bookmarks. Paths may contain your username and can appear in exports, backups and optional sync. Delete the bookmark and remove existing copies separately.

In compatible Windows builds, you can install [Polka Helper](https://the-user-of-the-universe.github.io/polka/helper/) separately and enable local native messaging in Permissions. For a file icon it receives the extension. When you open a link it receives the path to open the folder or supported document in Windows.

With your consent, after a drop the helper compares names, types, file sizes and modification times with selected items in open File Explorer windows. It returns matching paths to Polka locally. It does not read file contents to create links or send data to the publisher. Disable integration in Permissions to stop these requests.

When you submit a custom search, the site in your template receives the query. RSS and Atom feeds contact the source directly and may require access to that site.

Password-protected bookmark groups encrypt their link records in the browser with AES-256-GCM. Each group has a random salt and a key derived via PBKDF2-HMAC-SHA256 with 600,000 iterations. Each save uses a fresh random IV. The group name, theme and profile are visible. Polka keeps unlocked links in the current tab and locks them on profile change, reload or five minutes of inactivity. Losing the password makes the encrypted contents unrecoverable. Protection does not erase existing exports, browser history, cached icons, recovery snapshots or earlier server versions. Opening a link still contacts that site.

Optional JSON autosave stores a file handle and fingerprints in IndexedDB. The file handle stays in the browser. The selected JSON contains the actual bookmark data. Permission can expire or be revoked. A sync client such as Nextcloud may copy that file to other devices.

Polka stores your greeting, name, clock settings, player panel transparency and saved daylight coordinates with the local collection. Without a Polka password, JSON backups and autosave include these settings in readable form. Keep the file private. Standalone HTML snapshots and the WebDAV profile file exclude the greeting, name and daylight coordinates. The daylight calculation runs locally without location permissions or network requests. Disabling the daylight theme keeps the location for later use.

The toolbar action uses temporary activeTab access when you invoke it. The popup reads the current page title and URL and saves a copy to the selected group only after you click Save. The URL may include query parameters and fragments. Connected JSON backups include the new link. The save action does not inject code into the page or request access to all tabs.

Music is an optional extension remote. Selecting a player requests scripting and access to that site's HTTPS origin. While the dashboard is visible, Polka looks for a matching tab and runs a packaged function in an isolated world to read track details and available controls. Commands are sent to the selected player tab. The service name is saved locally. Polka does not ask for music passwords, send track information to Hub or include player details in exports. Select Off to stop polling. An independently granted HTTPS permission for link previews can remain active.

The Chrome and Edge extension requests optional bookmark access when you choose browser import. It reads the folder tree locally and releases the permission after reading. Polka only copies HTTP and HTTPS links from your selection and includes the original folder paths in backups. Import leaves browser bookmarks unchanged. The import preview displays the last opening date if supplied. Polka does not request or read browsing history. Last-opened dates are temporary and excluded from imports and backups. Counts of clicks in Polka are stored locally by URL hash, shared across profiles in this instance and excluded from backups.

Browser export requests bookmark access to list folders and write profile names, group names, bookmark titles and URLs to the destination you select. Merging can update matching titles. Replacing a folder deletes all previous contents after a separate confirmation. The extension requests removal of optional access when you close the export dialog. Browser sync may copy changes to other devices.

## Network activity

- Hover previews are off by default. Enabling them in the extension requests optional access to all HTTPS sites. After the chosen delay, the browser fetches the bookmarked page and optionally its metadata image, which can be on another host. The requests omit cookies and referrers and reject redirects. The hosts see the network address and requested path including query parameters. Polka skips IP literals, nonstandard ports, common private suffixes and some sensitive query parameters. A public-looking hostname can still resolve to an internal address. Avoid enabling previews for sensitive bookmarks. The browser holds a small in-memory preview cache for up to ten minutes. No preview data is added to backups or sent through Hub. Disabling previews requests removal of the broad HTTPS permission.

- By default Polka checks the public GitHub releases API once a day while online. GitHub sees your IP address and standard request headers. The request omits cookies, referrer, bookmarks and usage counts. Disable checks in settings. The preference is local. Manual checks remain available. Polka never installs updates automatically. Opening settings with a pending update notice or manually checking for a newer release requests its public changes.json from raw.githubusercontent.com without cookies or referrer. Polka selects versions locally and stores the last fetched notes, installed version and notification choices in this browser.

- Rendering links may fetch icons from bookmarked hosts, including private hosts. Some public services use their own asset domains such as gstatic.com. A custom icon URL also makes an image request. Image requests use a no-referrer policy. The receiving server still sees the request and network address. The extension caches favicon responses locally in the browser for reuse across tabs. Cached icons are excluded from bookmark backups. Clearing the extension’s local data removes this cache.
- Search suggestions are disabled by default. In the new tab extension each engine requires its own opt-in and browser host permission. The selected service (suggestqueries.google.com, api.bing.com or suggest.yandex.ru) receives partial queries after 300 ms of inactivity from two characters onwards. The extension omits cookies and referrers. The hosted dashboard sends enabled requests through its signed-in Hub session. Hub forwards them without storing the query. Avoid typing private data with this feature enabled. The choice stays local and is excluded from exports. By default, Enter without a selection opens a unique bookmark match and otherwise submits a web search. With Ctrl+Enter mode enabled, plain Enter without a selection always sends the query to the search engine. The search arrow always submits a web search.
- Opening a link, extension store or help page visits the chosen destination. Hosting Polka on a web server also exposes normal page requests to that host.

## Sharing and deletion

HTML exports and unencrypted JSON backups can contain readable addresses and covers. Hiding an address in the interface only changes its appearance. Keep credentials and sensitive tokens out of bookmarks. Profiles are organizational groups, not access controls.

To remove a connection, disconnect the file in JSON autosave settings. To remove data, delete only the relevant browser storage and backup files after making any needed copies. Disconnecting leaves the file on disk.

### App links and website clips

App links may include remote desktop IDs, contact details and file paths. The browser hands the target to a registered application when opened. These links may appear in backups and sync. Website clips fetch public pages without cookies or, when authorized, read a selected part of a browser tab that can include signed-in content. Dynamic refresh can open a tab if allowed. URLs, selectors and refresh settings can be backed up and synced. Remove the tile to stop refreshes.

### Portfolios

After you grant access, Polka requests current symbols and conversion pairs from Yahoo Finance without credentials. Yahoo receives your IP address. Polka calculates position values locally. Portfolio quantities, cost basis and settings are included in backups and synchronization. A group password encrypts the contents, leaving the group name visible. Earlier backups and ticker lists in other groups are unchanged.

### Optional heatmaps

After approval, a heatmap or a chart group set to Yahoo Finance sends ticker symbols to Yahoo Finance (query1.finance.yahoo.com), which receives your IP address. Requests omit credentials. Yahoo quotes and exchange rates are reused for one minute across extension tabs in the same browser profile. The in-memory session cache uses hashed symbol keys, excludes quantities and costs, and prunes expired entries on new writes. It is not synced or backed up. TradingView frames manage their own requests. Remove the group to stop updates. [Yahoo privacy policy](https://legal.yahoo.com/us/en/yahoo/privacy/index.html)

### Optional TradingView ticker tape and chart groups

Chart groups load a TradingView frame per symbol and can be removed in their editor. The ticker tape is off by default. Enabling it loads a TradingView frame that receives the selected symbols, language, color theme and your network address. The list is stored in the profile and included in backups and sync. Approval to load a list is local to the browser. Disable the tape in its editor to stop loading it. [TradingView privacy policy](https://www.tradingview.com/privacy-policy/)

### Google Calendar (optional Chrome build)

If you enable a calendar tile, Chrome handles Google authorization. Polka reads the calendar list and events directly from Google for the selected dates to show your agenda and meeting links. The calendar IDs you select stay in this browser profile. Event details are displayed in memory. Polka does not put tokens, calendar IDs or events in backups or sync. The tile name, size and time range do sync. Disconnect the tile and save to stop its requests. You can also revoke access in [Google Account connections](https://myaccount.google.com/connections).

For privacy questions, contact [mactepflomactep2000@gmail.com](mailto:mactepflomactep2000@gmail.com). Do not send personal backups, credentials or private URLs.
