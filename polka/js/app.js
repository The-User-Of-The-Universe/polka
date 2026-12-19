const $ = (s) => document.querySelector(s);
const icons = {
  prefPaint: "M12 3a9 9 0 1 0 0 18c4 0-1-6 4-6h2c5 0 4-12-6-12Z M7 12h.2 M9 8h.2 M14 7h.2 M17 10h.2",
  prefSun: "M2 17h20M5 21h14M6 17a6 6 0 0 1 12 0 M12 2v5M3 8l2 2M21 8l-2 2",
  prefMusic: "M9 18V6l11-3v12 M9 18a3 2 0 1 1-6 0 3 2 0 1 1 6 0 M20 15a3 2 0 1 1-6 0 3 2 0 1 1 6 0",
  prefDisk: "M3 6q0-5 9-5t9 5q0 4-9 4T3 6v12q0 4 9 4t9-4V6M3 12q0 4 9 4t9-4",
  prefUpdate: "M20 10A8 8 0 0 0 6 6L3 9m0-6v6h6 M4 14a8 8 0 0 0 14 4l3-3m0 6v-6h-6",
  prefHelp: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 3q-1 .5-1 2 M12 17h.1",
  photo:
    "M3 5h18v15H3zM3 17l6-6 5 5 3-3 4 4M17 9a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0",
  person: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a8 5 0 0 1 16 0v2",
  down: "M6 9l6 6 6-6",
  check: "M4 12l5 5L20 6",
  plus: "M12 5v14M5 12h14",
  close: "M6 6l12 12M18 6L6 18",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  star: "M12 2l3 6.5 7 1-5 5 1.2 7L12 18l-6.2 3.5L7 14.5l-5-5 7-1Z",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6",
  moon: "M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z",
  sun:
    "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2M12 21v2M1 12h2M21 12h2M4 4l1.5 1.5M18.5 18.5L20 20M4 20l1.5-1.5M18.5 5.5L20 4",
  monitor: "M4 4h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM12 18v3M8 21h8",
  gear:
    "M9 3l1-1h4l1 3 2 1 3-.3 2 4-2 2v2l1.5 2-2.5 4-3-.7-1.5.8L14 22h-4l-1-2.5-2-1-2.5.5-2-4 2-2v-2L2 9l2-4 3 .6 2-1Z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  more: "M5 12h.1M12 12h.1M19 12h.1",
  trash: "M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7",
  edit: "M4 16L16 4q2-2 4 0t0 4L8 20l-5 1zM14 6l4 4",
  server: "M3 3h18v7H3zM3 14h18v7H3zM7 6.5h1M7 17.5h1",
  home: "M3 10l9-8 9 8v11h-6v-7H9v7H3Z",
  work: "M3 7h18v14H3zM8 7V4h8v3M3 12q9 4 18 0M12 13v2",
  folder: "M2 5h8l2 3h10v12H2Z",
  globe:
    "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20",
  cloud: "M6 19a5 5 0 0 1 0-10 7 7 0 0 1 13 1 4.5 4.5 0 0 1 0 9Z",
  bolt: "M14 2L4 14h7l-1 8 10-13h-7Z",
  water: "M12 2Q5 11 5 15a7 7 0 0 0 14 0Q19 11 12 2Z",
  mail: "M2 5h20v14H2zM2 6l10 8L22 6",
  calendar: "M3 5h18v16H3zM3 10h18M8 3v4M16 3v4",
  code: "M7 6l-6 6 6 6M17 6l6 6-6 6M14 4l-4 16",
  wallet: "M21 8H4a2 2 0 0 1 0-4h14v4M2 6v14h19V8M21 12h-6v4h6",
  shield: "M12 2l9 4q0 12-9 16Q3 18 3 6Z M8 12l3 3 5-6",
};
function icon(k, size = 19) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${
    k === "more" ? 3.5 : 1.8
  }" stroke-linejoin="round" stroke-linecap="round"><path d="${
    icons[k]
  }"/></svg>`;
}
const types = {
  server: "server",
  home: "home",
  work: "work",
  folder: "folder",
  globe: "globe",
  wallet: "wallet",
  cloud: "cloud",
  code: "code",
  star: "star",
  shield: "shield",
};
const palette = [
  "#1b7764",
  "#c27425",
  "#5963be",
  "#a75b87",
  "#247dba",
  "#6f8441",
];
const quickSave = document.body.classList.contains("quickSave");
const embedded = JSON.parse($("#snapshot").textContent);
const key = "polka.v1." + embedded.id;
const dialog = $("dialog"), fields = $("#fields"), actions = $("#actions");
const warn = (msg) => $("#warning").textContent = msg;
const esc = (s) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
function urlOf(s) {
  s = s.trim();
  if (!s || /^(?!https?:)[a-z][\w+.-]*:(?!\d+(?:[/?#]|$))/i.test(s)) {
    throw Error(tr("urlError"));
  }
  const u = new URL(/^https?:\/\//i.test(s) ? s : "https://" + s);
  if (!["http:", "https:"].includes(u.protocol) || u.username || u.password) {
    throw Error(tr("credentials"));
  }
  return u.href;
}
function check(data) {
  if (data.version === 1) {
    data = {
      version: 2,
      night: data.night,
      language: data.language,
      active: 0,
      profiles: [{
        name: messages.defaultProfile[0],
        defaultName: true,
        groups: data.groups,
      }],
    };
  }
  if (
    data.version !== 2 || !Array.isArray(data.profiles) ||
    !Number.isInteger(data.active) || !data.profiles[data.active]
  ) {
    throw Error(tr("chooseBackup"));
  }
  if (!Number.isInteger(data.columns) || data.columns < 1 || data.columns > 6) {
    delete data.columns;
  }
  for (const profile of data.profiles) checkProfile(profile);
  checkCover(data.cover);
  return data;
}
function checkCover(cover) {
  if (
    cover !== undefined &&
    (typeof cover !== "string" ||
      !isCoverPath(cover) && !/^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/]+=*$/.test(cover))
  ) throw Error(tr("badCover"));
}
function checkProfile(data) {
  if (!Number.isInteger(data.hue) || Math.abs(data.hue) > 180) delete data.hue;
  if (!Number.isInteger(data.saturation) || data.saturation < 0 || data.saturation > 200)
    delete data.saturation;
  if (data.tintCover !== true) delete data.tintCover;
  if (data.cover !== null) checkCover(data.cover);
  if (
    typeof data.name !== "string" || !data.name.trim() ||
    !Array.isArray(data.groups)
  ) throw Error(tr("badProfile"));
  for (const g of data.groups) {
    if (!Number.isSafeInteger(g.visibleRows) || g.visibleRows < 1) {
      delete g.visibleRows;
    }
    if (
      typeof g.name !== "string" || !Object.hasOwn(types, g.type) ||
      !Number.isInteger(g.color) || !palette[g.color] || !Array.isArray(g.links)
    ) throw Error(tr("badGroup"));
    if (g.plugin !== undefined) {
      if (g.links.length) throw Error(tr("badGroup"));
      g.plugin = plugins.validate(g.plugin);
    }
    for (const l of g.links) {
      if (typeof l.name !== "string" || typeof l.url !== "string") {
        throw Error(tr("badLink"));
      }
      if (typeof l.sourcePath !== "string") delete l.sourcePath;
      l.url = urlOf(l.url);
      if (l.iconUrl) l.iconUrl = urlOf(l.iconUrl);
      if (!Number.isInteger(l.color) || !palette[l.color]) l.color = g.color;
      if (!Object.hasOwn(icons, l.symbol)) delete l.symbol;
    }
  }
  return data;
}
const current = () => state.profiles[state.active];
let state = check(embedded.data ?? { version: 1, groups: demos }),
  raw = null,
  storageInvalid = false,
  onlyFav = false;
try {
  raw = localStorage.getItem(key);
  if (raw !== null) state = check(JSON.parse(raw));
} catch {
  storageInvalid = true;
  warn(
    tr("badStorage"),
  );
}
function saveLocal(next, restore = false) {
  if (storageInvalid && !restore) throw Error(tr("unread"));
  if (localStorage.getItem(key) !== raw) {
    throw Error(tr("otherTab"));
  }
  const value = JSON.stringify(next);
  localStorage.setItem(key, value);
  raw = value;
  storageInvalid = false;
  warn("");
}
function commit(next = state, restore = false) {
  state = next;
  try {
    saveLocal(state, restore);
    jsonSync.changed();
  } catch (err) {
    jsonSync.pause();
    warn(tr("notSaved", err.message));
  }
  dialog.close();
  render();
}
function button(title, fn, k = "", cls = "") {
  const b = document.createElement("button");
  b.type = "button";
  b.title = title;
  b.className = cls;
  b.onclick = fn;
  if (k) {
    b.innerHTML = icon(k, 18);
    b.setAttribute("aria-label", title);
  } else b.textContent = title;
  return b;
}
function tint(el, color) {
  el.style.setProperty("--accent", palette[color]);
}
// Reuse the image across search, sorting and other redraws, including failures.
const faviconImages = new WeakMap();
const demoSites = new Set(
  demos[2]?.links.map((link) => new URL(link.url).origin),
);
// Only public icon URLs, never send a bookmark path to a favicon service.
const siteIcons = new Map([
  ["mail.proton.me", "/assets/apple-touch-icon-60x60.png"],
  [
    "chatgpt.com",
    "/cdn/assets/startup-v2/optimized/assets/favicon-48x48.7d42b2e65f.png",
  ],
  [
    "gemini.google.com",
    "https://www.gstatic.com/lamda/images/gemini_sparkle_4g_512_lt_f94943af3be039176192d.png",
  ],
  ["mail.google.com", "https://ssl.gstatic.com/ui/v1/icons/mail/rfr/gmail.ico"],
  [
    "calendar.google.com",
    "/googlecalendar/images/favicons_2020q4/calendar_31.ico",
  ],
]);
function showFavicon(badge, link, url) {
  if (link.demo && !demoSites.has(url.origin)) return;
  const primary = siteIcons.get(url.hostname);
  const paths = [
    link.iconUrl,
    primary,
    "/favicon.ico",
    "/favicon.svg",
    "/favicon.png",
    "/assets/favicon.ico",
    "/apple-touch-icon.png",
  ].filter(Boolean);
  if (!link.iconUrl && url.port === "9443") {
    paths.unshift("/assets/ico/favicon.ico");
  }
  let image = faviconImages.get(link);
  if (
    !image || image.dataset.origin !== url.origin ||
    image.dataset.icon !== (link.iconUrl || "")
  ) {
    image = new Image(22, 22);
    image.dataset.origin = url.origin;
    image.dataset.icon = link.iconUrl || "";
    image.alt = "";
    image.draggable = false;
    image.referrerPolicy = "no-referrer";
    image.decoding = "async";
    image.loading = "lazy";
    image.onload = () => image.classList.add("loaded");
    let index = 0;
    image.onerror = () => {
      if (++index < paths.length) image.src = new URL(paths[index], url).href;
    };
    image.src = new URL(paths[0], url).href;
    faviconImages.set(link, image);
  }
  badge.append(image);
}
window.addEventListener("online", () => {
  for (const group of current().groups) {
    for (const link of group.links) {
      const image = faviconImages.get(link);
      if (image?.complete && !image.naturalWidth) faviconImages.delete(link);
    }
  }
  render();
});
function activeCover() {
  return current().cover === undefined ? state.cover : current().cover;
}
const engines = new Map([
  ["google", ["https://www.google.com/search", "q"]],
  ["bing", ["https://www.bing.com/search", "q"]],
  ["yandex", ["https://yandex.ru/search/", "text"]],
]);
// Scroll positions belong to this view, not to the synced bookmark data.
const groupScroll = new WeakMap();
const scrollOwners = new WeakMap();
const systemTheme = matchMedia("(prefers-color-scheme: dark)");
function themeMode() {
  if (banner.solarMix() !== null) return "solar";
  if (["light", "dark", "auto"].includes(state.theme)) return state.theme;
  return typeof state.night === "boolean"
    ? (state.night ? "dark" : "light")
    : "auto";
}
let paintedNight, duskReady = false;
function applyTheme() {
  const mode = themeMode();
  const mix = banner.solarMix() ??
    Number(mode === "auto" ? systemTheme.matches : mode === "dark");
  const night = mix >= 0.6;
  const twilight = mix > 0 && mix < 1;
  const body = document.body;
  body.classList.toggle("night", night);
  body.classList.toggle("twilight", twilight);
  if (twilight) body.style.setProperty("--dusk", String(mix));
  else body.style.removeProperty("--dusk");
  document.documentElement.style.colorScheme = night ? "dark" : "light";
  if (quickSave) return;
  // Blend the two cached landscapes without regenerating the grain each minute.
  const dusk = $("#dusk");
  dusk.hidden = !twilight || !!displayedPicture;
  if (!displayedPicture && paintedNight !== (mix === 1)) {
    paint($("canvas"), mix === 1);
    paintedNight = mix === 1;
  }
  if (!dusk.hidden && !duskReady) {
    paint(dusk, true);
    duskReady = true;
  }
  const toggle = $("#theme");
  for (const option of document.querySelectorAll("#themeMenu button")) {
    const selected = option.dataset.theme === mode;
    option.classList.toggle("selected", selected);
    option.setAttribute("aria-pressed", selected);
    if (selected) {
      toggle.innerHTML = icon(option.dataset.icon);
      toggle.title = tr("theme") + " · " + option.textContent +
        (mode === "auto" ? (" (" + tr(night ? "dark" : "light") + ")") : "");
      toggle.setAttribute("aria-label", toggle.title);
    }
  }
}
systemTheme.addEventListener("change", () => {
  if (themeMode() === "auto") applyTheme();
});
function applyProfileColor(hue = 0, saturation = 100, tintCover = false) {
  const body = document.body;
  if (dialog?.classList.contains("preferences")) body.classList.remove("profileFade");
  const custom = hue !== 0 || saturation !== 100;
  body.classList.toggle("profileTone", custom);
  body.style.setProperty("--tone", hue);
  body.style.setProperty("--chroma", saturation / 100);
  const filter = tintCover && custom
    ? "hue-rotate(" + hue + "deg) saturate(" + saturation + "%)" : "none";
  body.style.setProperty("--image-tone", filter);
  // Keep the current scene unchanged while a new cover loads. Its clone
  // carries its own filter during the transition between profiles.
  if (!quickSave && (activeCover() || "") === requestedPicture) {
    $("#scene").style.filter = filter;
  }
}
let colorOwner, colorTimer;
function applyCurrentColors() {
  if (colorOwner !== current()) {
    const fade = colorOwner && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.body.classList.toggle("profileFade", !!fade);
    document.body.classList.toggle("samePhoto", (activeCover() || "") === requestedPicture);
    clearTimeout(colorTimer);
    if (fade) colorTimer = setTimeout(() => document.body.classList.remove("profileFade"), 600);
    colorOwner = current();
  }
  const { hue, saturation, tintCover } = current();
  applyProfileColor(hue, saturation, tintCover);
}
function render() {
  if (quickSave) return;
  linkPreviews.hide();
  setLanguage(state.language);
  updates.notice();
  $("main").style.setProperty("--columns", state.columns || 3);
  applyTheme();
  applyCurrentColors();
  updateCover();
  $("#favorites").classList.toggle("selected", onlyFav);
  $("#favorites").setAttribute("aria-pressed", onlyFav);
  $("#favorites").title = onlyFav ? tr("all") : tr("favOnly");
  profileTabs();
  const q = $("#query").value.trim().toLowerCase(), grid = $("#groups");
  const engine = $("#engine");
  engine.value = engines.has(state.engine) ? state.engine : "google";
  const provider = engine.selectedOptions[0].textContent;
  $("#webSearch").hidden = !q;
  $("#webSearch").title = tr("search") + " · " + provider + " (Enter)";
  // WebKit can defer the scroll event until after a search redraw.
  for (const list of grid.querySelectorAll(".scrollLinks")) {
    const owner = scrollOwners.get(list);
    if (owner) groupScroll.set(owner, list.scrollTop);
  }
  grid.replaceChildren();
  for (const g of current().groups) {
    const links = g.links.filter((l) =>
      (!onlyFav || l.fav) &&
      [displayName(g), displayName(l), l.url, l.sourcePath || ""].some((v) =>
        v.toLowerCase().includes(q)
      )
    );
    if (
      !links.length && (onlyFav || !displayName(g).toLowerCase().includes(q))
    ) {
      continue;
    }
    if (g.sortByUsage) {
      const counts = new Map(links.map(l => [l, usage(l.url)]));
      links.sort((a, b) => counts.get(b) - counts.get(a));
    }
    const card = document.createElement("article");
    card.innerHTML = `<div class="top"><span>${icon(g.type, 21)}</span><h3>${
      esc(displayName(g))
    }</h3><small>${links.length}</small></div>`;
    const top = card.firstChild;
    sortable("group", top, card, current().groups, g);
    tint(top.firstChild, g.color);
    top.append(
      button(
        tr("editGroup") + " " + displayName(g),
        () => g.plugin ? plugins.editor(g) : groupForm(g),
        "more",
      ),
    );
    if (g.plugin) {
      grid.append(card);
      plugins.mount(card, g);
      continue;
    }
    const list = document.createElement("div");
    const limited = g.visibleRows > 0 && links.length > g.visibleRows;
    const remember = limited && !q && !onlyFav;
    if (limited) {
      list.className = "scrollLinks";
      list.style.setProperty("--rows", g.visibleRows);
      list.tabIndex = 0;
      list.setAttribute("role", "region");
      list.setAttribute(
        "aria-label",
        displayName(g) + " · " + tr("scroll"),
      );
      if (remember) {
        scrollOwners.set(list, g);
      }
    }
    card.append(list);
    for (const l of links) {
      const row = document.createElement("div"),
        a = document.createElement("a");
      row.className = "row";
      a.href = l.url;
      a.draggable = false;
      if (l.newWindow === true) a.target = "_blank";
      a.rel = "noopener noreferrer";
      const url = new URL(l.url);
      a.innerHTML = `<span class="badge"><span>${
        l.symbol ? icon(l.symbol) : esc(displayName(l)[0]?.toUpperCase() || "•")
      }</span></span><b>${esc(displayName(l))}</b>`;
      if (l.hideUrl !== true) {
        a.title = l.url;
        const host = document.createElement("em");
        host.textContent = url.host;
        a.lastElementChild.append(host);
      }
      if (l.sourcePath) {
        const firstLine = l.hideUrl === true ? displayName(l) : l.url;
        a.title = firstLine.replace(/[\r\n]+/g, " ") + "\n" + l.sourcePath;
        a.setAttribute("aria-description", l.sourcePath);
      }
      countOpen(a, g);
      tint(a.firstChild, l.color);
      window.polkaHub?.bind(a.lastElementChild, l.hubId);
      showFavicon(a.firstChild, l, url);
      row.append(
        a,
        button(
          tr("edit") + " " + displayName(l),
          () => linkForm(g, l),
          "edit",
          "edit",
        ),
        button(
          tr("delLink") + " " + displayName(l),
          () => removeLink(g, l),
          "trash",
          "removeLink",
        ),
        button(
          l.fav ? tr("unfav") : tr("fav"),
          () => {
            l.fav = !l.fav;
            commit();
          },
          "star",
          l.fav ? "on" : "",
        ),
      );
      sortable("link", row, row, g.links, l);
      linkPreviews.bind(row, a, l, url);
      list.append(row);
    }
    grid.append(card);
    if (remember && groupScroll.has(g)) list.scrollTop = groupScroll.get(g);
  }
  if (!grid.children.length) {
    grid.innerHTML = '<div class="empty">' +
      (q ? tr("noResults") : onlyFav ? tr("noFav") : tr("empty")) +
      "</div>";
  }
  const foot = $("footer");
  foot.textContent = tr("local") + " " +
    current().groups.reduce((n, g) => n + g.links.length, 0);
  if (current().groups.some((g) => g.demo || g.links.some((l) => l.demo))) {
    foot.textContent = tr("examples");
    foot.append(button(tr("removeExamples"), clearDemo));
  }
  foot.append(button(tr("html"), portable));
  jsonSync.footer(foot);
  suggest.open();
}
