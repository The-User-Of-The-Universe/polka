// Permission and timing belong to this browser, never to an imported JSON file.
const linkPreviews = (() => {
  const pref = key + ".previews";
  const access = { origins: ["https://*/*"] };
  const cache = new Map();
  const defaultDelay = 800;
  let hover;
  function options() {
    let value;
    try {
      value = JSON.parse(localStorage.getItem(pref));
    } catch {}
    const delay = value?.delay;
    return {
      enabled: value?.enabled === true,
      delay: Number.isInteger(delay) && delay >= 200 && delay <= 5000
        ? delay
        : defaultDelay,
    };
  }
  function settingsControl() {
    const panel = document.createElement("div");
    panel.className = "hintSettings";
    panel.innerHTML = '<label><input type="checkbox" id="enablePreviews">' +
      tr("hoverPreview") + '</label><p></p><div><label for="previewDelay">' +
      tr("hoverDelay") +
      '</label><input id="previewDelay" type="number" min="200" max="5000" step="1"></div>';
    const toggle = panel.querySelector("#enablePreviews"),
      delay = panel.querySelector("#previewDelay");
    const note = panel.querySelector("p");
    const opts = options();
    toggle.checked = opts.enabled;
    if (toggle.checked && onlineHints.extension) {
      toggle.disabled = true;
      chrome.permissions.contains(access).then((ok) => {
        toggle.checked = ok;
      }).catch((err) => {
        toggle.checked = false;
        grantError(note, err);
      }).finally(() => {
        toggle.disabled = false;
        toggle.dispatchEvent(new Event("accessDone"));
        delay.parentElement.hidden = !toggle.checked;
      });
    }
    delay.value = opts.delay;
    delay.parentElement.hidden = !toggle.checked;
    note.textContent = tr("hoverNote");
    toggle.onchange = async () => {
      toggle.disabled = true;
      try {
        if (toggle.checked && onlineHints.extension) {
          if (location.pathname === "/newtab/permissions.html") {
            if (!await chrome.permissions.request(access)) throw Error();
          } else if (!await chrome.permissions.contains(access)) {
            toggle.checked = false;
            return permissionPage("preview");
          }
        }
        localStorage.setItem(
          pref,
          JSON.stringify({ ...options(), enabled: toggle.checked }),
        );
        if (!toggle.checked) {
          hide();
          cache.clear();
          if (onlineHints.extension) await chrome.permissions.remove(access);
        }
        note.textContent = tr("hoverNote");
      } catch (err) {
        toggle.checked = false;
        if (onlineHints.extension && err.name !== "QuotaExceededError") {
          grantError(note, err);
        } else note.textContent = tr("hoverDenied");
      } finally {
        toggle.disabled = false;
        toggle.dispatchEvent(new Event("accessDone"));
        delay.parentElement.hidden = !toggle.checked;
      }
    };
    delay.onchange = () => {
      if (!delay.checkValidity() || !delay.value) {
        delay.value = options().delay;
        return;
      }
      try {
        localStorage.setItem(
          pref,
          JSON.stringify({ ...options(), delay: delay.valueAsNumber }),
        );
      } catch {
        note.textContent = tr("hoverDenied");
      }
    };
    return panel;
  }
  function eligible(url) {
    const host = url.hostname.replace(/\.$/, "");
    return url.protocol === "https:" && !url.username && !url.password &&
      !url.port &&
      /^[a-z0-9.-]+\.[a-z][a-z0-9-]+$/i.test(host) &&
      !/\.(localhost|local|lan|home|internal|intranet|corp|private|test|invalid|example|arpa|onion|localdomain|localnet|mesh|ts\.net)$/i
        .test(host) &&
      !/[?&](?:key|api_?key|token|password|secret|access_token|signature|auth|code)=/i
        .test(url.search);
  }

  // Only read a bounded prefix. A template keeps remote scripts and tags inert.
  async function load(url, signal, image = false) {
    const response = await fetch(url.href, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
      signal,
      cache: "no-store",
    });
    const type = response.headers.get("content-type")?.split(";")[0].trim()
      .toLowerCase();
    const allowed = image
      ? /^image\/(png|jpeg|webp|avif)$/.test(type)
      : type === "text/html";
    if (!response.ok || !response.body || !allowed) {
      response.body?.cancel().catch(() => {});
      throw Error();
    }
    const reader = response.body.getReader();
    const limit = image ? 1500000 : 256000;
    const chunks = [];
    let size = 0, nextCheck = 32768;
    try {
      while (size < limit) {
        const { value, done } = await reader.read();
        if (done) break;
        chunks.push(value.subarray(0, limit - size));
        size += value.length;
        if (!image && size >= nextCheck) {
          if (/<\/head\s*>/i.test(await new Blob(chunks).text())) break;
          nextCheck = size + 32768;
        }
      }
    } finally {
      reader.cancel().catch(() => {});
    }
    if (image && size >= limit) throw Error();
    const body = new Blob(chunks, { type });
    if (!image) return body.text();
    return new Promise((resolve, reject) => {
      const file = new FileReader();
      file.onload = () => resolve(file.result);
      file.onerror = reject;
      file.readAsDataURL(body);
    });
  }
  function metadata(html, url) {
    // Parse strings only. Even a detached template can trigger extension CSP
    // diagnostics when a fetched page includes inline event attributes.
    const decoder = document.createElement("textarea");
    function decode(text) {
      decoder.innerHTML = text.replaceAll("<", "&lt;");
      return decoder.value.trim();
    }
    const icons=[];
    const meta = new Map();
    let fallback = "";
    const tags = /<!--[\s\S]*?-->|<(script|style|title|link|meta|body|\/head)\b(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi;
    let tag;
    while ((tag = tags.exec(html))) {
      if (!tag[1]) continue;
      const kind = tag[1].toLowerCase();
      if (kind === "body" || kind === "/head") break;
      if (kind !== "meta" && kind !== "link") {
        const end = new RegExp("</" + kind + "\\s*>", "ig");
        end.lastIndex = tags.lastIndex;
        const close = end.exec(html);
        if (!close) break;
        if (kind === "title" && !fallback) fallback = decode(html.slice(tags.lastIndex, close.index));
        tags.lastIndex = end.lastIndex;
        continue;
      }
      const attrs = new Map();
      const attribute = /([^\s"'=<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'<>]+)))?/g;
      for (const [, key, quoted, single, bare] of tag[0].matchAll(attribute)) {
        const id = key.toLowerCase();
        if (["property", "name", "content", "href", "rel"].includes(id) && !attrs.has(id)) {
          attrs.set(id, decode(quoted ?? single ?? bare ?? ""));
        }
      }
      if (kind==="link") {
        const href=attrs.get("href");
        if (href && /(?:^|\s)(?:icon|apple-touch-icon)(?:\s|$)/i.test(attrs.get("rel") || "")) {
          try {
            const candidate=new URL(href,url);
            if (eligible(candidate) && !icons.includes(candidate.href)) icons.push(candidate.href);
          } catch {}
        }
        continue;
      }
      const name = (attrs.get("property") || attrs.get("name") || "").toLowerCase();
      if (name && attrs.has("content") && !meta.get(name)) meta.set(name, attrs.get("content"));
    }
    const title = meta.get("og:title") || meta.get("twitter:title") || fallback;
    const description = meta.get("og:description") ||
      meta.get("twitter:description") || meta.get("description") || "";
    const src = meta.get("og:image:secure_url") || meta.get("og:image") ||
      meta.get("twitter:image") || meta.get("twitter:image:src");
    let picture;
    if (src) {
      try {
        const image = new URL(src, url);
        if (eligible(image)) picture = image;
      } catch {}
    }
    return {
      icons,
      title: title.trim().slice(0, 180),
      description: description.slice(0, 420),
      picture,
    };
  }
  function place(item) {
    const rect = item.row.getBoundingClientRect(), card = item.card;
    const w = card.offsetWidth, h = card.offsetHeight;
    const roomRight = rect.right + w + 20 < innerWidth;
    const roomLeft = rect.left > w + 20;
    const x = roomRight
      ? rect.right + 10
      : roomLeft
      ? rect.left - w - 10
      : rect.left;
    let y = rect.top;
    if (!roomRight && !roomLeft) {
      y = rect.bottom + h + 18 < innerHeight
        ? rect.bottom + 8
        : rect.top - h - 8;
    }
    card.style.left = Math.max(8, Math.min(innerWidth - w - 8, x)) + "px";
    card.style.top = Math.max(8, Math.min(innerHeight - h - 8, y)) + "px";
  }
  function draw(item, data = {}) {
    const { card, link, url } = item;
    card.replaceChildren();
    if (data.image) {
      const img = new Image();
      img.alt = "";
      img.src = data.image;
      img.onerror = () => {
        img.remove();
        place(item);
      };
      card.append(img);
    }
    function line(tag, text) {
      const el = document.createElement(tag);
      el.textContent = text;
      card.append(el);
    }
    if (!link.hideUrl) line("small", url.host);
    if (link.sourcePath && !link.hideUrl) line("small", link.sourcePath);
    line("b", data.title || displayName(link));
    if (link.sourcePath && link.hideUrl) line("small", link.sourcePath);
    if (data.description) line("p", data.description);
    if (!data.title && !data.description && !link.hideUrl) line("p", url.href);
    place(item);
  }
  function hide() {
    if (!hover) return;
    const item = hover;
    hover = null;
    clearTimeout(item.timer);
    item.controller.abort();
    item.card.remove();
    if (item.title !== null) item.anchor.title = item.title;
    item.row.title = item.rowTitle;
  }
  async function show(item) {
    if (hover !== item || !item.row.isConnected || dialog.open || drag) {
      return hide();
    }
    const { url, card, controller } = item;
    document.body.append(card);
    const cached = cache.get(url.href);
    if (cached && cached.until > Date.now()) return draw(item, cached);
    draw(item);
    if (!navigator.onLine) return;
    const timeout = setTimeout(() => controller.abort(), 5000);
    const data = {};
    try {
      if (onlineHints.extension && !await chrome.permissions.contains(access)) {
        return;
      }
      if (hover !== item) return;
      const info = metadata(await load(url, controller.signal), url);
      if (hover !== item) return;
      data.title = info.title;
      data.description = info.description;
      draw(item, data);
      if (info.picture) {
        data.image = await load(info.picture, controller.signal, true);
      }
    } catch {
      // A site can reject requests or omit metadata. Keep the local preview.
    } finally {
      clearTimeout(timeout);
      if (hover === item) {
        draw(item, data);
        if (cache.size >= 16) cache.delete(cache.keys().next().value);
        cache.set(url.href, {
          ...data,
          until: Date.now() + (data.title ? 600000 : 60000),
        });
      }
    }
  }
  function bind(row, anchor, link, url) {
    if (!eligible(url)) return;
    row.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse" || e.buttons || dialog.open || drag) return;
      const opts = options();
      if (!opts.enabled) return;
      hide();
      const card = document.createElement("aside");
      card.id = "linkPreview";
      card.setAttribute("role", "tooltip");
      const item = {
        row,
        anchor,
        link,
        url,
        card,
        controller: new AbortController(),
        title: anchor.getAttribute("title"),
        rowTitle: row.title,
      };
      hover = item;
      row.removeAttribute("title");
      anchor.removeAttribute("title");
      item.timer = setTimeout(() => show(item), opts.delay);
    });
    row.addEventListener("pointerleave", () => {
      if (hover?.row === row) hide();
    });
  }
  for (
    const event of [
      "scroll",
      "resize",
      "blur",
      "pointerdown",
      "dragstart",
      "keydown",
    ]
  ) {
    window.addEventListener(event, hide, true);
  }
  window.addEventListener("storage", (e) => {
    if (e.key === pref) {
      hide();
      cache.clear();
    }
  });
  // Use only known suffixes, including private hosting services. Never
  // guess a parent domain for an internal hostname or an IP address.
  let rules;
  function iconRoot(url) {
    if (!eligible(new URL(url.origin)) || typeof publicSuffixes==="undefined") return;
    const names=url.hostname.split(".");
    rules ??= new Set(publicSuffixes.split(" "));
    let suffix=0;
    for (let i=names.length-1;i>=0;i--) {
      const domain=names.slice(i).join(".");
      if (rules.has("!"+domain)) { suffix=names.length-i-1; break; }
      if (rules.has(domain)) suffix=names.length-i;
      if (i && rules.has("*."+domain)) suffix=names.length-i+1;
    }
    if (!suffix || names.length<=suffix) return;
    return "https://"+names.slice(-suffix-1).join(".");
  }
  const iconJobs=new Map();
  function discoverIcons(origin) {
    if (!onlineHints.extension || !options().enabled) return Promise.resolve([]);
    if (!iconJobs.has(origin)) {
      const task=(async()=>{
        if (!await chrome.permissions.contains(access)) return [];
        const url=new URL(origin);
        if (!eligible(url)) return [];
        const html=await load(url,AbortSignal.timeout(3500));
        return metadata(html,url).icons;
      })().catch(()=>[]).finally(()=>iconJobs.delete(origin));
      iconJobs.set(origin,task);
    }
    return iconJobs.get(origin);
  }
  return { bind, hide, settingsControl, access, iconRoot,discoverIcons,
    get canDiscover(){return onlineHints.extension && options().enabled;} };
})();
