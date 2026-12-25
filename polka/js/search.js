const onlineHints = (() => {
  const sources = {
    google: [
      "https://suggestqueries.google.com/complete/search?client=firefox&oe=utf-8",
      "q",
    ],
    bing: ["https://api.bing.com/osjson.aspx", "query"],
    yandex: ["https://suggest.yandex.ru/suggest-ff.cgi", "part"],
  };
  const extension = location.protocol === "chrome-extension:" &&
    !!globalThis.chrome?.permissions;
  const hosted = !!document.querySelector('meta[name="polka-hosted"]');
  const preference = (engine) => key + ".suggest." + engine;
  const permission = (engine) => ({
    origins: [new URL(sources[engine][0]).origin + "/*"],
  });
  function enabled(engine) {
    try {
      return localStorage.getItem(preference(engine)) === "1";
    } catch {
      return false;
    }
  }
  function settingsControl() {
    const engine = $("#engine").value;
    const name = $("#engine").selectedOptions[0].textContent;
    const box = document.createElement("div");
    box.className = "hintSettings";
    const note = document.createElement("p");
    if (!extension && !(hosted && window.polkaHub?.signedIn())) {
      const guide = button(
        tr("onlineHints", name),
        hosted ? () => window.polkaHub.settings() : newTabGuide,
      );
      note.textContent = tr(hosted ? "loginHints" : "installHints");
      box.append(guide, note);
      return box;
    }
    const input = document.createElement("input");
    input.type = "checkbox";
    input.id = "onlineHints";
    input.checked = enabled(engine);
    const label = document.createElement("label");
    label.append(input, tr("onlineHints", name));
    note.id = "hintNotice";
    note.textContent = tr(hosted ? "hostHintNotice" : "hintNotice", name);
    input.setAttribute("aria-describedby", note.id);
    if (input.checked && extension) {
      input.disabled = true;
      chrome.permissions.contains(permission(engine)).then((ok) => {
        input.checked = ok;
      }).catch((err) => {
        input.checked = false;
        grantError(note, err);
      }).finally(() => {
        input.disabled = false;
        input.dispatchEvent(new Event("accessDone"));
      });
    }
    input.onchange = async () => {
      input.disabled = true;
      try {
        if (input.checked && extension) {
          if (location.pathname === "/newtab/permissions.html") {
            if (!await chrome.permissions.request(permission(engine))) {
              throw Error();
            }
          } else if (!await chrome.permissions.contains(permission(engine))) {
            input.checked = false;
            return permissionPage("hints", { engine });
          }
        }
        note.textContent = tr(hosted ? "hostHintNotice" : "hintNotice", name);
        if (input.checked) localStorage.setItem(preference(engine), "1");
        else {
          localStorage.removeItem(preference(engine));
          if (extension) await chrome.permissions.remove(permission(engine));
        }
      } catch (err) {
        input.checked = false;
        if (extension && err.name !== "QuotaExceededError") {
          grantError(note, err);
        } else note.textContent = tr("hintUnavailable");
      } finally {
        input.disabled = false;
        input.dispatchEvent(new Event("accessDone"));
      }
    };
    box.append(label, note);
    return box;
  }
  let pending;
  function cancel() {
    if (!pending) return;
    clearTimeout(pending.timer);
    pending.controller.abort();
    pending = null;
  }
  function request(text, receive) {
    const engine = $("#engine").value;
    if (
      !enabled(engine) ||
      (!extension && !(hosted && window.polkaHub?.signedIn())) ||
      !navigator.onLine || text.length < 2 || text.length > 160 ||
      /^(?:\w+:\/\/|www\.)/i.test(text)
    ) return;
    const controller = new AbortController();
    const { signal } = controller;
    const timer = setTimeout(async () => {
      const timeout = setTimeout(() => controller.abort(), 3000);
      try {
        let url, options;
        if (extension) {
          if (!await chrome.permissions.contains(permission(engine))) return;
          const [base, param] = sources[engine];
          url = new URL(base);
          url.searchParams.set(param, text);
          options = { credentials: "omit" };
        } else {
          url = "/api/v1/suggest";
          options = {
            method: "POST",
            headers: { "X-Polka": "1", "Content-Type": "application/json" },
            body: JSON.stringify({ engine, text }),
            credentials: "same-origin",
          };
        }
        const response = await fetch(url, {
          ...options,
          signal,
          cache: "no-store",
          redirect: "error",
          referrerPolicy: "no-referrer",
        });
        if (!response.ok) return;
        const body = await response.json();
        const values = extension ? body?.[1] : body;
        if (signal.aborted || !enabled(engine) || !Array.isArray(values)) {
          return;
        }
        const seen = new Set([text.toLowerCase()]);
        for (const value of values.slice(0, 20)) {
          if (typeof value !== "string") continue;
          const s = value.trim();
          if (!s || s.length > 200 || seen.has(s.toLowerCase())) continue;
          seen.add(s.toLowerCase());
          receive(s);
          if (seen.size >= 6) break;
        }
      } catch {
        /* Local matches remain usable when offline. */
      } finally {
        clearTimeout(timeout);
      }
    }, 300);
    pending = { timer, controller };
  }
  return { request, cancel, settingsControl, extension, sources, permission };
})();
function shortcutSetting() {
  const box = document.createElement("div");
  box.className = "hintSettings";
  box.innerHTML = '<label><input type="checkbox" id="ctrlOpen">' +
    tr("ctrlOpen") + "</label><p></p>";
  const input = box.querySelector("input");
  input.checked = state.ctrlOpen === true;
  function describe() {
    box.querySelector("p").textContent = tr(
      input.checked ? "ctrlHint" : "searchHint",
    );
  }
  describe();
  input.onchange = () => {
    try {
      const next = { ...state, ctrlOpen: input.checked };
      saveLocal(next);
      state = next;
      jsonSync.changed();
      describe();
      render();
    } catch (err) {
      input.checked = state.ctrlOpen === true;
      $("#error").textContent = err.message;
    }
  };
  return box;
}
const suggest = (() => {
  const field = $("#query"), list = $("#suggestions");
  let selected = -1;
  const close = () => {
    onlineHints.cancel();
    selected = -1;
    field.removeAttribute("aria-activedescendant");
    field.setAttribute("aria-expanded", "false");
    list.hidden = true;
    list.replaceChildren();
  };
  // Compare every filtered row, even beyond the five displayed suggestions.
  function uniqueLink(links) {
    const first = links[0];
    for (const link of links) {
      if ((link.dataset.template || link.href) !== (first.dataset.template || first.href)) return null;
    }
    return first;
  }
  function open() {
    field.setAttribute(
      "aria-label",
      tr(state.ctrlOpen === true ? "ctrlHint" : "searchHint"),
    );
    close();
    const q = field.value.trim();
    if (!q || document.activeElement !== field) return;
    const add = (title, detail, glyph, target) => {
      const item = document.createElement("div");
      item.id = "match-" + list.childElementCount;
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", "false");
      const app=target?.href && appLinks.parse(target.href);
      item.innerHTML = app ? appLinks.svg(app.key,17) : icon(glyph, 17);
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
      item.onclick = event => {
        close();
        if (target) activateBookmark(target,event);
        else {
          field.value = title;
          searchWeb();
        }
      };
      list.append(item);
    };
    if(q.startsWith("#")){
      const parts=q.split("#");
      const prefix=parts.pop().trim().toLowerCase();
      for(const tag of availableTags().filter(t=>t.toLowerCase().startsWith(prefix)).slice(0,7)){
        const value=parts.join("#")+"#"+tag;
        add("#"+tag,tr("tagLabel"),"search");
        list.lastElementChild.onclick=()=>{
          field.value=value;
          render();
          close();
          field.focus();
        };
      }
      list.hidden=!list.childElementCount;
      field.setAttribute("aria-expanded",String(!list.hidden));
      return;
    }
    const links = document.querySelectorAll("#groups .row > :is(a,.linkSearch)");
    const single = uniqueLink(links);
    for (const link of links) {
      if (list.childElementCount >= 5) break;
      const name = link.querySelector("b")?.firstChild?.textContent;
      if (name) {
        const profile = link.closest("article")?.querySelector(".resultProfile")?.textContent;
        const host = link.querySelector("em")?.textContent;
        add(name, [profile, host].filter(Boolean).join(" · "), "globe", link);
        if (link === single) {
          const keycap = document.createElement("kbd");
          keycap.textContent = state.ctrlOpen === true ? "Ctrl+Enter" : "Enter";
          list.lastElementChild.append(keycap);
        }
      }
    }
    const provider = $("#engine").selectedOptions[0].textContent;
    add(q, provider, "search");
    if (!composing && !appLinks.matches(q)) {
      onlineHints.request(q, (value) => add(value, provider, "search"));
    }
    list.hidden = false;
    field.setAttribute("aria-expanded", "true");
  }
  let composing = false;
  field.addEventListener("compositionstart", () => {
    composing = true;
    onlineHints.cancel();
  });
  field.addEventListener("compositionend", () => {
    composing = false;
    open();
  });
  field.addEventListener("focus", open);
  field.addEventListener("click", open);
  field.addEventListener("blur", close);
  field.addEventListener("keydown", (e) => {
    if (composing || e.isComposing) return;
    if (e.key === "Escape" && !list.hidden) {
      e.preventDefault();
      close();
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (selected >= 0) return activateBookmark(list.children[selected],e);
      if (!field.value.trim()) return;
      if(field.value.trim().startsWith("#"))return close();
      if (state.ctrlOpen === true && !e.ctrlKey) return searchWeb();
      const single = uniqueLink(document.querySelectorAll("#groups .row > :is(a,.linkSearch)"));
      if (single) {
        close();
        activateBookmark(single,e);
      } else searchWeb();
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
