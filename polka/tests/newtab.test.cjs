const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");

// Exercise the packaged popup and its real extension storage. Only the active
// tab result and native disk chooser are replaced with deterministic fixtures.
async function testQuickSave(context, page, manifest) {
  const target = await page.evaluate(
    (file) => chrome.runtime.getURL(file),
    manifest.action.default_popup,
  );
  await page.evaluate(() => {
    window.showSaveFilePicker = async () =>
      (await navigator.storage.getDirectory()).getFileHandle("test.json", {
        create: true,
      });
    window.testBackup = async () =>
      JSON.parse(await (await (await showSaveFilePicker()).getFile()).text());
  });
  await page.click("#expand");
  await page.click("#newprofile");
  await page.fill("#name", "Projects");
  await page.click("#actions .primary");
  await page.click("#settings");
  await page.click("#jsonMenu summary");
  await page.getByText("JSON autosave", { exact: true }).click();
  await page.getByText("Create new JSON", { exact: true }).click();
  await page.waitForSelector('#jsonStatus[data-level="ok"]:visible');

  async function open(url) {
    const p = await context.newPage();
    p.setDefaultTimeout(5000);
    await p.addInitScript((url) => {
      chrome.tabs.query = async (opts) =>
        opts.active && opts.currentWindow ? [{ url, title: "Test page" }] : [];
    }, url);
    await p.goto(target);
    await p.waitForSelector("#fields:not(:empty)");
    return p;
  }
  const url = "https://example.org/path?q=1#section";
  const first = await open(url);
  assert.equal(await first.inputValue("#quickProfile"), "1");
  assert.equal(await first.inputValue("#name"), "Test page");
  await first.fill("#name", "Quick test");
  await first.fill("#groupName", "Library");
  await first.check("#fav");
  await first.click("#actions .primary");
  await page.waitForSelector(".row .on");
  assert.equal(await page.getAttribute(".row a", "href"), url);
  await page.waitForFunction(async () =>
    (await testBackup()).profiles[1].groups[0]?.links[0]?.name === "Quick test"
  );
  const second = await open(url);
  assert(await second.isDisabled("#actions .primary"));
  await second.selectOption("#quickProfile", "0");
  await second.selectOption("#quickGroup", { label: "Bar" });
  await second.click("#actions .primary");
  await page.waitForFunction(async () =>
    (await testBackup()).profiles[0].groups[0].links.length === 2
  );
  assert.equal(await page.evaluate(() => state.active), 1);
  const blocked = await open("chrome://settings/");
  assert.equal(await blocked.locator("#actions button").count(), 0);
  await blocked.close();
  console.log(
    "Toolbar popup, profile, group, duplicate prevention and JSON PASS",
  );
}

async function run() {
  const dir = path.resolve(process.argv[2]);
  const manifest = JSON.parse(
    fs.readFileSync(path.join(dir, "manifest.json"), "utf8"),
  );
  assert(!manifest.host_permissions);
  assert.deepEqual(manifest.permissions, ["activeTab"]);
  assert.equal(manifest.action.default_popup, "newtab/save.html");
  for (const size of [16, 24, 32, 48, 128]) {
    const png = fs.readFileSync(
      path.join(dir, manifest.action.default_icon[size]),
    );
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
  }
  assert.deepEqual(manifest.optional_permissions, ["bookmarks"]);
  assert.equal(manifest.optional_host_permissions.length, 4);
  assert(manifest.optional_host_permissions.includes("https://*/*"));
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
    assert.equal(await page.evaluate(() => document.activeElement.id), "query");
    await page.click("#changeCover");
    await page.getByText("Use a file in covers", { exact: true }).click();
    await page.fill("#coverFilename", "../outside.webp");
    await page.click("#actions .primary");
    await page.waitForSelector("#error:not(:empty)");
    await page.fill("#coverFilename", "ski.webp");
    await page.click("#actions .primary");
    await page.waitForSelector('#cover[src$="/covers/ski.webp"]');
    assert.equal(await page.evaluate(() => current().cover), "covers/ski.webp");
    await page.click("#changeCover");
    await page.click(".coverGallery button[title=Office]");
    await page.waitForFunction(() =>
      document.querySelector("#cover").naturalWidth === 2172
    );
    await page.fill("#query", "weather");
    await page.waitForTimeout(450);
    assert.deepEqual(calls, ["api.github.com"]);
    await page.fill("#query", "");
    await page.click("#settings");
    assert.equal(await page.isChecked("#enablePreviews"), false);
    await page.evaluate(() => {
      window.previewPermissions = [];
      chrome.permissions.request = async ({ origins }) => {
        previewPermissions.push(origins);
        return previewPermissions.length > 1;
      };
      chrome.permissions.remove = async ({ origins }) => {
        previewPermissions.push(origins);
        return true;
      };
    });
    await page.check("#enablePreviews", { trial: true });
    await page.click("#enablePreviews");
    await page.waitForSelector("#enablePreviews:enabled");
    assert.equal(await page.isChecked("#enablePreviews"), false);
    await page.check("#enablePreviews");
    await page.waitForSelector("#previewDelay:visible");
    await page.uncheck("#enablePreviews");
    assert.deepEqual(
      await page.evaluate(() => previewPermissions),
      Array(3).fill(["https://*/*"]),
    );
    await page.click("#close");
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
    await page.click("#expand");
    await page.click("#importBookmarks");
    await page.waitForSelector("#readBrowser");
    assert.equal(
      await page.evaluate(() => location.pathname),
      "/newtab/import.html",
    );
    await page.evaluate(() => {
      chrome.permissions.request = async () => false;
    });
    await page.click("#readBrowser");
    assert.match(await page.textContent("#error"), /access was not granted/);
    assert(await page.isEnabled("#bookmarkFile"));
    await page.evaluate(() => {
      window.accessLog = [];
      chrome.permissions.request = async ({ permissions }) => {
        accessLog.push("request " + permissions);
        return true;
      };
      chrome.permissions.remove = async ({ permissions }) => {
        accessLog.push("release " + permissions);
        throw Error("Test removal failure");
      };
      Object.defineProperty(chrome, "bookmarks", {
        value: {
          getTree: async () => [{
            children: [{
              title: "Bar",
              children: [
                {
                  title: "Old",
                  url: "https://old.example/",
                  dateLastUsed: Date.now() - 400 * 86400000,
                },
                {
                  title: "Docs",
                  url: "https://docs.example/",
                  dateLastUsed: Date.now() - 86400000,
                },
                { title: "Unknown", url: "https://unknown.example/" },
              ],
            }],
          }],
        },
      });
    });
    await page.click("#readBrowser");
    await page.waitForSelector("#sourceFolder");
    assert.match(await page.textContent("#fields"), /Could not revoke/);
    await page.selectOption("#sourceFolder", { label: "Bar" });
    await page.selectOption("#reviewSort", "oldFirst");
    assert.equal(await page.textContent("#reviewRows b"), "Old");
    await page.selectOption("#reviewSort", "recentFirst");
    assert.equal(await page.textContent("#reviewRows b"), "Docs");
    assert.match(
      await page.locator("#reviewRows label").last().innerText(),
      /Date unknown/,
    );
    await page.selectOption("#reviewPick", "unknown");
    assert(await page.locator("#reviewRows input").last().isChecked());
    await page.selectOption("#reviewPick", "90");
    assert.equal(await page.locator("#reviewRows input:checked").count(), 1);
    await page.click("#actions .primary");
    assert.equal(
      await page.getAttribute(".row a", "title"),
      "https://docs.example/\nBar",
    );
    assert.deepEqual(await page.evaluate(() => accessLog), [
      "request bookmarks",
      "release bookmarks",
    ]);
    assert.equal(await page.locator(".row").count(), 1);
    assert.equal(
      await page.getAttribute(".row a", "href"),
      "https://docs.example/",
    );
    assert(
      !await page.evaluate(() =>
        /dateLastUsed|opened|old.example/.test(JSON.stringify(state))
      ),
    );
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
    await testQuickSave(context, page, manifest);
    assert.deepEqual(errors, []);
    console.log("New tab, cover, suggestions, consent and export PASS");
  } finally {
    await context.close();
  }
}
// Seed only an isolated test profile. The fixture declares the permission
// at install time so CI can exercise the browser's actual bookmark tree.
async function testBookmarkTree() {
  const tmp = fs.mkdtempSync(
    path.join(require("node:os").tmpdir(), "polka-bookmarks-"),
  );
  const dir = path.join(tmp, "extension");
  try {
    fs.cpSync(path.resolve(process.argv[2]), dir, { recursive: true });
    const file = path.join(dir, "manifest.json");
    const manifest = JSON.parse(fs.readFileSync(file, "utf8"));
    manifest.permissions = manifest.optional_permissions;
    delete manifest.optional_permissions;
    fs.writeFileSync(file, JSON.stringify(manifest));
    const context = await chromium.launchPersistentContext("", {
      channel: "chromium",
      headless: true,
      args: ["--disable-extensions-except=" + dir, "--load-extension=" + dir],
    });
    try {
      const p = await context.newPage();
      p.setDefaultTimeout(8000);
      await p.route(/^https?:/, (r) => r.abort());
      await p.goto("chrome://newtab/");
      await p.waitForSelector("#query");
      const id = await p.evaluate(async () => {
        const folder = await chrome.bookmarks.create({ title: "Test folder" });
        const entry = await chrome.bookmarks.create({
          parentId: folder.id,
          title: "Sample",
          url: "https://sample.example/",
        });
        return entry.id;
      });
      await p.click("#expand");
      await p.click("#importBookmarks");
      await p.click("#readBrowser");
      await p.waitForSelector("#sourceFolder");
      const folder = await p.locator("#sourceFolder option").filter({
        hasText: "Test folder",
      }).textContent();
      await p.selectOption("#sourceFolder", { label: folder });
      await p.click("#actions .primary");
      assert.equal(
        await p.getAttribute(".row a", "title"),
        "https://sample.example/\n" + folder,
      );
      assert.equal(
        await p.getAttribute(".row a", "href"),
        "https://sample.example/",
      );
      await p.click(".removeLink");
      await p.click("#actions .primary");
      assert.equal(await p.locator(".row").count(), 0);
      assert.equal(
        await p.evaluate(
          async (id) => (await chrome.bookmarks.get(id))[0].title,
          id,
        ),
        "Sample",
      );
      console.log("Real Chromium bookmark tree and independent copy PASS");
    } finally {
      await context.close();
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });
  }
}
run().then(testBookmarkTree).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
