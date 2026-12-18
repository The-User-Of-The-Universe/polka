// Parse exported bookmarks in an inert template. Never mount imported markup.
function htmlBookmarks(html) {
  const template = document.createElement("template");
  template.innerHTML = html;
  const root = template.content.querySelector("dl");
  if (!root) throw Error(tr("bookmarkError"));
  function read(list) {
    const children = [];
    let title = "";
    for (const el of list.querySelectorAll("h3, a, dl")) {
      if (el.parentElement.closest("dl") !== list) continue;
      if (el.localName === "h3") title = el.textContent.trim();
      if (el.localName === "dl") {
        children.push({ title, children: read(el) });
        title = "";
      }
      if (el.localName === "a") {
        children.push({
          title: el.textContent.trim(),
          url: el.getAttribute("href") || "",
          dateLastUsed: Number(el.getAttribute("last_visit")) * 1000,
        });
      }
    }
    return children;
  }
  return read(root);
}

function bookmarkImport() {
  modal(tr("bookmarks"), "");
  const file = document.createElement("input");
  file.type = "file";
  file.id = "bookmarkFile";
  file.accept = ".html,.htm,text/html";
  const label = document.createElement("label");
  label.textContent = tr("bookmarkFile");
  label.append(file);
  fields.append(label);
  const active = () => dialog.open && file.isConnected;
  async function load(getItems) {
    $("#error").textContent = "";
    try {
      const items = await getItems();
      if (active()) chooseFolder(items);
    } catch {
      if (active()) $("#error").textContent = tr("bookmarkError");
    }
  }
  file.onchange = () => {
    const source = file.files[0];
    file.value = "";
    if (source) load(async () => htmlBookmarks(await source.text()));
  };
  if (onlineHints.extension) browserReader(file, active);
}

// Open a regular extension document before the click that requests access.
// New Tab overrides can have a different browser UI and permission context.
function startBookmarkImport() {
  if (onlineHints.extension) {
    location.assign(chrome.runtime.getURL("newtab/import.html"));
  } else bookmarkImport();
}

function browserReader(file, active) {
  const access = { permissions: ["bookmarks"] };
  const pending = key + ".pendingBookmarkRead";
  const read = button(tr("readBrowser"), () => run(false));
  read.id = "readBrowser";
  const status = document.createElement("small");
  status.setAttribute("role", "status");
  fields.prepend(read, status);

  async function run(resume) {
    if (read.disabled) return;
    read.disabled = file.disabled = true;
    $("#error").textContent = "";
    status.textContent = tr("bookmarkWaiting");
    let release = false;
    let stage = "bookmarkAccess";
    let items;
    let cleanupFailed = false;
    try {
      const manifest = chrome.runtime.getManifest();
      const required = manifest.permissions?.includes("bookmarks");
      if (!required && !manifest.optional_permissions?.includes("bookmarks")) {
        throw Error(tr("bookmarkReload"));
      }
      // Keep the permission request in the synchronous click handler.
      const granted = required ||
        (resume
          ? await chrome.permissions.contains(access)
          : await chrome.permissions.request(access));
      if (!granted) throw Error(tr("bookmarkDenied"));
      release = !required;
      if (!active()) return;
      stage = "bookmarkRead";
      if (!chrome.bookmarks?.getTree && !resume) {
        // Some extension contexts only expose newly granted APIs after a reload.
        sessionStorage.setItem(pending, "1");
        location.reload();
        release = false;
        return;
      }
      if (!chrome.bookmarks?.getTree) throw Error(tr("bookmarkReload"));
      items = (await chrome.bookmarks.getTree())[0]?.children;
      if (!Array.isArray(items)) throw Error(tr("bookmarkError"));
    } catch (err) {
      if (active()) $("#error").textContent = tr(stage) + " " + err.message;
    } finally {
      if (release) {
        try {
          cleanupFailed = !await chrome.permissions.remove(access);
        } catch {
          cleanupFailed = true;
        }
      }
      read.disabled = file.disabled = false;
      status.textContent = "";
    }
    if (!active()) return;
    if (items) chooseFolder(items);
    if (cleanupFailed) {
      const warning = document.createElement("small");
      warning.setAttribute("role", "alert");
      warning.textContent = tr("bookmarkRevoke");
      fields.append(warning);
    }
  }

  if (sessionStorage.getItem(pending) === "1") {
    sessionStorage.removeItem(pending);
    run(true);
  }
}

function chooseFolder(items) {
  const folders = [];
  function visit(children, title, path) {
    const folder = { title, path, start: folders.length, links: [] };
    folders.push(folder);
    for (const node of children) {
      if (node.children) {
        const name = node.title || tr("folder");
        visit(node.children, name, path ? path + " / " + name : name);
      } else folder.links.push(node);
    }
    folder.end = folders.length;
  }
  visit(items, tr("bookmarks"), "");
  const groups = current().groups.filter((g) => !g.plugin);
  const existing = new Set(
    current().groups.flatMap((g) => g.links.map((l) => l.url)),
  );
  modal(
    tr("bookmarks"),
    "<label>" + tr("folder") +
      '<select required id="sourceFolder"></select></label>' +
      '<label><input type="checkbox" id="nested" checked>' + tr("nested") +
      "</label>" +
      "<label>" + tr("group") + " · " + esc(displayName(current())) +
      '<select id="targetGroup"></select></label>' +
      '<output id="preview" aria-live="polite"></output>',
    () => {
      const folder = folders[source.value];
      const links = review.selected();
      if (!folder || !links.length) return;
      const destination = groups[target.value];
      const profile = current();
      const group = destination ||
        {
          name: folder.title,
          type: "folder",
          color: profile.groups.length % palette.length,
          links: [],
        };
      const updated = {
        ...group,
        links: group.links.concat(
          links.map((l) => ({ ...l, color: group.color })),
        ),
      };
      const nextGroups = destination
        ? profile.groups.map((g) => g === destination ? updated : g)
        : [...profile.groups, updated];
      const next = {
        ...state,
        profiles: state.profiles.map((p) =>
          p === profile ? { ...p, groups: nextGroups } : p
        ),
      };
      saveLocal(next);
      state = next;
      jsonSync.changed();
      resetView();
      dialog.close();
      render();
    },
    tr("copyLinks"),
  );
  const source = $("#sourceFolder"), target = $("#targetGroup");
  source.add(new Option(tr("chooseFolder"), ""));
  folders.forEach((folder, i) =>
    source.add(new Option(folder.path || folder.title, String(i)))
  );
  target.add(new Option(tr("newGroup"), ""));
  groups.forEach((g, i) => target.add(new Option(displayName(g), String(i))));
  const review = bookmarkReview();
  function preview() {
    const links = [];
    const byUrl = new Map();
    let skipped = 0;
    const selected = folders[source.value];
    const now = Date.now();
    if (selected) {
      const subset = $("#nested").checked
        ? folders.slice(selected.start, selected.end)
        : [selected];
      for (const folder of subset) {
        for (const item of folder.links) {
          try {
            if (!/^https?:\/\//i.test(item.url)) throw Error();
            const url = urlOf(item.url);
            const opened = item.dateLastUsed > 0 && item.dateLastUsed <= now
              ? item.dateLastUsed
              : null;
            if (existing.has(url) || byUrl.has(url)) {
              const previous = byUrl.get(url);
              if (previous && opened > previous.opened) {
                previous.opened = opened;
              }
              skipped++;
              continue;
            }
            const entry = {
              selected: true,
              opened,
              link: {
                name: item.title.trim() || new URL(url).hostname,
                url,
                sourcePath: folder.path || folder.title,
              },
            };
            byUrl.set(url, entry);
            links.push(entry);
          } catch {
            skipped++;
          }
        }
      }
    }
    $("#preview").textContent = selected
      ? tr("copyCount", links.length, skipped)
      : "";
    review.reset(links);
  }
  source.onchange = $("#nested").onchange = preview;
  preview();
  dialog.addEventListener("close", () => {
    if (source.isConnected) {
      $("form").onsubmit = null;
      fields.replaceChildren();
    }
  }, { once: true });
}

// Keep counts local and separate from JSON autosave. Avoid retaining raw addresses.
function usageKey(url) {
  let hash = 5381;
  for (let i = 0; i < url.length; i++) {
    hash = Math.imul(hash, 33) ^ url.charCodeAt(i);
  }
  return key + ".usage." + hash;
}
function usage(url) {
  try {
    return Number(localStorage.getItem(usageKey(url))) || 0;
  } catch {
    return 0;
  }
}
function countOpen(a, group) {
  function record() {
    try {
      localStorage.setItem(usageKey(a.href), usage(a.href) + 1);
    } catch {
      return;
    }
    if (group.sortByUsage) {
      setTimeout(() => {
        if (a.isConnected && !dialog.open) render();
      }, 0);
    }
  }
  a.addEventListener("click", record);
  a.addEventListener("auxclick", (e) => {
    if (e.button === 1) record();
  });
}
