const { chromium, webkit } = require("playwright");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
const messages = require("../locales/translations.json");
const codes = ["ru", "en", "de", "fr", "it", "es", "zh-CN"];
async function run(engine) {
  const b = await engine.launch(
    engine === chromium && process.env.POLKA_CHROME
      ? { channel: "chrome" }
      : {},
  );
  try {
    const p = await b.newPage({ viewport: { width: 375, height: 812 } });
    const errors = [];
    p.on("pageerror", (err) => errors.push(err.message));
    p.setDefaultTimeout(5000);
    await p.route(/^https?:/, (r) => r.abort());
    await p.goto(pathToFileURL(path.join(__dirname, "../../dist/polka.html")).href);
    assert.equal(await p.getAttribute("html", "lang"), "en");
    assert.equal(await p.textContent("#activeName"), messages.defaultProfile[1]);
    assert.equal(await p.textContent("#add"), messages.add[1]);
    assert.equal(await p.locator("#supportToggle, main > header .prefExternal").count(), 0);
    await p.click("#add");
    await p.fill("#name", "Личная группа");
    await p.click("#actions .primary");
    await p.waitForSelector("#url");
    await p.fill("#name", "Работа");
    await p.fill("#url", "https://example.org/");
    await p.click("#actions .primary");
    for (const i of [0, 2, 3, 4, 5, 6, 1]) {
      const lang = codes[i];
      await p.click("#settings");
      await p.selectOption("#language", lang);
      assert.equal(await p.textContent("h2"), messages.prefLook[i]);
      await p.reload();
      assert.equal(await p.getAttribute("html", "lang"), lang);
      await p.click("#settings");
      const support = p.locator(".prefRail #pref-help + a.prefExternal");
      assert.equal(await support.locator("svg").count(), 1);
      assert(await support.isVisible());
      assert.equal(await support.textContent(), messages.supportLink[i]);
      const repo = p.locator(".prefRail a.prefExternal + a.prefExternal");
      assert.equal(await repo.getAttribute("href"), "https://github.com/The-User-Of-The-Universe/polka");
      assert.equal(await repo.getAttribute("target"), "_blank");
      assert.equal(await repo.getAttribute("rel"), "noopener noreferrer");
      assert.equal(await support.getAttribute("href"), "https://ko-fi.com/tuotu");
      assert.equal(await support.getAttribute("rel"), "noopener noreferrer");
      assert.equal(await support.getAttribute("target"), "_blank");
      await p.click("#close");
      const greeting = await p.textContent("h1");
      assert(["morning", "afternoon", "evening", "nightHello"].some(
        (name) => messages[name][i] === greeting,
      ));
      assert.equal(await p.textContent("h3"), "Личная группа");
      assert.equal(
        await p.textContent("#activeName"),
        messages.defaultProfile[i],
      );
      assert.equal(
        await p.locator("article a b").evaluate((el) =>
          el.firstChild.textContent
        ),
        "Работа",
      );
      assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
      for (
        const [selector, label] of [
          [".top .editGroup", "editGroup"],
          [".edit", "editLink"],
          ["#changeCover", "coverProfile"],
          [".editProfile", "editProfile"],
        ]
      ) {
        if (selector === ".top .editGroup") await p.hover(".top");
        if (selector === ".editProfile") await p.hover("#activeName");
        await p.click(selector);
        assert.equal(await p.textContent("h2"), messages[label][i]);
        if (i !== 0) {
          assert(
            !/[а-яё]/i.test(
              (await p.innerText("dialog")).replaceAll("Личная группа", ""),
            ),
          );
        }
        await p.click("#close");
      }
      await p.click("#settings");
      await p.click("#pref-help");
      assert.equal(await p.textContent("h2"), messages.tab[i]);
      assert.equal(await p.locator("#prefBack, #actions button").count(), 0);
      assert(await p.locator("#guideBrowser").isVisible());
      for (const browser of ["chrome", "edge", "safari", "firefox"]) {
        await p.selectOption("#guideBrowser", browser);
        if (i !== 0) {
          assert(
            !/[а-яё]/i.test(
              (await p.innerText("dialog")).replaceAll("Личная группа", ""),
            ),
          );
        }
      }
      await p.click("#close");
      await p.click("#settings");
      await p.click("#pref-data");
      await p.click("#jsonMenu summary");
      await p.getByText(messages.sync[i], { exact: true }).click();
      assert.equal(await p.textContent("h2"), messages.sync[i]);
      await p.click("#close");
    }
    await p.addInitScript(() => {
      Object.defineProperty(navigator, "languages", { value: ["nl-NL", "de-CH"], configurable: true });
    });
    await p.reload();
    assert.equal(await p.getAttribute("html", "lang"), "en");
    await p.click("#settings");
    await p.selectOption("#language", "auto");
    assert.equal(await p.getAttribute("html", "lang"), "de");
    await p.reload();
    await p.click("#settings");
    assert.equal(await p.inputValue("#language"), "auto");
    assert.equal(await p.getAttribute("html", "lang"), "de");
    await p.click("#close");
    await p.evaluate(() => {
      Object.defineProperty(navigator, "languages", { value: ["fr-CH"] });
      window.dispatchEvent(new Event("languagechange"));
    });
    assert.equal(await p.getAttribute("html", "lang"), "fr");
    assert.deepEqual(errors, []);
    console.log(engine.name(), "7 locales PASS");
  } finally {
    await b.close();
  }
}
(async () => {
  for (const engine of [chromium, webkit]) await run(engine);
})();
