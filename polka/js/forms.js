function helpLink(url) {
  const a=document.createElement("a");
  a.href=a.textContent=url;
  a.className="helpLink";
  a.target="_blank";
  a.rel="noopener noreferrer";
  if (/^(chrome|edge):/.test(url)) a.onclick=async e=>{
    e.preventDefault();
    try {
      if (onlineHints.extension) {
        await chrome.tabs.create({url});
        return;
      }
    } catch {}
    try {
      await navigator.clipboard.writeText(url);
      a.textContent=tr("copied");
      setTimeout(()=>a.textContent=url,1800);
    } catch { window.prompt(tr("press","Ctrl+C"),url); }
  };
  return a;
}
function grantError(node,err) {
  const url="chrome://extensions/?id="+chrome.runtime.id;
  node.replaceChildren(tr("grantFailed")+" ",helpLink(url));
  if(err?.message) node.append(document.createElement("br"),err.message);
}
function permissionPage(feature,values={}) {
  const url=new URL(chrome.runtime.getURL("newtab/permissions.html"));
  url.search=new URLSearchParams({feature,...values});
  location.assign(url.href);
}
function modal(title, html, save, label = tr("save"), remove) {
  closeMenus();
  leavePreferences();
  $("h2").textContent = title;
  fields.innerHTML = html;
  actions.replaceChildren();
  $("#error").textContent = "";
  if (remove) actions.append(button(tr("delete"), remove, "", "danger"));
  $("form").onsubmit = (e) => {
    e.preventDefault();
    try {
      save?.();
    } catch (err) {
      $("#error").textContent = err.message;
    }
  };
  if (save) {
    const b = button(label, null, "", "primary");
    b.type = "submit";
    actions.append(b);
  }
  if (!dialog.open) dialog.showModal();
  fields.querySelector("input,select,button")?.focus();
}
function confirmChange(title, message, fn, label = tr("delete")) {
  modal(title, esc(message), fn, label);
  actions.prepend(button(tr("cancel"), () => dialog.close()));
}
function clearDemo() {
  confirmChange(
    tr("removeQ"),
    tr("keep"),
    () => {
      current().groups = current().groups.filter((g) => {
        g.links = g.links.filter((l) => !l.demo);
        return !g.demo || g.links.length;
      });
      current().groups.forEach((g) => g.demo = false);
      commit();
    },
    tr("remove"),
  );
}
function resetView() {
  onlyFav = false;
  $("#query").value = "";
}
function closeMenus() {
  for (
    const trigger of document.querySelectorAll('.drop [aria-expanded="true"]')
  ) {
    trigger.setAttribute("aria-expanded", "false");
    document.getElementById(trigger.getAttribute("aria-controls")).hidden =
      true;
  }
}
function switchProfile(index) {
  closeMenus();
  state.active = index;
  resetView();
  commit();
  $("#activeName").focus();
}
// Keep the selected profile by identity when its index changes.
function moveItem(list, item, to) {
  const from = list.indexOf(item);
  if (from < 0 || from === to || to < 0 || to >= list.length) return;
  const selected = current();
  list.splice(from, 1);
  list.splice(to, 0, item);
  state.active = state.profiles.indexOf(selected);
}

function transfer(source, item, target, index = target.length) {
  const from = source.indexOf(item);
  if (from < 0 || source === target) return;
  source.splice(from, 1);
  target.splice(index, 0, item);
}
function sendGroup(group, profile) {
  transfer(current().groups, group, profile.groups);
  switchProfile(state.profiles.indexOf(profile));
}
let drag = null;
function clearTarget() {
  drag?.target?.classList.remove("dropTarget", "insertBefore", "insertAfter", "stackedInsert");
  if (drag) drag.target = null;
}
function endDrag() {
  clearTarget();
  drag?.container.classList.remove("dragging");
  drag = null;
}
function sortable(kind, handle, container, list, item) {
  if (kind === "profile" && list.length < 2) return;
  handle.draggable = true;
  handle.title = displayName(item) + " · " + ({
    link: tr("dragLink"),
    group: tr("dragGroup"),
    profile: tr("dragProfile"),
  })[kind];
  handle.ondragstart = (e) => {
    drag = { kind, list, item, container };
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", item.name);
    container.classList.add("dragging");
  };
  handle.ondragend = endDrag;
  // Group drags over a link bubble to its card. Link drops belong to the row.
  function placement(e) {
    if (!drag) return;
    if (drag.kind === kind) {
      if (kind === "link") {
        e.stopPropagation();
        if (drag.list === list && current().groups.some(g => g.links === list && g.sortByUsage)) return;
      }
      if (drag.item === item) return;
      // The active tab has an extra pencil button after its label.
      const rect = (kind === "profile" ? handle : container).getBoundingClientRect();
      const vertical = kind === "link" ||
        (kind === "group" && rect.width > container.parentElement.clientWidth / 2);
      const position = vertical
        ? (e.clientY - rect.top) / rect.height
        : (e.clientX - rect.left) / rect.width;
      const forward = drag.list === list && list.indexOf(drag.item) < list.indexOf(item);
      return position > (forward ? 0.4 : 0.6) ? "insertAfter" : "insertBefore";
    }
    if (drag.kind === "link" && kind === "group" && !item.plugin && !(item.sortByUsage && drag.list === item.links)) return "dropTarget";
    if (drag.kind === "group" && kind === "profile" && item !== current()) {
      return "dropTarget";
    }
  }
  container.ondragover = (e) => {
    const mark = placement(e);
    if (!mark) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (drag.target !== container || !container.classList.contains(mark)) {
      clearTarget();
      drag.target = container;
      container.classList.add(mark);
      if (kind === "group" && drag.kind === "group") {
        container.classList.toggle("stackedInsert",
          container.offsetWidth > container.parentElement.clientWidth / 2);
      }
    }
  };
  container.ondragleave = (e) => {
    if (drag?.target === container && !container.contains(e.relatedTarget)) {
      clearTarget();
    }
  };
  container.ondrop = (e) => {
    const mark = placement(e);
    if (!mark) return;
    e.preventDefault();
    e.stopPropagation();
    const source = drag;
    endDrag();
    if (source.kind === "group" && kind === "profile") {
      return sendGroup(source.item, item);
    }
    const appendLink = source.kind === "link" && kind === "group";
    const target = appendLink ? item.links : list;
    let index = appendLink
      ? target.length
      : list.indexOf(item) + Number(mark === "insertAfter");
    if (source.list === target) {
      if (target.indexOf(source.item) < index) index--;
      moveItem(target, source.item, index);
    } else transfer(source.list, source.item, target, index);
    commit();
  };
}

// Stage the position until the user saves the form.
function positionControl(list, item) {
  let index = list.indexOf(item);
  if (index < 0 || list.length < 2) return;
  const row = document.createElement("div");
  row.className = "position";
  const value = document.createElement("span");
  value.setAttribute("aria-live", "polite");
  const prev = button(tr("earlier"), () => update(-1));
  const next = button(tr("later"), () => update(1));
  function update(delta) {
    index += delta;
    value.textContent = tr("position", index + 1, list.length);
    prev.disabled = index === 0;
    next.disabled = index === list.length - 1;
  }
  update(0);
  row.append(value, prev, next);
  fields.append(row);
  return () => moveItem(list, item, index);
}
function hidePositionOnTransfer(select, initial) {
  const row = fields.querySelector(".position");
  if (row) {
    select.onchange = () => row.hidden = select.selectedIndex !== initial;
  }
}
function profileForm(profile) {
  modal(
    profile ? tr("editProfile") : tr("newProfile"),
    nameField(profile),
    () => {
      const name = titleValue();
      if (
        state.profiles.some((p) =>
          p !== profile && displayName(p).toLowerCase() === name.toLowerCase()
        )
      ) {
        throw Error(tr("duplicate"));
      }
      if (profile) {
        if (name !== displayName(profile)) {
          profile.name = name;
          delete profile.defaultName;
        }
        applyPosition?.();
        commit();
      } else {
        state.profiles.push({ name, groups: [] });
        switchProfile(state.profiles.length - 1);
      }
    },
    profile ? tr("save") : tr("create"),
    profile && state.profiles.length > 1
      ? () => {
        confirmChange(
          tr("deleteProfile"),
          tr("loseProfile", displayName(profile)),
          () => {
            state.profiles.splice(state.active, 1);
            switchProfile(0);
          },
        );
      }
      : null,
  );
  const applyPosition = positionControl(state.profiles, profile);
}
function profileTabs() {
  const tabs = $("#profiles");
  tabs.replaceChildren();
  state.profiles.forEach((p, i) => {
    const item = document.createElement("div");
    item.setAttribute("role", "presentation");
    const choice = button(displayName(p), () => {
      if (i !== state.active) switchProfile(i);
    });
    choice.setAttribute("role", "tab");
    choice.setAttribute("aria-selected", i === state.active);
    choice.setAttribute("aria-controls", "groups");
    choice.tabIndex = i === state.active ? 0 : -1;
    item.append(choice);
    sortable("profile", choice, item, state.profiles, p);
    if (i === state.active) {
      choice.id = "activeName";
      item.className = "active";
      item.append(
        button(tr("editProfile"), () => profileForm(p), "edit", "editProfile"),
      );
    }
    tabs.append(item);
  });
  $("#groups").setAttribute("aria-labelledby", "activeName");
}
$("#profiles").onkeydown = (e) => {
  if (e.target.role !== "tab" && !e.target.matches('[role="tab"]')) return;
  const n = state.profiles.length;
  const next = {
    ArrowLeft: (state.active + n - 1) % n,
    ArrowRight: (state.active + 1) % n,
    Home: 0,
    End: n - 1,
  }[e.key];
  if (Number.isInteger(next)) {
    e.preventDefault();
    if (next !== state.active) switchProfile(next);
  }
};
for (const trigger of document.querySelectorAll(".drop [aria-expanded]")) {
  trigger.onclick = () => {
    const menu = document.getElementById(trigger.getAttribute("aria-controls"));
    const open = menu.hidden;
    closeMenus();
    if (!open) return;
    menu.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    menu.querySelector(".selected,button")?.focus({ preventScroll: true });
  };
}
document.addEventListener("click", (e) => {
  if (!e.target.closest(".drop")) closeMenus();
});
document.addEventListener("focusin", (e) => {
  if (!e.target.closest(".drop:has([aria-expanded=true])")) closeMenus();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    const trigger = $('.drop [aria-expanded="true"]');
    closeMenus();
    trigger?.focus();
  }
});
$("#newprofile").onclick = () => profileForm();
function nameField(item) {
  return "<label>" + tr("name") +
    '<input id="name" required maxlength="100" value="' +
    esc(item ? displayName(item) : "") + '"></label>';
}
function titleValue() {
  const name = $("#name").value.trim();
  if (!name) throw Error(tr("needName"));
  return name;
}
function groupForm(g, after) {
  modal(
    g ? tr("editGroup") : tr("newGroup"),
    nameField(g) +
      "<label>" + tr("icon") + '<select id="type">' +
      Object.entries(types).map(([v, t]) =>
        `<option value="${v}">${tr(t)}</option>`
      ).join("") + "</select></label>" +
      "<label>" + tr("color") + '<select id="color">' +
      [
        tr("green"),
        tr("amber"),
        tr("violet"),
        tr("pink"),
        tr("blue"),
        tr("olive"),
      ]
        .map((c) => "<option>" + c + "</option>").join("") +
      "</select></label>" +
      "<label>" + tr("rows") +
      '<input type="number" id="visibleRows" min="0" step="1" inputmode="numeric" placeholder="' +
      tr("limit") + '"  aria-describedby="rowsHint">' +
      '<span id="rowsHint">' + tr("hint") + "</span></label>" +
      '<label><input id="sortByUsage" type="checkbox">' + tr("byUsage") + "</label>",
    () => {
      const limit = $("#visibleRows").valueAsNumber || 0;
      if (!Number.isSafeInteger(limit) || limit < 0) {
        throw Error(tr("integer"));
      }
      const group = g || { links: [] };
      const changes = {
        name: titleValue(),
        type: $("#type").value,
        color: $("#color").selectedIndex,
      };
      if (changes.name !== displayName(group) || changes.type !== group.type ||
          changes.color !== group.color) {
        group.demo = false;
      }
      if (group.demo) changes.name = group.name;
      Object.assign(group, changes);
      if ($("#sortByUsage").checked) group.sortByUsage = true;
      else delete group.sortByUsage;
      if (limit) group.visibleRows = limit;
      else delete group.visibleRows;
      const destination = $("#destination");
      if (destination && destination.selectedIndex !== state.active) {
        return sendGroup(group, state.profiles[destination.selectedIndex]);
      }
      applyPosition?.();
      if (!g) current().groups.push(group);
      resetView();
      commit();
      after?.(group);
    },
    tr("save"),
    g
      ? () =>
        confirmChange(
          tr("delGroup"),
          tr("loseGroup", displayName(g), g.links.length),
          () => {
            current().groups.splice(current().groups.indexOf(g), 1);
            commit();
          },
        )
      : null,
  );
  $("#type").value = g?.type || "folder";
  $("#sortByUsage").checked = !!g?.sortByUsage;
  $("#visibleRows").value = g?.visibleRows || "";
  if (g && state.profiles.length > 1) {
    const label = document.createElement("label");
    label.textContent = tr("profile");
    const select = document.createElement("select");
    select.id = "destination";
    for (const p of state.profiles) select.add(new Option(displayName(p)));
    select.selectedIndex = state.active;
    label.append(select);
    fields.append(label);
  }
  const applyPosition = positionControl(current().groups, g);
  if ($("#destination")) {
    hidePositionOnTransfer($("#destination"), state.active);
  }
  $("#color").selectedIndex = g?.color ??
    current().groups.length % palette.length;
}
function removeLink(g, l) {
  confirmChange(tr("delLink"), displayName(l), () => {
    const index = g.links.indexOf(l);
    if (index >= 0) g.links.splice(index, 1);
    commit();
  });
}
function linkForm(g, l) {
  const destinations = current().groups.filter(item => !item.plugin);
  if (!destinations.length) {
    return groupForm(null, (group) => linkForm(group));
  }
  modal(
    l ? tr("editLink") : tr("newLink"),
    nameField(l) +
      (l?.sourcePath ? '<small class="sourcePath">' + esc(l.sourcePath) + '</small>' : "") +
      "<label>" + tr("address") + '<input required id="url" placeholder="' +
      tr("urlHint") + '"  value="' +
      esc(l?.url || "") + '"></label>' +
      "<label>" + tr("group") + '<select id="group">' +
      destinations.map((t) =>
        "<option>" + esc(displayName(t)) + "</option>"
      ).join(
        "",
      ) +
      "</select></label>" +
      '<div class="linkOptions">' +
      '<label><input id="fav" type="checkbox">' + tr("fav") + "</label>" +
      '<label><input id="newWindow" type="checkbox">' + tr("window") +
      "</label>" +
      '<label><input id="hideUrl" type="checkbox">' + tr("hide") +
      "</label></div>" +
      "<details " + (l?.iconUrl ? "open" : "") +
      "><summary>" + tr("custom") + "</summary><label>" + tr("image") +
      '<input id="iconUrl" placeholder="' + tr("auto") + '"  value="' +
      esc(l?.iconUrl || "") + '"></label></details>',
    () => {
      const target = destinations[$("#group").selectedIndex];
      const item = {
        name: titleValue(),
        url: urlOf($("#url").value),
        fav: $("#fav").checked,
        newWindow: $("#newWindow").checked,
        hideUrl: $("#hideUrl").checked,
        hubId: $("#hubHost") ? $("#hubHost").value || undefined : l?.hubId,
        iconUrl: $("#iconUrl").value.trim()
          ? urlOf($("#iconUrl").value)
          : undefined,
      };
      if (l) {
        if (
          item.name !== displayName(l) || item.url !== l.url || item.fav !== l.fav ||
          item.iconUrl !== l.iconUrl
        ) {
          l.demo = false;
        }
        if (l.demo) item.name = l.name;
        Object.assign(l, item);
        if (target === g) applyPosition?.();
        else transfer(g.links, l, target.links);
      } else target.links.push({ ...item, color: target.color });
      $("#query").value = "";
      if (!item.fav) onlyFav = false;
      commit();
    },
    tr("save"),
    l ? () => removeLink(g, l) : null,
  );
  $("#group").selectedIndex = Math.max(0, destinations.indexOf(g));
  $("#fav").checked = l?.fav ?? onlyFav;
  $("#newWindow").checked = l?.newWindow === true;
  $("#hideUrl").checked = l?.hideUrl === true;
  window.polkaHub?.selectHost(fields, l?.hubId);
  const applyPosition = l && !g.sortByUsage ? positionControl(g.links, l) : null;
  if (l) hidePositionOnTransfer($("#group"), destinations.indexOf(g));
}
function download(name, type, content) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
async function portable() {
  closeMenus();
  const page = document.documentElement.cloneNode(true);
  page.querySelectorAll("[data-hub]").forEach((el) => el.remove());
  const policy = page.querySelector("meta[http-equiv]");
  policy.content = policy.content.replace("connect-src 'self' https:", "connect-src https:")
    .replace("script-src 'self' 'unsafe-inline'", "script-src 'unsafe-inline'");
  if (onlineHints.extension) {
    const script = page.querySelector("script[src]");
    const source = await fetch(chrome.runtime.getURL("newtab/app.js"));
    if (!source.ok) throw new Error("Missing local scripts");
    script.removeAttribute("src");
    script.textContent = await source.text();
    policy.content = policy.content.replace("script-src 'self';", "script-src 'unsafe-inline';");
  }
  page.querySelector("#musicRemote")?.remove();
  page.querySelector("#linkPreview")?.remove();
  page.querySelector("#updateNotice")?.remove();
  const gear = page.querySelector("#settings");
  delete gear.dataset.update;
  gear.removeAttribute("aria-label");
  gear.title = tr("settings");
  page.querySelector(".searchDock").classList.remove("pinned");
  page.querySelector("body").style.removeProperty("--dusk");
  page.querySelector("body").classList.remove("twilight");
  page.querySelector("body").classList.remove("profileFade", "samePhoto");
  page.querySelector("#clock").hidden = true;
  page.querySelector(".oldScene")?.remove();
  page.querySelector("#cover").removeAttribute("src");
  page.querySelector("#suggestions").replaceChildren();
  page.querySelector("#suggestions").hidden = true;
  page.querySelector("#query").setAttribute("aria-expanded","false");
  page.querySelector("#query").removeAttribute("aria-activedescendant");
  for (
    const s of [
      "#groups",
      "h1",
      "#date",
      "#clock",
      "#profiles",
      "footer",
      "#fields",
      "#actions",
      "#warning",
      "#error",
      "#theme",
      "h2",
    ]
  ) page.querySelector(s).replaceChildren();
  page.querySelector(".prefRail")?.remove();
  page.querySelector("#prefBack")?.remove();
  page.querySelector("dialog").classList.remove("preferences");
  delete page.querySelector("dialog").dataset.section;
  page.querySelector("dialog").removeAttribute("open");
  page.querySelector("#snapshot").textContent = JSON.stringify({
    id: crypto.randomUUID(),
    data: state,
  }).replaceAll("<", "\\u003c");
  download(
    "polka.html",
    "text/html;charset=utf-8",
    "<!doctype html>\n" + page.outerHTML,
  );
}
function coverSettings() {
  modal(
    tr("coverProfile"),
    tr("panorama", esc(displayName(current()))),
  );
  fields.append(button(tr("chooseImage"), () => $("#picture").click()));
  if (["file:", "chrome-extension:", "moz-extension:"].includes(location.protocol)) {
    fields.append(button(tr("coverPath"), chooseCoverPath));
  }
  coverGallery();
  if (activeCover()) {
    fields.append(button(tr("mountains"), () => {
      current().cover = null;
      commit();
    }));
  }
  if (state.cover && current().cover !== undefined) {
    fields.append(button(tr("common"), () => {
      delete current().cover;
      commit();
    }));
  }
  if (current().cover) {
    fields.append(button(tr("makeCommon"), () => {
      state.cover = current().cover;
      delete current().cover;
      commit();
    }));
  }
}
$("#changeCover").onclick = coverSettings;
$("#picture").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  const picker = fields.querySelector("button");
  picker.disabled = true;
  $("#error").textContent = "";
  try {
    const img = await createImageBitmap(file);
    const scale = Math.min(1, 1920 / img.width, 900 / img.height);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    img.close();
    if (!dialog.open || !picker.isConnected) return;
    const picture = canvas.toDataURL("image/webp", .82);
    const next = {
      ...state,
      profiles: state.profiles.map((p) =>
        p === current() ? { ...p, cover: picture } : p
      ),
    };
    saveLocal(next);
    state = next;
    jsonSync.changed();
    dialog.close();
    render();
  } catch (err) {
    if (picker.isConnected) {
      $("#error").textContent = err.name === "QuotaExceededError"
        ? tr("space")
        : tr("coverFail") + " " + err.message;
    }
  } finally {
    picker.disabled = false;
  }
};
function newTabGuide() {
  const file = location.protocol === "file:";
  const mac = /Mac/.test(navigator.platform);
  const ua = navigator.userAgent;
  const initial = /Edg\//.test(ua)
    ? "edge"
    : /Firefox\//.test(ua)
    ? "firefox"
    : /Chrome\//.test(ua)
    ? "chrome"
    : "safari";
  modal(
    tr("tab"),
    `
    <label>${tr("browser")}<select id="guideBrowser">
      <option value="chrome">Google Chrome</option><option value="edge">Microsoft Edge</option>
      <option value="safari">${
      tr("safari")
    }</option><option value="firefox">Firefox</option>
    </select></label>
    <div id="guideAddress">
      <label>${tr("page")}<input id="pageURL" readonly></label>
      <button type="button" id="copyURL">${tr("copy")}</button>
    </div>
    <div id="steps" aria-live="polite"></div>`,
  );
  const browser = $("#guideBrowser"),
    address = $("#pageURL"),
    copy = $("#copyURL");
  address.value = location.href;
  address.onclick = () => address.select();
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(address.value);
      copy.textContent = tr("copied");
    } catch {
      address.focus();
      address.select();
      copy.textContent = tr("press", mac ? "⌘C" : "Ctrl+C");
    }
  };
  const link = (href, title) =>
    `<a href="${href}" target="_blank" rel="noopener noreferrer">${title}</a>`;
  function update() {
    const edge = browser.value === "edge",
      safari = browser.value === "safari",
      firefox = browser.value === "firefox";
    $("#guideAddress").hidden = safari || file || onlineHints.extension;
    const shortcut = safari || mac ? "⌘T" : "Ctrl+T";
    const steps = [];
    if (safari) {
      steps.push(
        tr("safari1"),
        tr("safari2"),
        tr("safari3"),
      );
    } else if (firefox) {
      if (file) {
        steps.push(
          tr("ff1"),
        );
      }
      steps.push(
        tr(
          "ff2",
          link(
            "https://addons.mozilla.org/firefox/addon/new-tab-override/",
            "New Tab Override",
          ),
        ),
        tr("ff3"),
      );
    } else if (file || onlineHints.extension) {
      steps.push(tr("loadTab","<code>"+(edge ? "edge" : "chrome")+"://extensions</code>"),tr("moveTab"));
    } else {
      steps.push(
        tr(
          "chrome1",
          link(
            "https://chromewebstore.google.com/detail/new-tab-redirect/icpgjfneehieebagbmdbhnlpiopdcmna",
            "New Tab Redirect",
          ),
        ) + (edge ? " " + tr("edge") : ""),
      );
      steps.push(
        tr(
          "chrome2",
          "<code>" + (edge ? "edge" : "chrome") + "://extensions</code>",
        ) +
          (file ? " " + tr("fileAccess") : ""),
      );
      steps.push(
        tr("chrome3"),
      );
    }
    steps.push(
      tr("openTab", shortcut),
    );
    $("#steps").innerHTML = "<ol>" +
      steps.map((s) => "<li>" + s + "</li>").join("") + "</ol>" +
      (file && safari ? "<p>" + tr("moveFile") + "</p>" : "") +
      (safari
        ? link(
          "https://support.apple.com/ru-ru/guide/safari/ibrw1020/mac",
          tr("apple"),
        )
        : "");
    for(const code of $("#steps").querySelectorAll("code")){
      if(/^(chrome|edge):\/\/extensions$/.test(code.textContent))code.replaceWith(helpLink(code.textContent));
    }
  }
  browser.value = initial;
  browser.onchange = update;
  update();
  if (!$("#prefBack")) actions.append(button(tr("back"), settings));
}
function jsonMenu() {
  const menu = document.createElement("details");
  menu.id = "jsonMenu";
  const title = document.createElement("summary");
  title.innerHTML = "JSON" + icon("down", 16);
  menu.append(
    title,
    button(tr("sync"), jsonSync.settings),
    button(tr("backup"), () =>
      download(
        "polka.json",
        "application/json",
        JSON.stringify(state),
      )),
    button(tr("import"), () => $("#file").click()),
  );
  menu.ontoggle = () => {
    if (menu.open) menu.scrollIntoView({ block: "nearest" });
  };
  return menu;
}
function resetPreferences() {
  if (dialog.classList.contains("preferences")) applyCurrentColors();
  dialog.classList.remove("preferences");
  dialog.querySelector(".prefRail")?.remove();
  dialog.querySelector("#prefBack")?.remove();
  delete dialog.dataset.section;
}
function leavePreferences() {
  const section = dialog.dataset.section || $("#prefBack")?.dataset.returnTo;
  resetPreferences();
  if (!section || !dialog.open) return;
  const back = button(tr("back"), () => settings(section), "down");
  back.id = "prefBack";
  back.dataset.returnTo = section;
  dialog.querySelector("header").prepend(back);
}
dialog.addEventListener("close", () => {
  if (!dialog.open) resetPreferences();
});

function prefChoice(id, title, options, selected, change) {
  const row = document.createElement("div");
  row.className = "prefChoice";
  const group = document.createElement("div");
  group.id = id;
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", title);
  row.append(title, group);
  function mark(value) {
    for (const b of group.children)
      b.setAttribute("aria-pressed", String(b.value === String(value)));
  }
  for (const [value, name, symbol] of options) {
    const b = button(name, () => {
      try {
        change(value);
        if (group.isConnected) mark(selected());
      } catch (e) {
        $("#error").textContent = e.message;
      }
    });
    b.value = value;
    if (symbol) b.insertAdjacentHTML("afterbegin", icon(symbol, 17));
    group.append(b);
  }
  mark(selected());
  return row;
}

function profileColors() {
  const profile = current();
  const box = document.createElement("div");
  box.className = "profileColors";
  const heading = document.createElement("div");
  const name = document.createElement("b");
  name.textContent = tr("profile") + " · " + displayName(profile);
  name.title = name.textContent;
  const reset = button(tr("resetColors"), () => {
    hue.value = 0;
    saturation.value = 100;
    cover.checked = false;
    save();
  });
  reset.id = "resetColors";
  heading.append(name, reset);
  box.append(heading);
  function slider(key, min, max, value, unit) {
    const label = document.createElement("label");
    const output = document.createElement("output");
    const input = document.createElement("input");
    input.type = "range";
    input.id = key;
    input.min = min;
    input.max = max;
    input.value = value;
    input.setAttribute("aria-label", tr(key));
    output.htmlFor.add(key);
    label.append(tr(key), output, input);
    box.append(label);
    input.show = () => {
      output.value = input.value + unit;
      input.setAttribute("aria-valuetext", output.value);
    };
    input.oninput = preview;
    input.onchange = save;
    return input;
  }
  const hue = slider("profileHue", -180, 180, profile.hue ?? 0, "°");
  const saturation = slider("profileSaturation", 0, 200, profile.saturation ?? 100, "%");
  const label = document.createElement("label");
  const cover = document.createElement("input");
  cover.type = "checkbox";
  cover.id = "tintCover";
  cover.checked = profile.tintCover === true;
  cover.onchange = save;
  label.append(cover, tr("tintCover"));
  box.append(label);
  function preview() {
    hue.show();
    saturation.show();
    if (current() === profile) applyProfileColor(+hue.value, +saturation.value, cover.checked);
  }
  function save() {
    if (current() !== profile) return;
    const next = { ...profile, hue: +hue.value, saturation: +saturation.value };
    if (cover.checked) next.tintCover = true;
    else delete next.tintCover;
    if (!next.hue) delete next.hue;
    if (next.saturation === 100) delete next.saturation;
    try {
      saveLocal({ ...state, profiles: state.profiles.map(p => p === profile ? next : p) });
      delete profile.tintCover;
      delete profile.hue;
      delete profile.saturation;
      Object.assign(profile, next);
      jsonSync.changed();
      $("#error").textContent = "";
    } catch (e) {
      hue.value = profile.hue ?? 0;
      saturation.value = profile.saturation ?? 100;
      $("#error").textContent = e.message;
    }
    preview();
  }
  preview();
  return box;
}
function prefAppearance() {
  const preview = document.createElement("div");
  preview.className = "prefPreview";
  const photo = $("#cover");
  const layer = document.createElement("canvas");
  const scene = $("#scene canvas");
  layer.width = scene.width;
  layer.height = scene.height;
  layer.getContext("2d").drawImage(scene, 0, 0);
  preview.append(layer);
  const src = activeCover();
  if (src) {
    const img = new Image();
    img.alt = "";
    img.onerror = () => img.remove();
    img.src = !photo.hidden && displayedPicture === src ? photo.src : coverUrl(src);
    preview.append(img);
  }
  const date = document.createElement("span"), greeting = document.createElement("b");
  date.textContent = [$("#date").textContent, $("#clock").textContent].join("  ");
  greeting.textContent = $("h1").textContent;
  const cover = button(tr("cover"), coverSettings);
  cover.insertAdjacentHTML("afterbegin", icon("photo", 17));
  preview.append(date, greeting, cover);
  const themes = Array.from(document.querySelectorAll("#themeMenu button"), b => [
    b.dataset.theme, b.dataset.theme === "auto" ? tr("prefSystem") : b.textContent,
    b.dataset.theme === "solar" ? "prefSun" : b.dataset.icon,
  ]);
  const bannerButton = button(tr("banner"), () => banner.open());
  bannerButton.id = "prefBanner";
  const clock = document.createElement("span");
  clock.textContent = $("#clock").hidden ? tr("prefNoClock") : $("#clock").textContent;
  bannerButton.append(clock);
  bannerButton.insertAdjacentHTML("beforeend", icon("down", 17));
  const languageRow = languageSelector();
  languageRow.firstChild.textContent = tr("language");
  fields.append(
    preview, profileColors(),
    prefChoice("themeMode", tr("appearance"), themes, themeMode, mode => {
      if (mode === "solar") return banner.open(true);
      if (mode === themeMode()) return;
      const next = { ...state, theme: mode };
      if (mode === "auto") delete next.night;
      else next.night = mode === "dark";
      savePreference(next, themeMode() === "solar");
    }),
    prefChoice("columns", tr("groupColumns"),
      Array.from({length: 6}, (_, i) => [i + 1, String(i + 1)]),
      () => state.columns || 3, columns => savePreference({ ...state, columns })),
    bannerButton, languageRow,
  );
}

function savePreference(next, disableSolar = false) {
  saveLocal(next);
  state = next;
  if (disableSolar) banner.disable();
  jsonSync.changed();
  render();
}

function settings(start = "appearance") {
  resetPreferences();
  modal(tr("settings"), "");
  dialog.classList.add("preferences");
  const rail = document.createElement("aside");
  rail.className = "prefRail";
  const brand = document.createElement("div");
  brand.append($("main header strong svg").cloneNode(true), tr("settings"));
  const version = document.createElement("small");
  version.textContent = "Polka · v" + polkaVersion;
  const links = document.createElement("div");
  rail.append(brand, links, version);
  $("form").prepend(rail);
  function section(id, name, symbol, populate) {
    const b = button(name, () => {
      for (const item of links.children) item.removeAttribute("aria-current");
      b.setAttribute("aria-current", "page");
      dialog.dataset.section = id;
      $("h2").textContent = name;
      fields.replaceChildren();
      fields.scrollTop = 0;
      $("#error").textContent = "";
      populate();
      updates.notice();
      if (links.scrollWidth > links.clientWidth)
        b.scrollIntoView({ block: "nearest", inline: "nearest" });
    });
    b.id = "pref-" + id;
    b.insertAdjacentHTML("afterbegin", icon(symbol));
    links.append(b);
  }
  section("appearance", tr("prefLook"), "prefPaint", prefAppearance);
  section("search", tr("prefSearch"), "search", () => {
    const engine = $("#engine");
    const label = document.createElement("label");
    label.textContent = tr("engine");
    const choice = engine.cloneNode(true);
    choice.id = "prefEngine";
    choice.value = engine.value;
    choice.onchange = () => {
      try {
        onlineHints.cancel();
        if (engine.querySelector('[value="browser"]')) {
          engine.value = choice.value;
          render();
        } else savePreference({ ...state, engine: choice.value });
        $("#prefHints").replaceChildren(onlineHints.settingsControl());
      } catch (err) {
        choice.value = engine.value;
        $("#error").textContent = err.message;
      }
    };
    label.append(choice);
    const hints = document.createElement("div");
    hints.id = "prefHints";
    hints.append(onlineHints.settingsControl());
    fields.append(label, shortcutSetting(), hints, linkPreviews.settingsControl());
  });
  if (musicRemote.enabled) {
    const music = button(tr("music"), musicRemote.setting);
    music.insertAdjacentHTML("afterbegin", icon("prefMusic"));
    links.append(music);
  }
  section("data", tr("prefData"), "prefDisk", () => {
    const note = document.createElement("p");
    note.textContent = tr("about");
    fields.append(note, jsonMenu(), button(tr("bookmarks"), startBookmarkImport),
      button(tr("download"), portable));
  });
  links.append(window.polkaHub.settingsButton());
  section("updates", tr("prefUpdates"), "prefUpdate", () => {
    const panel = updates.settingsPanel();
    panel.className = "prefUpdates";
    fields.append(panel);
  });
  section("help", tr("prefHelp"), "prefHelp", () => fields.append(button(tr("guide"), newTabGuide)));
  const first = document.getElementById("pref-" + start) || $("#pref-appearance");
  first.click();
  first.focus({preventScroll:true});
}
$("#file").onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  try {
    const data = check(JSON.parse(await f.text()));
    confirmChange(
      tr("replace"),
      tr("replaceHint", data.profiles.length),
      () => {
        resetView();
        commit(data, true);
      },
      tr("restore"),
    );
  } catch {
    $("#error").textContent = tr("readFail");
  }
};
for (const b of document.querySelectorAll("[data-icon]")) {
  if (!b.querySelector("svg")) {
    b.insertAdjacentHTML("afterbegin", icon(b.dataset.icon));
  }
}
$("#newlink").onclick = $("#add").onclick = () => linkForm();
$("#newgroup").onclick = () => groupForm();
$("#importBookmarks").onclick = startBookmarkImport;
$("#newplugin").onclick = () => plugins.editor();
$("#close").onclick = () => dialog.close();
$("#settings").onclick = () => settings();
function setTheme(mode) {
  closeMenus();
  if (mode === themeMode()) return;
  if (mode === "solar") return banner.open(true);
  if (themeMode() === "solar") banner.disable();
  state.theme = mode;
  if (mode === "auto") delete state.night;
  else state.night = mode === "dark";
  commit();
}
for (const option of document.querySelectorAll("#themeMenu button")) {
  option.onclick = () => {
    setTheme(option.dataset.theme);
    $("#theme").focus();
  };
}
$("#favorites").onclick = () => {
  onlyFav = !onlyFav;
  render();
};
$("#query").oninput = render;
$("#engine").onchange = (event) => {
  state.engine = event.target.value;
  commit();
  $("#query").focus();
};
function searchWeb() {
  const query = $("#query").value.trim();
  if (!query) return;
  const [base, param] = engines.get($("#engine").value);
  const url = new URL(base);
  url.searchParams.set(param, query);
  location.assign(url.href);
}
$("#webSearch").onclick = searchWeb;
document.addEventListener("keydown", (e) => {
  if (e.key === "/" && !dialog.open && e.target !== $("#query")) {
    e.preventDefault();
    $("#query").focus();
  }
});
if (!quickSave) {
  render();
  updates.auto();
  // The first pixel slips above the viewport when the search bar sticks.
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      entry.target.classList.toggle("pinned", entry.boundingClientRect.top < 0);
    }, { threshold: 1 }).observe($(".searchDock"));
  }
  if (location.pathname !== "/newtab/import.html") {
    const focusSearch = () => {
      if (!dialog.open && document.activeElement === document.body) {
        $("#query").focus({ preventScroll: true });
      }
    };
    focusSearch();
    if (!document.hasFocus()) {
      window.addEventListener("focus", focusSearch, { once: true });
    }
  }
  if (onlineHints.extension) {
    // A toolbar save updates open dashboards without replacing an edit in progress.
    window.addEventListener("storage", (event) => {
      if (event.key !== key || !event.newValue || storageInvalid ||
          event.oldValue !== raw || dialog.open || drag) return;
      try {
        state = check(JSON.parse(event.newValue));
        raw = event.newValue;
        render();
      } catch {
        warn(tr("reload"));
      }
    });
  }
}
if (onlineHints.extension && location.pathname === "/newtab/import.html") {
  bookmarkImport();
  dialog.addEventListener("close", () => {
    history.replaceState(null, "", "index.html");
  }, { once: true });
}

if (onlineHints.extension && location.pathname === "/newtab/permissions.html") {
  const params=new URLSearchParams(location.search);
  const feature=params.get("feature");
  if(feature==="music") musicRemote.setting(params);
  else if(feature==="preview" || feature==="hints"){
    const preview=feature==="preview";
    if(!preview && engines.has(params.get("engine"))) $("#engine").value=params.get("engine");
    modal(tr("grantAccess"),"");
    fields.append(preview?linkPreviews.settingsControl():onlineHints.settingsControl());
    const toggle=$(preview?"#enablePreviews":"#onlineHints");
    const allow = button("", () => {
      if (toggle.disabled) return;
      if (toggle.checked) {
        if ($("form").reportValidity()) dialog.close();
        return;
      }
      // Request within the user gesture. Only the checkbox can revoke access.
      toggle.checked = true;
      toggle.dispatchEvent(new Event("change"));
    }, "", "primary");
    function syncAction() {
      allow.disabled = toggle.disabled;
      allow.textContent = allow.title = tr(toggle.checked ? "accessDone" : "grantAccess");
    }
    actions.append(allow);
    toggle.addEventListener("change", () => allow.disabled = true, true);
    toggle.addEventListener("accessDone", syncAction);
    syncAction();
  }
  dialog.addEventListener("close",()=>history.replaceState(null,"","index.html"),{once:true});
}
