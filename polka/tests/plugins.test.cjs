const { chromium, webkit } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
async function run(engine) {
  const b = await engine.launch(
    engine === chromium && process.env.POLKA_CHROME
      ? { channel: "chrome" }
      : {},
  );
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
    p.setDefaultTimeout(4500);
    const errors = [], calls = [];
    let unavailable = false, hubCode = 200;
    p.on("pageerror", (e) => errors.push(e.message));
    let release;
    const wait = new Promise((resolve) => release = resolve);
    await p.route(/^https?:/, async (r) => {
      const req = r.request(), url = new URL(req.url());
      calls.push(url.pathname);
      const headers = {
        "access-control-allow-origin": "*",
        "access-control-allow-headers": "Authorization, X-Polka, Content-Type",
        "access-control-allow-methods": "GET, POST, OPTIONS",
      };
      if (req.method() === "OPTIONS") {
        return r.fulfill({ headers, status: 204 });
      }
      if (url.host === "hub.example") {
        assert.equal(req.headers().authorization, "Bearer polka_example_token");
        if (url.pathname.endsWith("/status")) {
          await wait;
          if (hubCode === 0) return r.abort();
          if (hubCode === -1) return r.fulfill({ headers, body: "<html>Not an API</html>" });
          if (hubCode !== 200) return r.fulfill({ headers, status: hubCode });
          return r.fulfill({
            headers,
            json: { hosts: [], now: 0, interval: 300, role: "viewer" },
          });
        }
        return r.fulfill({
          headers,
          json: {
            body: JSON.stringify([{ title: "From Hub" }]),
            label: "News",
            fetched: 1700000000,
          },
        });
      }
      assert(!req.headers().authorization);
      if (unavailable) return r.abort();
      if (url.pathname === "/site") {
        return r.fulfill({
          headers,
          contentType: "text/html",
          body:
            '<html><head><link rel="alternate" type="application/atom+xml" href="/atom"></head></html>',
        });
      }
      if (url.pathname === "/atom") {
        return r.fulfill({
          headers,
          contentType: "application/atom+xml",
          body:
            '<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Dropped site</title><link href="https://example.org/news"/></entry></feed>',
        });
      }
      if (url.pathname.endsWith(".xml")) {
        return r.fulfill({
          headers,
          body:
            "<rss><channel><item><title>Test headline</title><link>https://example.org/article</link></item><item><title>Plain text</title><link>javascript:alert(1)</link></item></channel></rss>",
          contentType: "application/xml",
        });
      }
      return r.fulfill({
        headers,
        json: [{
          symbol: "MSFT",
          bid: 15.3,
          ask: 15.35,
          last: 15.31,
          volume: 193000,
          timestamp: "2026-06-01T14:20:00Z",
        }],
      });
    });
    await p.goto(pathToFileURL(path.join(__dirname, "../../dist/polka.html")).href);
    const add = async (kind) => {
      await p.click("#expand");
      await p.click("#newplugin");
      await p.selectOption("#pluginKind", kind);
    };
    const save = () => p.click("#actions .primary");
    await add("ownPlugin");
    await save();
    assert.equal(await p.locator(".pLine").count(), 2);
    await p.click("#add");
    await p.waitForSelector("#url");
    await p.fill("#firstGroup", "Bookmarks");
    await p.fill("#name", "Polka docs");
    await p.fill("#url", "https://example.org");
    await save();
    await add("politics");
    assert.equal(await p.inputValue("#feedTimer"), "300");
    await p.fill("#feedTimer", "10");
    await p.fill("#pluginSource", "https://data.example/news.xml");
    await save();
    assert(!calls.includes("/news.xml"));
    await p.getByText("Allow requests").click();
    await p.getByText("Test headline").waitFor();
    assert.equal(await p.locator("a.pLine").count(), 2);
    const feed = p.locator(".pContent[data-next]").first();
    await feed.waitFor();
    const delay = await feed.evaluate(n => Number(n.dataset.next) - Date.now());
    assert(delay > 0 && delay <= 10000);
    await feed.evaluate(n => { n.dataset.next = "1"; });
    // A premature tick must respect the per-feed cache lifetime.
    await feed.evaluate(n => n.tick());
    assert.equal(calls.filter(x => x === "/news.xml").length, 1);
    assert(await p.evaluate(() => [0,10,86400].every(dashboard.validInterval)));
    assert(await p.evaluate(() => [-1,1,9,10.5,86401].every(n => !dashboard.validInterval(n))));
    await add("stocks");
    await p.fill("#symbols", "msft, AAPL");
    await p.fill(
      "#pluginSource",
      "https://data.example/quotes?symbols={symbols}",
    );
    await save();
    await p.getByText("Allow requests").click();
    await p.getByText("193,000").waitFor();
    assert.match(await p.innerText(".priceGrid >> nth=0"), /15\.35/);
    assert.match(await p.innerText(".priceGrid >> nth=1"), /-/);
    await add("finance");
    await p.selectOption("#pluginMode", "hub");
    await save();
    assert.equal(await p.locator(".pContent").count(), 4);
    await p.click("#settings");
    const indicator = p.locator("#hubSettings");
    const hubState = async (status, title) => {
      await p.waitForSelector('#hubSettings[data-status="' + status + '"]');
      const tip = await indicator.getAttribute("title");
      assert.match(tip, title);
      assert(!tip.includes("polka_example_token"));
    };
    await hubState("disconnected", /Not connected/);
    await p.getByRole("button", { name: "Polka Hub", exact: true }).click();
    await p.fill("#hubOrigin", "https://hub.example");
    await p.fill("#remoteToken", "polka_example_token");
    await save();
    await p.fill("#query", "docs");
    assert.equal(await p.locator("article").count(), 1);
    await p.fill("#query", "");
    await p.click("#settings");
    await hubState("connecting", /Connecting/);
    release();
    await hubState("connected", /Connected.*No servers yet/);
    await p.click("#close");
    await p.getByText("Allow requests").click();
    await p.getByText("From Hub").waitFor();
    await require("./export-folder.cjs")(p, "dist");
    const exported = await p.evaluate(async () => {
      let html;
      const old = download;
      download = (_, __, s) => html = s;
      await portable();
      download = old;
      return html + JSON.stringify(localStorage);
    });
    assert(!exported.includes("polka_example_token"));
    assert(!exported.includes("From Hub"));
    assert(await p.evaluate(() =>
      document.querySelector("#hub").getBoundingClientRect().top >=
      document.querySelector("#hero").getBoundingClientRect().bottom
    ));
    const updateStatus = async (code, status, title) => {
      hubCode = code;
      await p.locator("#hub").getByRole("button", { name: "Refresh", exact: true }).click();
      await p.click("#settings");
      await hubState(status, title);
      await p.click("#close");
    };
    await updateStatus(503, "error", /HTTP 503/);
    await updateStatus(404, "error", /HTTP 404.*proxy/);
    await updateStatus(-1, "error", /Invalid Hub response/);
    await updateStatus(0, "error", /network/);
    await updateStatus(200, "connected", /Connected/);
    await p.getByRole("button", { name: "Sign out" }).click();
    await p.click("#settings");
    await hubState("disconnected", /Not connected/);
    await p.click("#close");
    assert.equal(await p.getByText("From Hub").count(), 0);
    unavailable = true;
    await p.reload();
    await p.getByText("Test headline").waitFor();
    await p.getByText(/Cached copy/).first().waitFor();
    assert.equal(await p.locator(".pContent").count(), 4);
    if (process.env.PLUGIN_SCREEN) {
      await p.screenshot({ path: process.env.PLUGIN_SCREEN, fullPage: true });
    }
    await p.setViewportSize({ width: 375, height: 812 });
    assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    await p.locator(".top").first().hover();
    await p.locator(".top .editGroup").first().click();
    await p.fill(
      "#pluginJson",
      '{"version":1,"view":"list","mode":"browser","source":"http://example.org"}',
    );
    await save();
    assert(await p.isVisible("#error"));
    await p.click("#close");
    await add("ownPlugin");
    await p.setInputFiles(
      "#pluginFile",
      path.join(__dirname, "../examples", "milestones.json"),
    );
    await p.waitForFunction(() =>
      document.querySelector("#name").value === "Milestones"
    );
    await save();
    await p.getByText("Next review").waitFor();
    unavailable = false;
    await p.evaluate(() => {
      const e = new Event("drop", { bubbles: true, cancelable: true });
      Object.defineProperty(e, "dataTransfer", {
        value: {
          types: ["text/uri-list"],
          getData: () => "https://data.example/site",
        },
      });
      document.querySelector("#groups").dispatchEvent(e);
    });
    assert.equal(await p.inputValue("#pluginKind"), "newsFeed");
    assert.equal(
      await p.inputValue("#pluginSource"),
      "https://data.example/site",
    );
    await save();
    assert(!calls.includes("/site"));
    await p.getByText("Allow requests").click();
    await p.getByText("Dropped site").waitFor();
    assert.equal(
      await p.getByText("Dropped site").evaluate((el) => el.closest("a").href),
      "https://example.org/news",
    );
    assert.deepEqual(errors, []);
    console.log(engine.name(), "plugins PASS");
  } finally {
    await b.close();
  }
}
run(chromium).then(() => run(webkit)).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
