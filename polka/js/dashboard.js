// A local path is a bookmark, never a source for favicons or previews.
// A trailing separator is meaningful for directories named like documents.
function documentType(path) {
  const ext = /\.([a-z0-9]+)$/i.exec(path.replace(/[\\/]+$/, ""))?.[1].toLowerCase();
  return /^(docx|xlsx|pptx|pdf|txt|odt|ods|odp|png|jpe?g|webp)$/.test(ext) ? ext : "";
}
function documentGlyph(ext) {
  const color = /^(docx|odt)$/.test(ext) ? "#2864be" : /^(xlsx|ods)$/.test(ext) ? "#187b50" :
    /^(pdf|pptx|odp)$/.test(ext) ? "#c24632" : "#506486";
  return '<svg width="24" height="26" viewBox="0 0 26 28" aria-hidden="true">'+
    '<path fill="'+color+'" d="M3 3Q3 1 5 1H16L23 8V25Q23 27 21 27H5Q3 27 3 25Z"/>'+
    '<path fill="#fff" opacity=".55" d="M16 1V8H23Z"/>'+
    '<text x="13" y="20" text-anchor="middle" fill="white" font-size="7" font-weight="bold">'+esc(ext.toUpperCase())+'</text></svg>';
}
function folderUrl(input, directory = false, localFile = false) {
  let path = input.trim();
  const fail = () => { throw Error(tr("folderHelp")); };
  if (/^file:/i.test(path)) {
    if (!/^file:\/\/\//i.test(path)) fail();
    if (/^file:[/]{4}|[?#]/i.test(path)) fail();
    const url = new URL(path);
    if (url.host || url.search || url.hash) fail();
    path = decodeURIComponent(url.pathname);
  }
  if (/^[a-z]:[\\/]/i.test(path)) path = "/" + path;
  if (/^\/[a-z]:[\\/]/i.test(path)) path = path.replaceAll("\\", "/");
  if (!path.startsWith("/") || /^\/[\\/]/.test(path) || /[\x00-\x1f\\]/.test(path) ||
      path.split("/").some(part => part === "." || part === "..")) fail();
  const url = new URL("file:///");
  const clean = path.replaceAll("%","%25").replaceAll("#","%23").replaceAll("?","%3F");
  url.pathname = !directory && (localFile || documentType(path)) ? clean.replace(/\/+$/, "") : clean.replace(/\/?$/, "/");
  return url.href;
}
function folderPath(url) {
  return decodeURIComponent(new URL(url).pathname).replace(/^\/([A-Za-z]:\/.*)$/,(_,p)=>p.replaceAll("/","\\"));
}
// Forward trusted keyboard and search activations through the synchronous click.
function activateBookmark(target, event) {
  if (!event.isTrusted && !event.currentTarget?.polkaActivation) return target.click();
  target.polkaActivation = true;
  try { target.click(); } finally { delete target.polkaActivation; }
}
const documentIcons = new Map();
async function showDocumentIcon(badge, ext) {
  if (!badge || location.protocol !== "chrome-extension:" ||
      localStorage.getItem(key + ".explorer") !== "on" || !chrome.runtime.sendNativeMessage) return;
  try {
    if (!documentIcons.has(ext)) documentIcons.set(ext, chrome.runtime.sendNativeMessage(
      "io.polka.explorer", {action:"icon", extension:ext}));
    const result = await documentIcons.get(ext);
    if (!result?.ok || !/^[A-Za-z0-9+/]{1,65536}={0,2}$/.test(result.png || "")) return;
    const img = new Image(24,24);
    img.className = "loaded";
    img.alt = "";
    img.src = "data:image/png;base64," + result.png;
    await img.decode();
    (badge.closest(".badge") || badge).replaceChildren(img);
  } catch { documentIcons.delete(ext); }
}
async function openInExplorer(path, documentFile = false, reveal = false) {
  if (localStorage.getItem(key + ".explorer") !== "on" || !/^[a-z]:\\/i.test(path)) return false;
  try {
    const result = await chrome.runtime.sendNativeMessage("io.polka.explorer",{action:reveal ? "reveal" : documentFile ? "document" : "open",path});
    return result?.ok === true;
  } catch { return false; }
}
function explorerSetting(item) {
  if (location.protocol !== "chrome-extension:" || !navigator.platform.startsWith("Win") ||
      !chrome.runtime.getManifest().optional_permissions?.includes("nativeMessaging")) return;
  const permission = {permissions:["nativeMessaging"]};
  const pref = key + ".explorer";
  const label = preferenceNode("label",tr("explorerTitle"),"explorerChoice");
  const box = document.createElement("input");
  box.type = "checkbox";
  box.id = "useExplorer";
  const info = preferenceNode("span");
  info.setAttribute("role","status");
  const help=preferenceNode("div","","explorerHelp");
  help.id="helperInfo";
  box.setAttribute("aria-describedby",help.id);
  const release="https://the-user-of-the-universe.github.io/polka/helper/";
  const store=chrome.runtime.id==="ddehfnejjmnjlnkchaghichgfbjejbap";
  const note=document.createTextNode(tr("helperExplain")+" ");
  const github=preferenceNode("a","Polka Helper · GitHub · SHA-256 ↗");
  github.href=release;
  github.title=release;
  github.target="_blank";
  github.rel="noopener noreferrer";
  help.append(note,github);
  help.hidden=true;
  const actions = preferenceNode("div","","helperActions");
  const helperPackage = false;
  const install = button(tr("helperInstall"),()=>{
    const link = document.createElement("a");
    const legacy=chrome.runtime.id==="hnbnhlimahadkambldehnpcijleceedf";
    link.href=chrome.runtime.getURL(legacy ? "newtab/PolkaHelperLocal.exe" : "newtab/PolkaHelperSetup.exe");
    link.download = "PolkaHelperSetup.exe";
    link.click();
    info.textContent = tr("helperRun");
    stopPolling();
    let remaining = 12;
    timer = setInterval(()=>{
      if (!--remaining || !item.isConnected || item.parentElement.hidden) stopPolling();
      check();
    },5000);
  });
  install.id = "installHelper";
  const retry = button(tr("retry"),()=>check());
  if (helperPackage && !store) actions.append(install);
  else if(store){
    const download=preferenceNode("a",tr("helperDownload")+" ↗");
    download.href=release+"#download";
    download.title=download.href;
    download.target="_blank";
    download.rel="noopener noreferrer";
    actions.append(download);
  }
  actions.append(retry);
  label.append(box);
  item.firstChild.append(label,info,help,actions);
  let busy=false, timer, revision=0, requested=false;
  function stopPolling() {
    clearInterval(timer);
    timer=undefined;
  }
  function display(state) {
    info.textContent=tr(timer && state==="helperMissing" ? "helperRun" : state);
    info.dataset.helper=state;
    const ready=state==="helperReady";
    if (ready) {
      stopPolling();
      if (requested) localStorage.setItem(pref,"on");
      requested=false;
    }
    box.checked=ready && localStorage.getItem(pref)==="on";
    help.hidden=state==="helperPermission";
    note.textContent=ready ? "" : tr("helperExplain")+" "+tr("helperUnsigned")+" ";
    if(!store && !ready)note.textContent+=tr("helperStoreOnly")+" ";
    actions.hidden=ready || help.hidden;
    retry.hidden=state==="helperPermission" || state==="permDenied";
  }
  async function check() {
    if (busy || !item.isConnected || item.parentElement.hidden) return;
    const id=++revision;
    let timeout;
    try {
      const granted=await chrome.permissions.contains(permission);
      if (id!==revision) return;
      if (!granted) return display("helperPermission");
      const result=await Promise.race([
        chrome.runtime.sendNativeMessage("io.polka.explorer",{action:"ping"}),
        new Promise(resolve=>{timeout=setTimeout(resolve,4000)})
      ]);
      if (id===revision) display(result?.ok ? "helperReady" : "explorerError");
    } catch(e) {
      if (id===revision) display(/forbidden/i.test(e.message) ? "helperRepair" :
        /not found/i.test(e.message) ? "helperMissing" : "explorerError");
    } finally { clearTimeout(timeout); }
  }
  box.onchange = async () => {
    ++revision;
    if (!box.checked) localStorage.removeItem(key+".explorerDropDesktop");
    busy=box.disabled=true;
    requested=false;
    try {
      if (!box.checked) {
        stopPolling();
        localStorage.removeItem(pref);
        await chrome.permissions.remove(permission);
        return display("helperPermission");
      }
      note.textContent=tr("helperExplain")+" ";
      help.hidden=false;
      let granted;
      try { granted=await chrome.permissions.request(permission); }
      catch (err) {
        if (location.pathname==="/newtab/index.html") {
          box.checked=false;
          return permissionPage("explorer");
        }
        throw err;
      }
      if (!granted) return display("permDenied");
      if (!chrome.runtime.sendNativeMessage && location.pathname==="/newtab/index.html")
        return permissionPage("explorer",{retry:"1"});
      requested=true;
    } catch { return display("explorerError"); }
    finally { busy=box.disabled=false; }
    await check();
  };
  window.addEventListener("focus",check);
  paneCleanup=()=>{
    ++revision;
    stopPolling();
    window.removeEventListener("focus",check);
  };
  box.checked=localStorage.getItem(pref)==="on";
  actions.hidden=true;
  return check;
}
function bindFolder(a,link) {
  const path = folderPath(link.url);
  const ext = link.url.endsWith("/") ? "" : documentType(path) || (link.localFile ? "file" : "");
  if (ext && !link.emoji) {
    const badge = a.querySelector(".glyph, .badge");
    if (badge) {
      const label = ext === "file" ? /\.([a-z0-9]{1,4})$/i.exec(path)?.[1] || ext : ext;
      badge.innerHTML = documentGlyph(label);
      if (ext !== "file" && typeof showDocumentIcon === "function") showDocumentIcon(badge, ext);
    }
  }
  if (!link.hideUrl) a.title = path;
  const open = async e => {
    if (e.defaultPrevented || e.button > 1) return;
    e.preventDefault();
    if (ext) {
      if (!e.isTrusted && !a.polkaActivation) return;
      if (location.protocol === "chrome-extension:" && await openInExplorer(path, true, ext === "file")) return;
      window.prompt(tr("documentCopy"), path);
      return;
    }
    if (location.protocol === "file:") {
      window.open(link.url,"_blank","noopener,noreferrer");
      return;
    }
    if (location.protocol === "chrome-extension:") {
      try {
        if (e.isTrusted && await openInExplorer(path)) return;
        await chrome.tabs.create({url:link.url});
        return;
      } catch {}
    }
    window.prompt(tr("folderCopy"), path);
  };
  a.addEventListener("click",open);
  a.addEventListener("auxclick",open);
}

// Resolve only a trusted drop, never probe Explorer on hover.
const localDrop = (() => {
  const groups = new WeakMap();
  let hover, clearTimer;
  const enabled = () => location.protocol === "chrome-extension:" &&
    navigator.platform.startsWith("Win") && localStorage.getItem(key + ".explorer") === "on" &&
    !!globalThis.chrome?.runtime?.sendNativeMessage;
  function clear() {
    clearTimeout(clearTimer);
    hover?.classList.remove("dropTarget");
    hover = null;
  }
  function notice(message) {
    const warning = $("#warning");
    if (warning.textContent && warning.textContent !== warning.dataset.drop) return;
    warning.dataset.drop = message;
    warn(message);
    setTimeout(() => {
      if (warning.textContent === message) warn("");
    }, 6500);
  }
  function add(owner, group, result) {
    if (owner !== current() || dialog.open || guard?.expired ||
        (group && (!owner.groups.includes(group) || group.vault || group.plugin))) return;
    const color = owner.groups.length % palette.length;
    const target = group || owner.groups.find(g => g.localDrops && !g.vault && !g.plugin) ||
      {name:tr("dropFiles"),type:"folder",color,links:[],localDrops:true};
    const known = new Set(target.links.filter(l=>l.folder).map(l=>folderPath(l.url).toLowerCase()));
    const links = [];
    let skipped = result.skipped || 0;
    for (const item of result.items) {
      try {
        if (!/^[a-z]:\\/i.test(item.path) || typeof item.directory !== "boolean") throw Error();
        const url = folderUrl(item.path, item.directory, !item.directory);
        const path = folderPath(url);
        if (known.has(path.toLowerCase())) { skipped++; continue; }
        known.add(path.toLowerCase());
        const name = path.replace(/\\+$/, "").split("\\").pop();
        links.push({name:name.slice(0,100), url, folder:true, color:target.color,
          directory:item.directory || undefined, localFile:!item.directory || undefined});
      } catch { skipped++; }
    }
    if (links.length) {
      if (!owner.groups.includes(target)) owner.groups.push(target);
      target.links.push(...links);
      $("#query").value = "";
      onlyFav = false;
      commit();
    }
    if (skipped) notice(tr("dropSkipped",skipped));
  }
  function verifyPaths(selection, paths) {
    if (!Array.isArray(paths) || selection.length !== paths.length) return null;
    const remaining = [...selection], items = [];
    for (const path of paths) {
      if (!/^[a-z]:\\/i.test(path) || /[<>:"|?*\x00-\x1f]/.test(path.slice(2)) ||
          path.split("\\").some(p => p === ".." || p === ".")) return null;
      const name = path.replace(/\\+$/, "").split("\\").pop();
      const i = remaining.findIndex(item=>item.name.toLowerCase()===name.toLowerCase());
      if (i < 0) return null;
      items.push({path,directory:remaining.splice(i,1)[0].directory});
    }
    return {items};
  }
  function clarify(owner, group, selection) {
    if (owner !== current() || dialog.open || guard?.expired) return;
    modal(tr("dropFiles"), "", () => {
      const paths = input.value.trim().split(/\r?\n/).map(s=>s.trim().replace(/^"(.*)"$/, "$1"));
      const result = verifyPaths(selection,paths);
      if (!result) throw Error(tr("dropPaths"));
      dialog.close();
      add(owner,group,result);
    });
    const input = document.createElement("textarea");
    input.rows = Math.min(6,selection.length+1);
    input.required = true;
    input.style.width = "100%";
    input.placeholder = selection.map(item=>item.name).join("\n");
    const label = preferenceNode("label",tr("dropPaths"));
    label.append(input);
    fields.append(label);
    if (!enabled()) fields.append(preferenceNode("p",tr("dropManual")));
    input.focus();
  }
  async function receive(owner, group, selection) {
    if (!enabled()) return clarify(owner,group,selection);
    const pref=key+".explorerDropDesktop";
    if (!localStorage.getItem(pref)) {
      modal(tr("dropFiles"), "", () => {
        localStorage.setItem(pref,"on");
        dialog.close();
        receive(owner,group,selection);
      },tr("grantAccess"));
      fields.append(preferenceNode("p",tr("dropConsent")));
      actions.prepend(button(tr("dropPaste"),()=>{
        dialog.close();
        clarify(owner,group,selection);
      }));
      return;
    }
    try {
      const result = await chrome.runtime.sendNativeMessage("io.polka.explorer",
        {action:"resolveDrop",selection:JSON.stringify(selection)});
      if (!enabled()) return;
      const verified = result?.ok && verifyPaths(selection,result.items.map(item=>item.path));
      if (verified) add(owner,group,verified);
      else clarify(owner,group,selection);
    } catch { clarify(owner,group,selection); }
  }
  function files(e) {
    return e.isTrusted && !drag && !dialog.open && e.dataTransfer?.types.includes("Files");
  }
  document.addEventListener("dragover", e => {
    if (!files(e) || !navigator.platform.startsWith("Win")) return;
    e.preventDefault();
    e.stopPropagation();
    const card = e.target.closest("#groups article") || document.body;
    if (card !== document.body && !groups.has(card)) {
      clear();
      e.dataTransfer.dropEffect = "none";
      return;
    }
    e.dataTransfer.dropEffect = "copy";
    if (hover !== card) {
      clear();
      hover = card;
      card.classList.add("dropTarget");
    }
    clearTimeout(clearTimer);
    clearTimer=setTimeout(clear,1200);
  }, true);
  document.addEventListener("dragleave", e => {
    if (!e.relatedTarget && hover) clear();
  }, true);
  document.addEventListener("drop", e => {
    if (!files(e) || !navigator.platform.startsWith("Win")) return;
    e.preventDefault();
    e.stopPropagation();
    clear();
    const card = e.target.closest("#groups article");
    if (card && !groups.has(card)) return;

    const entries = Array.from(e.dataTransfer.items).filter(i=>i.kind==="file");
    if (!entries.length || entries.length > 100) return notice(tr("dropLimit"));
    const selection = [];
    for (const item of entries) {
      const entry = item.webkitGetAsEntry?.();
      const file = item.getAsFile();
      if (!file || !entry) return notice(tr("dropHelp"));
      const directory = entry.isDirectory;
      selection.push({name:file.name, directory, size:directory?0:file.size,
        modified:directory?0:file.lastModified});
    }
    receive(current(),groups.get(card),selection);
  }, true);
  return {groups};
})();

// Parse inert markup, then build fresh elements. Never mount the original nodes.
const dashboard = (() => {
  const tags = new Set("div span p h1 h2 h3 h4 b strong i em br hr ul ol li table thead tbody tfoot tr td th pre code small mark time blockquote".split(" "));
  const allowed = new WeakMap();

  const fail = () => { throw Error(tr("tileHelp")); };
  function parse(source) {
    if (typeof source !== "string" || !source.trim() || source.length > 32000) fail();
    source = source.trim();
    const result = document.createDocumentFragment();
    if (/^https?:\/\//i.test(source)) return {url:urlOf(source)};
    const template = document.createElement("template");
    template.innerHTML = source;
    const root = template.content;
    if (root.childNodes.length === 1 && root.firstChild.localName === "iframe") {
      const src = root.firstChild.getAttribute("src")?.trim();
      if (!/^https?:\/\//i.test(src) || root.firstChild.hasAttribute("srcdoc")) fail();
      return {url:urlOf(src)};
    }
    let count = 0;
    function copy(parent, node, depth) {
      if (++count > 1500 || depth > 32) fail();
      if (node.nodeType === Node.TEXT_NODE) return parent.append(node.data);
      if (node.nodeType === Node.COMMENT_NODE) return;
      if (!tags.has(node.localName) || node.namespaceURI !== "http://www.w3.org/1999/xhtml") fail();
      const safe = document.createElement(node.localName);
      for (const child of node.childNodes) copy(safe,child,depth+1);
      parent.append(safe);
    }
    for (const child of root.childNodes) copy(result,child,0);
    if (!result.textContent.trim()) fail();
    return {content:result};
  }
  function validInterval(seconds) {
    return Number.isInteger(seconds) && (seconds === 0 || (seconds >= 10 && seconds <= 86400));
  }
  function validate(p) {
    const {source,height,seconds} = p;
    if (p.version !== (p.clip ? 2 : 1) || !Number.isInteger(height) || height<100 || height>1200 ||
        !validInterval(seconds)) fail();
    if (p.clip) {
      if (typeof source!=="string" || source.length>4096) fail();
      return {view:"dashboard",version:2,source:webClip.address(source),height,seconds,clip:webClip.validate(p.clip)};
    }
    const {url} = parse(source);
    return {view:"dashboard",version:1,source:url || source.trim(),height,seconds:url?seconds:0};
  }
  function editor(g,clip=!!g?.plugin.clip) {
    const old = g?.plugin;
    const extra=clip?
      '<div class="clipBar"><button type="button" id="clipPick">'+tr("clipPick")+'</button><select id="clipMode" aria-label="'+tr("clipTitle")+'"><option value="static">'+tr("clipStatic")+'</option><option value="dynamic">'+tr("clipDynamic")+'</option></select></div>'+
      '<label id="clipPolicyRow" hidden>'+tr("clipPolicy")+'<select id="clipPolicy"><option value="">'+tr("clipChooseTab")+'</option><option value="existing">'+tr("clipExisting")+'</option><option value="temporary">'+tr("clipTemporary")+'</option></select></label>'+
      '<label>CSS<input id="clipSelector" required maxlength="512" placeholder="article"></label>'+
      '<div class="tileInputs"><label>'+tr("clipLimit")+'<input id="clipLimit" type="number" required min="1" max="50"></label>'+
      '<label>'+tr("clipView")+'<select id="clipLayout"><option value="reader">'+tr("clipReader")+'</option><option value="structure">'+tr("clipStructure")+'</option></select></label></div>'
      : '<small>'+tr("tileHelp")+'</small>';
    modal(tr(clip?"clipTitle":"dashboardTile"),nameField(g)+
      '<label>'+(clip?"URL":"URL / iframe / HTML")+'<textarea required maxlength="'+(clip?4096:32000)+'" id="tileSource" rows="4"></textarea></label>'+
      extra+'<div class="tileInputs"><label>'+tr("tileHeight")+
      '<input type="number" id="tileHeight" min="100" max="1200" required></label><label>'+tr("tileTimer")+
      '<input type="number" id="tileTimer" min="0" max="86400" required></label></div><small>'+tr(clip?"clipPickHelp":"tileNote")+'</small>'+
      (clip?'<div class="clipBar"><button type="button" id="clipTest">'+tr("clipTest")+'</button><button type="button" hidden id="clipSimilar">'+tr("clipSimilar")+'</button><span id="clipStatus" role="status"></span></div><div class="webClip" id="clipPreview"></div>':''),
      () => {
        const name = titleValue();
        if (!$("#tileTimer").disabled && !validInterval($("#tileTimer").valueAsNumber))
          throw Error(tr("refreshHint"));
        const plugin = validate({version:clip?2:1,clip:clip?webClip.options():undefined,source:$("#tileSource").value,height:$("#tileHeight").valueAsNumber,seconds:$("#tileTimer").disabled ? 0 : $("#tileTimer").valueAsNumber});
        if (g) {
          if (old.source !== plugin.source || old.seconds !== plugin.seconds || JSON.stringify(old.clip)!==JSON.stringify(plugin.clip)) {
            allowed.delete(g);
            try { localStorage.removeItem(key + ".dashboard." + g.syncId); } catch {}
          }
          Object.assign(g,{name,plugin});
        }
        else current().groups.push({syncId:crypto.randomUUID(),name,plugin,type:"code",color:2,links:[]});
        resetView();
        commit();
      },tr("save"),g ? ()=>confirmChange(tr("delGroup"),g.name,()=>{
        current().groups.splice(current().groups.indexOf(g),1);
        commit();
      }) : null);
    $("#tileSource").value = old?.source || "";
    $("#tileHeight").value = old?.height ?? 260;
    $("#tileTimer").value = old?.seconds ?? (clip?3600:0);
    if(clip){
      $("#tileTimer").parentElement.append(preferenceNode("small",tr("refreshHint")));
      const left=preferenceNode("div","","clipControls");
      const preview=$("#clipPreview");
      for(const child of Array.from(fields.children)) if(child!==preview)left.append(child);
      fields.prepend(left);
      return webClip.controls(old);
    }
    const source = $("#tileSource");
    source.oninput = () => {
      const html = /^<(?!iframe\b)/i.test(source.value.trim());
      $("#tileTimer").disabled = html;
    };
    source.oninput();
  }
  function consent(g, value) {
    const id = key + ".dashboard." + g.syncId;
    const match = g.plugin.clip ? JSON.stringify(g.plugin) : JSON.stringify([g.plugin.source, g.plugin.seconds]);
    if (guard?.active) {
      if (value === undefined) return allowed.get(g) === match;
      return allowed.set(g,value ? match : false);
    }
    if (value === undefined) {
      if (allowed.has(g)) return allowed.get(g) === match;
      try { return !!g.syncId && localStorage.getItem(id) === match; }
      catch { return false; }
    }
    allowed.delete(g);
    try {
      if (!g.syncId) { if (value) allowed.set(g, match); }
      else if (value) localStorage.setItem(id, match);
      else localStorage.removeItem(id);
    } catch { allowed.set(g, value ? match : false); }
  }
  function mount(card,g) {
    const p = g.plugin, {url,content} = parse(p.source);
    const body = preferenceNode("div","","tileBody");
    card.classList.add("dashboardTile");
    card.querySelector(".top small").remove();
    body.style.height = p.height+"px";
    card.append(body);
    if (!url) {
      body.append(content);
      return;
    }
    const foot = preferenceNode("div","","tileFoot");
    const external = preferenceNode("a",new URL(url).host);
    external.href = url;
    external.target = "_blank";
    external.rel = "noopener noreferrer";
    external.title = url;
    card.append(foot);
    if(p.clip)return webClip.mount(g,body,foot,external,schedule,consent);
    function load() {
      const frame = document.createElement("iframe");
      frame.title = g.name;
      frame.setAttribute("sandbox","allow-scripts");
      frame.referrerPolicy = "no-referrer";
      frame.src = url;
      body.replaceChildren(frame);
      if (p.seconds) body.dataset.next = String(Date.now()+p.seconds*1000);
      schedule();
      foot.replaceChildren(external,button(tr("pluginRefresh"),load,"prefUpdate"),button(tr("tileStop"),()=>{
        consent(g,false);
        promptLoad();
      },"close"));
    }
    function promptLoad() {
      delete body.dataset.next;
      schedule();
      body.replaceChildren(preferenceNode("p",tr("tileConsent")),preferenceNode("code",url),
        button(tr("tileAllow"),()=>{
          consent(g,true);
          load();
        }));
      foot.replaceChildren(external);
    }
    if (consent(g)) load(); else promptLoad();
    if (p.seconds) body.tick = () => {
      if (Date.now() >= Number(body.dataset.next)) load();
    };
  }
  const scheduled = ".tileBody[data-next],.pContent[data-next],.tvCards[data-next]";
  function tick() {
    if (!document.hidden) document.querySelectorAll(scheduled).forEach(el => el.tick?.());
  }
  let timer;
  function schedule() {
    if (document.hidden || !document.querySelector(scheduled)) {
      clearInterval(timer);
      timer = undefined;
    } else timer ??= setInterval(tick, 1000);
  }
  document.addEventListener("visibilitychange",()=>{ schedule(); tick(); });
  return {editor,validate,mount,schedule,consent,validInterval};
})();
// One explicit decision per step. Only the affirmative button may request access.
function permissionGuide(panel,steps,start,manual) {
  let index=start==="complete" ? steps.length : Math.max(0,steps.findIndex(s=>s.note===start)), generation=0;
  const iconsByStep={permBooks:"star",permHints:"search",permMusic:"prefMusic",
    permPreview:"globe",permDav:"cloud",permJson:"prefDisk",dailyHelp:"prefDisk",
    permFolder:"folder",tileConsent:"globe",permActive:"plus",permSearch:"search"};
  function draw(i) {
    index=i;
    const token=++generation;
    panel.replaceChildren();
    fields.scrollTop=0;
    const top=preferenceNode("div","","guideProgress");
    const progress=document.createElement("progress");
    progress.max=steps.length;
    progress.value=Math.min(index+1,steps.length);
    const caption=tr("guideStep",progress.value,steps.length);
    progress.setAttribute("aria-label",caption);
    top.append(preferenceNode("span",caption),progress);
    const heading=preferenceNode("h3");
    heading.tabIndex=-1;
    const nav=preferenceNode("div","","guideNav");
    const previous=button(tr("back"),()=>draw(index-1));
    previous.disabled=!index;
    nav.append(previous);
    panel.append(top,heading);
    if (index===steps.length) {
      heading.textContent=tr("guideEnd");
      panel.append(preferenceNode("p",tr("guideReview")),nav);
      nav.append(button(tr("accessDone"),manual,"","primary"));
      heading.focus({preventScroll:true});
      return;
    }
    const step=steps[index];
    heading.innerHTML=icon(iconsByStep[step.note] || "lock",23);
    heading.append(step.title);
    const explanation=preferenceNode("p",tr("why_"+step.note));
    panel.append(explanation);
    if (step.detail) panel.append(preferenceNode("p",tr(step.detail),"guideDetail"));
    const source=step.item?.querySelector("select");
    const select=source?.cloneNode(true);
    if (select) {
      select.selectedIndex=source.selectedIndex;
      select.onchange=()=>{
        source.selectedIndex=select.selectedIndex;
        source.onchange();
        draw(index);
        panel.querySelector("select").focus();
      };
      panel.append(select);
    }
    const scope=preferenceNode("div","","guideScope");
    const status=preferenceNode("div","","guideStatus");
    status.setAttribute("role","status");
    const next=button(tr("guideNext"),()=>draw(index+1));
    next.id="guideNext";
    const allow=button(tr("grantAccess"),async()=>{
      if (!action || allow.disabled) return;
      allow.disabled=next.disabled=previous.disabled=true;
      if (select) select.disabled=true;
      try {
        const granted=await action();
        if (generation!==token || !panel.isConnected) return;
        if (granted===true) ready(tr("permReady"));
        else if (granted===false) denied();
      } catch(e) {
        if (generation!==token || !panel.isConnected) return;
        if (step.access && location.pathname==="/newtab/index.html" && /gesture|user activation|cannot be called/i.test(e.message)) {
          return permissionPage("permissions",{step:step.note,choice:source?.value || ""});
        }
        denied();
      } finally {
        previous.disabled=!index;
        next.disabled=false;
        allow.disabled=false;
        if (select) select.disabled=false;
      }
    },"","primary");
    allow.id="guideAllow";
    allow.hidden=true;
    nav.append(next,allow);
    panel.append(scope,status,nav);
    let action;
    function ready(message) {
      status.textContent=message;
      allow.hidden=true;
      next.className="primary";
      next.textContent=next.title=tr("guideNext");
    }
    function offer(run,message=tr("guideAsk"),label=tr("grantAccess")) {
      action=run;
      status.textContent=message;
      allow.textContent=allow.title=label;
      allow.hidden=false;
      next.className="";
      next.textContent=next.title=tr("guideSkip");
    }
    function denied() {
      status.textContent=tr("permDenied");
      status.classList.add("denied");
    }
    function setup() {
      offer(async()=>{
        const pending=step.setup();
        const back=$("#prefBack");
        if (back && dialog.dataset.section==="permissions") {
          // Capture before resetPreferences removes the panel. A sidebar change
          // or Back detaches this button, so a later close cannot resume it.
          const resume=async()=>{
            if (!back.isConnected || dialog.open) return;
            if (step.note==="permJson") await jsonSync.ready();
            await Promise.resolve();
            if (!dialog.open) settings("permissions",steps[index+1]?.note || "complete");
          };
          dialog.addEventListener("close",resume,{once:true,capture:true});
          back.onclick=()=>{
            dialog.removeEventListener("close",resume,true);
            settings("permissions",step.note);
          };
        }
        await pending;
      },tr("guideSetup"),tr("settings"));
    }
    async function inspect() {
      if (step.explorer) {
        offer(()=>$("#permissionGroups [value=files]").click(),"",tr("settings"));
        return;
      }
      if (step.access) {
        const target=await step.access();
        if (!target) return setup();
        scope.textContent=[...target.permissions || [],...target.origins || []].join(" · ");
        if (await chrome.permissions.contains(target)) return ready(tr("permReady"));
        offer(async()=>{
          const granted=await chrome.permissions.request(target);
          step.check?.();
          return granted;
        });
      } else if (step.handle) {
        const info=await step.handle();
        if (!info) return setup();
        const {handle,readOnly}=info;
        const mode={mode:readOnly?"read":"readwrite"};
        scope.textContent=handle.name;
        if (await handle.queryPermission(mode)==="granted") return ready(tr("permReady"));
        offer(async()=>await handle.requestPermission(mode)==="granted");
      } else if (step.tile) {
        const group=step.tile();
        scope.textContent=group.plugin.source;
        if(group.plugin.clip?.dynamic)panel.querySelector(".guideDetail").textContent=webClip.info(group.plugin.clip);
        if (dashboard.consent(group)) return ready(tr("permReady"));
        offer(()=>{
          dashboard.consent(group,true);
          render();
          source.onchange();
          return dashboard.consent(group);
        });
      } else if (step.setup) setup();
      else ready(tr("guideBuiltIn"));
    }
    inspect().catch(()=>{denied();next.className="primary";});
    if (i || panel.contains(document.activeElement)) heading.focus({preventScroll:true});
  }
  draw(index);
  return ()=>draw(index);
}

// Permissions are local browser state. Recheck on entry, request only on a click.
function permissionsPanel(startStep) {
  const steps=[];
  const params=new URLSearchParams(location.search);
  const resume=startStep || (params.get("feature")==="permissions" ? params.get("step") : "");
  const guide=preferenceNode("div","","permissionGuide");
  guide.id="permissionGuide";
  const lists = new Map();
  function list(id, title) {
    const node = preferenceNode("div", "", "permissionsList");
    node.setAttribute("aria-label", title);
    lists.set(id, node);
    return node;
  }
  const browser = list("browser", tr("browser"));
  const sites = list("sites", tr("permSites"));
  const files = list("files", tr("permFiles"));
  function show(id) {
    for (const [key,node] of lists) node.hidden = key !== id;
    guide.hidden=id!=="guide";
    if (id==="files") checkExplorer?.();
    fields.scrollTop = 0;
  }
  function hint(title,note) {
    const help = preferenceNode("span","?","permissionHelp");
    help.tabIndex = 0;
    help.setAttribute("role","button");
    help.setAttribute("aria-label",title+" · "+tr("prefHelp"));
    const tip = preferenceNode("div",tr("why_"+note),"permissionTip");
    tip.id = "why-"+note;
    if (!tip.showPopover) { help.title=tip.textContent; return [help]; }
    tip.setAttribute("popover","auto");
    tip.setAttribute("role","tooltip");
    help.setAttribute("aria-describedby",tip.id);
    function hide() { if (tip.matches(":popover-open")) tip.hidePopover(); }
    function showTip() {
      if (!tip.showPopover) { help.title=tip.textContent; return; }
      if (!tip.matches(":popover-open")) tip.showPopover();
      const r=help.getBoundingClientRect();
      tip.style.left=Math.max(10,Math.min(innerWidth-tip.offsetWidth-10,r.left-10))+"px";
      tip.style.top=(r.bottom+tip.offsetHeight+16<innerHeight?r.bottom+7:r.top-tip.offsetHeight-7)+"px";
    }
    help.onmouseenter=help.onfocus=help.onclick=showTip;
    help.onblur=help.onmouseleave=hide;
    help.onkeydown=e=>{
      if (e.key==="Enter" || e.key===" ") {e.preventDefault();showTip();}
      if (e.key==="Escape") {e.preventDefault();hide();}
    };
    return [help,tip];
  }
  function row(parent, title, note, fn, text = tr("grantAccess")) {
    const item = preferenceNode("section");
    const copy = preferenceNode("div");
    const heading=preferenceNode("strong",title);
    heading.append(...hint(title,note==="unsupported" ? "permJson" : note));
    copy.append(heading,preferenceNode("p",tr(note)));
    item.append(copy);
    parent.append(item);
    if (fn) item.append(button(text,fn));
    return item;
  }
  if (onlineHints.extension) {
    const manifest = chrome.runtime.getManifest();
    const optional = manifest.optional_permissions || [];
    const api = chrome.permissions;
    function request(parent,title,note,access) {
      const item = row(parent,title,note,async()=>{
        control.disabled = true;
        const target = access();
        try {
          if (!await api.request(target)) {
            status.textContent = tr("permDenied");
            control.disabled = false;
            return;
          }
          await check();
        } catch {
          if (location.pathname === "/newtab/index.html") return permissionPage("permissions");
          status.textContent = tr("permDenied");
          control.disabled = false;
        }
      });
      const control = item.querySelector("button");
      const status = preferenceNode("span");
      item.firstChild.append(status);
      let sequence = 0;
      async function check() {
        const seq = ++sequence;
        const target = access();
        let ok = false;
        try { ok = await api.contains(target); } catch {}
        if (seq !== sequence) return;
        control.textContent = ok ? tr("permReady") : tr("grantAccess");
        control.disabled = ok;
        status.textContent = target.origins?.join(", ") || "";
      }
      check();
      if (note!=="permDav") steps.push({item,title,note,access,check,detail:note});
      return {item,check};
    }
    if (manifest.permissions?.includes("storage")) steps.push({title:tr("masterTitle")+" · storage",note:"guideStore"});
    if (manifest.permissions?.includes("alarms")) steps.push({title:tr("guideAlarm")+" · alarms",note:"guideAlarm"});
    if (manifest.permissions?.includes("storage")) row(browser, tr("masterTitle"),"masterSession",passwordSettings,tr("settings"));
    if (manifest.permissions?.includes("activeTab")) {
      row(browser,"activeTab","permActive");
      steps.push({title:tr("guideActive")+" · activeTab",note:"permActive"});
    }
    if (manifest.permissions?.includes("search")) {
      row(browser,tr("search"),"permSearch");
      steps.push({title:tr("search"),note:"permSearch"});
    }
    if (optional.includes("bookmarks")) request(browser, tr("bookmarks"),"permBooks",()=>({permissions:["bookmarks"]}));
    if (musicRemote.enabled && optional.includes("scripting")) {
      const picker = document.createElement("select");
      picker.setAttribute("aria-label",tr("music"));
      for (const [host,label] of musicRemote.services) picker.add(new Option(label,host));
      if (musicRemote.services.has(musicRemote.current())) picker.value = musicRemote.current();
      const music = request(sites, tr("music")+" · scripting","permMusic",()=>musicRemote.access(picker.value));
      music.item.firstChild.append(picker);
      picker.onchange = music.check;
    }
    if (onlineHints.permission) {
      const picker = document.createElement("select");
      picker.setAttribute("aria-label",tr("search"));
      for (const id of Object.keys(onlineHints.sources)) picker.add(new Option(id[0].toUpperCase()+id.slice(1),id));
      if (Object.hasOwn(onlineHints.sources,$("#engine").value)) picker.value = $("#engine").value;
      const hints = request(sites, tr("search"),"permHints",()=>onlineHints.permission(picker.value));
      hints.item.firstChild.append(picker);
      picker.onchange = hints.check;
    }
    if (manifest.optional_host_permissions?.includes("https://*/*")) {
      request(sites, tr("hoverPreview"),"permPreview",()=>linkPreviews.access);
    }
    if (webDav.enabled) {
      steps.push({title:"WebDAV · Nextcloud",note:"permDav",access:()=>webDav.active()?webDav.connectionGrant():null,setup:webDav.showSettings});
      if (webDav.active()) {
        webDav.connectionGrant().then(access=>{
          if (access && files.isConnected) request(files, "WebDAV · Nextcloud","permDav",()=>access);
        }).catch(()=>{});
      } else row(files, "WebDAV · Nextcloud","permDav",webDav.showSettings,tr("settings"));
    }
  }
  if (jsonSync.supported) row(files, tr("sync"),"permJson",jsonSync.request,tr("retry"));
  else row(files, tr("sync"),"unsupported");
  if (dailyCopies.supported) row(files, tr("dailyTitle"),"dailyHelp",dailyCopies.request,tr("retry"));
  const checkExplorer=explorerSetting(row(files, tr("localFolder"),"permFolder",() => linkForm(),tr("add")));
  if (jsonSync.supported) steps.push({title:tr("sync"),note:"permJson",handle:jsonSync.fileAccess,setup:jsonSync.settings});
  if (dailyCopies.supported) steps.push({title:tr("dailyTitle"),note:"dailyHelp",handle:async()=>{
    const c=await jsonSync.dailyConfig();
    return c && {handle:c.root};
  },setup:dailyCopies.settings});
  if (files.querySelector("#useExplorer")) steps.push({title:tr("explorerTitle"),note:"permFolder",detail:"guideHelper",explorer:true});
  else steps.push({title:tr("localFolder"),note:"guidePath"});
  const tiles = current().groups.filter(g => g.plugin?.view === "dashboard" && /^https?:\/\//i.test(g.plugin.source));
  if (!tiles.length) {
    row(sites, tr("dashboardTile"),"tileConsent",()=>dashboard.editor(),tr("add"));
    steps.push({title:tr("dashboardTile"),note:"tileConsent",detail:"tileConsent",setup:()=>dashboard.editor()});
  } else {
    const item = row(sites, tr("dashboardTile"),"tileConsent",()=>{
      const g = tiles[picker.selectedIndex];
      dashboard.consent(g,!dashboard.consent(g));
      render();
      update();
    },tr("tileAllow"));
    const picker = document.createElement("select");
    picker.setAttribute("aria-label",tr("dashboardTile"));
    for (const g of tiles) picker.add(new Option(g.name));
    const address = preferenceNode("span");
    item.firstChild.append(picker,address);
    function update() {
      const g = tiles[picker.selectedIndex];
      item.querySelector("p").textContent=g.plugin.clip?.dynamic?webClip.info(g.plugin.clip):tr("tileConsent");
      address.textContent = g.plugin.source;
      item.lastChild.textContent = tr(dashboard.consent(g) ? "tileStop" : "tileAllow");
    }
    picker.onchange = update;
    update();
    steps.push({title:tr("dashboardTile"),note:"tileConsent",item,tile:()=>tiles[picker.selectedIndex],detail:"tileConsent"});
  }
  if (!browser.childElementCount) lists.delete("browser");
  let selected="guide";
  const manual=lists.has("browser")?"browser":"files";
  const pick=steps.find(s=>s.note===resume)?.item?.querySelector("select");
  if (pick && Array.from(pick.options).some(o=>o.value===params.get("choice"))) {
    pick.value=params.get("choice");
    pick.onchange();
  }
  const options = Array.from(lists, ([id,node]) => [id,node.getAttribute("aria-label")]);
  options.unshift(["guide",tr("guideTitle")]);
  const switcher = choiceRow("permissionGroups", "", options, () => selected, id => {
    selected = id;
    show(id);
    if (id==="guide") refresh();
  });
  switcher.firstElementChild.setAttribute("aria-label",tr("permTitle"));
  fields.append(switcher,guide,...lists.values());
  const refresh=permissionGuide(guide,steps,resume,()=>switcher.querySelector('[value="'+manual+'"]').click());
  show(selected);
}
