const { chromium } = require("playwright"),
  assert = require("node:assert"),
  path = require("node:path"),
  { pathToFileURL } = require("node:url");
(async () => {
  const b = process.argv.includes("--webkit")
    ? await require("playwright").webkit.launch()
    : await chromium.launch({
      channel: process.env.POLKA_CHROME ? "chrome" : undefined,
      headless: true,
    });
  try {
    const p = await b.newPage({
      offline: !process.argv.includes("--webkit"),
      viewport: { width: 1350, height: 850 },
    });
    p.setDefaultTimeout(process.env.CI ? 10000 : 3000);
    const errors = [];
    p.on("pageerror", (error) => errors.push(error.message));
    p.on("console", (m) => {
      if (!/ERR_INTERNET_DISCONNECTED|Web Inspector blocked/.test(m.text())) {
        console.log(m.text().slice(0, 180));
      }
    });
    const open = (f) => p.goto(pathToFileURL(path.resolve(__dirname, "../../build", f)).href);
    const icons = [];
    const searches = [];
    // Playwright filters requests ending in /favicon.ico before routing.
    // Add a test-only suffix to the fixture so the mock can respond.
    await p.addInitScript(() => {
      const src = Object.getOwnPropertyDescriptor(
        HTMLImageElement.prototype,
        "src",
      );
      Object.defineProperty(HTMLImageElement.prototype, "src", {
        ...src,
        set(value) {
          src.set.call(
            this,
            value === "http://polka.test:8123/favicon.ico"
              ? value + "?fixture"
              : value,
          );
        },
        get() {
          return src.get.call(this).replace(/\?fixture$/, "");
        },
      });
    });
    await p.route(/^https?:\/\//, (route) => {
      const req = route.request();
      if (req.isNavigationRequest()) {
        searches.push(req.url());
        return route.fulfill({
          contentType: "text/html",
          body: "<title>Search</title>",
        });
      }
      icons.push([req.url(), req.headers().referer]);
      if (req.url() === "http://polka.test:8123/favicon.ico?fixture") {
        return route.fulfill({
          contentType: "image/svg+xml",
          body:
            '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><circle cx="8" cy="8" r="8" fill="blue"/></svg>',
        });
      }
      return route.abort("internetdisconnected");
    });
    await open("polka.html");
    const checkNight = (night) =>
      p.waitForFunction(
        (expected) => document.body.classList.contains("night") === expected,
        night,
      );
    await p.emulateMedia({ colorScheme: "dark" });
    await checkNight(true);
    await p.click("#theme");
    await p.click('[data-theme="light"]');
    await p.reload();
    await checkNight(false);
    await p.click("#settings");
    await p.click('#themeMode [value="auto"]');
    assert.equal(await p.getAttribute('#themeMode [value="auto"]', "aria-pressed"), "true");
    await checkNight(true);
    await p.reload();
    await checkNight(true);
    await p.click("#add");
    await p.fill("#name", "Test entry");
    await p.emulateMedia({ colorScheme: "light" });
    await checkNight(false);
    assert.equal(await p.inputValue("#name"), "Test entry");
    await p.click("#close");
    await p.click("#theme");
    await p.click('[data-theme="dark"]');
    await p.reload();
    await checkNight(true);
    await p.click("#theme");
    await p.click('[data-theme="auto"]');
    await checkNight(false);
    await p.click("#settings");
    await p.click("#pref-help");
    assert.equal(await p.locator("#prefBack, #actions button").count(), 0);
    for (const browser of ["chrome", "edge", "safari", "firefox"]) {
      await p.selectOption("#guideBrowser", browser);
      const steps = await p.locator("#steps").innerText();
      assert(
        steps.includes(
          {
            chrome: "chrome://extensions",
            edge: "edge://extensions",
            safari: "⌘T",
            firefox: "New Tab Override",
          }[browser],
        ),
      );
      assert.equal(
        await p.locator("#pageURL").isVisible(),
        false,
      );
      assert.equal(await p.inputValue("#pageURL"), p.url());
    }
    await p.selectOption("#guideBrowser", "chrome");
    assert((await p.innerText("#steps")).includes("manifest.json"));
    await p.click("#pref-appearance");
    assert.equal(await p.locator("#guideBrowser").count(), 0);
    await p.click("#close");
    await p.fill("#query", "   ");
    await p.press("#query", "Enter");
    assert(await p.locator("#webSearch").isHidden());
    await p.fill("#query", "Proxmox");
    assert.equal(await p.locator("article a").count(), 1);
    assert.deepEqual(searches, []);
    await Promise.all([
      p.waitForURL("https://192.168.1.10:8006/"),
      p.press("#query", "Enter"),
    ]);
    await open("polka.html");
    assert.equal(await p.evaluate(() => document.activeElement.id), "query");
    await p.keyboard.type("Home");
    assert(await p.locator("article a").count() > 1);
    await Promise.all([
      p.waitForURL("https://www.google.com/search?q=Home"),
      p.press("#query", "Enter"),
    ]);
    await open("polka.html");
    await p.click("#settings");
    await p.click("#pref-search");
    assert.equal(await p.isChecked("#ctrlOpen"), false);
    await p.check("#ctrlOpen");
    await p.click("#close");
    await p.reload();
    await p.selectOption("#engine", "bing");
    await p.fill("#query", "Proxmox");
    assert(await p.isVisible("#suggestions kbd"));
    assert.equal(await p.textContent("#suggestions kbd"), "Ctrl+Enter");
    await Promise.all([
      p.waitForURL("https://www.bing.com/search?q=Proxmox"),
      p.press("#query", "Enter"),
    ]);
    await open("polka.html");
    await p.fill("#query", "Proxmox");
    await Promise.all([
      p.waitForURL("https://192.168.1.10:8006/"),
      p.press("#query", "Control+Enter"),
    ]);
    await open("polka.html");
    const phrase = "Где найти C++ & C#? 100%";
    await p.fill("#query", phrase);
    assert.equal(await p.locator("article a").count(), 0);
    for (
      const [engine, base, param] of [[
        "bing",
        "https://www.bing.com/search",
        "q",
      ], ["yandex", "https://yandex.ru/search/", "text"]]
    ) {
      await p.fill("#query", phrase);
      await p.selectOption("#engine", engine);
      assert.equal(await p.inputValue("#query"), phrase);
      const expected = new URL(base);
      expected.searchParams.set(param, phrase);
      await Promise.all([p.waitForURL(expected.href), p.click("#webSearch")]);
      await open("polka.html");
      assert.equal(await p.inputValue("#engine"), engine);
    }
    assert.equal(searches.length, 6);
    if (process.argv.includes("--webkit")) {
      console.log(
        "WebKit search PASS",
        await p.evaluate(() => ({ savePicker: typeof showSaveFilePicker })),
      );
    }
    await p.evaluate(() =>
      localStorage.setItem(
        "polka.v1.main",
        JSON.stringify({
          version: 1,
          groups: [{
            name: "Старые",
            type: "home",
            color: 0,
            links: [{ name: "Архив", url: "https://example.org", fav: true }],
          }],
        }),
      )
    );
    await p.reload();
    assert.equal(await p.locator("article a").count(), 1);
    await p.click("#favorites");
    assert.equal(await p.locator("#all").count(), 0);
    await p.click("#favorites");
    assert.equal(
      await p.locator("#favorites").getAttribute("aria-pressed"),
      "false",
    );
    assert(await p.getByText("Архив", { exact: false }).isVisible());
    await p.waitForFunction(() =>
      document.querySelector(".badge img").complete
    );
    assert(await p.locator(".badge > span").isVisible());
    await p.click("#add");
    await p.fill("#name", "Local service");
    await p.fill("#url", "http://polka.test:8123/dashboard?view=home");
    await p.click("#actions .primary");
    await p.waitForSelector(".badge img.loaded");
    const service = p.locator(".row").filter({ hasText: "Local service" });
    assert(await service.locator(".badge span").isHidden());
    await p.fill("#query", "Local");
    await p.fill("#query", "");
    assert.deepEqual(icons.filter(([url]) => url.includes("polka.test")), [[
      "http://polka.test:8123/favicon.ico?fixture",
      undefined,
    ]]);
    await p.evaluate(() => {
      const groups = ["First", "Second"].map((name) => ({
        name,
        type: "home",
        color: 0,
        links: Array.from(
          { length: 7 },
          (_, i) => ({
            name: name + i,
            url: "https://example.org/" + i,
            hideUrl: i % 2 === 0,
          }),
        ),
      }));
      localStorage.setItem(
        "polka.v1.main",
        JSON.stringify({ version: 1, groups }),
      );
    });
    await p.reload();
    const limitRows = async (n) => {
      await p.locator(".top").first().hover();
      await p.locator(".top .editGroup").first().click();
      await p.fill("#visibleRows", n);
      await p.click("#actions .primary");
    };
    await limitRows("5");
    await p.reload();
    const list = p.locator(".scrollLinks");
    assert.equal(await list.count(), 1);
    assert.equal(await list.locator(".row").count(), 7);
    assert(
      await list.evaluate((el) =>
        el.clientHeight === 5 * el.firstChild.offsetHeight &&
        el.scrollHeight === 7 * el.firstChild.offsetHeight
      ),
    );
    await list.hover();
    await p.mouse.wheel(0, 360);
    // Wait for WebKit's wheel animation to reach the final row.
    await p.waitForFunction(() => {
      const list = document.querySelector(".scrollLinks");
      return list.scrollTop + list.clientHeight >= list.scrollHeight - 1;
    });
    await p.fill("#query", "First6");
    assert.equal(await p.locator("article a").count(), 1);
    await p.fill("#query", "");
    await p.waitForFunction(() => document.querySelector(".scrollLinks")?.scrollTop > 0);
    await limitRows("0");
    assert.equal(await list.count(), 0);
    assert.equal(await p.locator("article a").count(), 14);
    await p.evaluate(() => localStorage.clear());
    await p.reload();
    await p.screenshot({ path: path.join(__dirname, "../../build/preview.png") });
    const titles = () => p.locator("h3").allTextContents();
    const initial = await titles();
    const cards = p.locator("article");
    const rows = (i) => cards.nth(i).locator(".row");
    const urls = (i) =>
      cards.nth(i).locator("a").evaluateAll((links) =>
        links.map((a) => a.href)
      );
    const before = await urls(0), other = await urls(1);
    await rows(0).first().locator("a").dragTo(rows(0).last());
    await p.reload();
    assert.deepEqual(await urls(0), [...before.slice(1), before[0]]);
    await rows(0).last().dragTo(rows(0).first());
    assert.deepEqual(await urls(0), before);
    await rows(0).first().hover();
    await rows(0).first().locator(".edit").click();
    assert.equal(await p.locator(".position").count(), 0);
    await p.click("#actions .primary");
    assert.deepEqual(await urls(0), before);
    await rows(0).first().locator(".badge").dragTo(rows(1).nth(1));
    await p.reload();
    assert.deepEqual(await urls(0), before.slice(1));
    assert.deepEqual(await urls(1), [other[0], before[0], ...other.slice(1)]);
    assert(await rows(1).nth(1).locator(".on").isVisible());
    await rows(1).nth(1).dragTo(rows(0).first());
    assert.deepEqual(await urls(0), before);
    // Check both sides of a card and the gap between two cards.
    await p.locator(".top").first().dragTo(cards.last(), {
      targetPosition: { x: 12, y: 18 },
    });
    assert.deepEqual(await titles(), [initial[1], initial[0], initial[2]]);
    await p.locator(".top").nth(1).dragTo(cards.first(), {
      targetPosition: { x: 12, y: 18 },
    });
    assert.deepEqual(await titles(), initial);
    const handle = await p.locator(".top").last().boundingBox();
    const middle = await cards.nth(1).boundingBox();
    await p.mouse.move(handle.x + 40, handle.y + 20);
    await p.mouse.down();
    await p.mouse.move(middle.x - 5, middle.y + 18, { steps: 10 });
    await p.mouse.move(middle.x - 5, middle.y + 19);
    await p.waitForSelector("article.insertBefore");
    assert.equal(await p.locator("article.dropTarget").count(), 0);
    await p.mouse.up();
    assert.deepEqual(await titles(), [initial[0], initial[2], initial[1]]);
    await p.locator(".top").last().dragTo(cards.nth(1), {
      targetPosition: { x: 12, y: 18 },
    });
    assert.deepEqual(await titles(), initial);
    await p.locator(".top").first().dragTo(p.locator("article").last());
    await p.reload();
    assert.deepEqual(await titles(), [initial[1], initial[2], initial[0]]);
    await p.locator(".top").last().hover();
    await p.locator(".top .editGroup").last().click();
    assert.equal(await p.locator(".position").count(), 0);
    await p.click("#actions .primary");
    await p.locator(".top").last().dragTo(cards.nth(1), {targetPosition: {x:12, y:18}});
    assert.deepEqual(await titles(), [initial[1], initial[0], initial[2]]);
    console.log(
      await p.locator("body").innerText().then((t) => t.slice(0, 200)),
    );
    await p.click("#expand");
    await p.click("#newlink");
    assert.equal(await p.locator("h2").textContent(), "New link");
    await p.click("#close");
    await p.click("#expand");
    await p.click("#newgroup");
    await p.fill("#name", "Test");
    await p.click("#actions .primary");
    await p.click("#add");
    await p.selectOption("#group", { label: "Test" });
    await p.fill("#name", "Sample </script>");
    await p.fill("#url", "http://localhost:8080");
    assert(!await p.isChecked("#newWindow"));
    assert(!await p.isChecked("#hideUrl"));
    await p.check("#hideUrl");
    await p.click("#actions .primary");
    await p.getByText("Remove examples").click();
    await p.click("#actions .primary");
    await p.reload();
    assert.deepEqual(await titles(), ["Test"]);
    assert.equal(await p.locator("article a").count(), 1);
    const savedLink = p.locator("article a");
    assert.equal(await savedLink.getAttribute("target"), null);
    assert.equal(await savedLink.locator("em").count(), 0);
    await p.click(".edit");
    assert(await p.isChecked("#hideUrl"));
    await p.check("#newWindow");
    await p.click("#actions .primary");
    const checkOptions = async () => {
      assert.equal(await savedLink.getAttribute("target"), "_blank");
      assert.equal(await savedLink.getAttribute("title"), null);
      assert.equal(await savedLink.locator("em").count(), 0);
    };
    await checkOptions();
    await p.click("#expand");
    await p.click("#newprofile");
    await p.fill("#name", "Рабочий");
    await p.click("#actions .primary");
    await p.reload();
    assert.equal(await p.locator("#activeName").textContent(), "Рабочий");
    assert.equal(await p.locator("article").count(), 0);
    await p.click("#expand");
    await p.click("#newgroup");
    await p.fill("#name", "Проекты");
    await p.click("#actions .primary");
    await p.getByRole("tab", { name: "Main", exact: true }).click();
    const tabs = p.getByRole("tab");
    await p.locator(".top").dragTo(tabs.last());
    await p.reload();
    assert.equal(await p.locator("#activeName").textContent(), "Рабочий");
    assert.deepEqual(await titles(), ["Проекты", "Test"]);
    const sample = await urls(1);
    await rows(1).first().dragTo(cards.first());
    assert.deepEqual(await urls(0), sample);
    assert.deepEqual(await urls(1), []);
    await rows(0).first().dragTo(cards.last().locator(".top"));
    await cards.last().locator(".top").dragTo(tabs.first());
    await p.reload();
    assert.deepEqual(await titles(), ["Test"]);
    assert.deepEqual(await urls(0), sample);
    await tabs.last().click();
    assert.deepEqual(await titles(), ["Проекты"]);
    assert.deepEqual(await urls(0), []);
    await tabs.first().click();
    await p.locator(".top").hover();
    await p.locator(".top .editGroup").click();
    await p.selectOption("#destination", { label: "Рабочий" });
    await p.click("#actions .primary");
    assert.deepEqual(await titles(), ["Проекты", "Test"]);
    await cards.last().locator(".top").dragTo(tabs.first());
    assert.deepEqual(await urls(0), sample);
    // Dropping just after the first profile keeps the second in place.
    const firstTab = await tabs.first().boundingBox();
    await tabs.last().dragTo(tabs.first(), {
      targetPosition: { x: firstTab.width - 2, y: 14 },
    });
    assert.deepEqual(await tabs.allTextContents(), ["Main", "Рабочий"]);
    await tabs.last().dragTo(tabs.first());
    await p.reload();
    assert.deepEqual(await tabs.allTextContents(), ["Рабочий", "Main"]);
    assert.equal(await p.locator("#activeName").textContent(), "Main");
    assert.equal(await p.locator("article a").count(), 1);
    await p.click("#changeCover");
    await p.setInputFiles("#picture", path.join(__dirname, "../../build/preview.png"));
    const checkCover = () =>
      p.waitForFunction(() =>
        document.querySelector("#cover").naturalWidth > 0 &&
        document.querySelector("canvas").hidden
      );
    await checkCover();
    await p.reload();
    await checkCover();
    await require("./export-folder.cjs")(p, "build");
    const dl = p.waitForEvent("download");
    await p.getByText("Download HTML").click();
    const copy = (await (await dl).path()) + ".html";
    await (await dl).saveAs(copy);
    await open(copy);
    await checkCover();
    await checkOptions();
    assert.deepEqual(await tabs.allTextContents(), ["Рабочий", "Main"]);
    await p.hover("#activeName");
    await p.click(".editProfile");
    assert.equal(await p.locator(".position").count(), 0);
    await p.click("#actions .primary");
    await tabs.last().dragTo(tabs.first());
    assert.deepEqual(await tabs.allTextContents(), ["Main", "Рабочий"]);
    assert.equal(await p.locator("#add svg").count(), 1);
    assert.equal(await p.locator("#profiles button").count(), 3);
    await p.press("#activeName", "ArrowRight");
    assert(await p.locator("canvas:visible").count() > 0);
    assert.equal(await p.locator("#activeName").textContent(), "Рабочий");
    await p.press("#activeName", "ArrowLeft");
    await checkCover();
    await p.click("#settings");
    await p.click("#pref-data");
    const json = p.waitForEvent("download");
    assert.equal(await p.locator("#jsonMenu button:visible").count(), 0);
    await p.click("#jsonMenu summary");
    assert.equal(await p.locator("#jsonMenu button:visible").count(), 3);
    await p.getByText("Save JSON backup").click();
    const backup = await (await json).path();
    await p.click("#close");
    await p.click("#changeCover");
    await p.getByText("Restore mountain landscape").click();
    assert(await p.locator("canvas:visible").count() > 0);
    await p.click(".edit");
    await p.click(".danger");
    await p.click("#actions .primary");
    assert.equal(await p.locator("article a").count(), 0);
    await p.click("#settings");
    await p.click("#pref-data");
    await p.setInputFiles("#file", backup);
    await p.click("#actions .primary");
    await checkCover();
    assert.equal(
      await p.locator("article a").first().getAttribute("href"),
      "http://localhost:8080/",
    );
    await checkOptions();
    await p.click(".edit");
    assert(await p.isChecked("#newWindow"));
    await p.uncheck("#newWindow");
    await p.uncheck("#hideUrl");
    await p.click("#actions .primary");
    assert.equal(await savedLink.getAttribute("target"), null);
    assert.equal(await savedLink.locator("em").textContent(), "localhost:8080");
    await p.setViewportSize({ width: 375, height: 800 });
    await p.click("#expand");
    assert(await p.locator("#newgroup").isVisible());
    await p.keyboard.press("Escape");
    assert(await p.locator("#create").isHidden());
    await p.getByRole("tab", { name: "Рабочий", exact: true }).click();
    assert.equal(await p.locator("h3").textContent(), "Проекты");
    await p.hover("#activeName");
    await p.click(".editProfile");
    await p.fill("#name", "Мой рабочий профиль с очень длинным названием");
    await p.click("#actions .primary");
    assert(await p.evaluate(() => document.body.scrollWidth <= 375));
    await p.hover("#activeName");
    await p.click(".editProfile");
    await p.click(".danger");
    await p.click("#actions .primary");
    assert.equal(await p.locator("#activeName").textContent(), "Main");
    assert.equal(await p.locator("article a").count(), 1);
    assert.deepEqual(errors, []);
    console.log("PASS");
  } finally {
    await b.close();
  }
})();
