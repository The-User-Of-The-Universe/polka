const { chromium, webkit } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
async function run(engine) {
  const browser = await engine.launch(
    engine === chromium && process.env.POLKA_CHROME
      ? { channel: "chrome" }
      : {},
  );
  try {
    const p = await browser.newPage({ viewport: { width: 1140, height: 800 } });
    p.setDefaultTimeout(5000);
    const errors = [], requests = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route(/^https?:/, (r) => {
      const req = r.request();
      if (
        req.resourceType() !== "fetch" ||
        new URL(req.url()).hostname === "api.github.com"
      ) return r.abort();
      requests.push(req.url());
      const headers = { "access-control-allow-origin": "*" };
      if (req.url() === "https://news.example.org/article") {
        return r.fulfill({
          contentType: "text/html",
          headers,
          body:
            '<title>Fallback</title><!-- <meta property="og:title" content="Ignore"> --><script>const sample = "<meta name=description content=Ignore>"</script><meta onload="window.untrusted=true" property="og:title" content="News &amp; events"><meta name="description" content="About the article"><meta property="og:image" content="/cover.webp"><script>window.untrusted=true</script><body onload="window.untrusted=true"><img src="/unused" onerror="window.untrusted=true">',
        });
      }
      if (req.url() === "https://news.example.org/cover.webp") {
        return r.fulfill({
          headers,
          path: path.resolve(__dirname, "../covers/office.webp"),
          contentType: "image/webp",
        });
      }
      return r.abort();
    });
    await p.goto(
      pathToFileURL(path.resolve(__dirname, "../../dist/polka.html")).href,
    );
    await p.evaluate(() => {
      current().groups = [{
        name: "News",
        type: "folder",
        color: 0,
        links: [
          "https://news.example.org/article",
          "https://192.168.1.12",
          "https://wiki.local/",
          "https://docs.example.org/",
          "https://example.org/?token=private",
          "http://example.org/",
        ].map((url, i) => ({
          name: "Page " + i,
          url,
          color: 0,
          sourcePath: "Bar / Work",
        })),
      }];
      commit();
    });
    const rows = p.locator(".row a");
    await rows.first().hover();
    await p.waitForTimeout(900);
    assert.deepEqual(requests, []);
    await p.click("#settings");
    await p.click("#pref-search");
    assert.equal(await p.isChecked("#enablePreviews"), false);
    await p.check("#enablePreviews");
    assert.equal(await p.inputValue("#previewDelay"), "800");
    await p.fill("#previewDelay", "300");
    await p.press("#previewDelay", "Tab");
    await p.click("#close");
    await p.reload();
    await p.evaluate(() => {
      window.violations = [];
      document.addEventListener("securitypolicyviolation", e => window.violations.push(e.violatedDirective));
      const policy = document.createElement("meta");
      policy.httpEquiv = "Content-Security-Policy";
      policy.content = "script-src 'self'";
      document.head.append(policy);
    });
    await rows.first().hover();
    await p.mouse.move(1, 1);
    await p.waitForTimeout(380);
    assert.deepEqual(requests, []);
    for (const index of [1, 2, 4, 5]) {
      await rows.nth(index).hover();
      await p.waitForTimeout(380);
      assert.equal(await p.locator("#linkPreview").count(), 0);
    }
    assert.deepEqual(requests, []);
    await rows.first().hover();
    await p.waitForFunction(() =>
      document.querySelector("#linkPreview img")?.naturalWidth > 0
    );
    assert.equal(await p.textContent("#linkPreview b"), "News & events");
    assert.equal(await p.textContent("#linkPreview p"), "About the article");
    assert((await p.innerText("#linkPreview")).includes("Bar / Work"));
    assert.equal(await p.evaluate(() => window.untrusted), undefined);
    assert.equal(requests.length, 2);
    assert.deepEqual(await p.evaluate(() => window.violations), []);
    await p.keyboard.press("Escape");
    assert.equal(await p.locator("#linkPreview").count(), 0);
    assert.match(await rows.first().getAttribute("title"), /Bar \/ Work/);
    await rows.nth(3).hover();
    await p.waitForSelector("#linkPreview");
    assert.equal(await p.textContent("#linkPreview b"), "Page 3");
    await rows.first().hover();
    await p.waitForSelector("#linkPreview img");
    assert.equal(requests.length, 3);
    await p.click("#settings");
    await p.click("#pref-search");
    assert.equal(await p.inputValue("#previewDelay"), "300");
    await p.uncheck("#enablePreviews");
    await p.click("#close");
    await rows.first().hover();
    await p.waitForTimeout(400);
    assert.equal(await p.locator("#linkPreview").count(), 0);
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "opt-in, delay, private hosts, metadata, cache and fallback PASS",
    );
  } finally {
    await browser.close();
  }
}
run(chromium).then(() => run(webkit)).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
