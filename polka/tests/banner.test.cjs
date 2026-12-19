const { chromium, webkit } = require("playwright");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
const messages = require("../locales/translations.json");
async function run(engine) {
  const browser = await engine.launch(
    engine === chromium && process.env.POLKA_CHROME
      ? { channel: "chrome" }
      : {},
  );
  try {
    const p = await browser.newPage({
      viewport: { width: 375, height: 812 },
      timezoneId: "UTC",
    });
    p.setDefaultTimeout(4000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route(/^https?:/, (r) => r.abort());
    const open = async () => {
      await p.click("#settings");
      assert((await p.innerText("#prefBanner")).includes(messages.banner[1]));
      await p.click("#prefBanner");
    };
    const save = () => p.click("#actions .primary");
    const dim = () =>
      p.evaluate(() =>
        document.body.classList.contains("twilight")
          ? Number(document.body.style.getPropertyValue("--dusk"))
          : Number(document.body.classList.contains("night"))
      );
    const time = async (iso) => {
      await p.clock.setFixedTime(new Date(iso));
      await p.evaluate(() =>
        document.dispatchEvent(new Event("visibilitychange"))
      );
    };
    await p.clock.setFixedTime(new Date("2026-06-21T08:12:00Z"));
    await p.goto(
      pathToFileURL(path.join(__dirname, "../../dist/polka.html")).href,
    );
    assert.equal(await p.textContent("h1"), messages.morning[1]);
    assert(await p.isHidden("#clock"));
    await open();
    await p.check("#showTime");
    await p.fill("#dateSize", "125");
    await p.fill("#clockSize", "200");
    await p.check("#sunlight");
    await save();
    assert(await p.isVisible("#office"));
    await p.selectOption("#office", "Zürich");
    await save();
    await p.reload();
    assert.equal(await p.textContent("#clock"), "08:12");
    assert.equal(await dim(), 0);
    await time("2026-06-21T00:15:00Z");
    assert.equal(await p.textContent("h1"), messages.nightHello[1]);
    assert.equal(await dim(), 1);
    await time("2026-06-21T03:45:00Z");
    assert(await dim() > 0 && await dim() < 1);
    assert(await p.isVisible("#dusk"));
    assert(
      await p.evaluate(() =>
        getComputedStyle(document.body).backgroundColor !== "rgba(0, 0, 0, 0)"
      ),
    );
    await p.click("#theme");
    await p.click('[data-theme="light"]');
    assert.equal(await dim(), 0);
    await p.click("#theme");
    await p.click('[data-theme="solar"]');
    assert(await p.isChecked("#sunlight"));
    await p.fill("#greeting", "Hello <private-banner>");
    await p.selectOption("#office", "custom");
    await p.fill("#lat", "91");
    await p.fill("#lon", "12.3456789");
    await save();
    assert(await p.isVisible("#lat"));
    assert(
      await p.evaluate(() =>
        document.querySelector("dialog").scrollWidth <=
          document.querySelector("dialog").clientWidth
      ),
    );
    await p.fill("#lat", "90");
    await save();
    await p.reload();
    assert.equal(await dim(), 0);
    assert.equal(await p.textContent("h1"), "Hello <private-banner>");
    await time("2026-12-21T12:00:00Z");
    assert.equal(await dim(), 1);
    const exported = await p.evaluate(() => {
      let html;
      const old = download;
      try {
        download = (_, __, data) => html = data;
        portable();
        return [html, JSON.stringify(state)];
      } finally {
        download = old;
      }
    });
    for (const data of exported) {
      assert.doesNotMatch(data, /private-banner|12\.3456789/);
    }
    await open();
    await p.fill("#greeting", "");
    assert.equal(await p.inputValue("#dateSize"), "125");
    assert.equal(await p.inputValue("#clockSize"), "200");
    assert.equal(
      await p.evaluate(() => document.querySelector("#clock").style.fontSize),
      "200%",
    );
    await p.uncheck("#showTime");
    await p.uncheck("#sunlight");
    await save();
    assert(await p.isHidden("#clock"));
    assert.equal(await dim(), 0);
    assert.equal(await p.textContent("h1"), messages.afternoon[1]);
    await p.click("#settings");
    await p.fill("#profileHue", "115");
    await p.fill("#profileSaturation", "0");
    assert.equal(await p.isChecked("#tintCover"), false);
    assert.equal(await p.evaluate(() => $("#scene").style.filter), "none");
    await p.check("#tintCover");
    await p.reload();
    assert.deepEqual(await p.evaluate(() => {
      const { hue, saturation, tintCover } = current();
      return [hue, saturation, tintCover];
    }), [115, 0, true]);
    await p.evaluate(() => {
      state.profiles.push({ name: "Untinted", groups: [] });
      switchProfile(state.profiles.length - 1);
    });
    assert.equal(await p.evaluate(() => $("#scene").style.filter), "none");
    await p.click("#settings");
    assert.equal(await p.inputValue("#profileHue"), "0");
    assert.equal(await p.inputValue("#profileSaturation"), "100");
    await p.click("#close");
    await p.evaluate(() => switchProfile(0));
    await p.click("#settings");
    assert.equal(await p.inputValue("#profileHue"), "115");
    await p.click("#resetColors");
    assert.equal(await p.isChecked("#tintCover"), false);
    assert.equal(await p.inputValue("#profileSaturation"), "100");
    assert.deepEqual(errors, []);
    console.log(engine.name(), "banner PASS");
  } finally {
    await browser.close();
  }
}
run(chromium).then(() => run(webkit)).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
