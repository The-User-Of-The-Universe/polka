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
  if (onlineHints.extension) {
    const read = button(tr("readBrowser"), () =>
      load(async () => {
        const access = { permissions: ["bookmarks"] };
        if (!await chrome.permissions.request(access)) throw Error();
        try {
          return (await chrome.bookmarks.getTree())[0].children;
        } finally {
          await chrome.permissions.remove(access);
        }
      }));
    read.id = "readBrowser";
    fields.prepend(read);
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
  let links;
  function preview() {
    links = [];
    let skipped = 0;
    const selected = folders[source.value];
    const seen = new Set(existing);
    if (selected) {
      const subset = $("#nested").checked
        ? folders.slice(selected.start, selected.end)
        : [selected];
      for (const folder of subset) {
        for (const item of folder.links) {
          try {
            if (!/^https?:\/\//i.test(item.url)) throw Error();
            const url = urlOf(item.url);
            if (seen.has(url)) {
              skipped++;
              continue;
            }
            seen.add(url);
            links.push({
              name: item.title.trim() || new URL(url).hostname,
              url,
              sourcePath: folder.path || folder.title,
            });
          } catch {
            skipped++;
          }
        }
      }
    }
    $("#preview").textContent = selected
      ? tr("copyCount", links.length, skipped)
      : "";
    actions.querySelector("button.primary").disabled = !links.length;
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
