# Polka

[Русское руководство](README.ru.md) · [Setup and releases](docs/RELEASE.md) · [Privacy](PRIVACY.md)

Polka is a self-contained browser start page for bookmarks. It runs from a single HTML file and keeps your profiles, groups and covers in the browser. No account or hosted backend is required.

## Quick start from GitHub

1. [Download Polka.html](https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/Polka.html) from the [latest release](https://github.com/The-User-Of-The-Universe/polka/releases/latest) and save it in a permanent folder.
2. Open it in your browser. Choose **Add** to create a group and save your first bookmark.
3. To open Polka in every new tab, follow the instructions for your browser in **Settings**.

The dashboard works offline. Bookmarks live in your browser. Export a JSON backup before moving the file or changing browsers. To share Polka, send the release link.

![Polka start page with sample bookmarks](docs/preview.png)

[Optional covers](https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/Polka-Covers.zip) · [Polka with guides and plugin examples](https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/Polka.zip)

## Plugins

Choose **Add ▾ → Plugin block** or drop a news URL on the page. Import one of the six files in [examples](polka/examples/) or write a JSON block yourself. Live browser feeds work independently of the Hub. Local plugins work offline. The optional Hub provides named feeds, market data and read-only tokens for remote access. See the [plugin and token guide](docs/PLUGINS.md).

## Optional Polka Hub

To monitor Linux hosts over SSH, follow the [Hub installation and first host guide](hub/INSTALL.md). One bootstrap script installs and updates the service in /opt/polka-hub or in your home directory without sudo.

## Banner

Open Settings → Greeting, clock and theme. Leave the greeting blank for a time-based greeting or enter your own text. The optional clock next to the date uses device time.

For the Daylight theme, select a city or enter latitude and longitude in decimal degrees. Use negative numbers for south and west. Polka calculates solar elevation offline and gradually blends light and dark themes at dawn and dusk. You can also select Daylight from the theme menu. Banner preferences stay in this browser and are excluded from HTML and JSON exports.

## What you can do

- Organize bookmarks into profiles and groups. Drag links between groups and drop groups onto profile tabs.
- Set a visible row count for each group. Scroll to additional links or find them using search.
- Filter favorites, hide URLs and select which links open separately.
- Search local bookmarks as you type. Enter submits a web search through Google, Bing or Yandex.
- Set a profile cover and choose a light, dark, system or daylight theme.

## Keep your data

Browser storage belongs to the current browser and location. Moving the file or switching browser profiles can make bookmarks appear missing. Export your JSON first. Keep backups outside the source folder.

**Share the clean build.** HTML downloads from the running app include personal data, as do JSON backups. The clean build starts empty and has its own storage key. Import replaces the current data after confirmation.

For automatic JSON saves, use a browser with file picker support and choose a new filename. On another computer you can connect an existing JSON via a locally synced folder. Concurrent changes can conflict. Keep a backup and review both versions before reconnecting. Safari users can use manual JSON export and import.

## Project layout

- [polka/](polka/) contains the dashboard, with plain JavaScript, CSS, HTML, translations, examples and tests. No browser libraries or Node.js installation are needed to open the finished page.
- [hub/](hub/) contains the optional Python service, collector, installers and monitoring assets.
- Node.js builds the HTML using built-in modules. Playwright is a development dependency for browser tests. Run `npm run build` to produce `dist/Polka.html` and `build/Polka.html` with examples.

See [Contributing](CONTRIBUTING.md) for builds and tests and [Releases](docs/RELEASE.md) for publishing.

## License

No open-source license has been selected. Ask the project owner before redistributing or modifying the code beyond permissions already granted.
