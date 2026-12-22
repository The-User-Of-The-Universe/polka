const assert = require("node:assert/strict");
const path = require("node:path");
const {chromium} = require("playwright");
(async () => {
  const browser = await chromium.launch({channel:process.env.POLKA_CHROME ? "chrome" : undefined});
  try {
    const p = await browser.newPage({timezoneId:"Europe/Zurich"});
    p.setDefaultTimeout(4500);
    p.on("pageerror", console.error);
    await p.route("**/*", r => {
      const file = new URL(r.request().url()).pathname.slice(1) || "polka.html";
      return ["polka.html","js/polka.js","css/style.css"].includes(file)
        ? r.fulfill({path:path.join(__dirname,"../../build",file)}) : r.abort();
    });
    await p.addInitScript(() => {
      window.showDirectoryPicker = () => navigator.storage.getDirectory();
      window.listBackups = async () => {
        const c = await jsonSync.dailyConfig();
        const dir = await c.root.getDirectoryHandle(c.folder);
        const result = {};
        for await (const [name,file] of dir.entries()) result[name] = await (await file.getFile()).text();
        return result;
      };
    });
    const date = d => p.clock.setFixedTime(new Date("2026-10-" + d + "T12:00:00Z"));
    const edit = name => p.evaluate(async name => {
      state.profiles[0].name = name;
      saveLocal(state);
      await dailyCopies.flush();
    },name);
    const list = () => p.evaluate(() => listBackups());
    await date(18);
    await p.goto("https://polka.test/");
    await edit("first");
    await p.evaluate(() => dailyCopies.settings());
    assert.equal(await p.inputValue("#dailyDays"),"10");
    await p.click("#dailyPick");
    await p.waitForSelector("#dailyStop");
    await edit("second");
    const first = "polka-2026-10-18.json";
    assert.deepEqual(Object.keys(await list()),[first]);
    assert.equal(JSON.parse((await list())[first]).profiles[0].name,"second");
    await p.evaluate(() => {
      window.prompts = 0;
      const proto = FileSystemDirectoryHandle.prototype;
      const original = proto.queryPermission;
      proto.queryPermission = async () => "prompt";
      proto.requestPermission = async () => {
        window.prompts++;
        proto.queryPermission = original;
        return "granted";
      };
    });
    await edit("pending");
    assert.equal(await p.evaluate(() => window.prompts),0);
    assert.equal(JSON.parse((await list())[first]).profiles[0].name,"second");
    await p.waitForSelector("#dailyWarning:visible");
    await p.click("#dailySave");
    await p.waitForSelector("#dailyWarning",{state:"hidden"});
    assert.equal(await p.evaluate(() => window.prompts),1);
    assert.equal(JSON.parse((await list())[first]).profiles[0].name,"pending");
    await p.reload();
    await date(27);
    await edit("third");
    assert.equal(Object.keys(await list()).length,2);
    await p.evaluate(async () => {
      const c = await jsonSync.dailyConfig();
      const dir = await c.root.getDirectoryHandle(c.folder);
      const stream = await (await dir.getFileHandle("polka-2026-10-27.json")).createWritable();
      await stream.write("external");
      await stream.close();
    });
    await edit("fourth");
    assert.equal((await list())["polka-2026-10-27.json"],"external");
    await date(28);
    await edit("fifth");
    assert.equal((await list())[first],undefined);
    await p.evaluate(() => dailyCopies.settings());
    await p.fill("#dailyDays","1");
    await p.click("#dailySave");
    await p.waitForFunction(async () => (await jsonSync.dailyConfig()).days === 1);
    await p.evaluate(() => dailyCopies.flush());
    const files = await list();
    assert.equal(files["polka-2026-10-27.json"],"external");
    assert.equal(JSON.parse(files["polka-2026-10-28.json"]).profiles[0].name,"fifth");
    await p.click("#dailyStop");
    await p.waitForSelector("#dailyPick");
    assert.equal(await p.evaluate(async () => !!(await jsonSync.dailyConfig())),false);
    console.log("Daily backups PASS: update, restart, calendar retention, external changes, disable");
  } finally { await browser.close(); }
})();