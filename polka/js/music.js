// The new tab controls one explicitly selected website. Nothing runs in the
// background when the dashboard is hidden. No player data enters bookmarks.
const musicRemote = (() => {
  const services = new Map([
    ["music.apple.com", "Apple Music"],
    ["music.youtube.com", "YouTube Music"],
    ["music.yandex.ru", "Яндекс Музыка"],
    ["open.spotify.com", "Spotify"],
    ["soundcloud.com", "SoundCloud"],
  ]);
  const enabled = onlineHints.extension && !quickSave &&
    ["/newtab/index.html", "/newtab/import.html", "/newtab/permissions.html"]
      .includes(location.pathname);
  const pref = key + ".musicHost";
  const access = (host) => ({
    permissions: ["scripting"],
    origins: ["https://" + host + "/*"],
  });
  let host, panel, timer, generation = 0, target, busy = false;
  const shapes = {
    prev: "M5 5v14M19 5 8 12l11 7Z",
    next: "M19 5v14M5 5l11 7-11 7Z",
    play: "M7 4v16l12-8Z",
    pause: "M8 5v14M16 5v14",
    shuffle:
      "M3 6h3c5 0 6 12 11 12h4m-3-3 3 3-3 3M3 18h3c2 0 3-2 4-4m4-5c1-2 2-3 4-3h3m-3-3 3 3-3 3",
    volume: "M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6m3-9q6 6 0 12",
    open: "M14 4h6v6m0-6L10 14M9 5H4v15h15v-5",
  };
  const svg = (name) =>
    '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    shapes[name] + '"/></svg>';

  // Executed by Chrome in an isolated world in the selected player tab.
  function player(expected, command, amount) {
    if (location.origin !== "https://" + expected || window !== top) {
      return null;
    }
    const q = (sel) => document.querySelector(sel);
    const apple = expected === "music.apple.com";
    const selectors = {
      "music.apple.com": [
        ".playback-controls",
        ".playback-play__play,.playback-play__pause,.playback-play__stop",
        ".skip__button",
        ".skip__button",
        ".shuffle__button,[data-testid*=shuffle] button,button[data-testid*=shuffle]",
        ".chrome-volume input[type=range]",
        ".lcd-meta__primary,.lcd__title",
      ],
      "open.spotify.com": [
        '[data-testid="player-controls"]',
        '[data-testid="control-button-playpause"]',
        '[data-testid="control-button-skip-back"]',
        '[data-testid="control-button-skip-forward"]',
        '[data-testid="control-button-shuffle"]',
        '[data-testid="volume-bar"] input[type=range]',
        '[data-testid="context-item-link"],[data-testid="now-playing-widget"] a[href*="/track/"]',
      ],
      "music.youtube.com": [
        "ytmusic-player-bar",
        "#play-pause-button,.play-pause-button",
        ".previous-button",
        ".next-button",
        ".shuffle",
        "ytmusic-player-bar input[type=range][id*=volume]",
        "ytmusic-player-bar .title",
      ],
      "music.yandex.ru": [
        '[class*="PlayerBar_root"],[class*="PlayerBarDesktop_root"],[class*="PlayerBarMobile_root"],[class*="PlayerControls_root"],[data-test-id="PLAYER_BAR"],.player-controls',
        [
          ".player-controls__btn_play", 'button[class*="PlayButton_root"]',
          ...["PLAY", "PAUSE", "RESUME", "PLAY_PAUSE"].map(id => '[data-test-id="' + id + '_BUTTON"]'),
        ].join(","),
        '.player-controls__btn_prev,[data-test-id="PREVIOUS_TRACK_BUTTON"]',
        '.player-controls__btn_next,[data-test-id="NEXT_TRACK_BUTTON"]',
        '.player-controls__btn_shuffle,[data-test-id="SHUFFLE_BUTTON"]',
        '[class*="Volume"] input[type=range]',
        '[class*="PlayerBar"] a[href*="/track/"],.track__title',
      ],
      "soundcloud.com": [
        ".playControls",
        ".playControl",
        ".skipControl__previous",
        ".skipControl__next",
        ".shuffleControl",
        ".volume input[type=range]",
        ".playbackSoundBadge__titleLink",
      ],
    };
    const [rootSel, playSel, prevSel, nextSel, mixSel, volSel, titleSel] =
      selectors[expected];
    function visible(node) {
      if (!node?.getClientRects().length) return false;
      return getComputedStyle(node).visibility === "visible" && !node.closest('[aria-hidden="true"]');
    }
    const roots = Array.from(document.querySelectorAll(rootSel));
    const root = roots.find(el => visible(el) && el.querySelector("button, [role=button]")) ??
      roots.find(visible) ?? roots[0];
    const usable = node => visible(node) && !node.matches(':disabled, [aria-disabled="true"]');
    const media = Array.from(document.querySelectorAll("video,audio")).filter(
      node => node.readyState > 0 || node.srcObject || node.currentSrc
    );
    function playbackTarget() {
      const playing = media.find(node => !(node.ended || node.paused));
      if (playing) {
        globalThis.polkaLastMedia = new WeakRef(playing);
        return playing;
      }
      if (media.length < 2) return media[0] ?? null;
      const saved = globalThis.polkaLastMedia?.deref();
      return media.find(node => node === saved && !node.ended) ?? null;
    }
    const track = playbackTarget();
    const candidates = root ? Array.from(root.querySelectorAll(
      'button, [role="button"], yt-icon-button, tp-yt-paper-icon-button'
    )) : [];
    function label(node) {
      if (!node) return "";
      return ["aria-label", "title", "data-test-id", "data-testid", "data-tooltip"]
        .map(attr => node.getAttribute(attr)).filter(Boolean).join(" ");
    }
    function control(selector, pattern, last = false) {
      if (!root) return null;
      const matches = root.querySelectorAll(selector);
      if (selector === ".skip__button" && apple) {
        const action = matches[last ? 1 : 0];
        return matches.length === 2 && usable(action) ? action : null;
      }
      for (const action of matches) if (usable(action)) return action;
      for (const action of candidates) {
        if (pattern.test(label(action)) && usable(action)) return action;
      }
      return null;
    }
    const playLabel = /(?:^|[\s_-])(?:play|pause|resume)(?:$|[\s_-])|воспроизв|пауз|играть|продолжить|слушать|возобновить|включить трек/i;
    const buttons = {
      toggle: control(playSel, playLabel),
      prev: control(prevSel, /previous|предыдущ|назад/i),
      next: control(nextSel, /next|следующ|впер[её]д/i, apple),
      shuffle: control(
        mixSel,
        /shuffle|перемеш|случайн|aléatoire|zufall|aleatori|casuale|随机/i,
      ),
    };
    if (expected === "music.yandex.ru" && root) {
      // Yandex can replace Pause with an unlabelled Play button and keep
      // its audio outside the document. Only inspect the player controls.
      const visible = candidates.filter(usable);
      const previousToggle = globalThis.polkaYandexToggle?.deref();
      const compactLabel = el => [
        el.ariaLabel, el.title, el.getAttribute("data-tooltip"), el.textContent,
      ].some(text => /^(?:включить|запустить|продолжить|играть|play|resume)(?:\s*\((?:пробел|space)\))?$/i.test(text?.trim()));
      buttons.toggle ||= visible.find(compactLabel);
      if (!buttons.toggle && visible.includes(previousToggle) &&
        previousToggle !== buttons.prev && previousToggle !== buttons.next &&
        previousToggle !== buttons.shuffle) {
        buttons.toggle = previousToggle;
      }
      if (!buttons.toggle) {
        // Track navigation stays in place when the play control is remounted.
        // Include a disabled Previous at the start of a queue.
        const prev = buttons.prev || candidates.find(el =>
          el.matches(prevSel) || /previous|предыдущ|назад/i.test(label(el))
        );
        const next = buttons.next || candidates.find(el =>
          el.matches(nextSel) || /next|следующ|впер[её]д/i.test(label(el))
        );
        const left = candidates.indexOf(prev), right = candidates.indexOf(next);
        const middle = left >= 0 && right > left
          ? candidates.slice(left + 1, right).filter(usable) : [];
        if (middle.length === 1 && !middle[0].matches('[aria-haspopup],a,[role="switch"]') &&
          !/like|favorite|mute|volume|repeat|shuffle|queue|нравится|громк|звук|повтор/i.test(label(middle[0]))) {
          buttons.toggle = middle[0];
        }
      }
      // Some player layouts recreate the transport controls on pause.
      // The accessible name may live on the inner SVG instead of the button.
      const playIcon = el => {
        const glyph = el.querySelector("svg use, svg title, svg[aria-label]");
        const value = glyph?.getAttribute("href") || glyph?.getAttribute("xlink:href") ||
          glyph?.getAttribute("aria-label") || glyph?.textContent || "";
        return /(?:^|[#/_ -])(play|pause|resume)(?:$|[_ -]|\d)|воспроизвести|слушать|пауза/i.test(value);
      };
      const transport = visible.filter(el =>
        el !== buttons.prev && el !== buttons.next && el !== buttons.shuffle &&
        !el.matches('[aria-haspopup], [role="switch"]'));
      buttons.toggle ||= transport.find(playIcon);
      const remembered = globalThis.polkaTransport;
      if (!buttons.toggle && remembered) {
        const parent = remembered.parent.deref();
        const replacement = parent?.children[remembered.index];
        if (replacement && transport.includes(replacement) &&
            !/like|dislike|favorite|mute|volume|queue|любим|громк|звук|нравится/i.test(label(replacement))) {
          buttons.toggle = replacement;
        }
      }
      if (buttons.toggle?.parentElement) {
        const parent = buttons.toggle.parentElement;
        globalThis.polkaTransport = {
          parent: new WeakRef(parent), index: Array.from(parent.children).indexOf(buttons.toggle),
        };
      }
      if (buttons.toggle && previousToggle !== buttons.toggle) {
        globalThis.polkaYandexToggle = new WeakRef(buttons.toggle);
      }
    }
    const mute = q(
      '.chrome-volume__button[data-testid="volume-button"],[data-testid="volume-bar-toggle-mute-button"],ytmusic-player-bar .volume',
    );
    if (usable(mute)) buttons.mute = mute;
    const range = q(volSel);
    const slider = range && !range.disabled && Number(range.max || 100) > 0
      ? range
      : null;
    const max = Number(slider?.max || 100);
    if (command === "volume" && Number.isFinite(amount)) {
      const v = Math.max(0, Math.min(1, amount));
      if (slider) {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set
          .call(slider, String(v * max));
        for (const type of ["input", "change"]) {
          slider.dispatchEvent(new Event(type, { bubbles: true }));
        }
      } else if (track) {
        track.volume = v;
        track.muted = v === 0;
      }
    } else if (buttons[command]) buttons[command].click();
    else if (command === "mute" && track) track.muted = !track.muted;
    else if (command === "toggle" && track) {
      if (track.paused) track.play().catch(() => {});
      else track.pause();
    }
    const meta = navigator.mediaSession?.metadata;
    const title = meta?.title || q(titleSel)?.textContent?.trim() || "";
    const playing = track
      ? !track.paused
      : !!(navigator.mediaSession?.playbackState === "playing" ||
        buttons.toggle?.matches(
          ".playback-play__pause,.playback-play__stop,.playing",
        ) || /pause|пауз|pausa|暂停/i.test(label(buttons.toggle)));
    return {
      title: (title + (title && meta?.artist ? " · " + meta.artist : "")).slice(
        0,
        180,
      ),
      playing,
      mute: !!(buttons.mute || track),
      muted: !!track?.muted || /unmute|включить звук/i.test(label(mute)),
      toggle: !!(buttons.toggle || track),
      next: !!buttons.next,
      prev: !!buttons.prev,
      shuffle: !!buttons.shuffle,
      mixed: buttons.shuffle?.getAttribute("aria-pressed") === "true" ||
        !!buttons.shuffle?.matches(
          ".active,.is-active,[active],[aria-checked=true]",
        ) || /disable shuffle|выключить перемеш/i.test(label(buttons.shuffle)),
      volume: slider
        ? slider.valueAsNumber / max
        : track
        ? (track.muted ? 0 : track.volume)
        : null,
    };
  }

  const transparency = () => state.banner?.musicTransparency ?? 12;
  function applyTransparency() {
    panel?.style.setProperty("--music-alpha", String(1 - transparency() / 100));
  }
  function setting(params) {
    const confirm = params instanceof URLSearchParams;
    modal(tr("music"), tr("musicNote"), async () => {
      const selected = select.value, old = host, save = $("#actions .primary");
      if (selected && !services.has(selected)) return;
      save.disabled = true;
      let granting = true;
      try {
        if (selected) {
          if (confirm) {
            if (!await chrome.permissions.request(access(selected))) {
              throw Error();
            }
          } else if (!await chrome.permissions.contains(access(selected))) {
            return permissionPage("music", {
              host: selected,
              tint: slider.value,
            });
          }
        }
        granting = false;
        if (slider.valueAsNumber !== transparency()) {
          const next = bannerSettings({...state.banner, musicTransparency:slider.valueAsNumber});
          savePreference({...state, banner:next});
        }
        localStorage.setItem(pref, selected);
        if (select.isConnected && dialog.open) dialog.close();
        init();
        if (
          old && old !== selected &&
          !await chrome.permissions.contains({ origins: ["https://*/*"] })
        ) {
          await chrome.permissions.remove({ origins: access(old).origins })
            .catch(() => {});
        }
        if (!selected) {
          await chrome.permissions.remove({ permissions: ["scripting"] }).catch(
            () => {},
          );
        }
      } catch (err) {
        if (select.isConnected) {
          if (granting) grantError($("#error"), err);
          else $("#error").textContent = tr("notSaved", err.message);
        }
      } finally {
        save.disabled = false;
      }
    }, confirm ? tr("grantAccess") : tr("save"));
    const select = document.createElement("select");
    select.id = "musicProvider";
    select.setAttribute("aria-label", tr("music"));
    select.add(new Option(tr("musicOff"), ""));
    for (const [domain, name] of services) select.add(new Option(name, domain));
    select.value = confirm && services.has(params.get("host"))
      ? params.get("host")
      : host || "";
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = tr("musicSession");
    const hint = document.createElement("p");
    const url = "chrome://settings/content/siteData";
    const [before, after] = tr("musicSessionNote").split(url);
    hint.append(before, helpLink(url), after || "");
    const address = document.createElement("span");
    const tint = document.createElement("label");
    tint.id = "musicTint";
    const percentage = document.createElement("output");
    const slider = document.createElement("input");
    slider.type = "range";
    slider.id = "musicTransparency";
    slider.min = "0";
    slider.max = "100";
    slider.value = confirm && params.has("tint")
      ? params.get("tint")
      : transparency();
    slider.oninput = () => {
      percentage.value = slider.value + "%";
      slider.setAttribute("aria-valuetext", percentage.value);
    };
    slider.oninput();
    tint.append(tr("musicTransparency"), percentage, slider);
    select.onchange = () => {
      tint.hidden = !select.value;
      details.hidden = !select.value;
      address.replaceChildren(
        ...(select.value ? [helpLink("https://" + select.value)] : []),
      );
    };
    select.onchange();
    details.append(summary, hint, address);
    fields.append(select, tint, details);
  }

  function paint(info, text) {
    const title = panel.querySelector("b");
    title.textContent = info?.title || text || services.get(host);
    title.title = title.textContent;
    if (text === tr("musicAccess")) {
      title.replaceChildren(button(text, setting));
    }
    for (const el of panel.querySelectorAll("[data-command]")) {
      const cmd = el.dataset.command;
      const name = cmd === "toggle" ? (info?.playing ? "pause" : "play") : cmd;
      el.title = tr("music_" + name);
      el.setAttribute("aria-label", el.title);
      if (cmd === "volume") {
        el.disabled = info?.volume == null;
        if (pendingVolume === null && (!el.matches(":active") || el.disabled)) {
          el.value = Math.round(100 * (info?.volume || 0));
        }
      } else {
        const fallback = cmd === "toggle" && host === "music.yandex.ru" &&
          !!info && !info.toggle && !!(info.prev || info.next || info.title);
        el.disabled = !info?.[cmd] && !fallback;
        if (fallback) el.title = tr("musicStart") + " · " + tr("musicOpen");
        if (cmd === "mute") el.setAttribute("aria-pressed", !!info?.muted);
        if (el.dataset.glyph !== name) {
          el.innerHTML = svg(cmd === "mute" ? "volume" : name);
          el.dataset.glyph = name;
        }
        if (cmd === "shuffle") el.setAttribute("aria-pressed", !!info?.mixed);
      }
    }
  }

  // Keep only the latest slider position while the player tab is responding.
  let pendingVolume = null, volumeTimer;
  function flushVolume() {
    clearTimeout(volumeTimer);
    volumeTimer = undefined;
    if (pendingVolume === null || busy) return;
    const amount = pendingVolume;
    pendingVolume = null;
    sync("volume", amount);
  }
  function cancelVolume() {
    pendingVolume = null;
    clearTimeout(volumeTimer);
    volumeTimer = undefined;
  }

  async function sync(command = "", amount) {
    if (!panel || document.hidden || (!command && busy)) return;
    const id = ++generation, domain = host, grant = access(domain);
    const previous = target;
    clearTimeout(timer);
    busy = true;
    let timeout;
    async function read() {
      if (!await chrome.permissions.contains(grant)) {
        return { text: tr("musicAccess") };
      }
      const tabs = await chrome.tabs.query({ url: grant.origins });
      if (id !== generation) return;
      const tab = command
        ? tabs.find((t) => t.id === previous)
        : tabs.find((t) => t.audible) ||
          tabs.find((t) => t.id === previous && !t.discarded) ||
          tabs.find((t) => !t.discarded);
      if (!tab || tab.discarded) return { text: tr("musicOpen") };
      const [{ result }] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: player,
        args: [domain, command, amount ?? null],
      });
      return {
        target: tab.id,
        info: result,
        text: result?.toggle ? tab.title : tr("musicStart"),
      };
    }
    try {
      const value = await Promise.race([
        read(),
        new Promise((_, reject) => {
          timeout = setTimeout(reject, 3500);
        }),
      ]);
      if (id !== generation) return;
      target = value.target;
      paint(value.info, value.text);
      if (command === "toggle" && domain === "music.yandex.ru" && value.info && !value.info.toggle) {
        await open();
      }
    } catch {
      if (id === generation) paint(null, tr("musicStart"));
    } finally {
      clearTimeout(timeout);
      if (id === generation) {
        busy = false;
        if (pendingVolume !== null && volumeTimer === undefined) flushVolume();
        else timer = setTimeout(() => sync(), command ? 330 : 3000);
      }
    }
  }
  async function open() {
    const domain = host;
    const tabs = await chrome.tabs.query({ url: access(domain).origins });
    const item = tabs.find((t) => t.id === target) || tabs[0];
    if (item) {
      await chrome.tabs.update(item.id, { active: true });
      await chrome.windows.update(item.windowId, { focused: true });
    } else await chrome.tabs.create({ url: "https://" + domain + "/" });
  }
  function init() {
    if (!enabled) return;
    generation++;
    cancelVolume();
    clearTimeout(timer);
    busy = false;
    target = null;
    panel?.remove();
    panel = null;
    try {
      host = localStorage.getItem(pref);
    } catch {
      return;
    }
    if (!services.has(host)) {
      host = null;
      return;
    }
    panel = document.createElement("section");
    panel.id = "musicRemote";
    applyTransparency();
    panel.setAttribute("aria-label", tr("music"));
    const pick = button(services.get(host), setting);
    pick.innerHTML = services.get(host) + icon("down", 14);
    const jump = button(tr("musicOpen"), () => open().catch(() => sync()));
    jump.innerHTML = svg("open");
    jump.setAttribute("aria-label", jump.title);
    const row = document.createElement("div");
    row.append(pick, jump);
    const controls = document.createElement("div");
    for (const cmd of ["shuffle", "prev", "toggle", "next"]) {
      const el = button("", () => sync(cmd));
      el.dataset.command = cmd;
      controls.append(el);
    }
    const volume = document.createElement("input");
    volume.type = "range";
    volume.min = "0";
    volume.max = "100";
    volume.dataset.command = "volume";
    volume.oninput = () => {
      pendingVolume = volume.valueAsNumber / 100;
      if (volumeTimer === undefined) volumeTimer = setTimeout(flushVolume, 35);
    };
    volume.onchange = flushVolume;
    const mute = button("", () => sync("mute"));
    mute.dataset.command = "mute";
    controls.append(mute);
    controls.append(volume);
    panel.append(row, document.createElement("b"), controls);
    $("#hero").append(panel);
    paint(null, "…");
    timer = setTimeout(() => sync(), 0);
  }
  if (enabled) {
    window.addEventListener("storage", (e) => {
      if (e.key === pref) init();
    });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) sync();
      else {
        clearTimeout(timer);
        generation++;
        cancelVolume();
        busy = false;
      }
    });
    new MutationObserver(init).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["lang"],
    });
    setTimeout(init, 0);
  }
  return { enabled, setting, applyTransparency, services, access, current:()=>host };
})();
