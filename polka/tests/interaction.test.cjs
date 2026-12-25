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
    const p = await browser.newPage({ viewport: { width: 1200, height: 820 } });
    const errors = [];
    p.on("pageerror", (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    p.on("console", (m) => {
      if (m.text().includes("Content Security")) {
        console.log(m.text().slice(0, 145));
      }
    });
    p.setDefaultTimeout(5000);
    const navigations = [];
    await p.route(/^https?:/, (r) => {
      if (r.request().isNavigationRequest()) {
        navigations.push(r.request().url());
        return r.fulfill({ body: "OK", contentType: "text/html" });
      }
      return r.abort();
    });
    const file =
      pathToFileURL(path.resolve(__dirname, "../../build/polka.html")).href;
    await p.goto(file);
    await p.evaluate(() => {
      current().groups.push(...Array.from({ length: 15 }, () =>
        structuredClone(current().groups[0])
      ));
      render();
    });
    for (const width of [1200, 390]) {
      await p.setViewportSize({ width, height: 820 });
      await p.evaluate(() => window.scrollTo(0, 650));
      await p.waitForSelector(".searchDock.pinned");
      const bounds = await p.locator(".search").boundingBox();
      assert(bounds.y >= 0 && bounds.y < 15 && bounds.x + bounds.width <= width);
      await p.mouse.click(bounds.x + 65, bounds.y + bounds.height / 2);
      await p.keyboard.type("Proxmox");
      await p.waitForSelector("#suggestions [role=option]");
      assert(await p.evaluate(() => window.scrollY > 400));
      await p.fill("#query", "");
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForSelector(".searchDock.pinned", { state: "detached" });
    }
    await p.setViewportSize({ width: 1200, height: 820 });
    await p.reload();

    await p.click("#changeCover");
    await p.waitForFunction(() =>
      document.querySelectorAll(".coverGallery img").length === 22 &&
      [...document.querySelectorAll(".coverGallery img")].every((im) =>
        im.naturalWidth > 0
      )
    );
    await p.evaluate(() =>
      Promise.all(
        [...document.querySelectorAll(".coverGallery img")].map((i) =>
          i.decode()
        ),
      )
    );
    if (process.env.SCREEN_DIR) {
      await p.screenshot({
        path: path.join(
          process.env.SCREEN_DIR,
          "gallery-" + engine.name() + ".png",
        ),
      });
    }
    const choose = async (name) => {
      await p.locator(".coverGallery button[title='" + name + "']").click();
      await p.waitForSelector("#scene .panorama:visible, #cover:visible");
    };
    await p.click(".coverCollections button:last-child");
    assert.equal(await p.locator(".coverGallery img").count(),20);
    await p.waitForFunction(() => {
      const images = [...document.querySelectorAll(".coverGallery img")];
      return images.length === 20 && images.every(im => im.complete && im.naturalWidth);
    });
    await p.locator("#heroHeight").evaluate(el=>{
      el.value = "400";
      el.dispatchEvent(new Event("input"));
      el.dispatchEvent(new Event("change"));
    });
    await choose("Moraine Lake");
    await p.waitForSelector('#cover[src="covers/ca-banff.webp"]');
    await p.reload();
    await p.click("#changeCover");
    assert.equal(await p.locator(".coverCollections [aria-pressed=true]").textContent(),"Canada");
    await p.click(".coverCollections button:first-child");
    await choose("Office");
    await p.waitForFunction(() =>
      document.querySelector("#cover").getAttribute("src") ===
        "covers/office.webp"
    );
    await p.click("#expand");
    await p.click("#newprofile");
    await p.fill("#name", "Trips");
    await p.selectOption("#profileTheme", "covers/ca-niagara.webp");
    await p.click("#actions .primary");
    await p.waitForSelector('#cover[src="covers/ca-niagara.webp"]');
    await p.reload();
    assert.deepEqual(await p.evaluate(()=>state.profiles.map(p=>p.cover)),["covers/office.webp","covers/ca-niagara.webp"]);
    await p.click("#changeCover");
    assert.equal(await p.locator(".coverCollections [aria-pressed=true]").textContent(),"Canada");
    await p.click(".coverCollections button:first-child");
    await choose("Travel");
    await p.waitForFunction(() =>
      document.querySelector("#cover").getAttribute("src") ===
        "covers/travel.webp"
    );
    const bounds = () => p.evaluate(()=>{
      const hero = document.querySelector("#hero").getBoundingClientRect();
      const nav = document.querySelector("nav").getBoundingClientRect();
      return [hero.height,nav.top,nav.bottom <= hero.bottom];
    });
    const initial = await bounds();
    assert.equal(initial[0],400);
    assert(initial[2]);
    await p.getByRole("tab", { name: "Main", exact: true }).click();
    assert.deepEqual(await bounds(),initial);
    await p.waitForFunction(() =>
      document.querySelector("#cover").getAttribute("src") ===
        "covers/office.webp"
    );
    assert(await p.locator(".oldScene").count());
    await p.waitForSelector(".oldScene", { state: "detached" });
    await p.click("#changeCover");
    await p.click(".heightControl button");
    assert.equal(await p.evaluate(()=>state.heroHeight),undefined);
    await p.click("#close");
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.getByRole("tab", { name: "Trips", exact: true }).click();
    await p.waitForFunction(() =>
      document.querySelector("#cover").getAttribute("src") ===
        "covers/travel.webp"
    );
    assert.equal(await p.locator(".oldScene").count(), 0);
    await p.reload();
    await p.waitForSelector("#scene .panorama:visible, #cover:visible");
    await p.getByRole("tab", { name: "Main", exact: true }).click();
    await p.fill("#query", "Proxmox");
    await p.waitForSelector("#suggestions [role=option]");
    assert.equal(await p.locator("#suggestions [role=option]").count(), 2);
    await p.press("#query", "ArrowDown");
    assert.equal(
      await p.getAttribute("#query", "aria-activedescendant"),
      "match-0",
    );
    if (process.env.SCREEN_DIR) {
      await p.screenshot({
        path: path.join(
          process.env.SCREEN_DIR,
          "search-" + engine.name() + ".png",
        ),
      });
    }
    await p.press("#query", "Escape");
    assert.equal(await p.inputValue("#query"), "Proxmox");
    assert.equal(await p.getAttribute("#query", "aria-expanded"), "false");
    assert.deepEqual(navigations, []);
    // Duplicate copies still resolve to one URL. Intercept the click so we
    // can check that explicit keyboard selection still works afterwards.
    await p.evaluate(() => {
      const row = document.querySelector("#groups .row");
      row.after(row.cloneNode(true));
      row.querySelector("a").addEventListener("click", e => {
        e.preventDefault();
        window.clickedLink = e.currentTarget.href;
      }, { once: true });
    });
    await p.press("#query", "Enter");
    assert.equal(await p.evaluate(() => window.clickedLink), "https://192.168.1.10:8006/");
    await p.press("#query", "ArrowDown");
    await p.press("#query", "Enter");
    await p.waitForURL("https://192.168.1.10:8006/");
    assert.deepEqual(errors, []);
    console.log(engine.name(), "gallery, crossfade and suggestions PASS");
  } finally {
    await browser.close();
  }
}
run(chromium).then(() => run(webkit)).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
