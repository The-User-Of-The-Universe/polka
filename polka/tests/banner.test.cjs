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
    await p.fill("#greetingName", " Alex ");
    await save();
    assert.equal(await p.textContent("h1"), "Good morning, Alex.");
    await p.reload();
    assert.equal(await p.textContent("h1"), "Good morning, Alex.");
    await open();
    await p.fill("#greeting", "Welcome, [name]!");
    await save();
    assert.equal(await p.textContent("h1"), "Welcome, Alex!");
    await open();
    await p.check("#hideGreeting");
    await p.check("#showTime");
    await save();
    await p.reload();
    assert(await p.isHidden("h1"));
    assert(await p.isVisible("#clock") && await p.isVisible("#date"));
    await open();
    await p.uncheck("#hideGreeting");
    assert.equal(await p.inputValue("#greeting"), "Welcome, [name]!");
    await p.fill("#greetingName", "");
    await save();
    assert.equal(await p.textContent("h1"), "Welcome!");
    await open();
    await p.fill("#greeting", "");
    await p.check("#showTime");
    await p.fill("#dateSize", "125");
    await p.fill("#clockSize", "200");
    await p.check("#sunlight");
    for (const [width, height] of [[1097, 894], [1366, 768]]) {
      await p.setViewportSize({ width, height });
      await p.fill("#clockSize", "235");
      await p.fill("#latitudeRange", "46.2");
      assert(await p.locator("#fields").evaluate(el =>
        el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth
      ), `Daylight panel overflows at ${width}x${height}`);
    }
    await p.fill("#clockSize", "200");
    // Changing the number of suggestions must not recenter the dialog.
    for (const width of [737, 375]) {
      await p.setViewportSize({ width, height: 812 });
      const positions = () => p.evaluate(() =>
        ["#latitudeRange", "#coordinates", "#actions .primary"].map(
          selector => document.querySelector(selector).getBoundingClientRect().top
        )
      );
      const initial = await positions();
      for (const [latitude, count] of [["-56", 1], ["-7.7", 4], ["89", 0]]) {
        await p.fill("#latitudeRange", latitude);
        assert.equal(await p.locator("#latitudeCities button").count(), count);
        assert.deepEqual(await positions(), initial);
      }
    }
    for (const [lat, code, area] of [["21.3", "OC", "Oceania"], ["55", "AS", "Asia"], ["-56", "SA", "South America"]]) {
      await p.fill("#latitudeRange", lat);
      const first = p.locator("#latitudeCities button").first();
      assert((await first.innerText()).includes(code + " · "));
      assert((await first.getAttribute("title")).includes(area));
    }
    await p.fill("#latitudeRange", "-34");
    assert.equal(await p.inputValue("#lat"), "-34");
    assert.match(await p.innerText("#latitudeCities"), /Sydney/);
    assert(await p.locator("#latitudeCities button").count() <= 4);
    await p.fill("#latitudeRange", "0");
    assert.match(await p.innerText("#latitudeCities"), /Quito/);
    await p.fill("#latitudeRange", "89");
    assert.equal(await p.locator("#latitudeCities button").count(), 0);
    await p.fill("#citySearch", "zzzzz");
    assert.equal(await p.locator("#latitudeCities button").count(), 0);
    await p.fill("#citySearch", "Zürich");
    await p.press("#citySearch", "Enter");
    assert.equal(await p.inputValue("#citySearch"), "");
    assert.equal(await p.inputValue("#lat"), "47.38");
    assert.equal(await p.inputValue("#lon"), "8.54");
    await p.fill("#latitudeRange", "47.4");
    assert.equal(await p.locator('[data-country="CH"]').count(), 1);
    await p.click('#latitudeCities [data-country="CH"]');
    assert.equal(await p.inputValue("#lat"), "47.38");
    assert.equal(await p.inputValue("#lon"), "8.54");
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
    // Exercise both sides of the daylight switch, including tinted profiles.
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.evaluate(() => {
      const original = banner.solarMix;
      document.body.style.transition = "none";
      document.body.getAnimations().forEach(animation => animation.finish());
      const ctx = document.createElement("canvas").getContext("2d", {willReadFrequently:true});
      function luminance(color) {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3).reduce((sum, byte, i) =>
          sum + [.2126, .7152, .0722][i] * (byte <= 10 ? byte / 3294.6 : ((byte / 255 + .055) / 1.055) ** 2.4), 0);
      }
      try {
        for (const level of [.44, .599, .6, .75]) {
          banner.solarMix = () => level;
          applyTheme();
          for (const hue of [0, -73, 175]) {
            applyProfileColor(hue, 62, false, 216, 36);
            const style = getComputedStyle(document.body);
            const page = luminance(style.backgroundColor);
            const paper = luminance(style.getPropertyValue("--paper"));
            if ((paper + .05) / (page + .05) < 1.12) throw Error("Missing card separation at " + [level,hue,page,paper,style.backgroundColor,style.getPropertyValue("--paper")]);
            for (const variable of ["--ink", "--muted", "--green"]) {
              const text = luminance(style.getPropertyValue(variable));
              const contrast = (Math.max(paper, text) + .05) / (Math.min(paper, text) + .05);
              if (contrast < 4.5) throw Error(variable + " contrast at " + level + " = " + contrast);
            }
          }
        }
      } finally {
        document.body.style.removeProperty("transition");
        banner.solarMix = original;
        applyTheme();
        applyCurrentColors();
      }
    });
    await p.emulateMedia({ reducedMotion: "no-preference" });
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
    assert.equal(await p.inputValue("#lat"), "47.38");
    await p.fill("#latitudeRange", "55.7");
    assert.equal(await p.inputValue("#lon"), "8.54");
    assert.match(await p.innerText("#latitudeCities"), /Moscow/);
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
    await require("./export-folder.cjs")(p, "dist");
    const exported = await p.evaluate(async () => {
      let html;
      const old = download;
      try {
        download = (_, __, data) => html = data;
        await portable();
        return [html, JSON.stringify(state.profiles)];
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
    const palette = () => p.evaluate(() => {
      const style = getComputedStyle(document.body);
      return [style.backgroundColor, style.color, style.getPropertyValue("--green"), style.getPropertyValue("--paper")];
    });
    const before = await palette();
    await p.fill("#backgroundSaturation", "375");
    const after = await palette();
    assert.notEqual(after[0], before[0]);
    assert.deepEqual(after.slice(1), before.slice(1));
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
    assert.equal(await p.inputValue("#backgroundSaturation"), "100");
    assert.equal(await p.inputValue("#profileSaturation"), "100");
    await p.click("#close");
    await p.evaluate(() => switchProfile(0));
    await p.click("#settings");
    assert.equal(await p.inputValue("#profileHue"), "115");
    assert.equal(await p.inputValue("#backgroundSaturation"), "375");
    await p.click("#resetColors");
    assert.equal(await p.inputValue("#backgroundSaturation"), "100");
    assert.equal(await p.isChecked("#tintCover"), false);
    assert.equal(await p.inputValue("#profileSaturation"), "100");
    await p.click("#close");
    await p.evaluate(() => {
      const legacy = JSON.parse(raw);
      delete legacy.banner;
      localStorage.setItem(key, JSON.stringify(legacy));
      localStorage.setItem(key + ".banner", JSON.stringify({enabled:true, city:"Lugano"}));
      localStorage.setItem(key + ".musicHost.transparency","48");
    });
    await p.reload();
    await open();
    assert.equal(await p.inputValue("#lat"), "46");
    assert.equal(await p.inputValue("#lon"), "8.95");
    await save();
    const migrated = await p.evaluate(()=>JSON.parse(raw).banner);
    assert.equal(migrated.musicTransparency,48);
    assert.equal(migrated.lat,46);
    assert.equal(migrated.lon,8.95);
    await p.evaluate(()=>localStorage.setItem(key + ".banner",JSON.stringify({city:"Bern",enabled:true})));
    await p.reload();
    await open();
    assert.equal(await p.inputValue("#lon"), "8.95");
    await p.click("#close");
    await p.click("#changeCover");
    const amount = p.locator("#coverIntensity");
    assert.equal(await p.inputValue("#coverEffect"), "none");
    assert(await amount.isDisabled());
    assert.equal(await amount.getAttribute("max"), "100");
    assert.equal(await amount.getAttribute("step"), "1");
    await p.selectOption("#coverEffect","blur");
    await amount.fill("86");
    assert.match(await p.locator("#scene").evaluate(el => el.style.filter), /blur\(4\.3px\)/);
    await p.reload();
    await p.click("#changeCover");
    assert.equal(await amount.inputValue(), "86");
    for (const mode of ["orton","dream"]) {
      await p.selectOption("#coverEffect",mode);
      assert.equal(await p.inputValue("#coverEffect"),mode);
      assert.match(await p.locator("#scene").evaluate(el=>el.style.filter),/coverOrton/);
      assert.equal(await p.locator("#coverOrton").count(),1);
    }
    await p.selectOption("#coverEffect","none");
    assert.equal(await amount.inputValue(), "0");
    assert.equal(await p.evaluate(() => state.coverEffect), undefined);
    assert.equal(await p.evaluate(() => check({...state,coverBlur:4.3}).coverIntensity),86);
    await p.click("#close");
    await p.setViewportSize({ width: 2029, height: 900 });
    await p.evaluate(() => {
      document.querySelector("main").style.cssText = "width:1980px;max-width:none";
      applyHeroHeight(350);
      current().randomCover = false;
      current().cover = "covers/blausee.webp";
      updateCover();
    });
    await p.waitForSelector("#scene .panorama");
    assert.equal(await p.locator("#scene .panorama").count(), 1);
    await p.evaluate(() => document.querySelector("main").style.width = "800px");
    await p.waitForSelector("#scene .panorama", {state:"detached"});
    assert(await p.isVisible("#cover"));
    await p.evaluate(() => document.querySelector("main").style.width = "1980px");
    await p.waitForSelector("#scene .panorama");
    await p.evaluate(() => {
      current().cover = "covers/ca-banff.webp";
      updateCover();
    });
    await p.waitForSelector('#scene .panorama + img[src$="ca-banff.webp"]', {state:"attached"});
    await p.evaluate(() => {
      current().cover = "";
      updateCover();
    });
    assert.equal(await p.locator("#scene .panorama").count(), 0);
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
