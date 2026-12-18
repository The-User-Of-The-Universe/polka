# Polka

A bookmark start page that works offline in your browser. No installation, account or server required.

**[Download Polka with 13 covers](https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/polka.zip)** · [Инструкция на русском](README.ru.md)

1. **Extract the entire ZIP** to a permanent folder such as Documents/polka. On Windows, right-click and choose **Extract All**. On Mac, double-click the ZIP.
2. **Double-click polka.html** in the extracted folder to open it in your browser.
3. **Click Add**, name your first group and save your first bookmark.

**Change the cover** using the picture icon on the banner. Click **Choose image** and select a PNG in `covers`. Preview all 13 options in `covers/gallery.html`.

**For new tabs**, go to Settings → Open Polka in new tabs.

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
