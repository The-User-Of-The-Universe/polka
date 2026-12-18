# Contributing

Use Node.js 24 and run `npm run bootstrap`, `npm run setup:browsers`, then `npm test`. The HTML build itself uses only built-in Node modules.

## Source map

Dashboard sources live in `polka/`. JavaScript is in `js/`, styles in `css/`, translations in `locales/` and browser tests in `tests/`. Generated demo files go to `build/` and clean pages to `dist/`.

The Python service lives in `hub/`. Its subfolders separate the collector, static assets, installers, systemd units, packaging and tests. Run `python3 hub/packaging/build-bootstrap.py` after the dashboard build to build the single release installer in `hub-release/`.

| Files | Responsibility |
| --- | --- |
| template.html, style.css, hills.js | Static layout, theme and generated landscape |
| app.js, forms.js | State validation, rendering, drag and drop, editing and export |
| autosave.js | Optional file binding, queued writes and external changes |
| translations.json, i18n.js | Strings, locale selection and formatting |
| banner.js | Greeting, clock and solar theme |
| artwork/, covers/, previews.json | Original PNGs, optimized WebP covers and embedded thumbnails |
| hub/ | Optional Linux monitoring service and collectors |
| plugins.js, plugins.css, plugin-examples.js | Block definitions, background requests, rendering and trusted adapters |
| demos.js, build.js | Sample data and standalone builds |

The builder packages a fixed set of source files. Never use a browser export as a build input. Use reserved test domains and sample data. Keep database migrations compatible with existing backups.

Translations are keyed by message ID. Each array is ordered **ru, en, de, fr, it, es, zh-CN**. Preserve numbered placeholders such as `{0}`. Do not insert HTML in translations. The build verifies the number of values and matching placeholders. Keep user-entered names unchanged.

Run `node polka/pack-covers.cjs` with Playwright Chromium after changing source artwork. Run `npm run build` to refresh both pages and the cover files.

## Checks

Use a regular hyphen (-) in place of U+2014 throughout the project. Run `python3 .github/check-text.py` to check tracked files.

- `plugins.test.cjs` checks feed permissions, drop handling, offline fallback, local imports, watchlists and responsiveness while the Hub is delayed.

- `test.cjs` covers the interface, search routing, groups, reordering, themes, covers, export and import.
- `autosave.test.cjs` uses real browser storage streams with substitute desktop pickers.
- `share.test.cjs` checks isolation from the demo profile and its connected file.
- `languages.test.cjs` checks all languages and preserves user-supplied names in Chromium and WebKit.
- `banner.test.cjs` checks greetings, the clock and solar transitions.
- For the Hub, install FastAPI, Uvicorn and Paramiko in a Python 3.11+ virtual environment. Run `python3 hub/tests/test_hub.py` and `node hub/tests/browser.test.cjs` with the environment activated. These checks use generated test keys on loopback.

WebKit testing does not cover every behavior of Safari on macOS. If Chrome is already installed, set POLKA_CHROME=1 to use its channel for Chromium checks. WebKit is still needed.

Describe the change and tests in a pull request. Use only sample data in screenshots. Keep generated files and private backups out of Git. Confirm contribution terms with the owner before submitting code while licensing is undecided.
