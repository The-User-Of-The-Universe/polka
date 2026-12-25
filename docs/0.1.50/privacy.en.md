# Data and permissions · Polka 0.1.50

Polka keeps profiles, links, covers and settings in this browser. The toolbar button reads the current title and URL. Bookmark import and export use the folders you select. The publisher does not sell data or use it for ads or analytics. This site runs on GitHub Pages.

## Files and apps

App links may contain IDs, phone numbers or paths. When you open one, the browser passes it to the registered app.
Polka stores local paths with bookmarks. Paths may contain your username and can appear in exports, backups and optional sync. Delete the bookmark and remove existing copies separately.
In compatible Windows builds, you can install Polka Helper separately and enable it in Permissions. For a file icon it receives the extension. When you open a link it receives the path to open the folder or supported document in Windows.
With your consent, after a drop the helper compares names, types, file sizes and modification times with selected items in open File Explorer windows. It returns matching paths to Polka locally. It does not read file contents to create links or send data to the publisher. Disable integration in Permissions to stop these requests.

## Backups and passwords

The Polka password encrypts your collection, linked writable JSON, managed daily copies and WebDAV data. A group password leaves its name visible. Tabs share temporary unlock information until locking or session end. Inactivity triggers automatic locking. Earlier exports, caches and cloud history remain outside this protection.

You choose the daily retention period. Your WebDAV or Nextcloud server receives login details and the sync file. Without a Polka password, the server can read unprotected records. Delete data in Polka or clear extension storage. Remove exports and server copies separately.

## Online services

Providers see your IP address and request details. Web searches send the query to your search engine. Icons and previews can contact bookmarked sites. Music controls read the track and send commands to the player tab. Embedded sites and feeds load from their providers. With permission, dynamic clips can read selected content in a signed-in tab. Remove tiles to stop updates. When you submit a custom search, the site in your template receives the query. RSS and Atom feeds contact the source directly and may require access to that site.

TradingView receives symbols for its widgets. Yahoo Finance receives requested symbols, currency pairs and time ranges. Tabs reuse cached quotes. Polka calculates portfolio values locally. Quantities, trades and cash balances can be backed up and synced but are not sent to quote providers.

The Chrome Web Store build does not include Google Calendar sign-in. In builds that support it, disconnect the tile and save to stop requests. Tokens, calendar IDs and events are excluded from backups and sync.

## Cover packs

Opening the pack gallery requests the catalog and previews from GitHub Pages. Only Install downloads the selected archive. GitHub receives your IP address and request details, including the requested path. These requests omit cookies, referrer, bookmarks and profile data. Polka checks the SHA-256 digest before importing WebP images. The catalog and installed images stay in this browser. Backups and sync can include the selection, without the pack files.

## Data and permissions · AI, WebDAV, HTTPS

Saving a session requests temporary access to tabs in this window. Private tabs are skipped. Review titles and URLs and optionally strip parameters and fragments. Saved links, tags, notes and AI templates may enter exports, backups and optional WebDAV sync. Local positions and trades can also be synced to your server.

When you submit an AI prompt, the selected service receives it in the URL or Polka copies it to the system clipboard for you to paste. History, logs or clipboard sync can retain text. Avoid secrets. Checking links sends HEAD requests to selected HTTPS sites without cookies or referrers. Sites see paths and parameters. Parameterized links start unchecked. Temporary grants are requested for missing access and released after the check. Existing grants remain.

With your consent, Polka Helper also checks the items selected on the Windows desktop after a drop.

mactepflomactep2000@gmail.com
