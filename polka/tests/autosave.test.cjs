// Use Chromium's real file streams and IndexedDB with sandboxed files.
// Substitute only the two desktop file pickers, never touch user files.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
(async () => {
  const browser = await chromium.launch({
    channel: process.env.POLKA_CHROME ? "chrome" : undefined,
  });
  try {
    const context = await browser.newContext({ offline: true });
    const p = await context.newPage();
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => console.error(e));
    await p.route(
      "**/*",
      (r) => {
        const file = new URL(r.request().url()).pathname.slice(1) || "polka.html";
        if (["polka.html", "js/polka.js", "css/style.css", "icons/32.png", "covers/cooking.webp"].includes(file))
          return r.fulfill({ path: path.join(__dirname, "../../build", file) });
        return r.abort();
      },
    );
    await p.addInitScript(() => {
      window.showSaveFilePicker = async () =>
        (await navigator.storage.getDirectory()).getFileHandle("polka.json", {
          create: true,
        });
      window.showOpenFilePicker = async () => [await showSaveFilePicker()];
      window.disk = async () =>
        JSON.parse(await (await (await showSaveFilePicker()).getFile()).text());
      window.external = async (name) => {
        const data = await disk();
        data.profiles[0].name = name;
        const writer = await (await showSaveFilePicker()).createWritable();
        await writer.write(JSON.stringify(data));
        await writer.close();
      };
    });
    const click = (text) =>
      p.getByRole("button", { name: text, exact: true }).click();
    const saved = () =>
      p.waitForSelector('#jsonStatus[data-level="ok"]:visible');
    const data = () => p.evaluate(() => disk());
    const submit = () => p.click("#actions .primary");
    await p.goto("https://polka.test/");
    assert(await p.evaluate(() => {
      const original = {version:2, active:0, profiles:[{name:"Test",groups:[]}]};
      const defaults = {...original, language:"en", engine:"google", columns:3,
        theme:"auto", ctrlOpen:false, uniformTabs:false, profileSize:100, bookmarkSize:100};
      const packed = davTree.compactState(defaults);
      const legacy = davTree.compactState({...original,night:false});
      const custom = davTree.compactState({...original,language:"auto",ctrlOpen:true,
        profiles:[{name:"Test",groups:[],saturation:75,backgroundSaturation:100,cover:null}]});
      const old = {...original,polkaVersion:"0.1.40"};
      return davTree.same({...original,polkaVersion},packed) &&
        davTree.same(JSON.parse(davTree.backup(old)),packed) && old.polkaVersion === "0.1.40" && legacy.night === false &&
        custom.language === "auto" && custom.ctrlOpen && custom.profiles[0].cover === null &&
        custom.profiles[0].backgroundSaturation === 100;
    }));
    await p.click("#settings");
    await p.click("#pref-data");
    await p.click("#jsonMenu summary");
    await click("JSON autosave");
    await click("Create new JSON");
    await saved();
    assert(await p.evaluate(async () =>
      await (await (await showSaveFilePicker()).getFile()).text() === JSON.stringify(await disk())
    ));
    assert.equal((await data()).polkaVersion,require("../../package.json").version);
    const first = (await data()).profiles[0].groups[0];
    assert.equal(first.demo, true);
    assert(first.links.every(l => l.color !== first.color && l.fav !== false));
    const count = (await data()).profiles[0].groups[0].links.length;
    await p.click("#add");
    await p.fill("#name", "New");
    await p.fill("#url", "https://example.org");
    await submit();
    await saved();
    assert.equal((await data()).profiles[0].groups[0].links.length, count + 1);
    const added = (await data()).profiles[0].groups[0].links.find(l => l.name === "New");
    for (const k of ["fav","hideUrl","newWindow","color"]) assert(!Object.hasOwn(added,k));
    assert(await p.evaluate(() => raw === davTree.backup(state)));
    await p.reload();
    await saved();
    // Leaving the page during the debounce must not lose the change.
    await p.click("#theme");
    await p.click('[data-theme="dark"]');
    await p.reload();
    await saved();
    assert.equal((await data()).theme, "dark");
    assert(!Object.hasOwn(await data(), "night"));
    await p.locator(".row").filter({ hasText: "New" }).locator(".edit").click();
    await p.fill("#name", "Edited");
    await submit();
    await saved();
    assert.equal(
      (await data()).profiles[0].groups[0].links.at(-1).name,
      "Edited",
    );
    await p.locator(".row").filter({ hasText: "Edited" }).locator(".edit")
      .click();
    await p.click(".danger");
    await submit();
    await saved();
    assert.equal((await data()).profiles[0].groups[0].links.length, count);
    await p.evaluate(async () => {
      await external("Remote");
      window.dispatchEvent(new Event("focus"));
    });
    await p.waitForFunction(() =>
      document.querySelector("#activeName").textContent === "Remote"
    );
    await saved();
    await p.evaluate(async () => {
      await external("Conflict");
      document.querySelector('[data-theme="light"]').click();
    });
    await p.waitForSelector('#jsonStatus[data-level="error"]');
    assert.equal((await data()).profiles[0].name, "Conflict");
    assert.equal(await p.locator("#activeName").textContent(), "Remote");
    await p.click("#jsonStatus");
    await p.waitForSelector(".jsonChoices");
    assert.equal(await p.locator(".jsonChoices :checked").count(),0);
    await p.keyboard.press("Escape");
    await p.reload();
    await p.waitForSelector(".jsonChoices");
    assert.equal(await p.locator("#activeName").textContent(),"Remote");
    assert.match(await p.innerText(".jsonChoices"),/Links across all profiles/);
    await p.check('.jsonChoices [value="file"]');
    await submit();
    await saved();
    assert.equal(await p.locator("#activeName").textContent(), "Conflict");
    // Simulate a browser retaining read access while the write grant expires.
    await p.evaluate(async () => {
      const proto = FileSystemHandle.prototype;
      const original = proto.queryPermission;
      proto.queryPermission = function(options) {
        return options?.mode === "readwrite" ? Promise.resolve("prompt") : original.call(this,options);
      };
      window.restoreGrant = () => { proto.queryPermission = original; };
      await external("Read available");
      await jsonSync.flush();
    });
    assert.equal(await p.evaluate(()=>current().name),"Read available");
    await p.evaluate(async()=>{ current().name="Pending"; commit(); await jsonSync.flush(); });
    assert.equal((await data()).profiles[0].name,"Read available");
    assert.equal(await p.evaluate(()=>current().name),"Pending");
    await p.evaluate(async()=>{ restoreGrant(); await jsonSync.flush(); });
    assert.equal((await data()).profiles[0].name,"Pending");
    // A second browser must restore the complete appearance, even when both
    // browsers already use the same language.
    await p.evaluate(async () => {
      Object.assign(current(), {hue:110,saturation:72,backgroundSaturation:240,
        groupTransparency:30,panelTransparency:73,panelBlur:28,tintCover:true,cover:"covers/cooking.webp"});
      commit({...state,columns:4,groupSize:115,profileSize:105,bookmarkSize:95,uniformTabs:true});
      await jsonSync.flush();
      banner.open(true);
    });
    await p.fill("#greeting", "Hello, [name]!");
    await p.fill("#greetingName", "Alex");
    await p.check("#showTime");
    await p.fill("#clockSize", "185");
    await p.fill("#dateSize", "125");
    await p.fill("#lat", "47.38");
    await p.fill("#lon", "8.54");
    await submit();
    await p.evaluate(()=>jsonSync.flush());
    assert.equal((await data()).banner.name,"Alex");
    // Separate Polka storage and bindings, with the same real file handle.
    const reader = await p.context().newPage();
    reader.setDefaultTimeout(5000);
    await reader.route("**/*", route => {
      const file = new URL(route.request().url()).pathname.slice(1);
      if (!file) {
        const html = require("node:fs").readFileSync(path.join(__dirname, "../../build/polka.html"), "utf8");
        return route.fulfill({contentType:"text/html",body:html.replace('{"id":"main"}','{"id":"reader"}')});
      }
      if (["js/polka.js", "css/style.css", "icons/32.png", "covers/cooking.webp"].includes(file))
        return route.fulfill({ path: path.join(__dirname, "../../build", file) });
      return route.abort();
    });
    await reader.addInitScript(() => {
      window.showSaveFilePicker = async () => { throw Error("No write picker on reader"); };
      window.showOpenFilePicker = async () => [
        await (await navigator.storage.getDirectory()).getFileHandle("polka.json"),
      ];
      const request = FileSystemHandle.prototype.requestPermission;
      FileSystemHandle.prototype.requestPermission = function (mode) {
        if (mode.mode !== "read") throw Error("Write permission requested");
        return request.call(this, mode);
      };
      window.writes = 0;
      FileSystemFileHandle.prototype.createWritable = () => {
        window.writes++;
        throw Error("Unexpected write");
      };
    });
    await reader.goto("https://polka.test/");
    await reader.evaluate(() => jsonSync.settings());
    await reader.getByRole("button", { name: "Connect JSON as read-only" }).click();
    await reader.click("#actions .primary");
    const status = () => reader.waitForSelector('#jsonStatus[data-level="ok"]:visible');
    await status();
    assert.match(await reader.innerText("#jsonStatus"), /Read-only/);
    const appearance = page => page.evaluate(()=>({
      mode:themeMode(),cover:activeCover(),banner:state.banner,profile:current(),
      greeting:document.querySelector("h1").textContent,
      clock:document.querySelector("#clock").style.fontSize,
      date:document.querySelector("#date").style.fontSize,
      layout:document.querySelector("main").style.cssText,
      tone:document.body.style.getPropertyValue("--image-tone")
    }));
    assert.deepEqual(await appearance(reader),await appearance(p));
    assert.equal((await appearance(reader)).mode,"solar");
    assert.equal((await appearance(reader)).greeting,"Hello, Alex!");
    assert.equal((await appearance(reader)).clock,"185%");
    assert.equal((await appearance(reader)).date,"125%");
    assert.equal((await appearance(reader)).banner.lon,8.54);
    assert.equal((await appearance(reader)).cover,"covers/cooking.webp");
    await reader.waitForFunction(()=>document.querySelector("#cover").naturalWidth > 0);
    assert.equal(await reader.evaluate(()=>document.querySelector("#scene").style.filter),
      "hue-rotate(110deg) saturate(72%)");
    await reader.reload();
    await status();
    assert.deepEqual(await appearance(reader),await appearance(p));
    await p.evaluate(async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 32;
      current().cover = canvas.toDataURL();
      savePreference({...state,theme:"dark"},true);
      await jsonSync.flush();
    });
    await reader.evaluate(()=>jsonSync.flush());
    assert.equal((await appearance(reader)).mode,"dark");
    await reader.waitForFunction(()=>document.querySelector("#cover").naturalWidth === 32);
    await p.evaluate(async () => {
      savePreference({...state,theme:"light",banner:{hideGreeting:true}});
      await jsonSync.flush();
    });
    await reader.evaluate(()=>jsonSync.flush());
    assert.equal((await appearance(reader)).mode,"light");
    assert(await reader.isHidden("h1"));
    await p.evaluate(async () => {
      savePreference({...state,banner:{name:"Sam",text:"Hi [name]"}});
      await jsonSync.flush();
    });
    await reader.evaluate(()=>jsonSync.flush());
    assert.equal(await reader.innerText("h1"),"Hi Sam");
    await p.evaluate(async () => {
      state.profiles[0].groups[0].links.push({name:"Writer link", url:"https://writer.example/", color:0});
      commit();
      await jsonSync.flush();
    });
    await reader.evaluate(() => jsonSync.flush());
    assert.equal(await reader.evaluate(() => current().groups[0].links.at(-1).name), "Writer link");
    const snapshot = await data();
    assert(await reader.evaluate(()=>{
      const legacy = JSON.parse(raw);
      delete legacy.banner;
      return check(legacy).banner.name === "Sam" &&
        !check({...legacy,banner:{}}).banner.name &&
        !check({...legacy,banner:{enabled:true,city:"custom",lat:123,lon:0}}).banner.enabled;
    }));
    await reader.evaluate(async () => {
      state.profiles[0].name = "Local only";
      commit();
      await jsonSync.flush();
    });
    assert.match(await reader.innerText("#jsonStatus"), /Local changes only/);
    assert.deepEqual(await data(), snapshot);
    await p.evaluate(async () => {
      state.profiles[0].name = "Writer again";
      commit();
      await jsonSync.flush();
    });
    await reader.evaluate(() => jsonSync.flush());
    assert.equal(await reader.evaluate(() => current().name), "Local only");
    assert.equal((await data()).profiles[0].name, "Writer again");
    assert.equal(await reader.evaluate(() => window.writes), 0);
    await reader.close();
    await p.click("#jsonStatus");
    await click("Disconnect file");
    await p.waitForSelector("#jsonStatus", { state: "hidden" });
    await p.reload();
    assert(await p.locator("#jsonStatus").isHidden());
    console.log("JSON PASS");
  } finally {
    await browser.close();
  }
})();
