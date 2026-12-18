// Suggest local matches only. No query is sent until the user submits.
const suggest = (() => {
  const field = $("#query"), list = $("#suggestions");
  let selected = -1;
  const close = () => {
    selected = -1;
    field.removeAttribute("aria-activedescendant");
    field.setAttribute("aria-expanded", "false");
    list.hidden = true;
    list.replaceChildren();
  };
  function open() {
    close();
    const q = field.value.trim();
    if (!q || document.activeElement !== field) return;
    const add = (title, detail, glyph, target) => {
      const item = document.createElement("div");
      item.id = "match-" + list.childElementCount;
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", "false");
      item.innerHTML = icon(glyph, 17);
      const caption = document.createElement("span");
      caption.textContent = title;
      item.append(caption);
      const extra = document.createElement("small");
      extra.textContent = detail;
      item.append(extra);
      item.onpointermove = () => {
        if (selected >= 0) {
          list.children[selected].setAttribute("aria-selected", "false");
          field.removeAttribute("aria-activedescendant");
          selected = -1;
        }
      };
      item.onmousedown = (e) => e.preventDefault();
      item.onclick = () => {
        close();
        if (target) target.click();
        else searchWeb();
      };
      list.append(item);
    };
    for (const link of document.querySelectorAll("#groups .row > a")) {
      if (list.childElementCount >= 5) break;
      const name = link.querySelector("b")?.firstChild?.textContent;
      if (name) {
        add(name, link.querySelector("em")?.textContent || "", "globe", link);
      }
    }
    add(q, $("#engine").selectedOptions[0].textContent, "search");
    list.hidden = false;
    field.setAttribute("aria-expanded", "true");
  }
  field.addEventListener("focus", open);
  field.addEventListener("click", open);
  field.addEventListener("blur", close);
  field.addEventListener("keydown", (e) => {
    if (e.isComposing) return;
    if (e.key === "Escape" && !list.hidden) {
      e.preventDefault();
      close();
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (selected >= 0) list.children[selected].click();
      else searchWeb();
      return;
    }
    if (!["ArrowDown", "ArrowUp"].includes(e.key)) return;
    if (list.hidden) open();
    if (list.hidden) return;
    e.preventDefault();
    const n = list.childElementCount;
    const next = e.key === "ArrowDown"
      ? selected + 1
      : selected < 0
      ? n - 1
      : selected - 1;
    selected = (next + n) % n;
    for (const item of list.children) {
      item.setAttribute("aria-selected", "false");
    }
    const item = list.children[selected];
    field.setAttribute("aria-activedescendant", item.id);
    item.setAttribute("aria-selected", "true");
    item.scrollIntoView({ block: "nearest" });
  });
  return { open, close };
})();
