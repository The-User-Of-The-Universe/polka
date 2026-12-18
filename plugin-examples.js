// Trusted build-time extension. A JSON plugin selects it by name.
plugins.register("milestones", (items, { language }) => {
  return items.map(({ title, date }) => {
    const end = new Date(date);
    const days = Math.ceil((end.getTime() - Date.now()) / 86400000);
    return {
      title,
      detail: end.toLocaleDateString(language),
      value: new Intl.RelativeTimeFormat(language, { numeric: "auto" }).format(
        days,
        "day",
      ),
    };
  });
});

// Accept either a stock snapshots object or a normalized array of quote rows.
plugins.register("snapshots", (raw, { symbols }) => {
  if (Array.isArray(raw)) return raw;
  return symbols.map((symbol) => {
    const s = raw[symbol] || {};
    return {
      symbol,
      bid: s.latestQuote?.bp,
      ask: s.latestQuote?.ap,
      last: s.latestTrade?.p,
      volume: s.dailyBar?.v,
      timestamp: s.latestQuote?.t,
      lastTime: s.latestTrade?.t,
      volumeTime: s.dailyBar?.t,
    };
  });
});
