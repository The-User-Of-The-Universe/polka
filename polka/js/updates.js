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
  const historyKey = pref + ".history";
  const cacheKey = pref + ".notes";
  function compare(a, b) {
    const left = a.match(version), right = b.match(version);
    for (let i = 1; i <= 3; i++) {
      const diff = Number(left[i]) - Number(right[i]);
      if (diff) return diff;
    }
    return 0;
  }
  function valid(v) {
    return typeof v === "string" && version.test(v);
  }
  function newer(tag) {
    return valid(tag) && compare(tag, polkaVersion) > 0;
  }
  function historyState() {
    try {
      return JSON.parse(localStorage.getItem(historyKey)) || {};
    } catch {
      return {};
    }
  }
  function remember(build) {
    try {
      const h = historyState();
      if (valid(h.build) && compare(h.build, build) >= 0) return;
      // Legacy installations have no recorded build. Only announce this release.
      const previous = valid(h.build) ? h.build : null;
      const since = previous && h.unread && valid(h.since) ? h.since : previous;
      const unread = !!previous ||
        (!!localStorage.getItem(pref) && !!read().enabled);
      localStorage.setItem(
        historyKey,
        JSON.stringify({ ...h, build, since, unread }),
      );
    } catch {}
  }
  // The orange badge signals an available upgrade, never unread local notes.
  function updateBadge(tag) {
    const gear = $("#settings");
    if (!tag) {
      $("#updateNotice")?.remove();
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
  }
  function notice() {
    const { tag, enabled } = read();
    const h = historyState();
    const toggle = $("#autoUpdates");
    const remote = enabled && newer(tag);
    const target = remote ? tag : "v" + polkaVersion;
    const installed = h.build === polkaVersion && h.unread;
    const dismissed = valid(h.dismissed) && compare(h.dismissed, target) >= 0;
    const show = !h.muted && !dismissed && (remote || installed);
    updateBadge(show && remote ? tag : null);
    const localPanel = $("#installedNotes");
    if (localPanel) localPanel.hidden = !!(show && !remote);
    if (!show) {
      $("#updateInfo")?.remove();
      return;
    }
    if (toggle && localPanel && $("#updateInfo")?.dataset.tag !== target) {
      $("#updateInfo")?.remove();
      const info = document.createElement("div");
      info.id = "updateInfo";
      info.dataset.tag = target;
      if (remote) {
        info.append(
          releaseLink(tag),
          button(tr("disableChecks"), () => toggle.click()),
        );
      }
      info.append(
        notesPanel(target, false, true),
        button(tr("hideRelease"), () => {
          try {
            const next = { ...historyState(), dismissed: target };
            if (!remote) {
              next.unread = false;
            }
            localStorage.setItem(historyKey, JSON.stringify(next));
            notice();
          } catch {
            $("#error").textContent = tr("updateFailed");
          }
        }),
      );
      localPanel.before(info);
    }
  }
  function notesPanel(tag, all = false, expanded = false) {
    const details = document.createElement("details");
    details.className = "releaseNotes";
    const summary = document.createElement("summary");
    const body = document.createElement("div");
    const h = historyState();
    const remote = newer(tag);
    const since = remote
      ? polkaVersion
      : h.build === polkaVersion && valid(h.since)
      ? h.since
      : null;
    summary.textContent = all ? tr("allReleases") : tr("whatsNew") + " · " +
      (since ? "v" + since + " → " : "") + tag;
    details.append(summary, body);
    let loaded = false;
    details.ontoggle = async () => {
      if (!details.open || loaded) return;
      loaded = true;
      body.textContent = "…";
      try {
        const data = remote ? await fetchNotes(tag) : bundledChanges;
        const versions = Object.keys(data).filter((v) =>
          valid(v) && compare(v, tag) <= 0 &&
          (all || (since ? compare(v, since) > 0 : compare(v, tag) === 0))
        ).sort((a, b) => compare(b, a));
        if (!versions.length || compare(versions[0], tag) !== 0) throw Error();
        const fragment = document.createDocumentFragment();
        for (const v of versions) {
          const section = document.createElement("section");
          const heading = document.createElement("strong");
          heading.textContent = "v" + v;
          section.append(heading);
          for (
            const [kind, label] of [["features", "releaseFeatures"], [
              "fixes",
              "releaseFixes",
            ]]
          ) {
            const lines = data[v][kind];
            if (!lines?.length) continue;
            const title = document.createElement("small");
            title.textContent = tr(label);
            const list = document.createElement("ul");
            for (const line of lines) {
              const item = document.createElement("li");
              if (!Array.isArray(line) || typeof line[column] !== "string" && typeof line[1] !== "string") {
                throw Error();
              }
              item.textContent = typeof line[column] === "string"
                ? line[column]
                : line[1];
              list.append(item);
            }
            section.append(title, list);
          }
          if (section.children.length === 1) throw Error();
          fragment.append(section);
        }
        body.replaceChildren(fragment);
      } catch {
        const link = releaseLink(tag);
        link.href = "https://github.com/" + repo + "/blob/" + tag +
          "/CHANGELOG.md";
        link.textContent = tr("notesFailed");
        body.replaceChildren(link);
        loaded = false;
      }
    };
    details.open = expanded;
    return details;
  }
  async function fetchNotes(tag) {
    try {
      const cached = JSON.parse(localStorage.getItem(cacheKey));
      if (cached?.tag === tag) return cached.data;
    } catch {}
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(
        "https://raw.githubusercontent.com/" + repo + "/" + tag +
          "/polka/changes.json",
        {
          credentials: "omit",
          referrerPolicy: "no-referrer",
          signal: controller.signal,
        },
      );
      if (!res.ok) throw Error();
      const text = await res.text();
      if (text.length > 1000000) throw Error();
      const data = JSON.parse(text);
      if (!data?.[tag.replace(/^v/, "")]) throw Error();
      try {
        localStorage.setItem(cacheKey, JSON.stringify({ tag, data }));
      } catch {}
      return data;
    } finally {
      clearTimeout(timeout);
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
      !data.enabled || Date.now() - data.time < 86400000 ||
      Date.now() - data.attempt < 3600000 || !navigator.onLine
    ) return;
    try {
      localStorage.setItem(
        pref,
        JSON.stringify({ ...data, attempt: Date.now() }),
      );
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
          if (newer(tag) && !$("#updateInfo")) {
            result.append(notesPanel(tag, false, true));
          }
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
    const label = document.createElement("label");
    const notify = document.createElement("input");
    notify.id = "notifyUpdates";
    notify.type = "checkbox";
    notify.checked = !historyState().muted;
    notify.onchange = () => {
      try {
        localStorage.setItem(
          historyKey,
          JSON.stringify({ ...historyState(), muted: !notify.checked }),
        );
        notice();
      } catch {
        notify.checked = !notify.checked;
        result.textContent = tr("updateFailed");
      }
    };
    label.append(notify, tr("notifyUpdates"));
    const localPanel = notesPanel("v" + polkaVersion);
    localPanel.id = "installedNotes";
    panel.append(
      label,
      result,
      localPanel,
      notesPanel("v" + polkaVersion, true),
    );
    return panel;
  }
  if (quickSave) return {};
  remember(polkaVersion);
  setInterval(auto, 3600000);
  window.addEventListener("online", auto);
  window.addEventListener("storage", (e) => {
    if (e.key === pref || e.key === historyKey) {
      if ($("#notifyUpdates")) {
        $("#notifyUpdates").checked = !historyState().muted;
      }
      notice();
      if ($("#autoUpdates")) $("#autoUpdates").checked = !!read().enabled;
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) auto();
  });
  return { auto, notice, settingsPanel };
})();
