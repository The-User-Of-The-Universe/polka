const updates = (() => {
  const repo = "The-User-Of-The-Universe/polka";
  const pref = key + ".updates";
  const version = /^v?(\d+)\.(\d+)\.(\d+)$/;
  let pending;
  function read() {
    try {
      return JSON.parse(localStorage.getItem(pref)) || { enabled: true };
    } catch {
      return {};
    }
  }
  function newer(tag) {
    if (typeof tag !== "string" || !version.test(tag)) return false;
    const latest = tag.match(version);
    const current = polkaVersion.match(version);
    for (let i = 1; i <= 3; i++) {
      const diff = Number(latest[i]) - Number(current[i]);
      if (diff) return diff > 0;
    }
    return false;
  }
  function notice() {
    const gear = $("#settings");
    const { tag, enabled } = read();
    const toggle = $("#autoUpdates");
    if (!enabled || !newer(tag)) {
      $("#updateNotice")?.remove();
      $("#updateInfo")?.remove();
      delete gear.dataset.update;
      gear.title = tr("settings");
      gear.removeAttribute("aria-label");
      return;
    }
    const message = tr("available", tag);
    gear.removeAttribute("title");
    gear.dataset.update = message;
    gear.setAttribute("aria-label", tr("settings") + " · " + message);
    if (!$("#updateNotice")) {
      const badge = document.createElement("span");
      badge.id = "updateNotice";
      badge.setAttribute("aria-hidden", "true");
      badge.textContent = "!";
      gear.append(badge);
    }
    if (toggle && $("#updateInfo")?.dataset.tag !== tag) {
      $("#updateInfo")?.remove();
      const info = document.createElement("div");
      info.id = "updateInfo";
      info.dataset.tag = tag;
      info.append(
        releaseLink(tag),
        button(tr("disableChecks"), () => toggle.click()),
      );
      fields.prepend(info);
    }
  }
  function releaseLink(tag) {
    const a = document.createElement("a");
    a.href = "https://github.com/" + repo + "/releases/tag/" + tag;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = tr("available", tag);
    return a;
  }
  async function request() {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    try {
      const response = await fetch(
        "https://api.github.com/repos/" + repo + "/releases/latest",
        {
          credentials: "omit",
          referrerPolicy: "no-referrer",
          signal: controller.signal,
        },
      );
      if (!response.ok) throw Error();
      const { tag_name: tag } = await response.json();
      if (typeof tag !== "string" || !version.test(tag)) throw Error();
      if (read().enabled) {
        localStorage.setItem(
          pref,
          JSON.stringify({ enabled: true, time: Date.now(), tag }),
        );
      }
      notice();
      return tag;
    } finally {
      clearTimeout(timeout);
    }
  }
  function checkLatest() {
    return pending ??= request().finally(() => pending = null);
  }
  function auto() {
    const data = read();
    if (
      !data.enabled || Date.now() - data.time < 86400000 || !navigator.onLine
    ) return;
    try {
      localStorage.setItem(pref, JSON.stringify({ ...data, time: Date.now() }));
    } catch {
      return;
    }
    checkLatest().catch(() => {});
  }
  function settingsPanel() {
    const panel = document.createElement("div");
    panel.innerHTML = '<label><input type="checkbox" id="autoUpdates">' +
      tr("dailyUpdates") + "</label>";
    const toggle = panel.querySelector("input");
    const result = document.createElement("output");
    result.setAttribute("aria-live", "polite");
    const check = button(
      tr("checkUpdates") + " · v" + polkaVersion,
      async () => {
        check.disabled = true;
        result.replaceChildren();
        try {
          const tag = await checkLatest();
          result.append(newer(tag) ? releaseLink(tag) : tr("latest"));
        } catch {
          result.textContent = tr("updateFailed");
        } finally {
          check.disabled = false;
        }
      },
    );
    check.id = "checkUpdates";
    toggle.checked = read().enabled === true;
    toggle.onchange = () => {
      try {
        if (toggle.checked) {
          localStorage.setItem(pref, JSON.stringify({ enabled: true }));
        } else localStorage.setItem(pref, JSON.stringify({ enabled: false }));
        notice();
        if (toggle.checked) check.click();
        else result.replaceChildren();
      } catch {
        toggle.checked = false;
        result.textContent = tr("updateFailed");
      }
    };
    panel.prepend(check);
    panel.append(result);
    return panel;
  }
  if (quickSave) return {};
  setInterval(auto, 3600000);
  window.addEventListener("online", auto);
  window.addEventListener("storage", (e) => {
    if (e.key === pref) {
      notice();
      if ($("#autoUpdates")) $("#autoUpdates").checked = !!read().enabled;
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) auto();
  });
  return { auto, notice, settingsPanel };
})();
