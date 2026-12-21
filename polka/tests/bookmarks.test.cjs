const { chromium, webkit } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

async function test(engine) {
  const browser = await engine.launch(
    engine === chromium && process.env.POLKA_CHROME
      ? { channel: "chrome" }
      : {},
  );
  try {
    const p = await browser.newPage({ viewport: { width: 2048, height: 900 } });
    p.setDefaultTimeout(5000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    let checks = 0, requests = 0, latest = "v0.100.1";
    await p.route(/^https?:/, (r) => {
      if (
        r.request().url() ===
          "https://api.github.com/repos/The-User-Of-The-Universe/polka/releases/latest"
      ) {
        checks++;
        return r.fulfill({
          json: { tag_name: latest },
          headers: { "access-control-allow-origin": "*" },
        });
      }
      if (
        r.request().url() ===
          "https://raw.githubusercontent.com/The-User-Of-The-Universe/polka/v0.100.1/polka/changes.json"
      ) {
        requests++;
        return r.fulfill({
          headers: { "access-control-allow-origin": "*" },
          json: {
            "0.1.0": { features: [["", "old"]] },
            "0.99.9": { features: [["", "intermediate"]] },
            "0.100.0": { fixes: [["", "<img src=x>"]] },
            "0.100.1": { fixes: [["", "fixed"]] },
            "0.100.2": { features: [["", "future"]] },
            "0.100.1-rc": { features: [["", "preview"]] },
          },
        });
      }
      return r.abort();
    });
    await p.goto(
      pathToFileURL(path.resolve(__dirname, "../../dist/polka.html")).href,
    );
    await p.waitForSelector("#settings #updateNotice");
    assert.equal(await p.textContent("#updateNotice"), "!");
    assert.match(await p.getAttribute("#settings", "aria-label"), /v0\.100\.1/);
    await p.hover("#settings");
    assert.match(
      await p.locator("#settings").evaluate((el) =>
        getComputedStyle(el, "::after").content
      ),
      /Polka v0\.100\.1 available/,
    );
    const top = await p.locator("#hero").boundingBox();
    await p.click("#settings");
    await p.click("#pref-updates");
    assert.equal(
      await p.getAttribute("#updateInfo a", "href"),
      "https://github.com/The-User-Of-The-Universe/polka/releases/tag/v0.100.1",
    );
    async function checkUpdateOrder() {
      assert.deepEqual(
        await p.locator(".prefUpdates :is(#checkUpdates,#autoUpdates,#notifyUpdates,output,#updateInfo,#installedNotes)")
          .evaluateAll(nodes => nodes.map(node => node.id || node.tagName)),
        ["checkUpdates", "autoUpdates", "notifyUpdates", "OUTPUT", "updateInfo", "installedNotes"],
      );
    }
    await p.waitForSelector("#updateInfo li");
    await checkUpdateOrder();
    assert.deepEqual(await p.locator("#updateInfo li").allTextContents(), [
      "fixed",
      "<img src=x>",
      "intermediate",
    ]);
    assert.equal(await p.locator("#updateInfo img").count(), 0);
    await p.uncheck("#notifyUpdates");
    assert.equal(await p.locator("#updateNotice").count(), 0);
    assert(await p.isChecked("#autoUpdates"));
    await p.reload();
    await p.click("#settings");
    await p.click("#pref-updates");
    assert(!await p.isChecked("#notifyUpdates"));
    await p.check("#notifyUpdates");
    await p.waitForSelector("#updateInfo li");
    assert.equal(requests, 1);
    await p.click("#updateInfo button:first-of-type");
    assert.equal(await p.isChecked("#autoUpdates"), false);
    assert.equal(await p.locator("#updateNotice").count(), 0);
    assert.equal(
      await p.getAttribute("#settings", "title"),
      "Settings",
    );
    await p.click("#close");
    assert.equal((await p.locator("#hero").boundingBox()).y, top.y);
    await p.reload();
    assert.equal(checks, 1);
    assert.equal(await p.locator("#updateNotice").count(), 0);
    await p.click("#settings");
    await p.click("#pref-updates");
    assert.equal(await p.isChecked("#autoUpdates"), false);
    assert.equal(
      await p.locator("#pref-updates").evaluate((b) =>
        b.previousElementSibling.textContent
      ),
      "Polka Hub",
    );
    await p.click("#checkUpdates");
    await p.waitForSelector("#fields output a");
    assert.equal(checks, 2);
    await p.check("#autoUpdates");
    await p.waitForSelector("#updateNotice");
    await p.click("#updateInfo button:last-of-type");
    assert.equal(await p.locator("#updateNotice").count(), 0);
    assert(await p.isChecked("#autoUpdates"));
    await p.click("#pref-appearance");
    await p.click('#columns [value="6"]');
    await p.reload();
    assert.equal(checks, 3);
    const cols = () =>
      p.locator("#groups").evaluate((el) =>
        getComputedStyle(el).gridTemplateColumns.split(" ").length
      );
    assert.equal(await cols(), 6);
    await p.setViewportSize({ width: 390, height: 800 });
    assert.equal(await cols(), 1);
    await p.setViewportSize({ width: 1200, height: 800 });
    assert.equal(await cols(), 3);
    async function choose() {
      await p.click("#expand");
      await p.click("#importBookmarks");
      assert.equal(await p.locator("#readBrowser").count(), 0);
      await p.setInputFiles("#bookmarkFile", {
        name: "export.html",
        mimeType: "text/html",
        buffer: Buffer.from(
          "<!DOCTYPE NETSCAPE-Bookmark-file-1><DL><p><DT><H3>Bar</H3><DL><p><DT><H3>Work</H3><DL><p>" +
            '<DT><A HREF="https://one.example">One</A><DT><A HREF="javascript:void(0)">Bad</A>' +
            '<DT><H3>Dev</H3><DL><p><DT><A HREF="https://two.example">Two</A><DT><A HREF="https://one.example/">Duplicate</A></DL></DL>' +
            '<DT><A HREF="https://three.example">Three</A></DL></DL>',
        ),
      });
      await p.selectOption("#sourceFolder", { label: "Bar / Work" });
    }
    const submit = () => p.click("#actions .primary");
    await choose();
    assert.match(
      await p.textContent("#preview"),
      /New links 2 · Duplicates 1 · Unsupported addresses 1/,
    );
    assert(await p.isDisabled("#reviewSort"));
    await p.selectOption("#reviewPick", "none");
    assert(await p.isDisabled("#actions .primary"));
    await p.check("#reviewRows input");
    assert.match(await p.textContent("#reviewPick option"), /1 of 2/);
    await p.uncheck("#nested");
    assert.match(
      await p.textContent("#preview"),
      /New links 1 · Duplicates 0 · Unsupported addresses 1/,
    );
    await p.check("#nested");
    await submit();
    assert.equal(await p.locator(".bookmarkPath").count(), 0);
    assert(
      !await p.locator("#groups").innerText().then((text) =>
        text.includes("Bar / Work")
      ),
    );
    assert.deepEqual(
      await p.locator(".row a").evaluateAll((rows) => rows.map((a) => a.title)),
      [
        "https://one.example/\nBar / Work",
        "https://two.example/\nBar / Work / Dev",
      ],
    );
    await p.click(".edit");
    await p.check("#hideUrl");
    await submit();
    await p.reload();
    assert.equal(await p.getAttribute(".row a", "title"), "One\nBar / Work");
    assert.equal(await p.locator(".row a").first().locator("em").count(), 0);
    await p.evaluate(() => {
      current().groups[0].visibleRows = 1;
      current().groups.push({
        name: "Manual",
        type: "folder",
        color: 0,
        links: [{ name: "Normal", url: "https://manual.example/", color: 0 }],
      });
      render();
    });
    const heights = await p.locator(".row").evaluateAll((rows) =>
      rows.map((row) => row.offsetHeight)
    );
    assert.equal(heights.length, 3);
    assert.equal(new Set(heights).size, 1);
    assert.equal(
      await p.locator(".scrollLinks").evaluate((el) => el.clientHeight),
      heights[0],
    );
    await p.reload();
    await choose();
    assert(await p.isDisabled("#actions .primary"));
    await p.selectOption("#sourceFolder", { label: "Bar" });
    await p.selectOption("#targetGroup", "0");
    await submit();
    assert.equal(await p.locator("article").count(), 1);
    assert.equal(await p.locator(".row").count(), 3);
    await p.locator(".row a").nth(1).evaluate((a) => {
      a.addEventListener("click", (e) => e.preventDefault());
      a.click();
    });
    await p.hover(".top");
    await p.click(".top .editGroup");
    await p.check("#sortByUsage");
    await submit();
    await p.reload();
    assert.match(await p.textContent(".row b"), /^Two/);
    await p.hover(".top");
    await p.click(".top .editGroup");
    await p.uncheck("#sortByUsage");
    await submit();
    assert.match(await p.textContent(".row b"), /^One/);
    await p.click(".removeLink");
    await p.click("#close");
    assert.equal(await p.locator(".row").count(), 3);
    await p.click(".removeLink");
    await submit();
    await p.reload();
    assert.equal(await p.locator(".row").count(), 2);
    await p.click("#expand");
    await p.click("#newprofile");
    await p.fill("#name", "Second");
    await submit();
    await choose();
    assert.match(
      await p.textContent("#preview"),
      /New links 1 · Duplicates 2 · Unsupported addresses 1/,
    );
    await p.click("#close");
    await p.evaluate(() => {
      chooseFolder([{
        title: "Folder",
        children: [
          {
            title: "Already stored",
            url: "https://TWO.example:443/?utm_source=test",
          },
          {
            title: "Older",
            url: "https://docs.example/path?b=2&a=1",
            dateLastUsed: 1,
          },
          {
            title: "Nested",
            children: [
              {
                title: "Newest",
                url: "https://docs.example/path?a=1&b=2&fbclid=ab",
                dateLastUsed: 2,
              },
              { title: "Other page", url: "https://docs.example/path?a=2&b=2" },
              {
                title: "Section",
                url: "https://docs.example/path?b=2&a=1#section",
              },
              { title: "Port", url: "https://two.example:8443/" },
            ],
          },
        ],
      }]);
    });
    await p.selectOption("#sourceFolder", { label: "Folder" });
    assert.match(
      await p.textContent("#preview"),
      /New links 4 · Duplicates 2 · Unsupported addresses 0/,
    );
    await submit();
    assert.equal(await p.locator(".row").count(), 4);
    assert.match(await p.textContent(".row b"), /^Newest/);
    assert.equal(
      await p.getAttribute(".row a", "href"),
      "https://docs.example/path?a=1&b=2&fbclid=ab",
    );
    assert.equal(
      (await p.getAttribute(".row a", "title")).split("\n")[1],
      "Folder / Nested",
    );
    // An upgrade can leave unread notes and a cached tag equal to the new build.
    const installedTag = "v" + require("../../package.json").version;
    await p.evaluate((tag) => {
      localStorage.setItem(key + ".updates", JSON.stringify({
        enabled: true, time: Date.now(), tag,
      }));
      localStorage.setItem(key + ".updates.history", JSON.stringify({ build: "0.1.31" }));
    }, installedTag);
    await p.reload();
    const noBadge = async () => {
      assert.equal(await p.locator("#updateNotice").count(), 0);
      assert.equal(await p.getAttribute("#settings", "data-update"), null);
      assert.equal(await p.getAttribute("#settings", "title"), "Settings");
      assert.equal(await p.locator("#pref-updates").evaluate(el =>
        getComputedStyle(el, "::after").content
      ), "none");
    };
    await p.click("#settings");
    await p.click("#pref-updates");
    await noBadge();
    await p.click("#checkUpdates");
    await p.waitForSelector("#updateNotice");
    latest = installedTag;
    await p.click("#checkUpdates");
    await p.waitForSelector("#updateNotice", { state: "detached" });
    await noBadge();
    await p.uncheck("#autoUpdates");
    await p.reload();
    await p.click("#settings");
    await p.click("#pref-updates");
    await noBadge();
    await p.waitForSelector("#updateInfo li");
    await checkUpdateOrder();
    assert.equal(
      await p.locator("#updateInfo strong").first().textContent(),
      "v" + require("../../package.json").version,
    );
    assert.equal(requests, 1);
    await p.click("#updateInfo button:last-of-type");
    const changes = require("../changes.json");
    for (
      const [index, lang] of ["ru", "en", "de", "fr", "it", "es", "zh-CN"]
        .entries()
    ) {
      await p.click("#pref-appearance");
      await p.selectOption("#language", lang);
      await p.click("#pref-updates");
      const history = p.locator("#installedNotes + details");
      await history.locator("summary").click();
      await history.locator("li").first().waitFor();
      assert.equal(
        await history.locator("section").count(),
        Object.keys(changes).length,
      );
      const first = changes[require("../../package.json").version];
      assert.equal(
        await history.locator("li").first().textContent(),
        (first.features || first.fixes)[0][index],
      );
    }
    assert.equal(requests, 1);
    await p.reload();
    assert.equal(await p.locator("#updateNotice").count(), 0);
    const speed = {
      groups: [{id: 1, position: 2, title: "Second"}, {id: 0, position: 1, title: "First"}],
      dials: [
        {idgroup: 1, position: 1, title: "Third", url: "https://c.test", visits: 25},
        {idgroup: 0, position: 3, title: "Other", url: "https://b.test"},
        {idgroup: 0, position: 2, title: "First", url: "https://a.test", visits: 2, thumbnail: "unused"},
        {idgroup: 0, position: 4, url: "https://a.test/?utm_source=duplicate"},
        {idgroup: 0, position: 5, url: "javascript:void(0)"},
        {idgroup: 9, position: 0, url: "https://loose.test"},
      ],
    };
    async function loadJSON(data) {
      await p.setInputFiles("#bookmarkFile", {
        name: "speed.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(data)),
      });
    }
    await p.click("#expand");
    await p.click("#importBookmarks");
    await loadJSON({version: 2, profiles: []});
    await p.waitForSelector("#error:not(:empty)");
    await loadJSON(speed);
    await p.waitForSelector("#reviewRows b");
    assert(await p.isChecked("#groupPerFolder"));
    assert.equal(await p.locator("#reviewRows b").count(), 4);
    await p.selectOption("#sourceFolder", "1");
    assert.deepEqual(await p.locator("#reviewRows b").allTextContents(), ["First", "Other"]);
    await p.selectOption("#sourceFolder", "0");
    await p.selectOption("#reviewSort", "dialPopular");
    assert.equal(await p.locator("#reviewRows b").first().textContent(), "Third");
    await submit();
    const added = await p.evaluate(() => current().groups.slice(-3));
    assert.deepEqual(added.map(g => g.name), ["First","Second","Speed Dial 2"]);
    assert.equal(added[0].links[0].sourcePath, "Speed Dial 2 / First");
    assert(!("visits" in added[0].links[0] || "thumbnail" in added[0].links[0]));
    await p.click("#expand");
    await p.click("#importBookmarks");
    await loadJSON(speed);
    await p.waitForSelector("#sourceFolder");
    assert(await p.isDisabled("#actions .primary"));
    await p.click("#close");
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "imports, usage, deletion, columns and updates PASS",
    );
  } finally {
    await browser.close();
  }
}
test(chromium).then(() => test(webkit)).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
