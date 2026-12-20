const { chromium, webkit } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const clean = path.resolve(
  process.argv[2] || path.join(__dirname, "../../dist/polka.html"),
);
const personal = JSON.stringify({
  version: 1,
  groups: [{
    name: "Owner",
    type: "home",
    color: 0,
    links: [{ name: "Personal", url: "https://owner.example/" }],
  }],
});
async function test(engine, context, hosted) {
  const p = await context.newPage();
  p.setDefaultTimeout(4000);
  const network = [];
  let source = hosted ? path.join(__dirname, "../../build/polka.html") : clean;
  await p.route(/^https?:/, (route) => {
    if (hosted && route.request().isNavigationRequest()) {
      return route.fulfill({ path: source });
    }
    const file = new URL(route.request().url()).pathname.slice(1);
    if (hosted && ["js/polka.js", "css/style.css", "icons/32.png"].includes(file))
      return route.fulfill({ path: path.join(path.dirname(source), file) });
    network.push(route.request().url());
    return route.abort();
  });
  await p.addInitScript((value) => {
    if (!localStorage.getItem("polka.v1.main")) {
      localStorage.setItem("polka.v1.main", value);
    }
    window.showSaveFilePicker = async () =>
      (await navigator.storage.getDirectory()).getFileHandle("Personal.json", {
        create: true,
      });
  }, personal);
  const url = hosted
    ? "https://polka.test/polka.html"
    : pathToFileURL(clean).href;
  await p.goto(url);
  const original = await p.evaluate(() =>
    localStorage.getItem("polka.v1.main")
  );
  const disk = () =>
    p.evaluate(async () =>
      (await (await showSaveFilePicker()).getFile()).text()
    );
  let previous;
  if (hosted) {
    await p.click("#settings");
    await p.click("#pref-data");
    await p.click("#jsonMenu summary");
    await p.getByText("JSON autosave", { exact: true }).click();
    await p.getByText("Create new JSON").click();
    await p.waitForSelector('#jsonStatus[data-level="ok"]:visible');
    previous = await disk();
    assert(previous.includes("owner.example"));
    network.length = 0;
    source = clean;
    await p.reload();
  }
  assert.deepEqual(
    await p.evaluate(() =>
      JSON.parse(document.querySelector("#snapshot").textContent)
    ),
    { id: "clean-1" },
  );
  assert.equal(await p.locator("article").count(), 0);
  assert(network.every(url =>
    url === "https://api.github.com/repos/The-User-Of-The-Universe/polka/releases/latest"
  ) && network.length <= 1);
  assert(await p.locator("#jsonStatus").isHidden());
  await p.click("#add");
  await p.fill("#name", "Local");
  await p.click("#actions .primary");
  await p.waitForSelector("#url");
  await p.fill("#name", "Saved");
  await p.fill("#url", "https://local.example/");
  await p.press("#url", "Enter");
  await p.locator("article a").waitFor();
  assert(await p.evaluate(() => localStorage.getItem("polka.v1.clean-1")?.includes("local.example")));
  // Reload the same file origin without crossing an opaque about:blank origin.
  await p.reload();
  assert(await p.evaluate(() => localStorage.getItem("polka.v1.clean-1")?.includes("local.example")));
  assert.equal(
    await p.locator("article a").getAttribute("href"),
    "https://local.example/",
  );
  await p.click("#settings");
  await p.click("#pref-data");
  await p.setInputFiles("#file", {
    name: "Other.json",
    mimeType: "application/json",
    buffer: Buffer.from(personal),
  });
  await p.getByText("Cancel", { exact: true }).click();
  assert.equal(
    await p.locator("article a").getAttribute("href"),
    "https://local.example/",
  );
  assert.equal(
    await p.evaluate(() => localStorage.getItem("polka.v1.main")),
    original,
  );
  if (hosted) {
    await p.waitForTimeout(900);
    assert.equal(await disk(), previous);
    source = path.join(__dirname, "../../build/polka.html");
    await p.reload();
    await p.waitForSelector('#jsonStatus[data-level="ok"]:visible');
    assert.equal(
      await p.locator("article a").getAttribute("href"),
      "https://owner.example/",
    );
    assert.equal(await disk(), previous);
  }
  console.log(
    engine.name(),
    hosted ? "same URL + connected JSON" : "local file",
    "PASS",
  );
}
(async () => {
  for (const engine of [chromium, webkit]) {
    // Exercise localStorage in a regular disk-backed profile. Each fixture
    // gets a fresh temporary directory, never the operator's browser profile.
    for (const hosted of engine === chromium ? [false, true] : [false]) {
      const context = await engine.launchPersistentContext("",
        engine === chromium && process.env.POLKA_CHROME ? { channel: "chrome" } : {},
      );
      try {
        await test(engine, context, hosted);
      } finally {
        await context.close();
      }
    }
  }
})();
