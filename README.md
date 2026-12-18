# Polka

[Русское руководство](README.ru.md) · [Setup and releases](docs/RELEASE.md) · [Privacy](PRIVACY.md)

Polka is a self-contained browser start page for bookmarks. It runs from a single HTML file and keeps your profiles, groups and covers in the browser. No account or hosted backend is required.

![Polka start page with sample bookmarks](docs/preview.png)

## Project layout

- [polka/](polka/) contains the dashboard, with plain JavaScript, CSS, HTML, translations, examples and tests. No browser libraries or Node.js installation are needed to open the finished page.
- [hub/](hub/) contains the optional Python service, collector, installers and monitoring assets.
- Node.js builds the HTML using built-in modules. Playwright is a development dependency for browser tests. Run `npm run build` to produce `dist/Polka-Clean.html` and `build/Polka.html` with examples.

## Downloads

Choose **Polka-Clean.zip** for the empty start page. **Polka-Covers.zip** includes 13 optional panoramic PNGs and an offline gallery. To use a picture, select a profile, click the picture button on the banner and open the PNG.

For monitoring, use **Polka-Hub.zip** on the monitoring machine. **Polka-Target.zip** is only needed for manual collector setup. The Hub can also send the collector over SSH.

## Plugins

Choose **Add ▾ → Plugin block** or drop a news URL on the page. Import one of the six files in [examples](polka/examples/) or write a JSON block yourself. Live browser feeds work independently of the Hub. Local plugins work offline. The optional Hub provides named feeds, market data and read-only tokens for remote access. See the [plugin and token guide](docs/PLUGINS.md).

## Optional Polka Hub

Download [bootstrap-hub.sh](https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/bootstrap-hub.sh) from the [latest release](https://github.com/The-User-Of-The-Universe/polka/releases/latest). On Debian with systemd run `sudo sh bootstrap-hub.sh` for the service in `/opt/polka-hub`. For an existing account without sudo run `sh bootstrap-hub.sh --user`. See the [first login and host guide](hub/INSTALL.md).

Install as an existing Linux user with `sh hub/install-user.sh` from the built release. The administrator can download a self-contained collector installer or use `deploy.py` with an existing trusted SSH login. See [installation and updates](hub/INSTALL.md).

The [Debian LXC installation guide](hub/INSTALL.md) covers the optional self-hosted dashboard. It polls selected Linux machines over SSH every five minutes. After building Polka, test the Hub with Python 3.11+ and OpenSSH. Install fastapi, uvicorn and paramiko in a virtual environment, then run `python3 hub/tests/test_hub.py` and `node hub/tests/browser.test.cjs`. Paramiko is only needed for the loopback test fixture.

## Banner

Open Settings → Greeting, clock and theme. Leave the greeting blank for a time-based greeting or enter your own text. The optional clock next to the date uses device time.

For the Daylight theme, select a city or enter latitude and longitude in decimal degrees. Use negative numbers for south and west. Polka calculates solar elevation offline and gradually blends light and dark themes at dawn and dusk. You can also select Daylight from the theme menu. Banner preferences stay in this browser and are excluded from HTML and JSON exports.

## Start using Polka

1. Extract the contents of a clean release into a permanent folder.
2. Open **Polka-Clean.html** in a desktop browser.
3. English is the default. To switch to Russian, German, French, Italian, Spanish or Simplified Chinese, open **Settings → Language**.
4. Select **Add** to create the first group and link. For new tabs, see the browser instructions inside Settings.

If you have the source ZIP, build it first using the commands below.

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

## Build from source

Use Node.js 22 or later. Version 24 is recommended. Building the HTML alone requires no installed npm dependencies.

```sh
npm run build
```

| Output | Purpose |
| --- | --- |
| `Polka-Clean.html` | Distributable, empty on first use |
| `dist/index.html` | Same clean page for static hosting |
| `Polka.html` | Development build with sample links |

For a development checkout, run `npm run bootstrap` to install locked test dependencies and build both versions. This uses `npm ci`, which replaces the checkout’s node_modules. Then run the browser tests.

```sh
npm run setup:browsers
npm test
```

Alternatively, run `./bootstrap.ps1 -Test` in Windows PowerShell or `sh bootstrap.sh --test` on macOS/Linux. On Linux you may need `npx playwright install --with-deps chromium webkit` for system libraries.

See [Contributing](CONTRIBUTING.md) for the code layout, localization and testing details. GitHub Actions builds and tests a clean artifact. Publishing is a separate manual step.

## License

No open-source license has been selected. Ask the project owner before redistributing or modifying the code beyond permissions already granted.
