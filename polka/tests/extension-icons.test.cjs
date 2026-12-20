const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");

// Simulate a worker that is active but has not claimed this tab yet.
async function testClaim() {
  const source = fs.readFileSync(path.join(__dirname, "../js/app.js"), "utf8");
  const worker = Object.assign(new EventTarget(), { ready: Promise.resolve(), controller: null });
  const caches = { open: async () => "opened" };
  const storage = require("node:vm").runInNewContext(
    source.slice(source.indexOf("let iconStoragePromise;"), source.indexOf("function iconToken(")) + "iconStorage",
    { location: { protocol: "chrome-extension:" }, navigator: { serviceWorker: worker },
      window: { caches }, caches, setTimeout, clearTimeout },
  );
  const pending = storage();
  await new Promise(resolve => setImmediate(resolve));
  worker.controller = {};
  worker.dispatchEvent(new Event("controllerchange"));
  assert.equal(await pending, "opened");
}
async function main() {
  await testClaim();
  const dir = path.resolve(process.argv[2]);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "polka-cache-test-"));
  const calls = [];
  const server = http.createServer((req, res) => {
    calls.push(req.url);
    const ok = req.url === "/favicon.svg" || req.url === "/new.svg";
    res.writeHead(ok ? 200 : 404, {
      "Content-Type": ok ? "image/svg+xml" : "text/plain",
      "Cache-Control": "no-store",
      "Vary": "Origin",
    });
    res.end(ok ? '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><circle r="8"/></svg>' : "missing");
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const origin = "http://127.0.0.1:" + server.address().port;
  const launch = () => chromium.launchPersistentContext(profile, {
    channel: "chromium", headless: true,
    args: ["--disable-extensions-except=" + dir, "--load-extension=" + dir],
  });
  let context;
  async function open() {
    const p = await context.newPage();
    p.setDefaultTimeout(6000);
    p.on("pageerror", e => console.error(e.message));
    await p.goto("chrome://newtab/");
    await p.waitForSelector("#settings:visible");
    return p;
  }
  try {
    context = await launch();
    const p = await open();
    await p.evaluate(base => commit(check({version:1,groups:[{
      name:"Cache",type:"home",color:0,links:[{name:"Test",url:base+"/private?test=1"}],
    }]})), origin);
    await p.waitForSelector(".badge img.loaded");
    console.log("First load",calls,await p.evaluate(async()=>[!!navigator.serviceWorker.controller,(await (await caches.open("polka-icons-v1")).keys()).length]));
    assert.deepEqual(calls, ["/favicon.ico", "/favicon.svg"]);
    calls.length=0;
    await p.close();
    const second = await open();
    await second.waitForSelector(".badge img.loaded");
    console.log("New tab",calls, await second.locator(".badge img").getAttribute("src"));
    assert.deepEqual(calls, []);
    assert.match(await second.locator(".badge img").getAttribute("src"), /\/cached-icon\//);
    assert(!await second.evaluate(()=>JSON.stringify(state).includes("cached-icon")));
    await context.close();
    context = await launch();
    const third = await open();
    await third.waitForSelector(".badge img.loaded");
    console.log("Restart",calls);
    assert.deepEqual(calls, []);
    await third.evaluate(url=>{current().groups[0].links[0].iconUrl=url;commit()},origin+"/new.svg");
    await third.waitForSelector(".badge img.loaded");
    assert.deepEqual(calls, ["/new.svg"]);
    calls.length=0;
    await third.evaluate(async () => {
      const cache = await iconStorage();
      const entries = await cache.keys();
      if (entries.length !== 2) throw Error("Unexpected cache entries");
      const token = document.querySelector(".badge img").src.split("#polka-icon-")[1];
      const fresh = entries.find(request => request.url.endsWith(token));
      await cache.put(fresh, new Response("invalid", { headers: { "Content-Type": "image/png" } }));
      const old = entries.find(request => request !== fresh);
      localStorage.removeItem(iconPrefix + old.url.split("/").pop().split("-")[0]);
      localStorage.removeItem(key + ".iconCleanup");
      await pruneIcons();
      if ((await cache.keys()).length !== 1) throw Error("Cleanup failed");
    });
    await third.reload();
    await third.waitForSelector(".badge img.loaded");
    assert.deepEqual(calls, ["/new.svg"]);
    calls.length=0;
    await new Promise(resolve=>server.close(resolve));
    await third.reload();
    await third.waitForSelector(".badge img.loaded");
    assert.match(await third.locator(".badge img").getAttribute("src"), /\/cached-icon\//);
    console.log("Offline PASS");
  } finally {
    if (server.listening) server.close();
    await context?.close();
    if (path.dirname(profile) === path.resolve(os.tmpdir()) &&
        path.basename(profile).startsWith("polka-cache-test-")) {
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
    }
  }
}
main().catch(e=>{console.error(e);process.exitCode=1});
