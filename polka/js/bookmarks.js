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

// Map Speed Dial 2 exports to the same folder tree as browser bookmarks.
// Never carry over thumbnails, preferences, or the exporting browser's UUID.
function speedDialFolders(data) {
  if (!Array.isArray(data?.dials) || !Array.isArray(data.groups)) throw Error();
  const byPosition = (a, b) => (Number(a.position) || 0) - (Number(b.position) || 0);
  const folders = new Map();
  const groupId = id => {
    if (!Number.isSafeInteger(id) && !(typeof id === "string" && /^-?\d+$/.test(id))) throw Error();
    return String(id);
  };
  for (const group of data.groups.sort(byPosition)) {
    const id = groupId(group.id);
    if (folders.has(id)) throw Error();
    folders.set(id, { title: typeof group.title === "string" && group.title.trim() || tr("folder"), children: [] });
  }
  const loose = { title: "Speed Dial 2", children: [] };
  for (const dial of data.dials.sort(byPosition)) {
    const folder = dial.idgroup == null ? loose : folders.get(groupId(dial.idgroup)) || loose;
    folder.children.push({
      title: typeof dial.title === "string" ? dial.title : "",
      url: typeof dial.url === "string" ? dial.url.trim() : "",
      visits: Number.isSafeInteger(dial.visits) && dial.visits >= 0 ? dial.visits : null,
    });
  }
  const items = [...folders.values()];
  if (loose.children.length) items.push(loose);
  return items;
}

function bookmarkImport() {
  modal(tr("bookmarks"), "");
  const file = document.createElement("input");
  file.type = "file";
  file.id = "bookmarkFile";
  file.accept = ".html,.htm,.json,text/html,application/json";
  const label = document.createElement("label");
  label.textContent = tr("bookmarkFile");
  label.append(file);
  fields.append(label);
  const active = () => dialog.open && file.isConnected;
  async function load(source) {
    $("#error").textContent = "";
    try {
      const text = (await source.text()).trimStart();
      if (!active()) return;
      if (/\.json$/i.test(source.name) || text.startsWith("{")) {
        chooseFolder(speedDialFolders(JSON.parse(text)), "Speed Dial 2");
      } else chooseFolder(htmlBookmarks(text));
    } catch {
      if (active()) $("#error").textContent = tr("bookmarkError");
    }
  }
  file.onchange = () => {
    const source = file.files[0];
    file.value = "";
    if (source) load(source);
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

function browserReader(file, active, exporting = false) {
  const access = { permissions: ["bookmarks"] };
  const pending = key + (exporting ? ".pendingBookmarkExport" : ".pendingBookmarkRead");
  const read = button(tr(exporting ? "chooseFolder" : "readBrowser"), () => run(false));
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
      if (exporting && active() && release) {
        const revoke = async () => {
          try {
            if (!await chrome.permissions.remove(access)) warn(tr("bookmarkRevoke"));
          } catch { warn(tr("bookmarkRevoke")); }
        };
        dialog.addEventListener("close", revoke, {once:true});
        release = false;
      }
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
    if (items) {
      if (exporting) exportDestination(items);
      else chooseFolder(items);
    }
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

// Normalize only the comparison key. Keep the original navigation URL intact.
function importKey(href) {
  if(appLinks.matches(href))return href;
  const url = new URL(href);
  const params = new URLSearchParams();
  for (const [name, value] of url.searchParams) {
    if (!/^(utm_.*|gclid|fbclid|msclkid|dclid|yclid)$/i.test(name)) {
      params.append(name, value);
    }
  }
  // Stable sort preserves the order of values under the same key.
  params.sort();
  return JSON.stringify([
    url.origin,
    url.pathname,
    params.toString(),
    url.hash,
  ]);
}

function chooseFolder(items, origin = "") {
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
  visit(items, origin || tr("bookmarks"), "");
  const groups = current().groups.filter((g) => !g.plugin && !g.vault);
  const existing = new Set();
  for (const profile of state.profiles) {
    for (const group of profile.groups) {
      for (const link of group.links) existing.add(importKey(link.url));
    }
  }
  modal(
    tr("bookmarks"),
    "<label>" + tr("folder") +
      '<select required id="sourceFolder"></select></label>' +
      '<label><input type="checkbox" id="nested" checked>' + tr("nested") +
      "</label>" +
      '<label><input type="checkbox" id="groupPerFolder">' + tr("groupPerFolder") + "</label>" +
      "<label>" + tr("group") + " · " + esc(displayName(current())) +
      '<select id="targetGroup"></select></label>' +
      '<output id="preview" aria-live="polite"></output>',
    () => {
      const folder = folders[source.value];
      const selected = review.selected();
      if (!folder || !selected.length) return;
      const profile = current();
      const nextGroups = profile.groups.slice();
      const destination = !split.checked && groups[target.value];
      if (destination) {
        nextGroups[nextGroups.indexOf(destination)] = {
          ...destination,
          links: destination.links.concat(selected.map(({ link }) => ({ ...link, color: destination.color }))),
        };
      } else {
        // Folder identity matters even when two paths or titles are identical.
        const buckets = new Map();
        for (const entry of selected) {
          const key = split.checked ? entry.folder : folder;
          if (!buckets.has(key)) buckets.set(key, []);
          buckets.get(key).push(entry.link);
        }
        const names = new Set(profile.groups.map(g => displayName(g)));
        for (const [source, links] of [...buckets].sort(([a], [b]) => a.start - b.start)) {
          const title = source.title.trim() || tr("folder");
          let name = title;
          if (split.checked) {
            for (let n = 2; names.has(name); n++) name = title + " (" + n + ")";
            names.add(name);
          }
          const color = nextGroups.length % palette.length;
          nextGroups.push({ name, type: "folder", color, links: links.map(link => ({ ...link, color })) });
        }
      }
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
  const split = $("#groupPerFolder");
  split.onchange = () => { target.disabled = split.checked; };
  source.add(new Option(tr("chooseFolder"), ""));
  folders.forEach((folder, i) =>
    source.add(new Option(folder.path || folder.title, String(i)))
  );
  target.add(new Option(tr("newGroup"), ""));
  groups.forEach((g, i) => target.add(new Option(displayName(g), String(i))));
  if (origin) {
    source.value = "0";
    split.checked = target.disabled = true;
  }
  const review = bookmarkReview();
  function preview() {
    const byUrl = new Map();
    let duplicates = 0, unsupported = 0;
    const selected = folders[source.value];
    const now = Date.now();
    if (selected) {
      const subset = $("#nested").checked
        ? folders.slice(selected.start, selected.end)
        : [selected];
      for (const folder of subset) {
        for (const item of folder.links) {
          try {
            if (!/^https?:\/\//i.test(item.url) && !appLinks.matches(item.url)) throw Error();
            const url = bookmarkUrl(item.url);
            const opened = item.dateLastUsed > 0 && item.dateLastUsed <= now
              ? item.dateLastUsed
              : null;
            const id = importKey(url);
            const previous = byUrl.get(id);
            if (existing.has(id) || previous) {
              duplicates++;
              if (!previous || !opened || opened <= previous.opened) continue;
            }
            // Keep the most recently opened copy and its actual folder.
            const link = {
              name: item.title.trim() || appLinks.parse(url)?.name || new URL(url).hostname,
              url,
              sourcePath: origin && folder.path ? origin + " / " + folder.path : folder.path || folder.title,
            };
            byUrl.set(id, { selected: true, opened, visits: item.visits, link, folder });
          } catch {
            unsupported++;
          }
        }
      }
    }
    $("#preview").textContent = selected
      ? tr("copyCount", byUrl.size, duplicates, unsupported)
      : "";
    review.reset([...byUrl.values()]);
  }
  source.onchange = $("#nested").onchange = preview;
  preview();
}

// A delayed close event may belong to a previous dialog. Clear the folder
// tree only once the current import has actually closed.
dialog.addEventListener("close", () => {
  if (!dialog.open && $("#sourceFolder")) {
    $("form").onsubmit = null;
    fields.replaceChildren();
  }
});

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
function recordOpen(a, group, url) {
    try {
      localStorage.setItem(usageKey(url), usage(url) + 1);
    } catch {
      return;
    }
    if (group.sortByUsage) {
      setTimeout(() => {
        if (a.isConnected && !dialog.open) render();
      }, 0);
    }
}
function countOpen(a, group) {
  const record=()=>recordOpen(a,group,a.href);
  a.addEventListener("click", record);
  a.addEventListener("auxclick", (e) => {
    if (e.button === 1) record();
  });
}

// Plan writes against a snapshot. Only matching folders under the chosen parent
// participate in a merge. Repeated folder names are paired in sibling order.
function bookmarkPlan(root, profiles, mode) {
  const writes = [], removals = [];
  let added = 0, updated = 0, kept = 0, folders = 0;
  const replace = mode === "clear";
  function remove(node) {
    if (node.unmodifiable || node.folderType) throw Error(tr("bookmarkAccess"));
    for (const child of node.children || []) remove(child);
    removals.push(node);
  }
  if (replace) root.children.forEach(remove);
  function childFolders(parent) {
    const used = new Set();
    return title => {
      const old = !replace && parent.children.find(node =>
        node.children && !node.unmodifiable && node.title === title && !used.has(node.id));
      if (old) {
        used.add(old.id);
        return old;
      }
      const folder = {title, children:[]};
      writes.push({parent, folder});
      folders++;
      return folder;
    };
  }
  const profileFolder = childFolders(root);
  for (const profile of profiles) {
    const groupFolder = childFolders(profileFolder(displayName(profile)));
    for (const group of profile.groups) {
      if (group.plugin || group.vault) continue;
      const parent = groupFolder(displayName(group));
      const byUrl = new Map();
      for (const node of parent.children) {
        if (node.url && !node.unmodifiable && !byUrl.has(node.url)) byUrl.set(node.url, node);
      }
      for (const link of group.links) {
        const title = displayName(link), url = link.url;
        const match = byUrl.get(url);
        if (!match || replace) {
          const entry = {parent, title, url};
          writes.push(entry);
          byUrl.set(url, entry);
          added++;
        } else if (mode === "update" && match.title !== title) {
          if (match.id && !match.pending) {
            const change = {id:match.id, title, pending:true};
            writes.push(change);
            byUrl.set(url, change);
            updated++;
          } else match.title = title;
        } else kept++;
      }
    }
  }
  return {writes, removals, added, updated, kept, folders};
}

function bookmarkSnapshot(node) {
  return JSON.stringify(node, ["id","parentId","title","url","children","unmodifiable","folderType"]);
}

async function writeBookmarks(api, destination, plan, progress) {
  const [fresh] = await api.getSubTree(destination.id);
  if (!fresh || bookmarkSnapshot(fresh) !== bookmarkSnapshot(destination)) throw Error(tr("exportChanged"));
  let done = 0;
  const total = plan.writes.length + plan.removals.length;
  // Finish creating the replacement before deleting any original entries.
  for (const {parent, folder, id, title, url} of plan.writes) {
    if (folder) folder.id = (await api.create({parentId:parent.id, title:folder.title})).id;
    else if (id) await api.update(id, {title});
    else await api.create({parentId:parent.id, title, url});
    progress(++done, total);
  }
  for (const node of plan.removals) {
    const [current] = await api.get(node.id);
    if (!current || current.parentId !== node.parentId || current.url !== node.url ||
      current.title !== node.title) throw Error(tr("exportChanged"));
    // Nonrecursive remove refuses to delete a folder with newly added children.
    await api.remove(node.id);
    progress(++done, total);
  }
}

function bookmarkExport() {
  if (guard?.active) return modal(tr("masterTitle"),tr("masterOnly"));
  modal(tr("browserExport"), "");
  const intro = preferenceNode("p", tr("exportScope"));
  fields.append(intro);
  browserReader(intro, () => dialog.open && intro.isConnected, true);
}

function exportDestination(items) {
  const targets = new Map();
  const folder = document.createElement("select"), mode = document.createElement("select");
  folder.id = "exportFolder";
  mode.id = "exportMode";
  folder.required = true;
  folder.add(new Option(tr("chooseFolder"), ""));
  function visit(nodes, path) {
    for (const node of nodes) {
      if (!node.children || node.unmodifiable || node.folderType === "managed") continue;
      const name = [...path, node.title || tr("folder")];
      targets.set(node.id, node);
      folder.add(new Option(name.join(" / "), node.id));
      visit(node.children, name);
    }
  }
  visit(items, []);
  for (const value of ["keep","update","clear"]) mode.add(new Option(tr("export_" + value), value));
  const summary = preferenceNode("output");
  summary.id = "exportSummary";
  summary.setAttribute("aria-live", "polite");
  function refresh() {
    const target = targets.get(folder.value);
    const submit = $("#actions .primary");
    submit.disabled = true;
    summary.textContent = "";
    if (!target) return;
    try {
      const plan = bookmarkPlan(target, state.profiles, mode.value);
      summary.textContent = tr("exportStats",plan.folders,plan.added,plan.updated,plan.kept);
      if (mode.value === "clear") summary.textContent += " " + tr("exportErase", plan.removals.length);
      submit.disabled = !plan.writes.length;
      submit.textContent = tr(mode.value === "clear" ? "exportReview" : "exportNow");
    } catch (error) { summary.textContent = error.message; }
  }
  function options() {
    modal(tr("browserExport"), "", () => {
      const target = targets.get(folder.value);
      if (!target) return;
      const plan = bookmarkPlan(target, state.profiles, mode.value);
      if (!plan.writes.length) return;
      if (mode.value !== "clear") return run(target, plan);
      modal(tr("export_clear"), "", () => run(target,plan), tr("exportConfirm"));
      fields.append(preferenceNode("b",folder.selectedOptions[0].text),
        preferenceNode("p",tr("exportErase",plan.removals.length),"danger"),
        preferenceNode("p",tr("exportStats",plan.folders,plan.added,plan.updated,plan.kept)));
      const back = button(tr("back"), options);
      actions.prepend(back);
      back.focus();
    },tr("exportNow"));
    for (const [key, control] of [["folder",folder],["exportAction",mode]]) {
      const label = preferenceNode("label",tr(key));
      label.append(control);
      control.onchange = refresh;
      fields.append(label);
    }
    fields.append(preferenceNode("small", tr("exportScope")), summary);
    refresh();
  }
  async function run(target, plan) {
    if (dialog.dataset.exporting) return;
    if (storageInvalid || localStorage.getItem(key) !== raw) {
      $("#error").textContent = tr("otherTab");
      return;
    }
    dialog.dataset.exporting = "true";
    const prevent = e => e.preventDefault();
    dialog.addEventListener("cancel", prevent);
    $("#close").disabled = true;
    $("form").onsubmit = prevent;
    actions.replaceChildren();
    const progress = document.createElement("progress");
    fields.replaceChildren(preferenceNode("b",tr("browserExport")), progress);
    try {
      await writeBookmarks(chrome.bookmarks, target, plan, (done, total) => {
        progress.max = total;
        progress.value = done;
      });
      fields.replaceChildren(preferenceNode("b",tr("exportDone")),
        preferenceNode("p",tr("exportStats",plan.folders,plan.added,plan.updated,plan.kept)));
    } catch (error) {
      fields.replaceChildren(preferenceNode("p",tr("exportFailure"),"danger"), preferenceNode("small",error.message));
    } finally {
      delete dialog.dataset.exporting;
      dialog.removeEventListener("cancel",prevent);
      $("#close").disabled = false;
      actions.append(button(tr("close"), () => dialog.close()));
    }
  }
  options();
}
