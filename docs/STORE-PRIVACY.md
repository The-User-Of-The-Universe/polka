# Polka - New Tab Bookmarks | Privacy policy

Chrome Web Store and Microsoft Edge Add-ons editions. Published by The-User-Of-The-Universe. Last revised 20 December 2026.

Polka replaces the new tab page with a personal bookmark dashboard. It works without a Polka account. The publisher operates no collection server for these editions and receives no analytics, ads, tracking data or automatic reports. Polka does not sell personal information or use it for advertising, credit decisions or unrelated profiling.

Polka limits use of data obtained through browser APIs to providing the features described below. It does not transfer that data to advertising networks, data brokers or resellers. The Chrome edition follows the Chrome Web Store User Data Policy, including its [Limited Use requirements](https://developer.chrome.com/docs/webstore/program-policies/limited-use).

## Optional WebDAV sync

When you connect, the extension requests access to the HTTPS origin you enter. It sends your username and app password to that server using HTTP Basic authentication over HTTPS. The extension periodically reads and writes polka-sync.json in your chosen folder. This includes all profiles, covers, bookmark titles and URLs, group settings, imported paths, plugin definitions and sync identifiers. The server sees your IP address and request metadata. File contents are not end-to-end encrypted. Use a trusted server, a private folder and a separate revocable app password.

The browser stores the server address, username, app password, merge state and up to five pre-merge recovery snapshots in local IndexedDB. The app password is stored without additional encryption and is excluded from Polka exports and the shared file. Disconnecting removes the connection and recovery history from this browser. It leaves local bookmarks and the server file intact. Revoke the password on your server and remove the file and any versions there separately if needed.

## What stays on your device

- Polka stores profiles, links, titles, imported folder paths, covers, preferences and plugin definitions in the browser profile. Profiles organize data and share the same storage. Anyone with access to that browser profile may see them. Hiding a URL only changes the display.
- Clicking the toolbar button temporarily gives Polka the active page title and address. You choose whether to save them. URLs can include sensitive query strings or fragments.
- File import reads browser bookmark HTML or Speed Dial 2 JSON locally. Only selected link titles, URLs and folder information are copied. Speed Dial 2 visit counts are shown for review only. Its thumbnails, preferences and identifiers are not imported.
- Browser import requests bookmark access to display the folder tree, then requests removal of that permission. It copies selected web bookmarks and leaves originals intact. Last-opened dates, when available, are shown temporarily. Polka does not request the browser history API. It stores local click counts by hashed URL for sorting.
- Browser export requests bookmark access to list folders and write profile names, group names, bookmark titles and URLs to the destination you select. Merging can update matching titles. Replacing a folder deletes all previous contents after a separate confirmation. The extension requests removal of optional access when you close the export dialog. Browser sync may copy changes to other devices.
- If you choose a city or coordinates, daylight calculations run locally. Newer builds include the greeting, name, clock settings, player panel transparency and saved coordinates in local bookmark storage and readable JSON backups, including autosave. Earlier builds without a banner field store these settings separately. Standalone HTML and the WebDAV profile file exclude greeting settings and daylight coordinates. Polka does not request GPS access.
- Manual JSON and personal HTML exports contain readable bookmark data across profiles, including folder paths, cover references or uploaded images and block definitions. Optional autosave writes to a file you select. Its file handle and synchronization metadata are kept in browser storage. A cloud folder may send that file to your chosen provider. Protect exported files and remove them separately.
- Installed release notes ship with the extension. The browser handles store updates.

## Requests to other services

Network destinations can see the IP address, request path and normal network metadata. Each destination applies its own privacy practices.

- Displaying a bookmark can request site icons from its host, even on a private network, a custom icon address or a service asset host such as gstatic.com. Icon requests suppress the referrer. The extension caches favicon responses locally in the browser for reuse across tabs. Cached icons are excluded from bookmark backups. Clearing the extension’s local data removes this cache. Following a link opens its destination normally.
- Matching local bookmarks works offline. By default, submitted web searches use the browser Search API. In the Edge edition you can select Google, Bing or Yandex for the current tab. Submitted queries then go directly to that provider. This does not change the browser's search settings. Enter can open a unique bookmark match depending on settings. The store editions do not send partial searches for online suggestions. An exported standalone HTML file uses its own provider selector for submitted searches.
- GitHub and Ko-fi links in Settings open external pages only when selected, without a referrer. Polka does not process payments or send bookmark data to those pages. Support is voluntary and unlocks no features.
- Hover previews are off by default. Enabling them requests optional access to all HTTPS sites. After the configured delay, Polka can request a bookmarked page, including its query string, and an image from that or another host. Requests omit cookies and referrers and reject redirects. The in-memory cache lasts up to ten minutes. Address filters cannot rule out every internal destination. Leave previews off for private links.
- Optional feed and quote blocks request public data from sources you configure and approve, which may include a discovered feed address. The source sees request parameters such as chosen symbols. Data can be cached in the browser. Never add secret keys to these URLs. Downloaded data is not executed as code.
- Optional music controls request scripting and access to the selected player site. While the dashboard is visible, packaged code checks an open player tab for track details, playback state and supported controls and sends your commands to it. The selected service and display preferences are stored locally. The player tab can temporarily retain a reference to the active media element so playback can resume after a pause. Polka does not copy login cookies or passwords, export track details or send them to its publisher. The player site manages your session and playback.

## Your choices and contact

Disable optional features in settings. Review or revoke site access in the browser's extension settings. Site grants can overlap, particularly when all-HTTPS previews are enabled. Delete individual links or profiles in Polka. Local settings, caches and saved data may persist until you clear extension storage or remove the extension. Separately delete exports and any synchronized copies from their storage locations.

For privacy questions, use the [project issue tracker](https://github.com/The-User-Of-The-Universe/polka/issues). Issues are public. Never attach personal backups, credentials or private URLs.
