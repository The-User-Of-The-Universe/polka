// Keep last-opened dates in the import dialog only.
function bookmarkReview() {
  const panel = document.createElement("section");
  panel.id = "bookmarkReview";
  panel.innerHTML = '<div class="reviewControls"><label>' + tr("bookmarkSort") +
    '<select id="reviewSort"></select></label><label>' + tr("bookmarkPick") +
    '<select id="reviewPick"></select></label></div>' +
    '<div id="reviewRows"></div>';
  fields.append(panel);
  const list = $("#reviewRows"),
    sort = $("#reviewSort"),
    pick = $("#reviewPick");
  const submit = actions.querySelector("button.primary");
  const dateFormat = new Intl.DateTimeFormat(language);
  const day = 86400000;
  let entries = [];
  function updateCount() {
    const n = entries.reduce(
      (count, entry) => count + Number(entry.selected),
      0,
    );
    pick.options[0].text = tr("chosenCount", n, entries.length);
    submit.disabled = !n;
  }
  function draw() {
    const sorted = entries.slice();
    if (sort.value === "dialPopular") {
      sorted.sort((a, b) => (b.visits ?? -1) - (a.visits ?? -1));
    } else if (sort.value !== "folderOrder") {
      const sign = sort.value === "oldFirst" ? 1 : -1;
      sorted.sort(({ opened: x }, { opened: y }) => {
        if (x == null || y == null) {
          return Number(x == null) - Number(y == null);
        }
        return sign * (x - y);
      });
    }
    const fragment = document.createDocumentFragment();
    for (const item of sorted) {
      const row = document.createElement("label");
      const box = document.createElement("input");
      box.type = "checkbox";
      box.checked = item.selected;
      box.onchange = () => {
        item.selected = box.checked;
        updateCount();
      };
      const info = document.createElement("span");
      const title = document.createElement("b");
      title.textContent = item.link.name;
      const path = document.createElement("small");
      path.textContent = item.link.sourcePath + " · " + item.link.url;
      info.append(title, path);
      const date = document.createElement("small");
      date.className = "reviewStats";
      date.textContent = item.visits != null
        ? tr("dialVisits", item.visits)
        : item.opened
        ? tr("lastBookmark") + " · " + dateFormat.format(item.opened)
        : tr("unknownDate");
      row.append(box, info, date);
      fragment.append(row);
    }
    list.replaceChildren(fragment);
    list.scrollTop = 0;
    updateCount();
  }
  sort.onchange = draw;
  pick.onchange = () => {
    if (!pick.value) return;
    const now = Date.now();
    for (const item of entries) {
      if (pick.value === "all") item.selected = true;
      else if (pick.value === "none") item.selected = false;
      else if (pick.value === "unknown") item.selected = !item.opened;
      else {
        item.selected = !!item.opened &&
          item.opened >= now - Number(pick.value) * day;
      }
    }
    pick.value = "";
    draw();
  };

  function reset(items) {
    entries = items;
    panel.hidden = !items.length;
    sort.replaceChildren();
    const hasVisits = items.some(item => item.visits != null);
    const hasDates = items.some(item => item.opened);
    const choices = ["folderOrder"];
    if (hasVisits) choices.push("dialPopular");
    if (hasDates) choices.push("recentFirst", "oldFirst");
    for (const name of choices) {
      sort.add(new Option(tr(name), name));
    }
    pick.replaceChildren(
      new Option(tr("chosenCount", items.length, items.length), ""),
      new Option(tr("selectAllLinks"), "all"),
      new Option(tr("selectNone"), "none"),
    );
    sort.disabled = choices.length === 1;
    if (hasDates) {
      if (items.some((item) => !item.opened)) {
        pick.add(new Option(tr("unknownDate"), "unknown"));
      }
      for (const days of [30, 90, 180, 365]) {
        pick.add(new Option(tr("selectRecent", days), String(days)));
      }
    }
    draw();
  }
  return {
    reset,
    selected: () =>
      entries.filter((item) => item.selected),
  };
}
