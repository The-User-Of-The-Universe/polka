const { chromium, webkit } = require("playwright");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");

async function check(engine) {
  const browser = await engine.launch(engine === chromium && process.env.POLKA_CHROME
    ? { channel: "chrome" } : {});
  try {
    const context = await browser.newContext();
    const requests = [];
    let unblocked = false;
    await context.addInitScript(() => {
      // Playwright omits /favicon.ico requests unless the URL has a query.
      const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
      Object.defineProperty(HTMLImageElement.prototype, "src", {
        ...src,
        set(value) { src.set.call(this, value.endsWith("favicon.ico") ? value + "?test" : value); },
      });
    });
    await context.route(/^https?:/, route => {
      const url = new URL(route.request().url());
      if (url.hostname !== "cache.test") return route.abort();
      requests.push(url.pathname);
      const ok = url.pathname === "/custom.png" ||
        ((unblocked || url.port === "8124") && url.pathname === "/favicon.svg");
      return route.fulfill({
        status: ok ? 200 : 404, headers: { "Cache-Control": "no-store" },
        contentType: "image/svg+xml",
        body: ok ? '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"/>' : "",
      });
    });
    const file = pathToFileURL(path.resolve(__dirname, "../../dist/polka.html")).href;
    const p = await context.newPage();
    p.setDefaultTimeout(5000);
    await p.goto(file);
    await p.evaluate(() => commit(check({ version: 1, groups: [{
      name: "Test", type: "home", color: 0,
      links: [8123, 8124].map(port => ({
        name: String(port), url: "https://cache.test:" + port + "/private?data=secret",
      })),
    }] })));
    const ready = page => page.waitForFunction(() =>
      document.querySelector(".badge img")?.retryAt > Date.now() &&
      document.querySelectorAll(".badge img.loaded").length === 1);
    await ready(p);
    assert.deepEqual(await p.evaluate(()=>["mail.example.co.uk","app.mail.ru","user.github.io","a.user.github.io","10.0.0.1","private.lan","private.example.org:8000"].map(h=>linkPreviews.iconRoot(new URL("https://"+h))||null)),["https://example.co.uk","https://mail.ru","https://user.github.io","https://user.github.io",null,null,null]);
    assert.equal(requests.length, 7);
    requests.length = 0;
    const next = await context.newPage();
    next.setDefaultTimeout(5000);
    await next.goto(file);
    await ready(next);
    assert.deepEqual(requests, ["/favicon.svg"]);
    await next.evaluate(() => {
      const keys = Object.keys(localStorage).filter(k => k.startsWith(iconPrefix));
      if (keys.length !== 2 || JSON.stringify(state).includes("retryAt")) throw Error("cache");
      for (const k of keys) {
        const item = JSON.parse(localStorage.getItem(k));
        if (item.index === -1) {
          if (Math.abs(item.until - Date.now() - 86400000) > 30000) throw Error("expiry");
          item.until = Date.now() - 1;
          localStorage.setItem(k, JSON.stringify(item));
        }
      }
    });
    requests.length = 0;
    await next.reload();
    await ready(next);
    assert.equal(requests.length, 6);
    requests.length = 0;
    unblocked = true;
    await next.locator(".row").first().hover();
    await next.locator(".edit").first().click();
    await next.click("#actions .primary");
    await next.waitForFunction(() => document.querySelectorAll(".badge img.loaded").length === 2);
    assert.deepEqual(requests, ["/favicon.ico", "/favicon.svg"]);
    requests.length = 0;
    await next.evaluate(() => {
      current().groups[0].links[0].iconUrl = "https://cache.test:8123/custom.png";
      render();
    });
    await next.waitForFunction(() => document.querySelectorAll(".badge img.loaded").length === 2);
    assert.deepEqual(requests, ["/custom.png"]);
    console.log(engine.name(), "favicon cache PASS");
  } finally { await browser.close(); }
}
check(chromium).then(() => check(webkit)).catch(error => { console.error(error); process.exitCode = 1; });
