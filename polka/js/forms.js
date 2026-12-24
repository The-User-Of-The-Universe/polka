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
  vault.clearDialog();
  closeMenus();
  if (dialog.open && dialog.dataset.section) {
    dialog.dataset.panel = "";
    fields.scrollTop = 0;
    if (!$("#prefBack") && !["music", "hub", "help"].includes(dialog.dataset.section)) {
      const back = button(tr("back"), () => settings(dialog.dataset.section), "down");
      back.id = "prefBack";
      $("h2").before(back);
    }
  } else resetPreferences();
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
  hideFinance();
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
function sendGroup(group, profile, owner = current()) {
  transfer(owner.groups, group, profile.groups);
  switchProfile(state.profiles.indexOf(profile));
}
// Selection belongs to the visible dashboard, never to a saved profile.
const selection = (() => {
  const selected = new Set();
  let cards = new Map(), rows = new Map(), anchor = null, links = false;
  function clear() {
    selected.clear();
    anchor = null;
    paint();
  }
  function batchOptions(bar) {
    const groups = links ? [] : [...selected].filter(group => !group.plugin && !group.vault);
    const bookmarks = links ? [...selected] : groups.flatMap(group => group.links);
    const options = preferenceNode("div", "", "batchOptions");
    function add(items, key, text) {
      if (!items.length) return;
      const label = preferenceNode("label", tr(text));
      const box = document.createElement("input");
      box.type = "checkbox";
      box.name = key;
      box.checked = items.every(item => item[key] === true);
      box.indeterminate = !box.checked && items.some(item => item[key] === true);
      box.onchange = () => {
        // Keep object identities for selection, scroll positions and Shift ranges.
        const previous = items.map(item => item[key]);
        for (const item of items) {
          if (box.checked) item[key] = true;
          else delete item[key];
        }
        try {
          saveLocal(state);
        } catch (error) {
          items.forEach((item, i) => {
            if (previous[i] === undefined) delete item[key];
            else item[key] = previous[i];
          });
          paint();
          warn(error.message);
          return;
        }
        jsonSync.changed();
        render();
        document.querySelector('#groupActions input[name="' + key + '"]')?.focus({preventScroll:true});
      };
      label.prepend(box);
      options.append(label);
    }
    add(bookmarks, "fav", "fav");
    add(bookmarks, "newWindow", "window");
    add(bookmarks, "hideUrl", "hide");
    add(groups, "sortByUsage", "byUsage");
    if (options.childElementCount) bar.append(options);
  }
  function paint() {
    for (const [group, card] of cards) {
      card.classList.toggle("groupSelected", selected.has(group));
      card.querySelector(".top > .glyph").setAttribute("aria-pressed", selected.has(group));
    }
    for (const [link, row] of rows) {
      row.classList.toggle("linkSelected", selected.has(link));
    }
    $("#groupActions")?.remove();
    if (!selected.size) return;
    const bar = preferenceNode("div");
    bar.id = "groupActions";
    bar.setAttribute("role", "group");
    const count = preferenceNode("b", tr(links ? "linksSelected" : "groupsSelected", selected.size));
    count.setAttribute("aria-live", "polite");
    bar.append(count);
    batchOptions(bar);
    if (links || state.profiles.length > 1) {
      bar.append(settingAction(tr("moveGroups"), links ? () => moveLinks(ordered()) : move, "folder"));
    }
    const remove = settingAction(tr("delete"), confirmRemoval, "trash");
    remove.className = "danger";
    bar.append(remove, button(tr("cancel") + " (Esc)", clear, "close"));
    document.body.append(bar);
  }
  function choose(group, e, linkMode = false) {
    if (links !== linkMode) {
      anchor = null;
      selected.clear();
      links = linkMode;
    }
    const toggle = e.ctrlKey || e.metaKey;
    if (e.shiftKey) {
      const items = links ? rows : cards;
      const visible = [...items.keys()];
      if (!items.has(anchor)) anchor = visible[0];
      const a = visible.indexOf(anchor), b = visible.indexOf(group);
      if (!toggle) selected.clear();
      for (const g of visible.slice(Math.min(a,b), Math.max(a,b) + 1)) selected.add(g);
    } else {
      if (!toggle) selected.clear();
      else if (selected.has(group)) selected.delete(group);
      else selected.add(group);
      anchor = group;
    }
    paint();
  }
  function bind(group, card, top) {
    top.title += " · " + tr("groupSelectHint");
    const toggle = top.firstElementChild;
    toggle.removeAttribute("aria-hidden");
    toggle.tabIndex = 0;
    toggle.setAttribute("role", "button");
    toggle.setAttribute("aria-label", displayName(group) + " · " + tr("groupSelectHint"));
    card.addEventListener("click", e => {
      if (e.target.closest("button,a,input,select,textarea,details,.row")) return;
      if (e.target.closest(".top > .glyph") && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
        choose(group, { ctrlKey: true });
      } else if (top.contains(e.target) || e.ctrlKey || e.metaKey || e.shiftKey) choose(group, e);
    });
    toggle.onkeydown = e => {
      if (e.target !== toggle || ![" ", "Enter"].includes(e.key)) return;
      e.preventDefault();
      if (!e.repeat) choose(group, { ctrlKey: !e.shiftKey || e.ctrlKey || e.metaKey, shiftKey: e.shiftKey });
    };
  }
  function bindLink(link, row, a) {
    const toggle = e => {
      e.preventDefault();
      e.stopImmediatePropagation();
      linkPreviews.hide();
      choose(link, {ctrlKey: !e.shiftKey || e.ctrlKey || e.metaKey, shiftKey: e.shiftKey}, true);
    };
    a.firstElementChild.title = tr("groupSelectHint");
    row.addEventListener("click", e => {
      if (e.target.closest("button,input")) return;
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.target.closest(".badge")) toggle(e);
    }, true);
    a.addEventListener("keydown", e => {
      if (e.key === " " && !e.repeat) toggle(e);
    });
  }
  function sync(visible, visibleLinks) {
    cards = visible;
    rows = visibleLinks;
    const items = links ? rows : cards;
    for (const item of selected) if (!items.has(item)) selected.delete(item);
    if (!items.has(anchor)) anchor = null;
    paint();
  }
  function ordered() {
    const items = links ? rows.keys() : cards.keys();
    return [...items].filter(item => selected.has(item));
  }
  function move() {
    const batch = ordered();
    modal(tr("moveGroups"), '<label>' + tr("profile") + '<select id="groupTarget" required></select></label>',
      () => apply(batch, state.profiles[$("#groupTarget").value]), tr("moveGroups"));
    state.profiles.forEach((profile, i) => {
      if (batch.some(g => !profile.groups.includes(g))) $("#groupTarget").add(new Option(displayName(profile), String(i)));
    });
  }
  function confirmRemoval() {
    const batch = ordered();
    if (links) {
      confirmChange(tr("deleteLinks"), tr("deleteLinksCount", batch.length), () => applyLinks(batch, null));
    } else {
      const count = batch.reduce((sum, group) => sum + group.links.length, 0);
      confirmChange(tr("deleteGroups"), batch.some(g => g.vault) ? tr("vaultDelete") : tr("deleteGroupCount", batch.length, count), () => apply(batch, null));
    }
    const list = preferenceNode("ul");
    const visible = links ? rows : cards;
    for (const item of batch) {
      const profile = visible.get(item)?.closest("article")?.querySelector(".resultProfile");
      const prefix = profile ? profile.textContent + " · " : "";
      list.append(preferenceNode("li", prefix + displayName(item)));
    }
    fields.append(list);
    $("#actions button:first-child").focus();
  }
  // Save the whole operation once. A failed write leaves all source groups intact.
  function apply(batch, destination, before, after = false) {
    const moving = new Set(batch);
    if (!batch.length || !batch.every(g => cards.has(g))) return;
    if (before && (!destination?.groups.includes(before) || moving.has(before))) return;
    const active = destination && !before ? state.profiles.indexOf(destination) : state.active;
    const profiles = state.profiles.map(profile => {
      const groups = profile.groups.filter(g => !moving.has(g));
      if (profile === destination) {
        const at = before ? groups.indexOf(before) + Number(after) : groups.length;
        groups.splice(at, 0, ...batch);
      }
      return {...profile, groups};
    });
    saveBatch(profiles, active, active !== state.active);
  }
  function moveLinks(batch, initial = current()) {
    const target = document.createElement("select"), group = document.createElement("select");
    const name = document.createElement("input");
    target.id = "linkProfile";
    group.id = "linkGroup";
    name.maxLength = 100;
    name.placeholder = tr("newGroup");
    name.setAttribute("aria-label", tr("newGroup"));
    function refresh() {
      const profile = state.profiles[target.value];
      group.replaceChildren();
      profile.groups.forEach((g, i) => {
        if (!g.plugin && !g.vault) group.add(new Option(displayName(g), i));
      });
      group.add(new Option("+ " + tr("newGroup"), "new"));
      group.onchange();
    }
    group.onchange = () => {
      name.hidden = group.value !== "new";
      name.required = !name.hidden;
    };
    modal(tr("moveGroups") + " · " + batch.length, "", () => {
      const profile = state.profiles[target.value];
      if (group.value === "new" && !name.value.trim()) throw Error(tr("needName"));
      const destination = group.value === "new"
        ? {name:name.value.trim(), type:"folder", color:profile.groups.length % palette.length, links:[]}
        : profile.groups[group.value];
      applyLinks(batch, profile, destination, null, false, group.value === "new");
    }, tr("moveGroups"));
    state.profiles.forEach((p, i) => target.add(new Option(displayName(p), i)));
    target.value = String(state.profiles.indexOf(initial));
    target.onchange = refresh;
    refresh();
    for (const [label, control] of [["profile",target],["group",group]]) {
      const field = preferenceNode("label", tr(label));
      field.append(control);
      fields.append(field);
    }
    fields.append(name);
    target.focus();
  }
  function applyLinks(batch, destination, target, before, after, create = false) {
    const source = current(), moving = new Set(batch);
    if (!batch.length || !batch.every(link => rows.has(link))) return;
    if (destination && (!target || target.plugin || target.vault || (!create && !destination.groups.includes(target)))) return;
    if (before && (!target.links.includes(before) || moving.has(before))) return;
    const profiles = state.profiles.map(profile => {
      if (profile !== destination && !profile.groups.some(g => g.links.some(l => moving.has(l)))) return profile;
      const groups = profile.groups.map(g => {
        const rest = g.links.filter(l => !moving.has(l));
        if (g !== target) return rest.length === g.links.length ? g : {...g, links:rest};
        const at = before ? rest.indexOf(before) + Number(after) : rest.length;
        return {...g, links:[...rest.slice(0,at), ...batch, ...rest.slice(at)]};
      });
      if (create && profile === destination) groups.push({...target, links:batch});
      return {...profile, groups};
    });
    saveBatch(profiles, state.profiles.indexOf(destination || source), destination && destination !== source);
  }
  function saveBatch(profiles, active, switchView) {
    if (active < 0) return;
    const next = { ...state, active, profiles };
    try {
      saveLocal(next);
    } catch (error) {
      if (dialog.open) $("#error").textContent = error.message;
      else warn(error.message);
      return;
    }
    state = next;
    jsonSync.changed();
    if (switchView) resetView();
    clear();
    dialog.close();
    render();
    if (switchView) $("#activeName").focus();
  }
  return { bind, bindLink, sync, clear, apply, applyLinks, moveLinks, batch: group => selected.has(group) ? ordered() : null };
})();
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
function sortable(kind, handle, container, list, item, owner = current()) {
  if (kind === "profile" && list.length < 2) return;
  handle.draggable = true;
  handle.title = displayName(item) + " · " + ({
    link: tr("dragLink"),
    group: tr("dragGroup"),
    profile: tr("dragProfile"),
  })[kind];
  handle.ondragstart = (e) => {
    if(e.target.closest("input"))return;
    const batch = selection.batch(item);
    if (kind !== "profile" && !batch) selection.clear();
    drag = { kind, list, item, container, batch, owner };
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
        if (drag.list === list && owner.groups.some(g => g.links === list && g.sortByUsage)) return;
      }
      if (drag.item === item || drag.batch?.includes(item)) return;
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
    if (drag.kind === "link" && kind === "group" && !item.plugin && !item.vault && !(item.sortByUsage && drag.list === item.links)) return "dropTarget";
    if (drag.kind !== "profile" && kind === "profile" && (item !== drag.owner || (drag.batch && $("#query").value.trim()))) {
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
    if (source.kind === "link" && kind === "profile") {
      return selection.moveLinks(source.batch || [source.item], item);
    }
    if (source.kind === "link" && source.batch) {
      const group = kind === "group" ? item : owner.groups.find(g => g.links === list);
      return selection.applyLinks(source.batch, owner, group, kind === "link" ? item : null, mark === "insertAfter");
    }
    if (source.batch) {
      if (kind === "profile") return selection.apply(source.batch, item);
      return selection.apply(source.batch, owner, item, mark === "insertAfter");
    }
    if (source.kind === "group" && kind === "profile") {
      return sendGroup(source.item, item, source.owner);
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

function shortcutField(){
  return '<div class="keyRecorder"><label for="linkKey">'+tr("linkKeyLabel")+'</label>'+
      '<div><input readonly id="linkKey" aria-describedby="linkKeyHelp" placeholder="'+esc(tr("keyPress"))+'">'+
      '<button type="button" hidden id="clearLinkKey" aria-label="'+esc(tr("keyClear"))+'" title="'+esc(tr("keyClear"))+'">×</button></div>'+
      '<small id="linkKeyHelp">'+esc(tr("keyHelp"))+'</small></div>';
}
function profileForm(profile) {
  modal(
    profile ? tr("editProfile") : tr("newProfile"),
    nameField(profile) + shortcutField() + '<div class="groupIcons"><div id="glyphs"></div></div>',
    () => {
      const name = titleValue();
      if (
        state.profiles.some((p) =>
          p !== profile && displayName(p).toLowerCase() === name.toLowerCase()
        )
      ) {
        throw Error(tr("duplicate"));
      }
      const {type,emoji} = selectedIcon();
      const settings = {shortcut:linkKeys.read(null,profile),symbol:emoji ? undefined : type || undefined,emoji,cover:selectedScene(),randomCover:$("#profileTheme").value.startsWith("random") || undefined,
        randomTheme:$("#profileTheme").value.startsWith("random") ? $("#profileTheme").value.slice(6) || undefined : profile?.randomTheme};
      if (profile) {
        Object.assign(profile,settings);
        if (name !== displayName(profile)) {
          profile.name = name;
          delete profile.defaultName;
        }
        commit();
      } else {
        state.profiles.push({ name, ...settings, groups: [] });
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
  linkKeys.editor(profile);
  const selectedIcon = iconPicker(profile, null, true);
  const selectedScene = scenePicker(profile?.cover, true, profile?.randomCover, profile?.randomTheme);
}
function profileTabs() {
  const tabs = $("#profiles");
  const previous = tabs.querySelector(".active");
  const reveal = !previous || previous !== tabs.children[state.active];
  const offset = tabs.scrollLeft;
  tabs.replaceChildren();
  state.profiles.forEach((p, i) => {
    const item = document.createElement("div");
    item.setAttribute("role", "presentation");
    const choice = button(displayName(p), () => {
      if (i !== state.active) switchProfile(i);
    });
    if (p.emoji || p.symbol) {
      const glyph = preferenceNode("span",p.emoji || "","profileIcon");
      glyph.setAttribute("aria-hidden","true");
      if (!p.emoji) glyph.innerHTML = icon(p.symbol,18);
      choice.prepend(glyph);
    }
    if (i !== state.active && !state.uniformTabs) {
      choice.classList.add("ownTone");
      choice.style.setProperty("--tab-hue", p.hue ?? 0);
      choice.style.setProperty("--tab-chroma", (p.saturation ?? 100) / 100);
    }
    choice.setAttribute("role", "tab");
    choice.setAttribute("aria-selected", i === state.active);
    choice.setAttribute("aria-controls", "groups");
    choice.tabIndex = i === state.active ? 0 : -1;
    item.append(choice);
    linkKeys.bind(choice,p);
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
  tabs.scrollLeft = offset;
  if (reveal) revealProfile(tabs);
  $("#groups").setAttribute("aria-labelledby", "activeName");
}
function revealProfile(tabs) {
  if (tabs.scrollWidth > tabs.clientWidth && tabs.querySelector(".active")) {
    const active = tabs.querySelector(".active").getBoundingClientRect();
    const strip = tabs.getBoundingClientRect();
    if (state.active === 0) tabs.scrollLeft = 0;
    else if (state.active === state.profiles.length - 1) tabs.scrollLeft = tabs.scrollWidth;
    else if (active.left < strip.left) tabs.scrollLeft += active.left - strip.left - 4;
    else if (active.right > strip.right) tabs.scrollLeft += active.right - strip.right + 4;
  }
}
window.addEventListener("resize", () => revealProfile($("#profiles")));
// Leave horizontal trackpad gestures, zoom and page scrolling at either end native.
$("#profiles").addEventListener("wheel", (e) => {
  if (e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
  const tabs = e.currentTarget;
  const limit = tabs.scrollWidth - tabs.clientWidth;
  if (e.deltaY < 0 ? tabs.scrollLeft <= 0 : tabs.scrollLeft >= limit) return;
  e.preventDefault();
  const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? tabs.clientWidth : 1;
  tabs.scrollLeft += e.deltaY * unit;
}, { passive: false });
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
for (const trigger of document.querySelectorAll(".drop > [aria-expanded]")) {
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
  if (!financeMenu.hidden && (e.key==="Escape" || (e.key==="ArrowRight" && financeMenu.contains(e.target)))) {
    e.preventDefault();
    $("#financeBack").click();
    return;
  }
  if (e.key === "Escape") {
    if (!dialog.open && !drag) selection.clear();
    const trigger = $('.drop [aria-expanded="true"]');
    closeMenus();
    trigger?.focus();
  }
});
$("#newprofile").onclick = () => profileForm();
function nameField(item, label = "name") {
  return "<label>" + tr(label) +
    '<input id="name" required maxlength="100" value="' +
    esc(item ? displayName(item) : "") + '"></label>';
}
function titleValue() {
  const name = $("#name").value.trim();
  if (!name) throw Error(tr("needName"));
  return name;
}
// Render only the selected category. Keep the current choice while browsing.
function iconPicker(group, address, profile = false) {
  const picker = $("#glyphs");
  const categories = document.createElement("select");
  categories.id = "iconCategory";
  categories.setAttribute("aria-label", tr("icon"));
  const preview = preferenceNode("span", "", "glyph");
  const header = preferenceNode("div", "", "iconCategory");
  header.append(preview, categories);
  picker.before(header);
  const grid = preferenceNode("div", "", "glyphGrid");
  const isGroup = !address;
  let emoji = group?.emoji;
  let type = profile ? group?.symbol || "" : group?.type || "folder";
  if (isGroup) categories.add(new Option(tr("icLines"), "icLines"));
  for (const [key, list] of Object.entries(emojiCategories)) {
    categories.add(new Option(tr(key), key));
    if (emoji && list.split(" ").includes(emoji)) categories.value = key;
  }
  function sync() {
    const current = emoji || (isGroup ? type : "");
    if (emoji) preview.textContent = emoji;
    else preview.innerHTML = isGroup && !type ? "" : icon(isGroup ? type : "globe");
    for (const opt of picker.querySelectorAll("button")) {
      opt.setAttribute("aria-pressed", opt.value === current && !address?.value.trim());
    }
  }
  function draw() {
    const lines = categories.value === "icLines";
    const choices = lines ? Object.keys(types) : emojiCategories[categories.value].split(" ");
    if (address || profile) choices.unshift("");
    picker.replaceChildren();
    grid.replaceChildren();
    for (const value of choices) {
      const option = button(!value ? tr(profile ? "noGlyph" : "auto") : lines ? tr(types[value]) : value, () => {
        if (lines || !value) type = value;
        emoji = lines ? undefined : value || undefined;
        if (address) address.value = "";
        sync();
      }, lines ? value : "", !lines && value ? "glyph" : "");
      option.value = value;
      (value ? grid : picker).append(option);
    }
    picker.append(grid);
    sync();
    const active = grid.querySelector('[aria-pressed="true"]');
    grid.scrollTop = active ? Math.max(0,active.offsetTop + active.offsetHeight - grid.clientHeight) : 0;
  }
  categories.onchange = draw;
  if (address) address.oninput = () => {
    if (address.value.trim()) emoji = undefined;
    sync();
  };
  draw();
  return () => ({ type, emoji });
}
function groupForm(g, after, owner = current()) {
  modal(
    g ? tr("editGroup") : tr("newGroup"),
    nameField(g, "nameStatus") +
      '<div class="groupIcons"><div id="glyphs"></div></div>' +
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
      const group = g ? {...g} : { links: [] };
      const changes = {
        name: titleValue(),
        ...selectedIcon(),
        scene: selectedScene(),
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
      const target = destination ? state.profiles[destination.selectedIndex] : owner;
      function finish(patch) {
        Object.assign(group,patch);
        const profiles = state.profiles.map(profile => {
          if (profile !== target && profile !== owner) return profile;
          const groups = profile.groups.slice();
          if (profile === owner && g) groups.splice(groups.indexOf(g),1,...(owner === target ? [group] : []));
          if (profile === target && (!g || target !== owner)) groups.push(group);
          return {...profile,groups};
        });
        const stateIndex = state.profiles.indexOf(owner);
        const next = {...state, profiles};
        if (target !== owner) next.active = state.profiles.indexOf(target);
        saveLocal(next);
        state = next;
        jsonSync.changed();
        if (target !== owner || state.active === stateIndex) resetView();
        dialog.close();
        render();
        after?.(group);
      }
      if (after) finish();
      else vault.change(g,finish);
    },
    tr("save"),
    g
      ? () =>
        confirmChange(
          tr("delGroup"),
          g.vault ? displayName(g) + " · " + tr("vaultDelete") : tr("loseGroup", displayName(g), g.links.length),
          () => {
            const index = owner.groups.indexOf(g);
            if (index >= 0) owner.groups.splice(index, 1);
            commit();
          },
        )
      : null,
  );
  const selectedIcon = iconPicker(g);
  const selectedScene = scenePicker(g?.scene);
  if (!after) vault.options(g);
  $("#sortByUsage").checked = !!g?.sortByUsage;
  $("#visibleRows").value = g?.visibleRows || "";
  if (g && state.profiles.length > 1) {
    const label = document.createElement("label");
    label.textContent = tr("profile");
    const select = document.createElement("select");
    select.id = "destination";
    for (const p of state.profiles) select.add(new Option(displayName(p)));
    select.selectedIndex = state.profiles.indexOf(owner);
    label.append(select);
    fields.append(label);
  }
  $("#color").selectedIndex = g?.color ??
    current().groups.length % palette.length;
}
function removeLink(g, l) {
  confirmChange(tr("delLink"), displayName(l), () => {
    if (g.vault) return vault.update(g,l,null);
    const index = g.links.indexOf(l);
    if (index >= 0) g.links.splice(index, 1);
    commit();
  });
  if (g.vault) dialog.dataset.private = "";
}
function linkForm(g, l, owner = current()) {
  if (g?.vault && !vault.open(g)) return;
  const destinations = g?.vault ? [g] : owner.groups.filter(item => !item.plugin && !item.vault);
  const address = l?.folder ? folderPath(l.url) : l?.url || "";
  const isFolder = () => /^(?:[a-z]:[\\/]|\/(?!\/)|file:\/\/\/)/i.test($("#url").value.trim());
  modal(
    l ? tr("editLink") : tr("newLink"),
    nameField(l, "nameStatus") +
      (l?.sourcePath ? '<small class="sourcePath">' + esc(l.sourcePath) + '</small>' : "") +
      '<div class="addressField"><div><label for="url">'+tr("urlOrPath")+'</label>'+
      '<button type="button" id="appInfo" aria-label="'+esc(tr("appSupported"))+'" aria-controls="appExamples">i</button>'+
      '<div id="appExamples" class="permissionTip" role="group" aria-labelledby="appInfo" popover="auto"></div></div>'+
      '<input required id="url" placeholder="https://example.org · C:\\Projects · /home/alex" value="' +
      esc(address) + '"></div>' +
      '<label class="searchSwitch"><input type="checkbox" id="searchBox">'+tr("searchRow")+'</label>'+
      '<div id="searchTemplateHelp" hidden>'+tr("searchTemplateHelp")+'</div>'+
      '<div id="appHint" hidden></div>' +
      '<label id="asFolderLabel" class="searchSwitch" hidden><input type="checkbox" id="asFolder">'+tr("asFolder")+'</label>'+
      '<p class="folderHint" hidden>'+tr("folderHelp")+'</p>' +
      (destinations.length
        ? "<label>" + tr("group") + '<select id="group">' +
          destinations.map(t => "<option>" + esc(displayName(t)) + "</option>").join("") + "</select></label>"
        : "<label>" + tr("newGroup") + '<input id="firstGroup" maxlength="100" value="'+esc(tr("links"))+'"></label>') +
      shortcutField() +
      '<div class="linkOptions">' +
      '<label><input id="fav" type="checkbox">' + tr("fav") + "</label>" +
      '<label><input id="newWindow" type="checkbox">' + tr("window") +
      "</label>" +
      '<label><input id="hideUrl" type="checkbox">' + tr("hide") +
      "</label></div>" +
      "<details " + (l?.iconUrl || l?.emoji ? "open" : "") +
      "><summary>" + tr("custom") + '</summary><div id="glyphs"></div><label>' + tr("image") +
      '<input id="iconUrl" placeholder="' + tr("auto") + '"  value="' +
      esc(l?.iconUrl || "") + '"></label></details>',
    () => {
      const target = destinations.length ? destinations[$("#group").selectedIndex] : null;
      const { emoji } = selectedIcon();
      const search=$("#searchBox").checked;
      const local = isFolder();
      const app=appLinks.parse($("#url").value);
      const keepFile = l?.localFile === true && $("#url").value === address && !$("#asFolder").checked;
      const automaticName = app?.name || (local && !$("#asFolder").checked &&
        documentType($("#url").value.trim()) && $("#name").placeholder.slice(0,100));
      const item = {
        name: automaticName && !$("#name").value.trim() ? automaticName : titleValue(),
        shortcut: linkKeys.read(owner,l),
        searchBox: search || undefined,
        url: search ? searchBookmarks.template($("#url").value) : local ? folderUrl($("#url").value, $("#asFolder").checked, keepFile) : app?.url || urlOf($("#url").value),
        folder: local || undefined,
        localFile: local && keepFile || undefined,
        directory: local && $("#asFolder").checked || undefined,
        fav: $("#fav").checked,
        newWindow: !app && $("#newWindow").checked,
        hideUrl: $("#hideUrl").checked,
        hubId: $("#hubHost") ? $("#hubHost").value || undefined : l?.hubId,
        emoji,
        iconUrl: !local && !app && !emoji && $("#iconUrl").value.trim()
          ? urlOf($("#iconUrl").value)
          : undefined,
      };
      if (g?.vault) return vault.update(g,l,item);
      if (l) {
        if (
          item.name !== displayName(l) || item.url !== l.url || item.fav !== !!l.fav ||
          item.iconUrl !== l.iconUrl || item.emoji !== l.emoji
        ) {
          l.demo = false;
        }
        if (l.demo) item.name = l.name;
        if (!item.emoji && faviconImages.get(l)?.retryAt) {
          faviconImages.delete(l);
          retryIcons.add(l);
        }
        Object.assign(l, item);
        if (target !== g) transfer(g.links, l, target.links);
      } else if (target) {
        target.links.push({ ...item, color: target.color });
      } else {
        const color = owner.groups.length % palette.length;
        const name = $("#firstGroup").value.trim() || tr("links");
        owner.groups.push({name, color, type:"folder", links:[{...item,color}]});
      }
      if (owner === current()) $("#query").value = "";
      if (!item.fav) onlyFav = false;
      commit();
    },
    tr("save"),
    l ? () => removeLink(g, l) : null,
  );
  appLinks.bindHelp($("#appInfo"),$("#appExamples"),$("#url"));
  linkKeys.editor(l);
  const selectedIcon = iconPicker(l, $("#iconUrl"));
  const mode=$("#searchBox"), addressField=$("#url"), initialPlaceholder=addressField.placeholder;
  mode.checked=l?.searchBox===true;
  mode.onchange=showAddressOptions;
  $("#asFolder").checked=l?.directory===true;
  $("#asFolder").onchange=showAddressOptions;
  function showAddressOptions() {
    const local = isFolder();
    $(".folderHint").hidden = !local;
    const value=$("#url").value,hint=$("#appHint");
    const ext=local && (documentType(value.trim()) || (l?.localFile && value===address && "file"));
    $("#asFolderLabel").hidden=!ext;
    if(!ext) $("#asFolder").checked=false;
    const file=ext && !$("#asFolder").checked;
    $(".folderHint").textContent=tr(file && ext==="file"?"dropReveal":file?"documentHelp":"folderHelp");
    const special=appLinks.matches(value);
    mode.closest("label").hidden=local || special;
    if(local || special)mode.checked=false;
    $("#searchTemplateHelp").hidden=!mode.checked;
    $("#hideUrl").closest("label").hidden=mode.checked;
    $("#appInfo").hidden=mode.checked;
    $("#iconUrl").closest("details").hidden=mode.checked;
    addressField.placeholder=mode.checked ? "https://example.org/search?q={query}" : initialPlaceholder;
    $("#iconUrl").closest("label").hidden = local || special;
    $("#newWindow").closest("label").hidden = special || !!file;
    hint.hidden=!special;
    $("#name").required=true;
    $("#name").placeholder="";
    if(file){
      $("#name").required=false;
      hint.hidden=false;
      hint.innerHTML=documentGlyph(ext);
      hint.append(preferenceNode("span",value.trim().replace(/[\\/]+$/, "").split(/[\\/]/).pop()));
      $("#name").placeholder=hint.lastElementChild.textContent;
      return;
    }
    if(!special)return;
    try{
      const app=appLinks.parse(value);
      $("#name").required=false;
      $("#name").placeholder=app.name;
      hint.innerHTML=appLinks.svg(app.key);
      hint.append(preferenceNode("span",app.name+" · "+app.detail));
    }catch{hint.textContent=tr("appInvalid")}
  }
  $("#url").addEventListener("input",showAddressOptions);
  showAddressOptions();
  if (destinations.length) $("#group").selectedIndex = Math.max(0, destinations.indexOf(g));
  $("#fav").checked = l?.fav ?? onlyFav;
  $("#newWindow").checked = l?.newWindow === true;
  $("#hideUrl").checked = l?.hideUrl === true;
  if (g?.vault) {
    dialog.dataset.private = "";
    $("#group").disabled = true;
  } else window.polkaHub?.selectHost(fields, l?.hubId);
}
function download(name, type, content) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
async function exportFiles() {
  if (location.protocol !== "file:") {
    return async path => {
      const url = onlineHints.extension ? chrome.runtime.getURL(path) : new URL(path, location.href);
      const response = await fetch(url);
      if (!response.ok) throw Error(path);
      return response.blob();
    };
  }
  // Local HTML pages cannot fetch sibling files in most browsers.
  if (window.showDirectoryPicker) {
    const folder = await window.showDirectoryPicker({ mode: "read" });
    return async path => {
      const [dir, name] = path.split("/");
      const directory = await folder.getDirectoryHandle(dir);
      return (await directory.getFileHandle(name)).getFile();
    };
  }
  const picker = Object.assign(document.createElement("input"), { type: "file", webkitdirectory: true });
  const files = await new Promise((resolve, reject) => {
    picker.onchange = () => resolve(Array.from(picker.files));
    picker.oncancel = () => reject(new DOMException("", "AbortError"));
    picker.click();
  });
  const index = new Map(files.map(file => [file.webkitRelativePath.split("/").slice(1).join("/"), file]));
  return async path => index.get(path);
}

async function embedAssets(page) {
  const script = page.querySelector("script[src]");
  if (!script) return;
  const read = await exportFiles();
  const image = async path => {
    const file = await read(path);
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  };
  const extension = !!window.polkaLocale;
  const code = await (await read(extension ? "newtab/app.js" : "js/polka.js")).text();
  const css = await (await read("css/style.css")).text();
  if (!code.includes("function render()") || !css.includes(".coverGallery")) throw Error();
  const program = extension ? await window.polkaLocale.portable(code) : code;
  const favicon = await image("icons/32.png");
  const previews = await Promise.all([...artwork.keys()].filter(path=>!knownPackPath(path)).map(async path =>
    [path, await image(path.replace("covers/", "previews/"))]));
  const style = document.createElement("style");
  style.textContent = css.replaceAll("../icons/32.png", favicon);
  page.querySelector('link[rel="stylesheet"]').replaceWith(style);
  page.querySelector('link[rel="icon"]').href = favicon;
  page.querySelectorAll("script[src]").forEach(el => el.remove());
  const inline = document.createElement("script");
  inline.textContent = program.replace("const coverPreviews = {};", () =>
    "const coverPreviews = " + JSON.stringify(Object.fromEntries(previews)) + ";");
  page.querySelector("body").append(inline);
  const policy = page.querySelector("meta[http-equiv]");
  policy.content = policy.content.replace("connect-src 'self' https:", "connect-src https:")
    .replace("script-src 'self';", "script-src 'unsafe-inline';");
}

async function portable() {
  if (guard?.active) return modal(tr("masterTitle"),tr("masterOnly"));
  closeMenus();
  const page = document.documentElement.cloneNode(true);
  page.querySelectorAll("[data-hub]").forEach(el => el.remove());
  try {
    await embedAssets(page);
  } catch (error) {
    if (error.name !== "AbortError") warn(tr("exportFolderError"));
    return;
  }
  page.querySelector("#marketTape")?.remove();
  page.querySelector("#musicRemote")?.remove();
  page.querySelector("#groupActions")?.remove();
  page.querySelector("#exportBookmarks")?.remove();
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
  const settingsDialog = page.querySelector("dialog");
  settingsDialog.querySelectorAll("#prefBack, .prefRail").forEach(node => node.remove());
  settingsDialog.removeAttribute("data-section");
  settingsDialog.removeAttribute("data-panel");
  settingsDialog.classList.remove("preferences");
  page.querySelector("dialog").removeAttribute("open");
  page.querySelector("#snapshot").textContent = JSON.stringify({
    id: crypto.randomUUID(),
    // Standalone HTML must not contain the greeting or location.
    data: davTree.compactState({...state, banner:undefined}),
  }).replaceAll("<", "\\u003c");
  download(
    "polka.html",
    "text/html;charset=utf-8",
    "<!doctype html>\n" + page.outerHTML,
  );
}
function coverSettings(initial) {
  modal(
    tr("coverProfile"),
    tr("panorama", esc(displayName(current()))),
  );
  if (window.polkaLocale) {
    const packs = button(tr("packTitle"),coverPacks.open,"","primary");
    packs.id = "coverPacks";
    fields.append(packs);
  }
  fields.append(button(tr("chooseImage"), () => $("#picture").click()));
  if (["file:", "chrome-extension:", "moz-extension:"].includes(location.protocol)) {
    fields.append(button(tr("coverPath"), chooseCoverPath));
  }
  fields.append(heightControl());
  coverGallery(initial);
  if (activeCover()) {
    fields.append(button(tr("mountains"), () => {
      delete current().randomCover;
      current().cover = null;
      commit();
    }));
  }
  if ((state.cover || state.randomCover) && (current().cover !== undefined || current().randomCover)) {
    const useShared=button(tr("common"), () => {
      delete current().randomCover;
      delete current().cover;
      commit();
    });
    if (state.randomCover) fields.querySelector(".randomCovers").append(useShared);
    else fields.append(useShared);
  }
  if (current().cover && !current().randomCover) {
    fields.append(button(tr("makeCommon"), () => {
      delete state.randomCover;
      state.cover = current().cover;
      delete current().cover;
      commit();
    }));
  }
}
$("#changeCover").onclick = coverSettings;
if (!quickSave && window.polkaLocale) coverPacks.init();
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
        p === current() ? { ...p, cover: picture, randomCover:undefined } : p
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
  if (!dialog.dataset.section) actions.append(button(tr("back"), settings));
}
// First install only. Never bind the source file or replace existing data.
function migration() {
  const title=tr("migStart");
  modal(title, '<p>'+esc(tr("migHelp"))+'</p><input type="file" id="migrationFile" accept=".json,application/json">');
  const input=$("#migrationFile");
  input.onchange=async()=>{
    const file=input.files[0];
    if (!file) return;
    input.disabled=true;
    try {
      const value=JSON.parse(await file.text());
      if (!dialog.open || !input.isConnected) return;
      if (!guard?.isBox(value)) return review(check(value));
      const {salt,iv,data}=value;
      modal(title,'<label>'+esc(tr("masterTitle"))+'<input id="migPassword" type="password" required autocomplete="off"></label>',async()=>{
        if (pass.disabled) return;
        pass.disabled=true;
        try {
          const reading=guard.read(value,"json",pass.value);
          pass.value="";
          const plain=await reading;
          if (dialog.open && pass.isConnected) review(check(plain),{polkaLocked:1,salt,iv,data});
        } catch(e) {
          if (!dialog.open || !pass.isConnected) return;
          $("#error").textContent=e.message;
          pass.disabled=false;
          pass.focus();
        }
      },tr("masterUnlock"));
      dialog.dataset.private="";
      const pass=$("#migPassword");
    } catch {
      if (!dialog.open || !input.isConnected) return;
      $("#error").textContent=tr("badJson");
      input.disabled=false;
      input.value="";
    }
  };
  function review(next,box) {
    const groups=next.profiles.flatMap(p=>p.groups);
    const counts=[next.profiles.length,groups.length,groups.reduce((n,g)=>n+g.links.length,0),groups.filter(g=>g.vault).length];
    const summary=tr("migCounts").replace(/#[0-3]/g,x=>counts[x[1]]);
    modal(title,'<strong id="migReview">'+esc(summary)+'</strong><p>'+esc(tr("migReconnect"))+'</p>'+
      (box?'<p>'+esc(tr("migLocked"))+'</p>':""),async()=>{
      if (submit.disabled) return;
      submit.disabled=true;
      try {
        const bound=await jsonSync.bound() || (dailyCopies.supported && await jsonSync.dailyConfig());
        if (!dialog.open || !submit.isConnected) return;
        if (bound || webDav.active() || !onlineHints.extension || guard?.active || storageInvalid ||
            raw!==null || localStorage.getItem(key)!==null) throw Error(tr("migBusy"));
        // Keep the authenticated envelope intact, including its original salt.
        const text=box ? JSON.stringify(box) : davTree.backup(next);
        localStorage.setItem(key,text);
        noteLocalEdit();
        location.reload();
      } catch(e) {
        if (dialog.open && submit.isConnected) {
          $("#error").textContent=e.message;
          submit.disabled=false;
        }
      }
    },tr("restore"));
    const submit=actions.querySelector(".primary");
    actions.prepend(button(tr("cancel"),()=>dialog.close()));
  }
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
      backupJSON("polka.json",state)),
    button(tr("import"), () => $("#file").click()),
  );
  menu.ontoggle = () => {
    if (menu.open) menu.scrollIntoView({ block: "nearest" });
  };
  return menu;
}
function resetPreferences() {
  applyTextSizes(state);
  if (dialog.classList.contains("preferences")) applyCurrentColors();
  for (const control of dialog.querySelectorAll(".prefRail, #prefBack")) control.remove();
  dialog.removeAttribute("data-section");
  dialog.removeAttribute("data-panel");
  dialog.classList.remove("preferences");
}

dialog.addEventListener("close", () => {
  if (!dialog.open) resetPreferences();
});

function preferenceNode(tag, text = "", className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function settingAction(label, run, glyph) {
  const action = button(label, run);
  if (glyph) action.insertAdjacentHTML("afterbegin", icon(glyph, 17));
  return action;
}

function choiceRow(id, label, choices, read, write) {
  const row = preferenceNode("div", label, "prefChoice");
  const buttons = preferenceNode("div");
  buttons.id = id;
  buttons.setAttribute("aria-label", label);
  buttons.setAttribute("role", "group");
  const sync = () => {
    const selected = String(read());
    for (const child of buttons.children) child.setAttribute("aria-pressed", child.value === selected);
  };
  for (const [value, text, glyph] of choices) {
    const action = settingAction(text, () => {
      try {
        write(value);
        sync();
      } catch (error) {
        $("#error").textContent = error.message;
      }
    }, glyph);
    action.value = value;
    buttons.append(action);
  }
  sync();
  row.append(buttons);
  return row;
}

function profileColors() {
  const owner = current();
  const pane = preferenceNode("div", "", "profileColors");
  const title = preferenceNode("b", tr("profile") + " · " + displayName(owner));
  title.title = title.textContent;
  const header = preferenceNode("div");
  const reset = button(tr("resetColors"), () => {
    restore({});
    persist();
  });
  reset.id = "resetColors";
  header.append(title, reset);
  pane.append(header);
  const controls = new Map();
  for (const [key, id, min, max, initial, unit] of [
    ["hue", "profileHue", -180, 180, 0, "°"],
    ["saturation", "profileSaturation", 0, 200, 100, "%"],
    ["backgroundSaturation", "backgroundSaturation", 0, 400, 100, "%"],
    ["groupTransparency", "groupTransparency", 0, 100, 0, "%"],
    ["panelTransparency", "panelTransparency", 0, 100, 14, "%"],
    ["panelBlur", "panelBlur", 0, 40, 14, " px"],
  ]) {
    const row = preferenceNode("label", tr(id));
    const meter = preferenceNode("output");
    const range = Object.assign(document.createElement("input"), { type: "range", id, min, max });
    range.setAttribute("aria-label", tr(id));
    meter.htmlFor.add(id);
    controls.set(key, { range, meter, initial, unit });
    row.append(meter, range);
    pane.append(row);
  }
  const tint = Object.assign(document.createElement("input"), { type: "checkbox", id: "tintCover" });
  const option = preferenceNode("label");
  option.append(tint, tr("tintCover"));
  const uniform = Object.assign(document.createElement("input"), {
    type: "checkbox", id: "uniformTabs", checked: state.uniformTabs === true,
  });
  const tabOption = preferenceNode("label");
  tabOption.append(uniform, tr("uniformTabs"));
  pane.append(option, tabOption);
  function restore(source) {
    for (const [key, { range, initial }] of controls) {
      // Older profiles used a single saturation value for the entire palette.
      const fallback = key === "backgroundSaturation" ? source.saturation : undefined;
      range.value = source[key] ?? fallback ?? initial;
    }
    tint.checked = !!source.tintCover;
    paint();
  }
  function paint() {
    for (const { range, meter, unit } of controls.values()) {
      meter.value = range.value + unit;
      range.setAttribute("aria-valuetext", meter.value);
    }
    if (owner === current()) applyProfileColor(controls.get("hue").range.valueAsNumber,
      controls.get("saturation").range.valueAsNumber, tint.checked,
      controls.get("backgroundSaturation").range.valueAsNumber,
      controls.get("groupTransparency").range.valueAsNumber,
      controls.get("panelTransparency").range.valueAsNumber,
      controls.get("panelBlur").range.valueAsNumber);
  }
  function persist() {
    if (owner !== current()) return;
    const patch = {};
    for (const [key, { range, initial }] of controls) {
      const fallback = key === "backgroundSaturation" ? (patch.saturation ?? initial) : initial;
      if (range.valueAsNumber !== fallback) patch[key] = range.valueAsNumber;
    }
    if (tint.checked) patch.tintCover = true;
    const { hue, saturation, backgroundSaturation, groupTransparency, panelTransparency, panelBlur, tintCover, ...base } = owner;
    const profiles = state.profiles.slice();
    profiles[state.active] = { ...base, ...patch };
    try {
      saveLocal({ ...state, profiles });
    } catch (error) {
      $("#error").textContent = error.message;
      restore(owner);
      return;
    }
    for (const key of [...controls.keys(), "tintCover"]) delete owner[key];
    Object.assign(owner, patch);
    $("#error").textContent = "";
    jsonSync.changed();
    paint();
  }
  pane.addEventListener("input", paint);
  pane.addEventListener("change", event => {
    if (event.target !== uniform) return persist();
    const next = { ...state };
    if (uniform.checked) next.uniformTabs = true;
    else delete next.uniformTabs;
    try {
      savePreference(next);
      $("#error").textContent = "";
    } catch (err) {
      uniform.checked = state.uniformTabs === true;
      $("#error").textContent = err.message;
    }
  });
  restore(owner);
  return pane;
}

function coverSample() {
  const panel = preferenceNode("div", "", "prefPreview");
  const backdrop = $("#scene canvas");
  const canvas = backdrop.cloneNode(false);
  canvas.removeAttribute("id");
  canvas.hidden = false;
  canvas.getContext("2d").drawImage(backdrop, 0, 0);
  panel.append(canvas);
  const picture = activeCover();
  if (picture) {
    const photo = new Image();
    photo.alt = "";
    photo.addEventListener("error", () => photo.remove());
    photo.src = displayedPicture === picture && !$("#cover").hidden ? $("#cover").src : coverUrl(picture);
    panel.append(photo);
  }
  const time = $("#clock");
  const stamp = [$("#date").textContent, time.hidden ? "" : time.textContent].join(" ").trim();
  panel.append(preferenceNode("span", stamp), preferenceNode("b", $("h1").textContent),
    settingAction(tr("cover"), coverSettings, "photo"));
  return panel;
}

function savePreference(next, disableSolar = false) {
  if (disableSolar) next.banner = bannerSettings({ ...next.banner, enabled:false });
  saveLocal(next);
  state = next;
  jsonSync.changed();
  render();
}

function textSizes() {
  const pane = preferenceNode("div", "", "textSizes");
  pane.append(preferenceNode("b", tr("textSize")));
  for (const key of ["profileSize", "groupSize", "bookmarkSize"]) {
    const label = preferenceNode("label");
    const title = preferenceNode("span", tr(key));
    const output = preferenceNode("output");
    const input = Object.assign(document.createElement("input"), {
      type: "range", id: key, min: 80, max: 150, step: 5, value: state[key] ?? 100,
    });
    input.setAttribute("aria-label", tr(key));
    output.htmlFor.add(key);
    function preview() {
      output.value = input.value + "%";
      title.style.fontSize = output.value;
      input.setAttribute("aria-valuetext", output.value);
      applyTextSizes({ ...state, [key]: input.valueAsNumber });
    }
    input.oninput = preview;
    input.onchange = () => {
      const next = { ...state, [key]: input.valueAsNumber };
      if (next[key] === 100) delete next[key];
      try {
        savePreference(next);
        $("#error").textContent = "";
      } catch (error) {
        $("#error").textContent = error.message;
        input.value = state[key] ?? 100;
      }
      preview();
    };
    label.append(title, output, input);
    pane.append(label);
    preview();
  }
  return pane;
}

function prefAppearance() {
  const themes = [];
  for (const item of document.querySelectorAll("#themeMenu button")) {
    const { theme, icon } = item.dataset;
    themes.push([theme, theme === "auto" ? tr("prefSystem") : item.textContent,
      theme === "solar" ? "prefSun" : icon]);
  }
  function chooseTheme(theme) {
    const previous = themeMode();
    if (theme === "solar") return banner.open(true);
    if (theme === previous) return;
    const { night, ...settings } = state;
    if (theme !== "auto") settings.night = theme === "dark";
    savePreference({ ...settings, theme }, previous === "solar");
  }
  const clock = $("#clock");
  const schedule = button(tr("banner"), () => banner.open());
  schedule.id = "prefBanner";
  schedule.append(preferenceNode("span", clock.hidden ? tr("prefNoClock") : clock.textContent));
  schedule.insertAdjacentHTML("beforeend", icon("down", 17));
  const locale = languageSelector();
  locale.firstChild.nodeValue = tr("language");
  fields.append(coverSample(), profileColors(), textSizes(),
    choiceRow("themeMode", tr("appearance"), themes, themeMode, chooseTheme),
    choiceRow("columns", tr("groupColumns"), [1,2,3,4,5,6].map(n => [n, String(n)]),
      () => state.columns || 3, columns => savePreference({ ...state, columns })),
    schedule, locale);
}

function searchPreferences() {
  const engine = $("#engine");
  const picker = engine.cloneNode(true);
  picker.id = "prefEngine";
  picker.value = engine.value;
  const label = preferenceNode("label", tr("engine"));
  label.append(picker);
  const hints = preferenceNode("div");
  hints.id = "prefHints";
  const refresh = () => hints.replaceChildren(onlineHints.settingsControl());
  picker.addEventListener("change", () => {
    try {
      onlineHints.cancel();
      if (engine.querySelector('[value="browser"]')) {
        engine.value = picker.value;
        render();
      } else savePreference({ ...state, engine: picker.value });
      refresh();
    } catch (error) {
      picker.value = engine.value;
      $("#error").textContent = error.message;
    }
  });
  refresh();
  const focus=preferenceNode("div","","hintSettings");
  const toggle=Object.assign(document.createElement("input"),{type:"checkbox",id:"focusBlank",checked:state.focusBlank===true});
  const caption=preferenceNode("label",tr("focusBlank"));
  caption.prepend(toggle);
  focus.append(caption,preferenceNode("p",tr("focusBlankHelp")));
  toggle.onchange=()=>commit({...state,focusBlank:toggle.checked});
  fields.append(label, focus, shortcutSetting(), hints, linkPreviews.settingsControl());
}

async function refreshBrowserKey(){
  const key=fields.querySelector(".browserKey kbd");
  if (!key) return;
  try {
    const commands=await chrome.commands.getAll();
    const command=commands.find(c=>c.name==="open-search");
    key.textContent=command?.shortcut || tr("browserKeyNone");
    key.parentElement?.querySelector("p")?.replaceChildren(tr("browserKeyGuide",command?.description || tr("browserKey")));
  } catch { key.textContent="–"; }
}
window.addEventListener("focus",()=>{
  if (dialog.open && dialog.dataset.section==="shortcuts") refreshBrowserKey();
});

function shortcutPreferences(){
  const list=preferenceNode("div","","shortcutList");
  const collapsed=new Set();
  const toolbar=preferenceNode("div","","shortcutTools");
  const label=preferenceNode("label",tr("keyShowAll"));
  const all=Object.assign(document.createElement("input"),{type:"checkbox",id:"keyShowAll"});
  label.prepend(all);
  all.onchange=draw;
  const toggleAll=button("",()=>{
    const fold=state.profiles.some(p=>!collapsed.has(p));
    for(const profile of state.profiles){
      if(fold)collapsed.add(profile);
      else collapsed.delete(profile);
    }
    draw();
  });
  function syncToolbar(){
    toggleAll.textContent=toggleAll.title=tr(state.profiles.every(p=>collapsed.has(p))?"keyExpand":"keyCollapse");
  }
  toolbar.append(label,toggleAll);
  if (location.protocol==="chrome-extension:" && globalThis.chrome?.commands?.getAll) {
    const box=preferenceNode("div","","browserKey");
    const title=preferenceNode("strong",tr("browserKey"));
    const key=preferenceNode("kbd","…");
    title.title=chrome.runtime.id;
    const url="chrome://extensions/shortcuts";
    const edit=button(tr("browserKeyEdit"),async()=>{
      try { await chrome.tabs.create({url}); }
      catch { edit.textContent=url; }
    });
    edit.title=url;
    box.append(title,key,edit,preferenceNode("p",tr("browserKeyGuide",tr("browserKey"))));
    fields.append(box);
    refreshBrowserKey();
  }
  fields.append(toolbar,list);
  function disclosure(item,body,cls){
    const toggle=button(displayName(item),()=>{
      if(collapsed.has(item))collapsed.delete(item);
      else collapsed.add(item);
      sync();
      syncToolbar();
    },"",cls);
    toggle.insertAdjacentHTML("afterbegin",icon("down",16));
    function sync(){
      body.hidden=collapsed.has(item);
      toggle.setAttribute("aria-expanded",String(!body.hidden));
    }
    sync();
    return toggle;
  }
  let editing;
  function closeEditor(){
    editing?.remove();
    editing=null;
    all.disabled=toggleAll.disabled=false;
    for(const toggle of list.querySelectorAll("[aria-expanded]:disabled"))toggle.disabled=false;
    actions.replaceChildren();
    $("#error").textContent="";
    $("form").onsubmit=e=>e.preventDefault();
  }
  function edit(row,profile,group,item,remove){
    closeEditor();
    const panel=preferenceNode("div","","shortcutEditor");
    editing=panel;
    row.after(panel);
    all.disabled=toggleAll.disabled=true;
    for(const toggle of list.querySelectorAll("[aria-expanded]")){
      if(toggle.parentElement.nextElementSibling?.contains(panel) || toggle.nextElementSibling?.contains(panel))toggle.disabled=true;
    }
    if(remove){
      panel.textContent=tr("keyRemoveConfirm",linkKeys.display(item.shortcut));
    }else{
      panel.innerHTML=shortcutField();
      linkKeys.editor(item);
    }
    const cancel=button(tr("cancel"),()=>{
      closeEditor();
      row.querySelector(".keyChange").focus();
    });
    const apply=button(tr(remove?"keyClear":"save"),null,"","primary");
    apply.type="submit";
    actions.append(cancel,apply);
    function done(){
      if(!panel.isConnected || !dialog.open)return;
      const scroll=fields.scrollTop;
      closeEditor();
      draw();
      fields.scrollTop=scroll;
    }
    $("form").onsubmit=async e=>{
      e.preventDefault();
      if(apply.disabled)return;
      const previous=item.shortcut;
      try{
        const shortcut=remove ? undefined : linkKeys.read(group ? profile : null,item);
        if(previous===shortcut)return done();
        if(group?.vault)return vault.update(group,item,{shortcut},done);
        apply.disabled=cancel.disabled=true;
        item.shortcut=shortcut;
        try{await saveLocal(state);}
        catch(err){item.shortcut=previous;throw err;}
        jsonSync.changed();
        render();
        done();
      }catch(err){
        if(panel.isConnected)$("#error").textContent=err.message;
      }finally{
        apply.disabled=cancel.disabled=false;
      }
    };
    panel.scrollIntoView({block:"nearest"});
    (remove ? cancel : $("#linkKey")).focus({preventScroll:true});
  }
  function entry(section,profile,group,item,body){
    const row=preferenceNode("div","",group?"shortcutRow":"shortcutRow shortcutProfile");
    const name=displayName(item);
    const caption=group ? preferenceNode("div") : disclosure(profile,body,"keyProfileToggle");
    if(group){
      caption.append(preferenceNode("span",name));
      if(!all.checked)caption.append(preferenceNode("small",displayName(group)));
    }
    const assigned=linkKeys.valid(item.shortcut);
    const change=button(assigned ? linkKeys.display(item.shortcut) : tr("keyAssign"),
      ()=>edit(row,profile,group,item,false),"","keyChange");
    change.title=tr("edit")+" · "+name;
    change.setAttribute("aria-label",change.title+" · "+change.textContent);
    row.append(caption,change);
    if(assigned)row.append(button(tr("keyClear")+" · "+name,()=>edit(row,profile,group,item,true),"trash","keyRemove"));
    section.append(row);
  }
  function draw(){
    list.replaceChildren();
    for(const profile of state.profiles){
      const section=preferenceNode("section");
      section.setAttribute("aria-label",displayName(profile));
      const body=preferenceNode("div","","keyBody");
      entry(section,profile,null,profile,body);
      section.append(body);
      for(const group of profile.groups){
        if(group.plugin || group.vault?.portfolio)continue;
        if(group.vault && !vault.open(group)){
          const locked=preferenceNode("div",displayName(group)+" · "+tr("keyLocked"),"shortcutNote");
          locked.insertAdjacentHTML("afterbegin",icon("lock",15));
          body.append(locked);
          continue;
        }
        const links=group.vault ? vault.openLinks(group) : group.links;
        if(!links.length)continue;
        let container=body;
        if(all.checked){
          container=preferenceNode("div","","keyGroupLinks");
          body.append(disclosure(group,container,"keyGroupToggle"),container);
        }
        for(const link of links){
          if(!all.checked && !linkKeys.valid(link.shortcut))continue;
          if(group.vault)dialog.dataset.private="";
          entry(container,profile,group,link);
        }
      }
      if(!body.childElementCount)body.append(preferenceNode("div",tr(all.checked?"keyNoLinks":"keyEmpty"),"shortcutNote"));
      list.append(section);
    }
    syncToolbar();
  }
  draw();
}
function settings(start = "appearance", guideStep) {
  resetPreferences();
  modal(tr("settings"), "");
  const nav = preferenceNode("div");
  const sidebar = preferenceNode("aside", "", "prefRail");
  const title = preferenceNode("div", tr("settings"));
  title.prepend($("main header strong svg").cloneNode(true));
  sidebar.append(title, nav, preferenceNode("small", "Polka · v" + polkaVersion));
  dialog.classList.add("preferences");
  dialog.querySelector("form").prepend(sidebar);
  const actions = new Map();
  const submitDefault = $("form").onsubmit;
  function page(id, key, glyph, draw, customTab) {
    const tab = customTab || settingAction(tr(key), null, glyph);
    tab.onclick = () => {
      if(dialog.dataset.section==="shortcuts")vault.clearDialog();
      // Tear down the previous pane's form before installing its replacement.
      $("form").onsubmit = submitDefault;
      $("#actions").replaceChildren();
      $("#prefBack")?.remove();
      dialog.removeAttribute("data-panel");
      nav.querySelector("[aria-current]")?.removeAttribute("aria-current");
      tab.setAttribute("aria-current", "page");
      dialog.dataset.section = id;
      $("h2").textContent = customTab ? tab.textContent : tr(key);
      $("#error").replaceChildren();
      fields.replaceChildren();
      draw();
      fields.scrollTop = 0;
      updates.notice();
      if (nav.scrollWidth > nav.clientWidth) tab.scrollIntoView({ inline: "nearest", block: "nearest" });
    };
    if (!customTab) tab.id = "pref-" + id;
    actions.set(id, tab);
    nav.append(tab);
  }
  page("appearance", "prefLook", "prefPaint", prefAppearance);
  page("search", "prefSearch", "search", searchPreferences);
  page("shortcuts","prefKeys","prefKeys",shortcutPreferences);
  if (musicRemote.enabled) page("music", "music", "prefMusic", () => musicRemote.setting());
  page("data", "prefData", "prefDisk", () => {
    fields.append(preferenceNode("p", tr("about")), jsonMenu(),
      button(tr("bookmarks"), startBookmarkImport));
    if (!guard?.active) {
      if (onlineHints.extension) fields.append(button(tr("browserExport"), startBookmarkExport));
      fields.append(button(tr("download"), portable));
    }
    if (guard && chrome.storage?.session) fields.append(settingAction(tr("masterTitle"),passwordSettings,"lock"));
    if (dailyCopies.supported) fields.append(button(tr("dailyTitle"), dailyCopies.settings));
    if (webDav.enabled) fields.append(settingAction("WebDAV · Nextcloud", webDav.showSettings, "cloud"));
  });
  page("permissions","permTitle","lock",()=>permissionsPanel(guideStep));
  const hubTab = window.polkaHub?.settingsButton();
  if (hubTab) page("hub", null, null, hubTab.onclick, hubTab);
  page("updates", "prefUpdates", "prefUpdate", () => {
    const notes = updates.settingsPanel();
    notes.classList.add("prefUpdates");
    fields.append(notes);
  });
  page("help", "prefHelp", "prefHelp", newTabGuide);
  for (const [label, glyph, url] of [
    ["GitHub", "branch", "https://github.com/The-User-Of-The-Universe/polka"],
    [tr("supportLink"), "coffee", "https://ko-fi.com/tuotu"],
  ]) {
    const link = preferenceNode("a", label, "prefExternal");
    link.href = link.title = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.insertAdjacentHTML("afterbegin", icon(glyph, 17));
    nav.append(link);
  }
  const selected = actions.get(start) ?? nav.firstElementChild;
  selected.click();
  selected.focus({ preventScroll: true });
}
$("#file").onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  try {
    const data = check(await readBackup(await f.text(),true));
    confirmChange(
      tr("replace"),
      tr("replaceHint", data.profiles.length),
      () => {
        resetView();
        commit(data, true);
      },
      tr("restore"),
    );
  } catch (err) {
    $("#error").textContent = err.message===tr("masterFirst") ? err.message : tr("readFail");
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
function startBookmarkExport() {
  location.assign(chrome.runtime.getURL("newtab/import.html?export"));
}
if (onlineHints.extension && !quickSave && !guard?.active) {
  const exportButton = settingAction(tr("browserExport"), startBookmarkExport, "exportArrow");
  exportButton.dataset.text = "browserExport";
  exportButton.id = "exportBookmarks";
  $("#importBookmarks").after(exportButton);
}
const finance=$("#finance"),financeMenu=$("#financeMenu");
function hideFinance(){
  finance.setAttribute("aria-expanded","false");
  financeMenu.hidden=true;
  $("#create").inert=false;
}
function showFinance(focus){
  financeMenu.hidden=false;
  finance.setAttribute("aria-expanded","true");
  const menu=$("#create"),box=menu.getBoundingClientRect();
  const compact=box.left<financeMenu.offsetWidth+12;
  financeMenu.classList.toggle("compact",compact);
  $("#financeBack").hidden=!compact;
  const top=finance.getBoundingClientRect().top-box.top-6;
  financeMenu.style.right=compact?"0":menu.offsetWidth+"px";
  financeMenu.style.top=menu.offsetTop+(compact?0:Math.max(0,Math.min(top,innerHeight-box.top-financeMenu.offsetHeight-8)))+"px";
  menu.inert=compact;
  if(focus||compact)$("#newTicker").focus({preventScroll:true});
}
finance.onclick=()=>showFinance(true);
finance.onpointerenter=e=>{
  if(e.pointerType==="mouse" && $("#create").getBoundingClientRect().left>320)showFinance(false);
};
$("#create").addEventListener("pointerover",e=>{
  if(e.target.closest("button") && !finance.contains(e.target))hideFinance();
});
$("#financeBack").onclick=()=>{hideFinance();finance.focus()};
finance.onkeydown=e=>{
  if(e.key==="ArrowLeft"){e.preventDefault();showFinance(true)}
};
window.addEventListener("resize",()=>{if(!financeMenu.hidden)showFinance(false)});
$("#newTicker").onclick=()=>marketTape.editor();
$("#newAgenda").hidden=!onlineHints.extension;
$("#newAgenda").onclick=()=>agenda.editor();
$("#newPortfolio").onclick=()=>portfolio.editor();
$("#newHeat").onclick=()=>marketTape.editor(null,true,true);
$("#newCharts").onclick=()=>marketTape.editor(null,true);
$("#newtile").onclick = () => dashboard.editor();
$("#newclip").hidden=!onlineHints.extension;
$("#newclip").onclick=()=>dashboard.editor(undefined,true);
$("#newplugin").onclick = () => plugins.editor();
$("#close").onclick = () => dialog.close();
$("#settings").onclick = () => settings();
function setTheme(mode) {
  closeMenus();
  if (mode === themeMode()) return;
  if (mode === "solar") return banner.open(true);
  if (themeMode() === "solar") state.banner = bannerSettings({ ...state.banner, enabled:false });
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
    document.addEventListener("click",event=>{
      if (state.focusBlank!==true || event.defaultPrevented || event.button!==0 ||
          event.altKey || event.shiftKey || event.ctrlKey || event.metaKey ||
          !event.target.matches("body,main,main>header,#hero,#hero h1,#groups") ||
          document.querySelector("dialog[open]") || !window.getSelection()?.isCollapsed) return;
      $("#query").focus();
    });
    const focusSearch = () => {
      if (!dialog.open && document.activeElement === document.body) {
        $("#query").focus({ preventScroll: true });
      }
    };
    const syncFocus=()=>document.documentElement.classList.toggle("browserUnfocused",!document.hasFocus());
    window.addEventListener("focus",syncFocus);
    window.addEventListener("blur",syncFocus);
    syncFocus();
    focusSearch();
    if (!document.hasFocus()) {
      window.addEventListener("focus", focusSearch, { once: true });
    }
  }
  if (onlineHints.extension) {
    // A toolbar save updates open dashboards without replacing an edit in progress.
    window.addEventListener("storage", async (event) => {
      if (event.key !== key || !event.newValue || storageInvalid ||
          event.oldValue !== raw || dialog.open || drag) return;
      try {
        const data=check(await readBackup(event.newValue));
        if (event.oldValue!==raw || event.newValue!==localStorage.getItem(key) || dialog.open || drag) return;
        state=data;
        raw = event.newValue;
        render();
      } catch {
        warn(tr("reload"));
      }
    });
  }
}
if (onlineHints.extension && location.pathname === "/newtab/import.html") {
  if (location.search === "?export") bookmarkExport();
  else bookmarkImport();
  dialog.addEventListener("close", () => {
    history.replaceState(null, "", "index.html");
  }, { once: true });
}

if (onlineHints.extension && location.pathname === "/newtab/permissions.html") {
  const params=new URLSearchParams(location.search);
  const feature=params.get("feature");
  if(feature==="clip") webClip.permission(params);
  else if(feature==="explorer") {
    settings("permissions");
    $('#permissionGroups [value="files"]').click();
    $("#useExplorer")?.focus();
    if (params.get("retry")==="1" && $("#useExplorer") && !$("#useExplorer").checked)
      chrome.permissions.contains({permissions:["nativeMessaging"]}).then(ok=>{if(ok) $("#useExplorer")?.click()});
  } else if(feature==="permissions") settings("permissions");
  else if(feature==="dav" && webDav.enabled) webDav.settings();
  else if(feature==="music") musicRemote.setting(params);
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
