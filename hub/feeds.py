"""Read-only, operator-approved upstreams. The client supplies IDs, never URLs."""
import asyncio
import json
import os
import re
import time
from collections import OrderedDict
from urllib.parse import urlencode, urlsplit
from urllib.request import build_opener, HTTPRedirectHandler, Request

MAX_BYTES = 1024 * 1024
DEFAULTS = {
    "politics": "https://feeds.bbci.co.uk/news/politics/rss.xml",
    "finance": "https://feeds.bbci.co.uk/news/business/rss.xml",
}


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def read(url, headers=None, *, timeout=8, limit=MAX_BYTES):
    parts = urlsplit(url)
    if parts.scheme != "https" or not parts.hostname or parts.username or parts.password:
        raise ValueError("Expected HTTPS")
    req = Request(url, headers={"User-Agent": "PolkaHub/1.0", **(headers or {})})
    with build_opener(NoRedirect()).open(req, timeout=timeout) as response:
        if response.status != 200:
            raise ValueError("Unexpected response")
        payload = response.read(limit + 1)
        if len(payload) > limit:
            raise ValueError("Oversize feed")
        return payload.decode("utf-8-sig")


SUGGESTIONS = {
    "google": ("https://suggestqueries.google.com/complete/search?client=firefox&oe=utf-8&", "q"),
    "bing": ("https://api.bing.com/osjson.aspx?", "query"),
    "yandex": ("https://suggest.yandex.ru/suggest-ff.cgi?", "part"),
}


def suggestions(engine, text):
    base, param = SUGGESTIONS[engine]
    payload = json.loads(read(base + urlencode({param: text}), timeout=2, limit=65536))
    if not isinstance(payload, list) or len(payload) < 2 or not isinstance(payload[1], list):
        return []
    return [s for s in payload[1][:20] if isinstance(s, str) and 0 < len(s) <= 200]


def quotes(symbols):
    key = os.getenv("APCA_API_KEY_ID")
    secret = os.getenv("APCA_API_SECRET_KEY")
    if not key or not secret:
        raise LookupError("Missing market credentials")
    params = urlencode(dict(symbols=symbols, feed="iex"))
    payload = json.loads(read("https://data.alpaca.markets/v2/stocks/snapshots?" + params,
                              {"APCA-API-KEY-ID": key, "APCA-API-SECRET-KEY": secret}))
    rows = []
    for symbol in symbols.split(","):
        info = payload.get(symbol) or {}
        quote = info.get("latestQuote") or {}
        trade = info.get("latestTrade") or {}
        bar = info.get("dailyBar") or {}
        rows.append(dict(symbol=symbol, bid=quote.get("bp"), ask=quote.get("ap"),
                         last=trade.get("p"), volume=bar.get("v"), timestamp=quote.get("t"),
                         lastTime=trade.get("t"), volumeTime=bar.get("t")))
    return json.dumps(rows, allow_nan=False)


def fetch(data_dir, source, symbols):
    if source == "stocks":
        return "Alpaca · IEX · USD", quotes(symbols)
    sources = DEFAULTS.copy()
    path = data_dir / "feeds.json"
    if path.is_file():
        sources.update(json.loads(path.read_text(encoding="utf-8")))
    if source not in sources:
        raise LookupError("Unknown source")
    url = sources[source].replace("{symbols}", symbols)
    return urlsplit(url).hostname, read(url)


class FeedCache:
    def __init__(self):
        self.entries = OrderedDict()
        self.locks = [asyncio.Lock() for _ in range(4)]

    async def get(self, data_dir, source, symbols):
        if not re.fullmatch(r"[a-z][a-z0-9_-]{0,39}", source):
            raise ValueError("Invalid source")
        if source == "stocks" or symbols:
            if not re.fullmatch(r"[A-Z][A-Z0-9.-]{0,11}(,[A-Z][A-Z0-9.-]{0,11}){0,19}", symbols):
                raise ValueError("Invalid symbols")
        key = (source, symbols)
        async with self.locks[hash(key) % len(self.locks)]:
            previous = self.entries.get(key)
            if previous and previous["fetched"] + 300 > time.time():
                return previous
            label, body = await asyncio.to_thread(fetch, data_dir, source, symbols)
            item = dict(label=label, body=body, fetched=int(time.time()))
            self.entries[key] = item
            self.entries.move_to_end(key)
            while len(self.entries) > 32:
                self.entries.popitem(last=False)
            return item
