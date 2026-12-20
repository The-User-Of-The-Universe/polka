const { chromium, webkit } = require("playwright");
const { spawn } = require("node:child_process");
const assert = require("node:assert/strict");
const { createInterface } = require("node:readline");
const { once } = require("node:events");
const path = require("node:path");

async function test(engine) {
  const fixture = spawn(process.env.PYTHON || "python3", [
    path.join(__dirname, "test_hub.py"),
    "--local",
  ], { stdio: ["pipe", "pipe", "inherit"] });
  let browser;
  try {
    const line = await once(createInterface({ input: fixture.stdout }), "line");
    const conf = JSON.parse(line[0]);
    browser = await engine.launch(
      engine === chromium && process.env.POLKA_CHROME
        ? { channel: "chrome" }
        : {},
    );
    const p = await browser.newPage();
    p.setDefaultTimeout(6000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error" && !m.text().includes("401")) {
        console.log(m.text().slice(0, 150));
      }
    });
    await p.route(
      "**/*",
      (r) =>
        r.request().url().startsWith(conf.url + "/") ? r.continue() : r.abort(),
    );
    for (let i = 0; i < 15; i++) {
      try {
        await p.goto(conf.url);
        break;
      } catch (err) {
        if (i === 14) throw err;
        await p.waitForTimeout(150);
      }
    }
    const click = (text) =>
      p.getByRole("button", { name: text, exact: true }).click();
    const save = () => p.click("#actions .primary");
    const login = async (secret) => {
      await click("Sign in to Hub");
      await p.fill("#hubPass", secret);
      await save();
      await p.waitForSelector("#hubPass", { state: "hidden" });
    };
    const status = () =>
      p.evaluate(async () => await (await fetch("/api/v1/status")).json());
    const check = async (field) => {
      for (let i = 0; i < 20; i++) {
        const h = (await status()).hosts[0];
        if (h?.[field]) return h;
        await p.waitForTimeout(300);
      }
      throw Error("No " + field + " from local test target");
    };
    assert.equal(
      (await p.request.get(conf.url + "/api/v1/status")).status(),
      401,
    );
    const hintRequest = () => p.request.post(conf.url + "/api/v1/suggest", {
      headers: {"X-Polka":"1"}, data: {engine:"unknown",text:"weather"}
    });
    assert.equal((await hintRequest()).status(),401);
    await click("Sign in to Hub");
    await p.fill("#hubPass", "invalid-test-password");
    await save();
    await p.waitForSelector("#error:not(:empty)");
    await p.click("#close");
    await p.click("#settings");
    await p.waitForSelector('#hubSettings[data-status="error"][title*="401"]');
    await p.click("#close");
    await login(conf.admin);
    await p.click("#settings");
    await p.waitForSelector('#hubSettings[data-status="connected"][title*="No servers yet"]');
    await p.click("#close");
    assert.equal((await hintRequest()).status(),400);
    await click("Access tokens");
    await p.fill("#name", "Office");
    await save();
    await p.waitForSelector("#issuedToken");
    const token = await p.inputValue("#issuedToken");
    const endpoint = conf.url + "/api/public/v1/status";
    const options = {
      headers: { Authorization: "Bearer " + token, "X-Polka": "1" },
    };
    assert.equal((await p.request.get(endpoint)).status(), 401);
    const authorized = await p.request.get(endpoint, options);
    assert.equal(authorized.status(), 200);
    assert.equal((await authorized.json()).role, "viewer");
    assert.equal(authorized.headers()["access-control-allow-origin"], "*");
    assert.equal(
      (await p.request.post(conf.url + "/api/public/v1/plugin", {
        ...options,
        data: { source: "unknown" },
      })).status(),
      503,
    );
    const tokens = await (await p.request.get(conf.url + "/api/v1/tokens"))
      .json();
    assert(!JSON.stringify(tokens).includes(token));
    await p.request.delete(conf.url + "/api/v1/tokens/" + tokens[0].id, {
      headers: { "X-Polka": "1" },
    });
    assert.equal((await p.request.get(endpoint, options)).status(), 401);
    await p.click("#close");
    await click("Install collector");
    const [dl] = await Promise.all([
      p.waitForEvent("download"),
      click("↓ polka-collector.py"),
    ]);
    const installer = require("node:fs").readFileSync(await dl.path(), "utf8");
    assert(
      installer.includes(conf.wrong) && installer.includes("def sample()"),
    );
    for (
      const secret of [
        conf.admin,
        conf.viewer,
        "PRIVATE KEY",
        "fixture-comment",
      ]
    ) {
      assert(!installer.includes(secret));
    }
    await p.click("#close");
    await click("Add server");
    await p.fill("#hub-import", "{}");
    assert.equal(
      await p.locator("#hub-import").evaluate((e) => e.checkValidity()),
      false,
    );
    await p.fill(
      "#hub-import",
      JSON.stringify({
        name: "Demo LXC",
        host: "127.0.0.1",
        port: conf.port,
        user: "polka",
        pin: conf.pin,
      }),
    );
    assert.equal(await p.inputValue("#hub-pin"), conf.pin);
    await save();
    const h = await check("checked");
    assert.equal(h.error, null);
    assert.equal(h.metrics.cpu, 23.5);
    await click("Refresh");
    await p.waitForSelector(".hubCard progress");
    await p.click("#settings");
    await p.waitForSelector('#hubSettings[data-status="connected"]');
    assert(!(await p.getAttribute("#hubSettings", "title")).includes("No servers yet"));
    await p.click("#close");
    await p.waitForTimeout(1050);
    const queued = p.waitForResponse(r => r.url().endsWith("/check"));
    await click("Check now");
    assert.equal((await queued).status(), 202);
    await p.waitForFunction(async (previous) => {
      const r = await fetch("/api/v1/status");
      return (await r.json()).hosts[0].checked > previous;
    }, h.checked);
    // Wait for the UI to consume the new sample, not just the API.
    await p.waitForFunction(() =>
      document.querySelector(".hubFlag.online") &&
      !document.querySelector(".hubCard > button:disabled")
    );
    await p.click("#add");
    await p.fill("#name", "Test group");
    await save();
    await p.fill("#name", "Test link");
    await p.fill("#url", "https://example.org/");
    await p.selectOption("#hubHost", h.id);
    await save();
    await p.locator(".hubMetric").filter({ hasText: /CPU 24%/ }).waitFor();
    await p.reload();
    await p.waitForSelector(".hubMetric");
    if (process.env.HUB_SCREEN) {
      await p.screenshot({ path: process.env.HUB_SCREEN });
    }
    await p.setViewportSize({ width: 375, height: 812 });
    assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    const html = await p.evaluate(async () => {
      let html;
      const old = download;
      download = (_, __, data) => html = data;
      try { await portable(); } finally { download = old; }
      return html;
    });
    assert(
      !html.includes(conf.pin) && !html.includes(conf.admin) &&
        !html.includes("/hub.js") && !html.includes("Demo LXC"),
    );
    assert(html.includes("connect-src https:"));
    await click("Sign out");
    await login(conf.viewer);
    assert.equal(
      (await p.request.post(conf.url + "/api/v1/hosts/" + h.id + "/check", {
        headers: { "X-Polka": "1" },
      })).status(),
      403,
    );
    assert.equal(
      (await p.request.get(conf.url + "/api/v1/tokens")).status(),
      403,
    );
    assert.equal(
      (await p.request.get(conf.url + "/api/v1/collector.py")).status(),
      403,
    );
    assert.equal(await p.locator(".hubHead button").count(), 0);
    assert.equal(
      (await p.request.get(conf.url + "/api/v1/hosts")).status(),
      403,
    );
    assert.equal(
      (await p.request.delete(conf.url + "/api/v1/hosts/" + h.id, {
        headers: { "X-Polka": "1" },
      })).status(),
      403,
    );
    assert(!(JSON.stringify(await status()).includes(conf.pin)));
    await click("Sign out");
    await login(conf.admin);
    await p.click(".hubHead button");
    await p.fill("#hub-pin", conf.wrong);
    await save();
    await p.waitForSelector("#hub-pin", { state: "hidden" });
    assert.equal((await check("checked")).error, "pin");
    await click("Refresh");
    await p.getByText(/Host key mismatch/).waitFor();
    await p.click(".hubHead button");
    await p.click("#actions .danger");
    await save();
    await p.waitForSelector(".hubCard", { state: "detached" });
    assert.equal((await status()).hosts.length, 0);
    assert.deepEqual(errors, []);
    console.log(engine.name(), "Hub PASS");
  } finally {
    fixture.stdin.end("\n");
    await browser?.close();
  }
}
test(chromium).then(() => test(webkit)).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
