// Extension action only. The dashboard and the popup share the same state and JSON binding.
async function openQuickSave() {
  dialog.show();
  $("#close").onclick = () => window.close();
  const tabRequest = chrome.tabs.query({ active: true, currentWindow: true })
    .catch(() => []);
  await jsonSync.ready();
  await window.polkaLocale?.load(state.language);
  setLanguage(state.language);
  const [tab] = await tabRequest;
  let url;
  try {
    if (!/^https?:\/\//i.test(tab?.url || "")) throw Error();
    url = urlOf(tab.url);
  } catch {
    modal(tr("savePage"), tr("pageUnavailable"));
    return;
  }
  if (storageInvalid) {
    modal(tr("savePage"), tr("unread"));
    return;
  }
  const host = new URL(url).hostname;
  modal(
    tr("savePage"),
    '<div class="pageAddress"></div>' + nameField(undefined, "nameStatus") +
      "<label>" + tr("profile") +
      '<select id="quickProfile"></select></label>' +
      "<label>" + tr("group") + '<select id="quickGroup"></select></label>' +
      '<label id="groupLabel">' + tr("newGroup") +
      '<input id="groupName" maxlength="100" required></label>' +
      '<div class="linkOptions"><label><input id="fav" type="checkbox">' +
      tr("fav") + "</label></div>",
    save,
  );
  const profile = $("#quickProfile"), group = $("#quickGroup");
  const newName = $("#groupName"), submit = $("#actions .primary");
  $(".pageAddress").textContent = $(".pageAddress").title = url;
  $("#name").value = (tab.title?.trim() || host).slice(0, 100);
  state.profiles.forEach((p, i) => profile.add(new Option(displayName(p), i)));
  profile.selectedIndex = state.active;
  function fillGroups() {
    group.replaceChildren();
    state.profiles[profile.selectedIndex].groups.forEach((g, i) => {
      if (!g.plugin && !g.vault) group.add(new Option(displayName(g), i));
    });
    group.parentElement.hidden = !group.options.length;
    group.add(new Option("+ " + tr("newGroup"), ""));
    newName.value = "";
    update();
  }
  function update() {
    const creating = group.value === "";
    $("#groupLabel").hidden = newName.disabled = !creating;
    const target = state.profiles[profile.selectedIndex].groups[group.value];
    const duplicate = target?.links.some((link) => link.url === url);
    submit.disabled = !!duplicate;
    $("#error").textContent = duplicate ? tr("alreadyThere") : "";
  }
  profile.onchange = fillGroups;
  group.onchange = update;
  fillGroups();
  $("#name").select();

  async function save() {
    if (submit.disabled) return;
    try {
      const name = titleValue();
      const p = state.profiles[profile.selectedIndex];
      const groups = [...p.groups];
      let index = Number(group.value);
      if (group.value === "") {
        const title = newName.value.trim();
        if (!title) throw Error(tr("needName"));
        const existing = groups.findIndex((g) =>
          !g.plugin && displayName(g) === title
        );
        if (existing >= 0) {
          group.value = String(existing);
          update();
          if (submit.disabled) return;
          index = existing;
        } else {
          index = groups.length;
          groups.push({
            name: title,
            type: "folder",
            color: index % palette.length,
            links: [],
          });
        }
      }
      const target = groups[index];
      const link = { name, url, color: target.color, fav: $("#fav").checked };
      groups[index] = { ...target, links: [...target.links, link] };
      const next = {
        ...state,
        profiles: state.profiles.map((item) =>
          item === p ? { ...p, groups } : item
        ),
      };
      await saveLocal(next);
      state = next;
      submit.disabled = true;
      modal(tr("pageSaved"), "");
      fields.textContent = displayName(p) + " / " + displayName(target);
      if (webDav.active()) await webDav.run(true);
      const issue = await jsonSync.flush();
      await dailyCopies.flush();
      if (issue) $("#error").textContent = issue;
      else setTimeout(() => window.close(), 900);
    } catch (err) {
      $("#error").textContent = err.message;
    }
  }
}
openQuickSave();
