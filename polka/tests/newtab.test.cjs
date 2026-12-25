const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");

// Exercise the packaged popup and its real extension storage. Only the active
// tab result and native disk chooser are replaced with deterministic fixtures.
async function testQuickSave(context, page, manifest) {
  const target = await page.evaluate(
    (file) => chrome.runtime.getURL(file),
    manifest.action.default_popup,
  );
  await page.evaluate(() => {
    window.showSaveFilePicker = async () =>
      (await navigator.storage.getDirectory()).getFileHandle("test.json", {
        create: true,
      });
    window.testBackup = async () =>
      JSON.parse(await (await (await showSaveFilePicker()).getFile()).text());
  });
  await page.click("#expand");
  await page.click("#newprofile");
  await page.fill("#name", "Projects");
  await page.click("#actions .primary");
  await page.click("#settings");
  await page.click("#pref-data");
  await page.click("#jsonMenu summary");
  await page.getByText("JSON autosave", { exact: true }).click();
  await page.getByText("Create new JSON", { exact: true }).click();
  await page.waitForSelector('#jsonStatus[data-level="ok"]:visible');

  async function open(url) {
    const p = await context.newPage();
    p.setDefaultTimeout(5000);
    await p.addInitScript((url) => {
      chrome.tabs.query = async (opts) =>
        opts.active && opts.currentWindow ? [{ url, title: "Test page" }] : [];
    }, url);
    await p.goto(target);
    await p.waitForSelector("#fields:not(:empty)");
    return p;
  }
  const url = "https://example.org/path?q=1#section";
  const first = await open(url);
  assert.equal(await first.inputValue("#quickProfile"), "1");
  assert.equal(await first.inputValue("#name"), "Test page");
  await first.fill("#name", "Quick test");
  await first.fill("#groupName", "Library");
  await first.check("#fav");
  await first.click("#actions .primary");
  await page.waitForSelector(".row .on");
  assert.equal(await page.getAttribute(".row a", "href"), url);
  await page.waitForFunction(async () =>
    (await testBackup()).profiles[1].groups[0]?.links[0]?.name === "Quick test"
  );
  const second = await open(url);
  assert(await second.isDisabled("#actions .primary"));
  await second.selectOption("#quickProfile", "0");
  await second.selectOption("#quickGroup", { label: "Bar" });
  await second.click("#actions .primary");
  await page.waitForFunction(async () =>
    (await testBackup()).profiles[0].groups[0].links.length === 2
  );
  assert.equal(await page.evaluate(() => state.active), 1);
  const blocked = await open("chrome://settings/");
  assert.equal(await blocked.locator("#actions button").count(), 0);
  await blocked.close();
  console.log(
    "Toolbar popup, profile, group, duplicate prevention and JSON PASS",
  );
}

async function run() {
  const dir = path.resolve(process.argv[2]);
  const manifest = JSON.parse(
    fs.readFileSync(path.join(dir, "manifest.json"), "utf8"),
  );
  assert(!manifest.host_permissions);
  assert.deepEqual(manifest.permissions, ["activeTab","storage","alarms"]);
  assert.equal(manifest.action.default_popup, "newtab/save.html");
  for (const size of [16, 24, 32, 48, 128]) {
    const png = fs.readFileSync(
      path.join(dir, manifest.action.default_icon[size]),
    );
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
  }
  assert.deepEqual(manifest.optional_permissions, ["bookmarks", "scripting", "nativeMessaging", "tabs"]);
  assert.equal(manifest.optional_host_permissions.length, 4);
  assert(manifest.optional_host_permissions.includes("https://*/*"));
  const context = await chromium.launchPersistentContext("", {
    channel: "chromium",
    headless: true,
    args: ["--disable-extensions-except=" + dir, "--load-extension=" + dir],
  });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const calls = [], errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route(/^https?:/, async (route) => {
      const url = new URL(route.request().url());
      calls.push(url.hostname);
      return route.fulfill({
        json: ["weather", [
          "weather",
          "weather tomorrow",
          "weather tomorrow",
          "weather forecast",
        ]],
      });
    });
    await page.goto("chrome://newtab/");
    await page.waitForSelector("#query");
    // Simulate a denied permission and retry from the same settings screen.
    await page.evaluate(() => {
      window.requests = [];
      chrome.permissions.contains = async () => requests.length === 2;
      chrome.permissions.request = async access => {
        requests.push(access);
        return requests.length === 2;
      };
    });
    await page.click("#settings");
    await page.click("#pref-permissions");
    await page.click('#permissionGroups [value="browser"]');
    const request = page.locator(".permissionsList:visible section").filter({hasText:"Import bookmarks"}).locator("button");
    await request.click();
    assert(await request.isEnabled());
    await request.click();
    await page.waitForSelector(".permissionsList button:disabled");
    assert.deepEqual(await page.evaluate(()=>window.requests),[
      {permissions:["bookmarks"]},{permissions:["bookmarks"]},
    ]);
    await page.reload();
    await page.waitForSelector("#query");
    assert.equal(
      await page.evaluate(() => location.protocol),
      "chrome-extension:",
    );
    assert.equal(await page.evaluate(() => document.activeElement.id), "query");
    const worker = context.serviceWorkers()[0] ||
      await context.waitForEvent("serviceworker", { timeout: 5000 });
    const [focused] = await Promise.all([
      context.waitForEvent("page", { timeout: 5000 }),
      worker.evaluate(() => openSearch("open-search")),
    ]);
    await focused.waitForFunction(
      () => document.hasFocus() && document.activeElement?.id === "query",
      null,
      { timeout: 5000 },
    );
    await focused.keyboard.type("polka");
    assert.equal(await focused.inputValue("#query"), "polka");
    await focused.close();
    await page.click("#changeCover");
    await page.getByText("Use a file in covers", { exact: true }).click();
    await page.fill("#coverFilename", "../outside.webp");
    await page.click("#actions .primary");
    await page.waitForSelector("#error:not(:empty)");
    await page.fill("#coverFilename", "ski.webp");
    await page.click("#actions .primary");
    await page.waitForSelector('#cover[src$="/covers/ski.webp"]', {state:"attached"});
    await page.waitForSelector("#scene .panorama:visible");
    assert.equal(await page.evaluate(() => current().cover), "covers/ski.webp");
    await page.click("#changeCover");
    await page.click(".coverGallery button[title=Office]");
    await page.waitForFunction(() =>
      document.querySelector("#cover").naturalWidth === 2172
    );
    await page.fill("#query", "weather");
    await page.waitForTimeout(450);
    assert.deepEqual(calls, ["api.github.com"]);
    await page.fill("#query", "");
    await page.click("#settings");
    await page.click("#pref-search");
    assert.equal(await page.isChecked("#enablePreviews"), false);
    await page.click("#enablePreviews");
    await page.waitForURL("**/permissions.html?feature=preview");
    await page.waitForSelector("#enablePreviews");
    await page.evaluate(() => {
      window.previewPermissions = [];
      chrome.permissions.request = async ({ origins }) => {
        previewPermissions.push(origins);
        return previewPermissions.length > 1;
      };
      chrome.permissions.remove = async ({ origins }) => {
        previewPermissions.push(origins);
        return true;
      };
    });
    await page.check("#enablePreviews", { trial: true });
    await page.click("#enablePreviews");
    await page.waitForSelector("#enablePreviews:enabled");
    assert.equal(await page.isChecked("#enablePreviews"), false);
    await page.waitForSelector(".hintSettings .helpLink");
    await page.click("#actions .primary");
    await page.waitForSelector("#previewDelay:visible");
    await page.fill("#previewDelay", "950");
    await page.getByRole("button", { name: "Done", exact: true }).click();
    assert.equal(await page.locator("dialog").isVisible(), false);
    assert.equal(await page.evaluate(() => previewPermissions.length), 2);
    await page.evaluate(() => chrome.permissions.contains = async () => true);
    await page.click("#settings");
    await page.click("#pref-search");
    await page.waitForSelector("#enablePreviews:enabled");
    assert(await page.isChecked("#enablePreviews"));
    assert.equal(await page.inputValue("#previewDelay"), "950");
    await page.uncheck("#enablePreviews");
    assert.deepEqual(
      await page.evaluate(() => previewPermissions),
      Array(3).fill(["https://*/*"]),
    );
    await page.click("#close");
    await page.evaluate(() => permissionPage("hints", { engine: "google" }));
    await page.waitForURL("**/permissions.html?feature=hints*");
    await page.evaluate(() => {
      chrome.permissions.request = async () => true;
      chrome.permissions.remove = async () => {
        window.revoked = true;
        return true;
      };
    });
    await page.check("#onlineHints");
    await page.getByRole("button", { name: "Done", exact: true }).click();
    assert.equal(await page.evaluate(() => !!window.revoked), false);
    assert.equal(
      await page.evaluate(() => localStorage.getItem(key + ".suggest.google")),
      "1",
    );
    await page.evaluate(() => localStorage.removeItem(key + ".suggest.google"));
    // Stub the browser permission prompt and network transport for CI.
    await page.evaluate(() => {
      chrome.permissions.request = async () => true;
      chrome.permissions.contains = async () => true;
      chrome.permissions.remove = async () => true;
      window.fetch = new Proxy(window.fetch, {
        apply(target, receiver, args) {
          const url = new URL(args[0], location.href);
          if (url.protocol !== "https:") {
            return Reflect.apply(target, receiver, args);
          }
          window.recorded ??= [];
          recorded.push([
            url.hostname,
            url.searchParams.get("q") || url.searchParams.get("query") ||
            url.searchParams.get("part"),
          ]);
          return Promise.resolve(
            Response.json(["weather", [
              "weather",
              "weather tomorrow",
              "weather tomorrow",
              "weather forecast",
            ]]),
          );
        },
      });
    });
    for (
      const [engine, hostname] of [["google", "suggestqueries.google.com"], [
        "bing",
        "api.bing.com",
      ], ["yandex", "suggest.yandex.ru"]]
    ) {
      await page.selectOption("#engine", engine);
      await page.click("#settings");
      await page.click("#pref-search");
      assert.equal(await page.isChecked("#onlineHints"), false);
      await page.check("#onlineHints");
      await page.waitForSelector("#onlineHints:enabled");
      await page.click("#close");
      await page.fill("#query", "wea");
      await page.fill("#query", "weather");
      await page.locator("#suggestions [role=option]").nth(2).waitFor();
      assert.equal(await page.locator("#suggestions [role=option]").count(), 3);
      assert.deepEqual(await page.evaluate(() => recorded.splice(0)), [[
        hostname,
        "weather",
      ]]);
      await page.fill("#query", "another");
      await page.press("#query", "Escape");
      await page.waitForTimeout(400);
      assert.deepEqual(await page.evaluate(() => recorded), []);
      await page.fill("#query", "");
    }
    await page.click("#expand");
    await page.click("#importBookmarks");
    await page.waitForSelector("#readBrowser");
    assert.equal(
      await page.evaluate(() => location.pathname),
      "/newtab/import.html",
    );
    await page.evaluate(() => {
      chrome.permissions.request = async () => false;
    });
    await page.click("#readBrowser");
    assert.match(await page.textContent("#error"), /access was not granted/);
    assert(await page.isEnabled("#bookmarkFile"));
    await page.evaluate(() => {
      window.accessLog = [];
      chrome.permissions.request = async ({ permissions }) => {
        accessLog.push("request " + permissions);
        return true;
      };
      chrome.permissions.remove = async ({ permissions }) => {
        accessLog.push("release " + permissions);
        throw Error("Test removal failure");
      };
      Object.defineProperty(chrome, "bookmarks", {
        value: {
          getTree: async () => [{
            children: [{
              title: "Bar",
              children: [
                {
                  title: "Old",
                  url: "https://old.example/",
                  dateLastUsed: Date.now() - 400 * 86400000,
                },
                {
                  title: "Docs",
                  url: "https://docs.example/",
                  dateLastUsed: Date.now() - 86400000,
                },
                { title: "Unknown", url: "https://unknown.example/" },
              ],
            }],
          }],
        },
      });
    });
    await page.click("#readBrowser");
    await page.waitForSelector("#sourceFolder");
    assert.match(await page.textContent("#fields"), /Could not revoke/);
    await page.selectOption("#sourceFolder", { label: "Bar" });
    await page.selectOption("#reviewSort", "oldFirst");
    assert.equal(await page.textContent("#reviewRows b"), "Old");
    await page.selectOption("#reviewSort", "recentFirst");
    assert.equal(await page.textContent("#reviewRows b"), "Docs");
    assert.match(
      await page.locator("#reviewRows label").last().innerText(),
      /Date unknown/,
    );
    await page.selectOption("#reviewPick", "unknown");
    assert(await page.locator("#reviewRows input").last().isChecked());
    await page.selectOption("#reviewPick", "90");
    assert.equal(await page.locator("#reviewRows input:checked").count(), 1);
    await page.click("#actions .primary");
    assert.equal(
      await page.getAttribute(".row a", "title"),
      "https://docs.example/\nBar",
    );
    assert.deepEqual(await page.evaluate(() => accessLog), [
      "request bookmarks",
      "release bookmarks",
    ]);
    assert.equal(await page.locator(".row").count(), 1);
    assert.equal(
      await page.getAttribute(".row a", "href"),
      "https://docs.example/",
    );
    assert(
      !await page.evaluate(() =>
        /dateLastUsed|opened|old.example/.test(JSON.stringify(state))
      ),
    );
    const download = await page.evaluate(async () => {
      let html;
      const previous = window.download;
      window.download = (name, type, value) => {
        html = value;
      };
      await portable();
      window.download = previous;
      return html.includes("function render()") &&
        !html.includes('<script src="app.js"');
    });
    assert(download);
    await testQuickSave(context, page, manifest);
    assert.deepEqual(errors, []);
    console.log("New tab, cover, suggestions, consent and export PASS");
  } finally {
    await context.close();
  }
}
// Pregrant only in the temporary extension fixture. All music pages are local
// responses intercepted by Playwright and use no accounts or live requests.
async function testMusic(context, p) {
  const target = await context.newPage();
  await target.route(
    /^https?:/,
    (route) =>
      route.fulfill({
        contentType: "text/html",
        body:
          '<title>Night train</title><div class="playback-controls"><button class="skip__button" onclick="document.title=1">Previous</button>' +
          '<button class="playback-play__pause" onclick="this.className=\'playback-play__play\'">Pause</button>' +
          '<button class="skip__button" onclick="document.title=2">Next</button>' +
          '<button class="shuffle__button" aria-pressed="false" onclick="this.setAttribute(\'aria-pressed\',true)">Shuffle</button></div>' +
          '<div class="chrome-volume"><input type="range" value="50"></div><div class="lcd-meta__primary">Night train</div>',
      }),
  );
  await target.goto("https://music.apple.com/");
  await p.bringToFront();
  await p.click("#settings");
  await p.getByRole("button", { name: "Music", exact: true }).click();
  await p.selectOption("#musicProvider", "music.apple.com");
  assert.equal(await p.inputValue("#musicTransparency"), "12");
  await p.fill("#musicTransparency", "48");
  await p.evaluate(() => chrome.permissions.contains = async () => false);
  await p.click("#actions .primary");
  await p.waitForURL("**/permissions.html?feature=music*");
  await p.waitForSelector("#musicProvider");
  assert.equal(
    await p.getAttribute('a[href^="chrome://settings"]', "href"),
    "chrome://settings/content/siteData",
  );
  assert.equal(
    await p.getAttribute('a[href^="https://music.apple"]', "href"),
    "https://music.apple.com",
  );
  await p.evaluate(() => {
    chrome.permissions.request = async () => false;
  });
  await p.click("#actions .primary");
  await p.waitForSelector('#error .helpLink[href^="chrome://extensions/"]');
  assert.equal(await p.locator("#musicRemote").count(), 0);
  await p.evaluate(() => {
    chrome.permissions.request = (access) =>
      chrome.permissions.contains(access);
  });
  await p.click("#actions .primary");
  const remote = p.locator("#musicRemote");
  const control = (name) => remote.locator('[data-command="' + name + '"]');
  await remote.getByText("Night train").waitFor();
  await control("next").click();
  await target.waitForFunction(() => document.title === "2");
  await control("prev").click();
  await target.waitForFunction(() => document.title === "1");
  await control("toggle").click();
  await remote.getByRole("button", { name: "Play", exact: true }).waitFor();
  await control("shuffle").click();
  await p.waitForSelector('#musicRemote [aria-pressed="true"]');
  // The player must receive intermediate values before mouseup fires change.
  const volume = control("volume");
  await volume.hover();
  const rect = await volume.boundingBox();
  const slide = fraction => p.mouse.move(rect.x + rect.width * fraction, rect.y + rect.height / 2);
  const matchVolume = async () => target.waitForFunction(
    value => document.querySelector(".chrome-volume input").value === value,
    await volume.inputValue(), {timeout:2000});
  await slide(0.2);
  await p.mouse.down();
  await matchVolume();
  assert(Number(await volume.inputValue()) < 40);
  await slide(0.8);
  await matchVolume();
  assert(Number(await volume.inputValue()) > 60);
  await slide(0.35);
  const finalVolume = await volume.inputValue();
  await p.mouse.up();
  await target.waitForFunction(value => document.querySelector("input").value === value, finalVolume);
  await control("volume").fill("73");
  await target.waitForFunction(() =>
    document.querySelector("input").value === "73"
  );
  await p.setViewportSize({ width: 375, height: 812 });
  assert(
    await p.evaluate(() =>
      document.body.scrollWidth <= innerWidth &&
      document.querySelector("#musicRemote").getBoundingClientRect().bottom <=
        document.querySelector(".search").getBoundingClientRect().top
    ),
  );
  await p.setViewportSize({ width: 1240, height: 845 });
  await p.evaluate(() => {
    state.cover = "covers/ski.webp";
    commit();
  });
  await p.waitForSelector("#scene .panorama:visible");
  await p.waitForTimeout(700);
  await p.mouse.move(2, 2);
  await p.waitForTimeout(200);
  const label = remote.locator("b");
  const opacity = () => label.evaluate((el) => getComputedStyle(el).opacity);
  if (
    await p.evaluate(() =>
      matchMedia("(hover:hover) and (pointer:fine)").matches
    )
  ) {
    assert.equal(await opacity(), "0");
    assert(
      await remote.evaluate((el) =>
        [el, ...el.querySelectorAll("button")].every((node) =>
          getComputedStyle(node).backgroundColor === "rgba(0, 0, 0, 0)"
        )
      ),
    );
    const position = await control("toggle").boundingBox();
    if (process.env.POLKA_MUSIC_SHOT) {
      await p.locator("#hero").screenshot({
        path: process.env.POLKA_MUSIC_SHOT + ".compact.png",
      });
    }
    await remote.hover();
    assert.equal(await opacity(), "1");
    assert.deepEqual(await control("toggle").boundingBox(), position);
    const next = control("next");
    const bounds = await next.boundingBox();
    await next.hover();
    await p.waitForFunction(() =>
      getComputedStyle(document.querySelector('#musicRemote [data-command="next"]')).boxShadow !== "none");
    assert.deepEqual(await next.boundingBox(), bounds);
    assert.deepEqual(await control("toggle").boundingBox(), position);
    if (process.env.POLKA_MUSIC_SHOT) {
      await p.waitForTimeout(200);
      await remote.screenshot({ path: process.env.POLKA_MUSIC_SHOT + ".hover.png" });
    }
    await next.evaluate(el => { el.disabled = true; });
    await p.waitForFunction(() =>
      getComputedStyle(document.querySelector('#musicRemote [data-command="next"] svg')).transform === "none");
    await next.evaluate(el => { el.disabled = false; });
    await p.mouse.move(2, 2);
    await p.keyboard.press("Tab");
    await remote.locator("button").first().focus();
    assert.equal(await opacity(), "1");
  }
  await p.evaluate(() => document.activeElement.blur());
  await remote.hover();
  await p.waitForTimeout(180);
  if (process.env.POLKA_MUSIC_SHOT) {
    await p.locator("#hero").screenshot({ path: process.env.POLKA_MUSIC_SHOT });
  }
  assert(
    !await p.evaluate(() => JSON.stringify(state).includes("Night train")),
  );
  await target.close();
  await p.reload();
  await remote.getByText("Open player", { exact: true }).waitFor();
  assert.equal(
    await remote.evaluate((el) => el.style.getPropertyValue("--music-alpha")),
    "0.52",
  );
  await p.fill("#query", "can still search");
  await p.fill("#query", "");
  for (
    const [domain, root, cls] of [
      ["music.youtube.com", "<ytmusic-player-bar>", 'class="next-button"'],
      [
        "music.yandex.ru",
        '<div class="PlayerBar_root__test">',
        'aria-label="Следующий трек"',
      ],
      [
        "soundcloud.com",
        '<div class="playControls">',
        'class="skipControl__next"',
      ],
      [
        "open.spotify.com",
        '<div data-testid="player-controls">',
        'data-testid="control-button-skip-forward"',
      ],
    ]
  ) {
    const other = await context.newPage();
    await other.route(
      /^https?:/,
      (r) =>
        r.fulfill({
          contentType: "text/html",
          body: '<meta charset="utf-8">' + root + "<button " + cls +
            ' onclick="document.title=1">Next</button>',
        }),
    );
    console.log("Testing controls on", domain);
    await other.goto("https://" + domain + "/");
    await p.bringToFront();
    await remote.hover();
    await remote.locator("button").first().click();
    await p.selectOption("#musicProvider", domain);
    await p.click("#actions .primary");
    await control("next").click();
    await other.waitForFunction(() => document.title === "1");
    assert(await control("shuffle").isDisabled());
    if (domain === "music.yandex.ru") {
      // After pausing, a hidden pause button precedes the visible resume button.
      await other.evaluate(() => {
        const root = document.querySelector(".PlayerBar_root__test");
        const pause = document.createElement("button");
        const resume = document.createElement("button");
        pause.dataset.testId = "PAUSE_BUTTON";
        pause.textContent = "Pause";
        resume.ariaLabel = "Продолжить воспроизведение";
        resume.textContent = "Resume";
        resume.hidden = true;
        pause.onclick = () => {
          pause.hidden = true;
          resume.hidden = false;
          document.title = "paused";
        };
        resume.onclick = () => {
          pause.hidden = false;
          resume.hidden = true;
          document.title = "playing";
        };
        root.append(pause, resume);
      });
      await control("toggle").click();
      await other.waitForFunction(() => document.title === "paused");
      await remote.getByRole("button", { name: "Play", exact: true }).click();
      await other.waitForFunction(() => document.title === "playing");
      // No DOM audio. Test both a changed label and a newly mounted icon.
      for (const replace of [false, true, "svg", "pressed"]) {
        await other.evaluate(replace => {
          const root = document.querySelector(".PlayerBar_root__test");
          root.innerHTML = '<button aria-label="Предыдущий трек" disabled>Prev</button>' +
            '<button aria-label="Пауза">Pause</button>' +
            '<button aria-label="Следующий трек">Next</button>';
          const pause = root.children[1];
          document.title = "ready";
          pause.onclick = () => {
            const play = replace ? document.createElement("button") : pause;
            if (replace) pause.replaceWith(play);
            else play.ariaLabel = "Включить";
            play.textContent = "▶";
            if (replace === "pressed") play.setAttribute("aria-pressed", "false");
            if (replace === "svg") {
              play.innerHTML = '<svg><use href="#play"></use></svg>';
              root.replaceChildren(play);
            }
            play.onclick = () => { document.title = "resumed"; };
            document.title = "paused";
          };
        }, replace);
        await remote.getByRole("button", { name: "Pause", exact: true }).click();
        await other.waitForFunction(() => document.title === "paused");
        const play = remote.getByRole("button", { name: "Play", exact: true });
        await play.waitFor();
        await p.waitForTimeout(550);
        assert(await play.isEnabled());
        await play.click();
        await other.waitForFunction(() => document.title === "resumed");
      }
      await p.evaluate(async () => {
        const [tab] = await chrome.tabs.query({ url: "https://music.yandex.ru/*" });
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: () => {
            document.querySelector(".PlayerBar_root__test").replaceChildren();
            for (const id of ["queued", "active"]) {
              const audio = document.createElement("audio");
              let paused = id !== "active";
              Object.defineProperties(audio, {
                readyState: { value: 4 },
                paused: { get: () => paused },
              });
              audio.pause = () => { paused = true; document.title = id + "-paused"; };
              audio.play = async () => { paused = false; document.title = id + "-playing"; };
              document.body.append(audio);
            }
          },
        });
      });
      await control("toggle").click();
      await other.waitForFunction(() => document.title === "active-paused");
      await remote.getByRole("button", { name: "Play", exact: true }).click();
      await other.waitForFunction(() => document.title === "active-playing");
    }
    await other.close();
  }
  await remote.hover();
  await remote.locator("button").first().click();
  await p.selectOption("#musicProvider", "");
  await p.click("#actions .primary");
  await remote.waitFor({ state: "detached" });
  console.log(
    "Music controls, permissions, missing tab, mobile layout and storage PASS",
  );
}

// Seed only an isolated test profile. The fixture declares the permission
// at install time so CI can exercise the browser's actual bookmark tree.
async function testBookmarkTree() {
  const tmp = fs.mkdtempSync(
    path.join(require("node:os").tmpdir(), "polka-bookmarks-"),
  );
  const dir = path.join(tmp, "extension");
  try {
    fs.cpSync(path.resolve(process.argv[2]), dir, { recursive: true });
    const file = path.join(dir, "manifest.json");
    const manifest = JSON.parse(fs.readFileSync(file, "utf8"));
    manifest.permissions = manifest.optional_permissions;
    manifest.host_permissions = [
      "https://music.apple.com/*",
      "https://music.youtube.com/*",
      "https://music.yandex.ru/*",
      "https://open.spotify.com/*",
      "https://soundcloud.com/*",
    ];
    delete manifest.optional_permissions;
    fs.writeFileSync(file, JSON.stringify(manifest));
    const context = await chromium.launchPersistentContext("", {
      channel: "chromium",
      headless: true,
      args: ["--disable-extensions-except=" + dir, "--load-extension=" + dir],
    });
    try {
      const p = await context.newPage();
      p.setDefaultTimeout(8000);
      await p.route(/^https?:/, (r) => r.abort());
      await p.goto("chrome://newtab/");
      await p.waitForSelector("#query");
      const id = await p.evaluate(async () => {
        const folder = await chrome.bookmarks.create({ title: "Test folder" });
        const entry = await chrome.bookmarks.create({
          parentId: folder.id,
          title: "Sample",
          url: "https://sample.example/",
        });
        return entry.id;
      });
      await p.click("#expand");
      await p.click("#importBookmarks");
      await p.click("#readBrowser");
      await p.waitForSelector("#sourceFolder");
      const folder = await p.locator("#sourceFolder option").filter({
        hasText: "Test folder",
      }).textContent();
      await p.selectOption("#sourceFolder", { label: folder });
      await p.click("#actions .primary");
      assert.equal(
        await p.getAttribute(".row a", "title"),
        "https://sample.example/\n" + folder,
      );
      assert.equal(
        await p.getAttribute(".row a", "href"),
        "https://sample.example/",
      );
      // All browser writes here are limited to the temporary Chromium profile.
      const root = await p.evaluate(async () => (await chrome.bookmarks.create({title:"Export fixture"})).id);
      const tree = () => p.evaluate(async id => (await chrome.bookmarks.getSubTree(id))[0],root);
      const openExport = async mode => {
        await p.click("#expand");
        await p.click("#exportBookmarks");
        await p.click("#readBrowser");
        await p.selectOption("#exportFolder",root);
        await p.selectOption("#exportMode",mode);
      };
      const finish = async () => {
        await p.click("#actions .primary");
        await p.waitForSelector("#actions button:not(.primary)");
        assert.equal(await p.textContent("#fields b"),"Bookmarks exported");
        await p.click("#close");
      };
      await openExport("keep");
      await finish();
      const profile = (await tree()).children[0];
      assert.equal(profile.children[0].title,"Test folder");
      const saved = profile.children[0].children[0];
      assert.equal(saved.url,"https://sample.example/");
      await p.evaluate(async id=>chrome.bookmarks.update(id,{title:"Existing"}),saved.id);
      await openExport("keep");
      assert(await p.isDisabled("#actions .primary"));
      await p.click("#close");
      assert.equal((await tree()).children[0].children[0].children[0].title,"Existing");
      await openExport("update");
      await finish();
      assert.equal((await tree()).children[0].children[0].children[0].title,"Sample");
      await openExport("clear");
      await p.click("#actions .primary");
      await p.click("#actions button:first-child");
      assert.equal((await tree()).children[0].id,profile.id);
      await p.click("#actions .primary");
      await finish();
      const replaced = (await tree()).children;
      assert.equal(replaced.length,1);
      assert.notEqual(replaced[0].id,profile.id);
      await openExport("clear");
      await p.click("#actions .primary");
      await p.evaluate(async id=>chrome.bookmarks.create({parentId:id,title:"Changed"}),root);
      await p.click("#actions .primary");
      await p.waitForSelector("#fields .danger");
      assert.equal((await tree()).children.length,2);
      await p.click("#close");
      console.log("Bookmark export, keep, update, replace, concurrent change PASS");
      await p.click(".removeLink");
      await p.click("#actions .primary");
      assert.equal(await p.locator(".row").count(), 0);
      assert.equal(
        await p.evaluate(
          async (id) => (await chrome.bookmarks.get(id))[0].title,
          id,
        ),
        "Sample",
      );
      console.log("Real Chromium bookmark tree and independent copy PASS");
      await testMusic(context, p);
    } finally {
      await context.close();
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });
  }
}
run().then(testBookmarkTree).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
