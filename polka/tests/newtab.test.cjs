const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");

async function run() {
  const dir = path.resolve(process.argv[2]);
  const manifest = JSON.parse(
    fs.readFileSync(path.join(dir, "manifest.json"), "utf8"),
  );
  assert(!manifest.host_permissions && !manifest.permissions);
  assert.equal(manifest.optional_host_permissions.length, 3);
  const context = await chromium.launchPersistentContext("", {
    channel: "chromium",
    headless: true,
    args: ["--disable-extensions-except=" + dir, "--load-extension=" + dir],
  });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const calls = [], errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route(/^https?:/, async (route) => {
      const url = new URL(route.request().url());
      calls.push(url.hostname);
      return route.fulfill({
        json: ["weather", [
          "weather",
          "weather tomorrow",
          "weather tomorrow",
          "weather forecast",
        ]],
      });
    });
    await page.goto("chrome://newtab/");
    await page.waitForSelector("#query");
    assert.equal(
      await page.evaluate(() => location.protocol),
      "chrome-extension:",
    );
    await page.click("#changeCover");
    await page.click(".coverGallery button[title=Office]");
    await page.waitForFunction(() =>
      document.querySelector("#cover").naturalWidth === 2172
    );
    await page.fill("#query", "weather");
    await page.waitForTimeout(450);
    assert.deepEqual(calls, []);
    await page.fill("#query", "");
    // Stub the browser permission prompt and network transport for CI.
    await page.evaluate(() => {
      chrome.permissions.request = async () => true;
      chrome.permissions.contains = async () => true;
      chrome.permissions.remove = async () => true;
      window.fetch = new Proxy(window.fetch, {
        apply(target, receiver, args) {
          const url = new URL(args[0], location.href);
          if (url.protocol !== "https:") {
            return Reflect.apply(target, receiver, args);
          }
          window.recorded ??= [];
          recorded.push([
            url.hostname,
            url.searchParams.get("q") || url.searchParams.get("query") ||
            url.searchParams.get("part"),
          ]);
          return Promise.resolve(
            Response.json(["weather", [
              "weather",
              "weather tomorrow",
              "weather tomorrow",
              "weather forecast",
            ]]),
          );
        },
      });
    });
    for (
      const [engine, hostname] of [["google", "suggestqueries.google.com"], [
        "bing",
        "api.bing.com",
      ], ["yandex", "suggest.yandex.ru"]]
    ) {
      await page.selectOption("#engine", engine);
      await page.click("#settings");
      assert.equal(await page.isChecked("#onlineHints"), false);
      await page.check("#onlineHints");
      await page.waitForSelector("#onlineHints:enabled");
      await page.click("#close");
      await page.fill("#query", "wea");
      await page.fill("#query", "weather");
      await page.locator("#suggestions [role=option]").nth(2).waitFor();
      assert.equal(await page.locator("#suggestions [role=option]").count(), 3);
      assert.deepEqual(await page.evaluate(() => recorded.splice(0)), [[
        hostname,
        "weather",
      ]]);
      await page.fill("#query", "another");
      await page.press("#query", "Escape");
      await page.waitForTimeout(400);
      assert.deepEqual(await page.evaluate(() => recorded), []);
      await page.fill("#query", "");
    }
    const download = await page.evaluate(async () => {
      let html;
      const previous = window.download;
      window.download = (name, type, value) => {
        html = value;
      };
      await portable();
      window.download = previous;
      return html.includes("function render()") &&
        !html.includes('<script src="app.js"');
    });
    assert(download);
    assert.deepEqual(errors, []);
    console.log("New tab, cover, suggestions, consent and export PASS");
  } finally {
    await context.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
