# Polka plugins

Open **Polka-Clean.html** from disk. You can add links and work with local blocks without installing a server. The Hub is optional. Network requests run asynchronously, with timeouts, and only approved feeds are fetched.

## Add a block

Open **Add ▾ → Plugin block**. Pick a template, set the name and visible row count, then save. Extra rows scroll inside the card. Use the three dots to edit, move or delete a block. Drag its heading to reorder it or drop it on a profile tab. Favorites apply to bookmarks. The search field matches plugin names.

### Your own news

Drag a public HTTPS link from another page onto Polka, or choose **Custom news feed** and paste it. The editor opens before any feed request. Save, review the address on the card and click **Allow requests**. To pause it, open the block menu and click **Stop requests**. Permission applies to blocks sharing the same source and symbols within this Polka instance.

- Direct RSS, Atom and JSON Feed URLs work when the publisher allows browser requests. Polka can also discover an RSS, Atom or JSON Feed link declared in a public HTML page on the same origin. Both requests must be readable by the browser.
- Browser mode uses no cookies, Hub token or referrer. Use the final HTTPS URL. Redirects, pages behind logins, cross-origin feed discovery and pages built entirely with scripts are unsupported.
- If a browser request fails, try the publisher’s direct feed URL or configure a named Hub feed below. A normal article URL alone cannot supply a changing list of headlines.
- **Politics** uses WSJ Politics in browser mode and BBC Politics on the Hub. **Financial news** uses MarketWatch Top Stories in browser mode and BBC Business on the Hub. Check each publisher's usage terms before sharing or redistributing data.

A visible page checks for updates approximately every five minutes. **Refresh** asks for an update. The Hub can reuse an upstream response for five minutes. Browser feeds cache up to 24 recent responses in IndexedDB when supported, with a timestamp and cached-copy indicator. Use a local plugin for guaranteed offline availability. Hub data stays in tab memory. Closing a page stops its polling. Requests time out after 10 seconds for browser feeds and 12 seconds for the Hub.

### Stocks

Choose **Stocks**, enter up to 20 symbols separated by commas and select a source.

- **Sample data** shows fictional quotes to check the layout.
- **Browser** accepts a public HTTPS JSON endpoint with CORS. A literal `{symbols}` in the URL expands to the comma-separated watchlist, for example `https://example.org/quotes?symbols={symbols}`. Replace this placeholder domain with a real provider. The endpoint may also return a fixed dataset. Never put a private key or password in a plugin.
- **Polka Hub** with source ID `stocks` uses [Alpaca snapshots](https://docs.alpaca.markets/us/reference/stocksnapshots-1). Add APCA_API_KEY_ID and APCA_API_SECRET_KEY to the private hub.env file and restart the service. Use credentials allowed to read market data. The IEX feed is venue-specific. Volume is the latest daily bar’s share volume for this feed. It can differ from consolidated market volume. The quote, last trade and daily bar can have different timestamps. Hover over the corresponding values to inspect them. Missing values appear as a dash. Polka only reads snapshots and does not place orders.

The browser template accepts a JSON array like this fictional example or an Alpaca-style symbol map with latestQuote, latestTrade and dailyBar fields.

```json
[{"symbol":"XYZ","bid":12.10,"ask":12.12,"last":12.11,"volume":15000,"timestamp":"2026-01-05T15:30:00Z"}]
```

## Write a plugin

Use **Custom plugin · JSON** to edit a definition. The name and row controls take precedence over JSON fields. **Import JSON** and **Export JSON** work on one block. The separate backup menu handles your entire bookmark collection. Plugin definitions and local items are included in backups. Share only reviewed definitions. No executable code is imported from JSON.

```json
{
  "version": 1,
  "name": "Project board",
  "mode": "local",
  "view": "list",
  "limit": 4,
  "items": [
    {"title": "Tasks", "detail": "This week", "value": "6 open"},
    {"title": "Documentation", "url": "https://example.org/"}
  ]
}
```

| Field | Meaning |
| --- | --- |
| version | 1 |
| mode | local, browser, hub or sample |
| view | list, news or quotes |
| items | Array of local data |
| source | Public HTTPS URL for browser or approved source ID for hub |
| symbols | Uppercase list for quotes |
| adapter | Name of an optional trusted transform |
| options | Custom settings passed to that transform |
| limit | Visible rows, 1–20 |

For lists and news return an array or an object containing an items array. Rows have title, optional detail, value and a public HTTP(S) link in url. Titles and details are displayed as text. The first 100 list rows are used. Network payloads are limited to 1 MiB. Use the examples directory for ready-to-import files, including a local milestones countdown.

### Custom JavaScript

In the source checkout, add a trusted transform to **polka/js/plugin-examples.js** and run `npm run build`. The callback receives a copy of the parsed data and a context with language, symbols and options. Return an array synchronously. Keep the function fast and use the browser or Hub transport for network requests.

```js
plugins.register("releases", (data, { options }) =>
  data.releases.map(r => ({
    title: r.name,
    value: options.prefix + r.version,
    url: r.homepage
  }))
);
```

Set `"adapter": "releases"` and `"options": {"prefix":"v"}` on a list plugin whose source returns a releases array. A missing adapter affects only that block. Bundled JavaScript has the same privileges as Polka. Review source changes before building. The JSON editor never executes arbitrary scripts.

## Optional Hub sources

Sign in to hosted Polka, or use a standalone token as described below. The server accepts source IDs only. To add a trusted feed that lacks CORS, create **feeds.json** inside the Hub data directory. Use ~/.local/share/polka-hub/data for a user installation or /var/lib/polka-hub for a system installation.

```json
{
  "economy": "https://feeds.bbci.co.uk/news/business/economy/rss.xml"
}
```

Choose **Custom news feed → Polka Hub**, enter `economy` and allow the request. Use direct, trusted public HTTPS feeds. Every authenticated viewer and remote token can read the configured responses. Do not include internal management endpoints, private data, or secrets. The built-in stocks ID is reserved. Restrict the Hub’s outbound connectivity to intended sources and targets.

## Read-only remote access

1. Sign in to the **private** Hub as administrator. Open **Access tokens**, give the device a name and click **Create**. Copy the value immediately. The Hub stores a digest and displays the original once. Tokens expire after 30 days. Delete a token in the same panel to revoke it.
2. For access over the internet, use a dedicated HTTPS hostname with a trusted certificate, rate limiting and a small request body limit. Allow only the two exact paths and methods below, including OPTIONS. Block everything else on that public hostname. Keep the dashboard, login and administration on the private network. Forward Authorization and X-Polka and disable logging of credentials and caching of responses. Do not expose port 8787 directly.
3. In standalone Polka open **Settings → Polka Hub** and enter the HTTPS origin without a path and the token. It stays in memory until sign-out, tab close or reload. The token grants read access to **all monitored host names, metrics and configured feeds**. It grants no management rights. Create a different token per device. A token is a secret. Never paste one into a plugin URL, JSON file, screenshot or repository.

| Remote route | Purpose |
| --- | --- |
| GET /api/public/v1/status | Cached monitoring snapshot |
| POST /api/public/v1/plugin | Named feed with JSON body such as {"source":"finance"} |

The remote routes require an Authorization header with the Bearer scheme. POST also requires X-Polka set to 1. Browser requests omit cookies. The remote API accepts cross-origin requests for standalone files, while private routes use the existing same-origin session. If public access is unnecessary, use a VPN or keep the Hub private.

References include [browser CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS), [bearer token usage](https://www.rfc-editor.org/rfc/rfc6750), [OWASP REST guidance](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html) and [Alpaca market data fields](https://docs.alpaca.markets/us/docs/real-time-stock-pricing-data).
