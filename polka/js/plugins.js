// JSON describes a block. Only trusted, bundled JavaScript can register transforms.
const plugins = (() => {
  const adapters = new Map(),
    cache = new Map(),
    active = new Map(),
    approvals = new Set();
  const samples = {
    politics: [{
      title: "City council debates a new transit plan",
      detail: "Example · Local government",
    }, {
      title: "Parliament schedules a public hearing",
      detail: "Example · Parliament",
    }],
    finance: [{
      title: "Quarterly earnings calendar",
      detail: "Example · Companies",
    }, { title: "Economic outlook briefing", detail: "Example · Economy" }],
  };
  const presets = ["newsFeed", ...Object.keys(samples), "stocks", "ownPlugin"];
  const browserFeeds = {
    politics: "https://feeds.content.dowjones.io/public/rss/socialpoliticsfeed",
    finance: "https://feeds.content.dowjones.io/public/rss/mw_topstories",
  };
  const fail = () => {
    throw Error(tr("pluginInvalid"));
  };
  const endpoint = (p) =>
    p.source.replaceAll("{symbols}", (p.symbols || []).join(","));
  function padData(p) {
    if (typeof p.note!=="string" || p.note.length>20000 || !Array.isArray(p.tasks) ||
        p.tasks.some(t=>typeof t?.text!=="string" || !t.text.trim() || /[\r\n]/.test(t.text) ||
          typeof t.done!=="boolean") || p.tasks.map(t=>t.text).join("\n").length>20000)
      throw Error(tr("badGroup"));
    return {view:"pad",note:p.note,tasks:p.tasks.map(({text,done})=>({text,done}))};
  }
  function padEditor(g) {
    const old=g?.plugin || {note:"",tasks:[]};
    modal(tr("padTitle"),nameField(g || {name:tr("padTitle")})+
      '<label>'+tr("padNote")+'<textarea id="padText" rows="4" maxlength="20000"></textarea></label>'+
      '<label>'+tr("padList")+'<textarea id="padTasks" rows="5" maxlength="20000"></textarea></label>',()=>{
        const pending=old.tasks.slice();
        const tasks=$("#padTasks").value.split("\n").map(s=>s.trim()).filter(Boolean).map(text=>{
          const i=pending.findIndex(t=>t.text===text);
          return i<0 ? {text,done:false} : pending.splice(i,1)[0];
        });
        const item=g || {type:"book",color:1,links:[]};
        const plugin=padData({note:$("#padText").value,tasks});
        Object.assign(item,{name:titleValue(),scene:selectedScene(),plugin});
        if(!g) current().groups.push(item);
        resetView();
        commit();
      },tr("save"),g ? ()=>confirmChange(tr("delGroup"),g.name,()=>{
        const index=current().groups.indexOf(g);
        if(index>=0) current().groups.splice(index,1);
        commit();
      }) : null);
    const selectedScene=scenePicker(g?.scene);
    $("#padText").value=old.note;
    $("#padTasks").value=old.tasks.map(t=>t.text).join("\n");
  }
  function mountPad(card,g){
    const p=g.plugin;
    const count=card.querySelector("small");
    function updateCount(){
      count.textContent=p.tasks.filter(t=>t.done).length+"/"+p.tasks.length;
      count.hidden=!p.tasks.length;
    }
    updateCount();
    const pad=element(card,"div","","taskPad");
    if(p.note) element(pad,"div","","padNote").textContent=p.note;
    for(const task of p.tasks){
      const row=element(pad,"label","","padTask");
      const box=document.createElement("input");
      box.type="checkbox";
      box.checked=task.done;
      box.onchange=()=>{
        task.done=box.checked;
        persistDashboard();
        updateCount();
      };
      row.append(box,preferenceNode("span",task.text));
    }
    const editor=element(card,"div","","padAdd");
    const input=document.createElement("input");
    input.placeholder=tr("padAdd");
    input.setAttribute("aria-label",input.placeholder);
    input.maxLength=20000;
    const add=()=>{
      const text=input.value.trim();
      if(!text)return input.focus();
      try {g.plugin=padData({...p,tasks:[...p.tasks,{text,done:false}]})}
      catch(e){warn(e.message);return}
      persistDashboard();
      pad.remove();
      editor.remove();
      mountPad(card,g);
      const next=card.querySelector(".taskPad");
      next.scrollTop=next.scrollHeight;
      card.querySelector(".padAdd input").focus();
    };
    input.onkeydown=e=>{
      e.stopPropagation();
      if(e.key==="Enter" && !e.isComposing){e.preventDefault();add()}
    };
    editor.append(input,button(tr("padAdd"),add,"plus"));
  }
  function validate(p) {
    if (p?.view==="pad") return padData(p);
    if (p?.view === "agenda") return agenda.validate(p);
    if (p?.view === "portfolio") return portfolio.validate(p);
    if (p?.view === "tradingview") return marketTape.validate(p);
    if (p?.view === "dashboard") return dashboard.validate(p);
    if (
      !p || p.version !== 1 || !["news", "list", "quotes"].includes(p.view) ||
      !["local", "browser", "hub", "sample"].includes(p.mode) ||
      JSON.stringify(p).length > 65536
    ) fail();
    if (
      p.adapter !== undefined &&
      (typeof p.adapter !== "string" ||
        !/^[a-z][a-z0-9-]{0,39}$/.test(p.adapter))
    ) fail();
    if (
      (p.view === "quotes" || p.symbols !== undefined) &&
      (!Array.isArray(p.symbols) || p.symbols.length < 1 ||
        p.symbols.length > 20 ||
        p.symbols.some((s) =>
          typeof s !== "string" || !/^(?:[A-Z][A-Z0-9.-]{0,11})$/.test(s)
        ))
    ) fail();
    if (p.view === "news" && p.seconds !== undefined && !dashboard.validInterval(p.seconds))
      throw Error(tr("refreshHint"));
    if (p.mode === "local" && !Array.isArray(p.items)) fail();
    if (
      p.mode === "sample" &&
      !["politics", "finance", "stocks"].includes(p.preset)
    ) fail();
    if (p.mode === "browser" || p.mode === "hub") {
      if (typeof p.source !== "string" || p.source.length > 1500) fail();
      if (p.mode === "hub" && !/^[a-z][a-z0-9_-]{0,39}$/.test(p.source)) fail();
      if (p.mode === "browser") {
        let u;
        try {
          u = new URL(endpoint(p));
        } catch {
          fail();
        }
        if (
          u.protocol !== "https:" || u.username || u.password || u.hash ||
          /[?&](?:key|api_?key|token|password|secret|access_token)=/i.test(
            u.search,
          )
        ) fail();
      }
    }
    return p;
  }
  function example() {
    return {
      version: 1,
      name: "Reading list",
      mode: "local",
      view: "list",
      items: [
        {
          title: "Web standards",
          detail: "Reference",
          url: "https://developer.mozilla.org/",
        },
        { title: "Project ideas", value: "3", detail: "Things to build" },
      ],
    };
  }
  function editor(g, dropped) {
    if (g?.plugin?.view==="pad") return padEditor(g);
    if (g?.plugin?.view === "agenda") return agenda.editor(g);
    if (g?.plugin?.view === "portfolio") return portfolio.editor(g);
    if (g?.plugin?.view === "tradingview") return marketTape.editor(g);
    if (g?.plugin?.view === "dashboard") return dashboard.editor(g);
    const old = g?.plugin;
    modal(
      tr("newPlugin"),
      `<label>${tr("kindPlugin")}<select id="pluginKind"></select></label>` +
        nameField(g) +
        `<div class="pForm" id="pluginOptions">
      <label>${
          tr("sourceMode")
        }<select id="pluginMode"><option value="browser">${
          tr("direct")
        }</option><option value="hub">Polka Hub</option><option value="sample">${
          tr("sampleData")
        }</option></select></label>
      <label id="pluginSourceLabel"><span></span><input id="pluginSource" maxlength="1500"></label>
      <label id="symbolLabel">${
          tr("tickers")
        }<input id="symbols" maxlength="260" placeholder="AAPL, MSFT"></label>
      </div>
      <label id="pluginJsonLabel">JSON<textarea id="pluginJson" rows="9" spellcheck="false" maxlength="65536"></textarea></label>
      <label>${
          tr("rows")
        }<input id="pluginRows" type="number" min="1" max="20" step="1" required></label>
      <label id="feedTimerLabel">${tr("tileTimer")}
        <input id="feedTimer" type="number" min="0" max="86400" step="1" required>
        <small>${tr("refreshHint")}</small></label>
      <small>${tr("pluginHelp")}</small>
      <div class="pTools"><input hidden type="file" accept=".json,application/json" id="pluginFile"></div>`,
      () => {
        const spec = draft();
        const item = g || { links: [] };
        Object.assign(item, {
          plugin: spec,
          scene: selectedScene(),
          name: spec.name,
          type: spec.view === "quotes"
            ? "wallet"
            : spec.view === "news"
            ? "globe"
            : "code",
          color: spec.view === "quotes" ? 0 : spec.preset === "finance" ? 1 : 2,
          visibleRows: spec.limit,
        });
        if (!g) current().groups.push(item);
        resetView();
        commit();
      },
      tr("save"),
      g
        ? () =>
          confirmChange(tr("delGroup"), g.name, () => {
            current().groups.splice(current().groups.indexOf(g), 1);
            commit();
          })
        : null,
    );
    const selectedScene = scenePicker(g?.scene);
    const kind = $("#pluginKind"),
      mode = $("#pluginMode"),
      src = $("#pluginSource"),
      json = $("#pluginJson"),
      name = $("#name"),
      symbols = $("#symbols"),
      rows = $("#pluginRows"),
      file = $("#pluginFile");
    for (const k of presets) kind.add(new Option(tr(k), k));
    kind.value = old
      ? (presets.includes(old.preset) ? old.preset : "ownPlugin")
      : "newsFeed";
    mode.value = old?.mode === "local" ? "sample" : old?.mode || "browser";
    symbols.value = old?.symbols?.join(", ") || "AAPL, MSFT";
    const timer = $("#feedTimer");
    timer.value = old?.seconds ?? 300;
    rows.value = g?.visibleRows || 5;
    json.value = JSON.stringify(
      kind.value === "ownPlugin" ? old : example(),
      null,
      2,
    );
    function update(reset = true) {
      const custom = kind.value === "ownPlugin",
        stock = kind.value === "stocks";
      const anyFeed = kind.value === "newsFeed";
      mode.querySelector('[value="sample"]').disabled = anyFeed;
      if (anyFeed && mode.value === "sample") mode.value = "browser";
      timer.disabled = $("#feedTimerLabel").hidden = custom || stock || mode.value === "sample";
      $("#pluginOptions").hidden = custom;
      $("#pluginJsonLabel").hidden = !custom;
      $("#symbolLabel").hidden = !stock;
      $("#pluginSourceLabel").hidden = mode.value === "sample";
      $("#pluginSourceLabel span").textContent = mode.value === "hub"
        ? tr("hubFeed")
        : tr(stock ? "publicFeed" : "dropFeed");
      src.placeholder = stock
        ? "https://example.org/quotes?symbols={symbols}"
        : "https://example.org/rss";
      if (reset) {
        src.value = mode.value === "hub"
          ? (anyFeed ? "" : kind.value)
          : browserFeeds[kind.value] || "";
      }
      if (stock && mode.value === "hub" && src.value === "stocks") {
        $("#pluginSourceLabel span").textContent += " · Alpaca IEX";
      } else if (stock && mode.value === "browser") {
        $("#pluginSourceLabel span").textContent += " · JSON {symbols}";
      }
    }
    function loadSpec(spec) {
      validate(spec);
      kind.value = "ownPlugin";
      json.value = JSON.stringify(spec, null, 2);
      if (typeof spec.name === "string") name.value = spec.name;
      if (spec.limit) rows.value = spec.limit;
      update();
    }
    function draft() {
      let p;
      if (kind.value === "ownPlugin") {
        try {
          p = JSON.parse(json.value);
        } catch {
          fail();
        }
        validate(p);
      } else {
        const stock = kind.value === "stocks";
        p = {
          version: 1,
          preset: kind.value,
          mode: mode.value,
          view: stock ? "quotes" : "news",
        };
        if (!timer.disabled) p.seconds = timer.valueAsNumber;
        if (mode.value !== "sample") p.source = src.value.trim();
        if (stock) {
          p.symbols = Array.from(
            new Set(
              symbols.value.toUpperCase().split(/[,\s]+/).filter(Boolean),
            ),
          );
          p.adapter = "snapshots";
        }
      }
      if (!rows.checkValidity()) fail();
      return validate({ ...p, name: titleValue(), limit: rows.valueAsNumber });
    }
    if (!g) name.value = tr(kind.value);
    kind.onchange = () => {
      if (kind.value === "ownPlugin") {
        name.value = example().name;
        json.value = JSON.stringify(example(), null, 2);
      } else name.value = tr(kind.value);
      update();
    };
    mode.onchange = () => update();
    update();
    if (old?.source) src.value = old.source;
    function setFeedName() {
      if (
        g || kind.value !== "newsFeed" || mode.value !== "browser" ||
        name.value !== tr("newsFeed")
      ) return;
      try {
        name.value = new URL(src.value).hostname.replace(/^www\./, "").slice(
          0,
          100,
        );
      } catch {}
    }
    if (dropped) {
      src.value = dropped;
      setFeedName();
    }
    src.onchange = setFeedName;
    src.ondragover = (e) => {
      if (mode.value === "browser") e.preventDefault();
    };
    src.ondrop = (e) => {
      const url = dropUrl(e);
      if (!url || mode.value !== "browser") return;
      e.preventDefault();
      e.stopPropagation();
      src.value = url;
      setFeedName();
    };
    const tools = fields.querySelector(".pTools");
    if (
      old && ["browser", "hub"].includes(old.mode) && approved(cacheKey(old))
    ) {
      tools.append(button(tr("pluginDisable"), () => {
        const id = cacheKey(old);
        approvals.delete(id);
        active.delete(id);
        cache.delete(id);
        try {
          localStorage.removeItem(key + ".plugin." + id);
        } catch {}
        dialog.close();
        render();
      }));
    }
    tools.append(
      button(tr("pluginLoad"), () => file.click()),
      button(tr("pluginSave"), () => {
        try {
          download(
            "polka-plugin.json",
            "application/json",
            JSON.stringify(draft(), null, 2),
          );
        } catch (e) {
          $("#error").textContent = e.message;
        }
      }),
    );
    file.onchange = async () => {
      try {
        const f = file.files[0];
        if (!f) return;
        if (f.size > 262144) fail();
        const spec = JSON.parse(await f.text());
        if (file.isConnected) loadSpec(spec);
      } catch {
        if (file.isConnected) $("#error").textContent = tr("pluginInvalid");
      } finally {
        file.value = "";
      }
    };
  }
  function parse(text) {
    if (text.length > 1048576) fail();
    if (!text.trimStart().startsWith("<")) return JSON.parse(text);
    if (/<!DOCTYPE|<!ENTITY/i.test(text)) fail();
    const doc = new DOMParser().parseFromString(text, "application/xml");
    if (
      doc.querySelector("parsererror") ||
      !["rss", "feed", "RDF"].includes(doc.documentElement.localName)
    ) fail();
    return [...doc.querySelectorAll("item,entry")].slice(0, 100).map((e) => {
      const link = e.querySelector('link[rel="alternate"],link:not([rel])');
      return {
        title: e.querySelector("title")?.textContent?.trim(),
        url: link?.getAttribute("href") || link?.textContent?.trim(),
        detail: e.querySelector("pubDate,updated,published")?.textContent,
      };
    });
  }
  function dropUrl(e) {
    const uri =
      e.dataTransfer.getData("text/uri-list").split(/\r?\n/).find((line) =>
        line && !line.startsWith("#")
      ) ||
      e.dataTransfer.getData("text/plain").trim();
    return /^https?:\/\//i.test(uri) ? uri : "";
  }
  function external(e) {
    return !drag && !dialog.open &&
      !e.target.closest("input,textarea,select") &&
      Array.from(e.dataTransfer.types).some((t) =>
        t === "text/uri-list" || t === "text/plain"
      );
  }
  document.addEventListener("dragover", (e) => {
    if (external(e)) e.preventDefault();
  });
  document.addEventListener("drop", (e) => {
    if (!external(e)) return;
    const url = dropUrl(e);
    if (url) {
      e.preventDefault();
      editor(null, url);
    }
  });
  function discover(text, base) {
    // The document is never attached to the page.
    const fragment = document.createElement("template");
    fragment.innerHTML = text;
    const links = fragment.content.querySelectorAll(
      'link[rel~="alternate" i][href]',
    );
    for (const link of links) {
      if (!/^application\/(rss\+xml|atom\+xml|feed\+json)\b/i.test(link.type)) {
        continue;
      }
      const u = new URL(link.getAttribute("href"), base);
      if (u.origin !== new URL(base).origin) continue;
      validate({ version: 1, view: "news", mode: "browser", source: u.href });
      return u.href;
    }
    fail();
  }
  // Try public CORS first. Only an explicit click can grant extra access.
  const feedAccessNeeded = Symbol("feedAccessNeeded");
  async function fetchBlock(p) {
    if (p.mode === "hub") {
      const item = await window.polkaHub.feed({
        source: p.source,
        symbols: p.symbols?.join(",") || "",
      });
      return {
        raw: parse(item.body),
        time: item.fetched * 1000,
        label: item.label,
      };
    }
    const url = endpoint(p),
      ctrl = new AbortController(),
      timer = setTimeout(() => ctrl.abort(), 10000);
    try {
      async function readFeed(target, allowDiscovery) {
        const r = await fetch(target, {
          cache: "no-cache",
          credentials: "omit",
          referrerPolicy: "no-referrer",
          redirect: "error",
          signal: ctrl.signal,
        }).catch(async (err) => {
          if (err instanceof TypeError && !ctrl.signal.aborted &&
              p.view === "news" && onlineHints.extension &&
              publicPageUrl(new URL(url)) && navigator.onLine !== false) {
            const origins = [new URL(url).origin + "/*"];
            if (!await chrome.permissions.contains({ origins }).catch(() => true))
              throw feedAccessNeeded;
          }
          throw err;
        });
        if (!r.ok || Number(r.headers.get("content-length")) > 1048576) fail();
        const reader = r.body.getReader(), decode = new TextDecoder();
        let size = 0, text = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.length;
          if (size > 1048576) {
            ctrl.abort();
            fail();
          }
          text += decode.decode(value, { stream: true });
        }
        text += decode.decode();
        if (
          allowDiscovery &&
          (/^\s*(?:<!doctype html|<html\b)/i.test(text) ||
            r.headers.get("content-type")?.includes("text/html"))
        ) {
          return readFeed(discover(text, target), false);
        }
        return parse(text);
      }
      return {
        raw: await readFeed(url, p.view === "news"),
        label: url === browserFeeds.politics
          ? "WSJ · Politics"
          : url === browserFeeds.finance
          ? "MarketWatch"
          : new URL(url).hostname,
        time: Date.now(),
      };
    } finally {
      clearTimeout(timer);
    }
  }
  function getRows(p, raw) {
    if (p.adapter) {
      raw = adapters.get(p.adapter)(structuredClone(raw), {
        language,
        symbols: p.symbols?.slice(),
        options: structuredClone(p.options || {}),
      });
    }
    const rows = Array.isArray(raw) ? raw : raw?.items;
    if (!Array.isArray(rows)) fail();
    if (p.view === "quotes") {
      return p.symbols.map((symbol) =>
        rows.find((r) => r?.symbol === symbol) || { symbol }
      );
    }
    if (p.view === "news" && !Array.isArray(raw)) {
      return rows.slice(0, 100).filter((r) => typeof r?.title === "string").map(
        (r) => ({ ...r, detail: r.detail || r.date_published }),
      );
    }
    return rows.filter((r) => typeof r?.title === "string" && r.title.trim())
      .slice(0, 100);
  }
  function element(parent, tag, text, cls) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (typeof text === "string" || typeof text === "number") {
      el.textContent = String(text).slice(0, 500);
    }
    parent.append(el);
    return el;
  }
  function stamp(value) {
    if (!value) return "";
    const d = new Date(value);
    return Number.isNaN(+d) ? "" : d.toLocaleString(language, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  function row(parent, r, p) {
    if (p.view === "quotes") {
      const q = element(parent, "div", "", "pQuote");
      element(q, "strong", r.symbol);
      const time = element(q, "span", stamp(r.timestamp || r.lastTime));
      time.title = [stamp(r.timestamp), stamp(r.lastTime), stamp(r.volumeTime)]
        .filter(Boolean).join(" · ");
      const grid = element(q, "div", "", "priceGrid");
      for (const key of ["bid", "ask", "last", "volume"]) {
        const cell = element(grid, "div");
        element(cell, "span", tr(key));
        const number = r[key],
          ok = Number.isFinite(number) &&
            (key === "volume" ? number >= 0 : number > 0);
        element(
          cell,
          "div",
          ok
            ? number.toLocaleString(language, {
              maximumFractionDigits: key === "volume" ? 0 : 4,
              minimumFractionDigits: key === "volume" ? 0 : 2,
            })
            : "-",
        );
        cell.title = stamp(
          key === "volume"
            ? r.volumeTime
            : key === "last"
            ? r.lastTime
            : r.timestamp,
        );
      }
      return;
    }
    let url;
    try {
      const u = new URL(r.url);
      if (
        ["https:", "http:"].includes(u.protocol) && !u.username && !u.password
      ) url = u.href;
    } catch {}
    const line = element(parent, url ? "a" : "div", "", "pLine");
    if (url) {
      line.href = url;
      line.rel = "noopener noreferrer";
      line.target = "_blank";
    }
    const main = element(line, "div");
    element(main, "div", r.title);
    if (r.detail) {
      element(
        main,
        "span",
        p.view === "news" ? stamp(r.detail) || r.detail : r.detail,
      );
    }
    if (r.value != null) element(line, "strong", r.value);
  }
  function cacheKey(p) {
    return JSON.stringify([p.mode, p.source, p.symbols]);
  }
  // Public browser feeds only. Opening storage never delays the network or bookmarks.
  let storage;
  async function savedFeed(id, item) {
    try {
      storage ??= new Promise((resolve, reject) => {
        const open = indexedDB.open("polka.public-feeds", 1);
        open.onupgradeneeded = () =>
          open.result.createObjectStore("feeds").createIndex("time", "time");
        open.onsuccess = () => resolve(open.result);
        open.onerror = open.onblocked = reject;
      });
      const store = (await storage).transaction(
        "feeds",
        item ? "readwrite" : "readonly",
      ).objectStore("feeds");
      const address = key + "." + id;
      if (!item) {
        return await new Promise((resolve, reject) => {
          const request = store.get(address);
          request.onsuccess = () => resolve(request.result);
          request.onerror = reject;
        });
      }
      store.put(item, address);
      const keys = store.index("time").getAllKeys();
      keys.onsuccess = () => {
        for (const old of keys.result.slice(0, -24)) store.delete(old);
      };
    } catch { /* Private browsing and file:// may disable IndexedDB. */ }
  }
  function approved(id) {
    try {
      return approvals.has(id) ||
        localStorage.getItem(key + ".plugin." + id) === "yes";
    } catch {
      return approvals.has(id);
    }
  }
  function mount(card, g) {
    if(g.plugin.view==="pad") return mountPad(card,g);
    if (g.plugin.view === "agenda") return agenda.mount(card,g);
    if (g.plugin.view === "portfolio") return portfolio.mount(card,g);
    if (g.plugin.view === "tradingview") return marketTape.mount(card,g);
    if (g.plugin.view === "dashboard") return dashboard.mount(card,g);
    const p = g.plugin,
      id = cacheKey(p),
      container = element(card, "div", "", "pContent");
    const count = card.querySelector("small");
    const list = element(container, "div", "", "pList");
    const foot = element(container, "div", "", "pFoot");
    const status = element(foot, "div");
    function draw(item) {
      const rows = getRows(p, item.raw);
      const scroll = list.scrollTop;
      list.replaceChildren();
      count.textContent = rows.length;
      for (const r of rows) row(list, r, p);
      const limit = Math.min(g.visibleRows || 5, 20);
      if (rows.length > limit) {
        list.style.maxHeight =
          list.children[limit - 1].getBoundingClientRect().bottom -
          list.getBoundingClientRect().top + "px";
        list.tabIndex = 0;
        list.scrollTop = scroll;
      } else {
        list.style.maxHeight = "";
        list.removeAttribute("tabindex");
      }
      status.textContent = [
        !rows.length ? tr("pluginEmpty") : "",
        item.label,
        stamp(item.time),
      ].filter(Boolean).join(" · ");
    }
    function error(e) {
      status.textContent =
        (e === 401
          ? tr("pluginLogin")
          : e === 503
          ? tr("pluginSetup")
          : tr(p.view === "news" ? "noFeed" : "pluginOffline")) +
        (list.childElementCount ? " · " + stamp(cache.get(id)?.time) : "");
    }
    if (p.adapter && !adapters.has(p.adapter)) {
      status.textContent = tr("pluginInvalid") + " · " + p.adapter;
      return;
    }
    if (p.mode === "local" || p.mode === "sample") {
      const demo = p.view === "quotes"
        ? p.symbols.map((symbol, i) => ({
          symbol,
          bid: 101 + i,
          ask: 101.08 + i,
          last: 101.04 + i,
          volume: 36000 + i * 8600,
        }))
        : samples[p.preset];
      try {
        draw({
          raw: p.mode === "local" ? p.items : demo,
          label: p.mode === "sample" ? tr("sampleData") : "",
        });
      } catch (e) {
        error(e);
      }
      return;
    }
    if (p.mode === "hub" && !window.polkaHub?.signedIn()) {
      status.textContent = tr("pluginLogin");
      return;
    }
    if (!approved(id)) {
      status.textContent = p.mode === "hub"
        ? "Polka Hub · " + p.source
        : endpoint(p);
      foot.append(button(tr("pluginEnable"), () => {
        approvals.add(id);
        try {
          localStorage.setItem(key + ".plugin." + id, "yes");
        } catch {}
        render();
      }));
      return;
    }
    const reload = button(tr("pluginRefresh"), () => update(true));
    const allow = button(tr("grantAccess"), async () => {
      if (!approved(id) || !card.isConnected) return;
      reload.disabled = allow.disabled = true;
      try {
        await webClip.grant(endpoint(p), false, false, true);
        if (card.isConnected && approved(id)) await update(true);
      } catch {
        status.textContent = tr("permDenied") + " " + new URL(endpoint(p)).hostname;
      } finally {
        reload.disabled = allow.disabled = false;
      }
    });
    foot.append(reload);
    const seconds = p.view === "news" ? (p.seconds ?? 300) : 300;
    const lifetime = seconds ? seconds * 1000 : Infinity;
    function schedule(from) {
      if (seconds && !allow.isConnected && card.isConnected && approved(id))
        container.dataset.next = String(from + lifetime);
      dashboard.schedule();
    }
    async function update(force = false) {
      delete container.dataset.next;
      const previous = cache.get(id);
      if (previous) {
        try {
          draw(previous);
        } catch (e) {
          error(e);
        }
        if (!force && Date.now() - previous.received < lifetime) return schedule(previous.received);
      }
      reload.disabled = true;
      allow.remove();
      if (!previous) {
        status.textContent = "…";
        if (p.mode === "browser") {
          savedFeed(id).then((saved) => {
            if (!saved || !card.isConnected || cache.has(id) || allow.isConnected) return;
            try {
              draw(saved);
              status.textContent = tr("cachedPlugin") + " · " +
                status.textContent;
            } catch {
              error();
            }
          });
        }
      }
      try {
        let task = active.get(id);
        if (!task) {
          task = fetchBlock(p).then((item) => {
            if (active.get(id) === task) {
              if (cache.size >= 24) cache.delete(cache.keys().next().value);
              cache.set(id, { ...item, received: Date.now() });
              if (p.mode === "browser") savedFeed(id, item);
            }
            return item;
          }).finally(() => {
            if (active.get(id) === task) active.delete(id);
          });
          active.set(id, task);
        }
        const item = await task;
        if (card.isConnected) draw(item);
      } catch (e) {
        if (card.isConnected) {
          if (e === feedAccessNeeded) {
            status.textContent = tr("feedAccess", new URL(endpoint(p)).hostname);
            reload.before(allow);
            return;
          }
          const shown = status.textContent;
          error(e);
          if (!previous && list.childElementCount) status.textContent = shown;
        }
      } finally {
        reload.disabled = false;
        if (card.isConnected) schedule(Date.now());
      }
    }
    container.tick = () => {
      if (!reload.disabled && !allow.isConnected && approved(id) &&
          Date.now() >= Number(container.dataset.next)) update();
    };
    update();
  }
  function clearHub() {
    for (const map of [cache, active]) {
      for (const id of map.keys()) {
        if (JSON.parse(id)[0] === "hub") map.delete(id);
      }
    }
  }
  function register(name, transform) {
    if (
      !/^[a-z][a-z0-9-]{0,39}$/.test(name) || adapters.has(name) ||
      typeof transform !== "function"
    ) fail();
    adapters.set(name, transform);
  }
  return { register, editor, validate, mount, clearHub, padEditor };
})();
