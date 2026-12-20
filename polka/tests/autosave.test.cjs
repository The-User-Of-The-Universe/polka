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
    const p = await browser.newPage({ offline: true });
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => console.error(e));
    await p.route(
      "**/*",
      (r) => {
        const file = new URL(r.request().url()).pathname.slice(1) || "polka.html";
        if (["polka.html", "js/polka.js", "css/style.css", "icons/32.png"].includes(file))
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
    await p.click("#settings");
    await p.click("#pref-data");
    await p.click("#jsonMenu summary");
    await click("JSON autosave");
    await click("Create new JSON");
    await saved();
    assert(await p.evaluate(async () =>
      await (await (await showSaveFilePicker()).getFile()).text() === JSON.stringify(await disk())
    ));
    const count = (await data()).profiles[0].groups[0].links.length;
    await p.click("#add");
    await p.fill("#name", "New");
    await p.fill("#url", "https://example.org");
    await submit();
    await saved();
    assert.equal((await data()).profiles[0].groups[0].links.length, count + 1);
    await p.reload();
    await saved();
    // Leaving the page during the debounce must not lose the change.
    await p.click("#theme");
    await p.click('[data-theme="dark"]');
    await p.reload();
    await saved();
    assert.equal((await data()).night, true);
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
    await click("Connect existing JSON");
    await submit();
    await saved();
    assert.equal(await p.locator("#activeName").textContent(), "Conflict");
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
