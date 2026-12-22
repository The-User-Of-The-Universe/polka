// A local path is a bookmark, never a source for favicons or previews.
function folderUrl(input) {
  let path = input.trim();
  const fail = () => { throw Error(tr("folderHelp")); };
  if (/^file:/i.test(path)) {
    if (!/^file:\/\/\//i.test(path)) fail();
    const url = new URL(path);
    if (url.host || url.search || url.hash) fail();
    path = decodeURIComponent(url.pathname);
  }
  if (/^[a-z]:[\\/]/i.test(path)) path = "/" + path;
  if (/^\/[a-z]:[\\/]/i.test(path)) path = path.replaceAll("\\", "/");
  if (!path.startsWith("/") || /^\/[\\/]/.test(path) || /[\x00-\x1f\\]/.test(path) ||
      path.split("/").some(part => part === "." || part === "..")) fail();
  const url = new URL("file:///");
  url.pathname = path.replaceAll("%","%25").replace(/\/?$/, "/");
  return url.href;
}
function folderPath(url) {
  return decodeURIComponent(new URL(url).pathname).replace(/^\/([A-Za-z]:\/.*)$/,(_,p)=>p.replaceAll("/","\\"));
}
async function openInExplorer(path) {
  if (localStorage.getItem(key + ".explorer") !== "on" || !/^[a-z]:\\/i.test(path)) return false;
  try {
    const result = await chrome.runtime.sendNativeMessage("io.polka.explorer",{action:"open",path});
    return result?.ok === true;
  } catch { return false; }
}
function explorerSetting(item) {
  if (location.protocol !== "chrome-extension:" || !navigator.platform.startsWith("Win") ||
      !chrome.runtime.getManifest().optional_permissions?.includes("nativeMessaging")) return;
  const label = preferenceNode("label",tr("explorerTitle"),"explorerChoice");
  const box = document.createElement("input");
  box.type = "checkbox";
  box.id = "useExplorer";
  const pref = key + ".explorer";
  box.checked = localStorage.getItem(pref) === "on";
  const info = preferenceNode("span");
  label.append(box);
  item.firstChild.append(label,info);
  box.onchange = async () => {
    const permission = {permissions:["nativeMessaging"]};
    box.disabled = true;
    info.textContent = "";
    try {
      if (!box.checked) {
        localStorage.removeItem(pref);
        await chrome.permissions.remove(permission);
        return;
      }
      let granted;
      try { granted = await chrome.permissions.request(permission); }
      catch (err) {
        if (location.pathname === "/newtab/index.html") {
          box.checked = false;
          return permissionPage("explorer");
        }
        throw err;
      }
      if (!granted) throw Error(tr("permDenied"));
      if (!chrome.runtime.sendNativeMessage && location.pathname==="/newtab/index.html")
        return permissionPage("explorer",{retry:"1"});
      const result = await chrome.runtime.sendNativeMessage("io.polka.explorer",{action:"ping"});
      if (!result?.ok) throw Error();
      localStorage.setItem(pref,"on");
    } catch (error) {
      box.checked = false;
      localStorage.removeItem(pref);
      info.textContent = error.message===tr("permDenied") ? error.message : tr("explorerError")+" "+error.message;
    } finally { box.disabled = false; }
  };
}
function bindFolder(a,link) {
  const path = folderPath(link.url);
  if (!link.hideUrl) a.title = path;
  const open = async e => {
    if (e.defaultPrevented || e.button > 1) return;
    e.preventDefault();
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
  function validate(p) {
    const {source,height,seconds} = p;
    if (p.version !== 1 || !Number.isInteger(height) || height<100 || height>1200 ||
        !Number.isInteger(seconds) || (seconds!==0 && (seconds<10 || seconds>86400))) fail();
    const {url} = parse(source);
    return {view:"dashboard",version:1,source:url || source.trim(),height,seconds:url?seconds:0};
  }
  function editor(g) {
    const old = g?.plugin;
    modal(tr("dashboardTile"),nameField(g)+
      '<label>URL / iframe / HTML<textarea required maxlength="32000" id="tileSource" rows="4"></textarea></label>'+
      '<small>'+tr("tileHelp")+'</small><div class="tileInputs"><label>'+tr("tileHeight")+
      '<input type="number" id="tileHeight" min="100" max="1200" required></label><label>'+tr("tileTimer")+
      '<input type="number" id="tileTimer" min="0" max="86400" required></label></div><small>'+tr("tileNote")+'</small>',
      () => {
        const name = titleValue();
        const plugin = validate({version:1,source:$("#tileSource").value,height:$("#tileHeight").valueAsNumber,seconds:$("#tileTimer").disabled ? 0 : $("#tileTimer").valueAsNumber});
        if (g) {
          if (old.source !== plugin.source || old.seconds !== plugin.seconds) {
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
    $("#tileTimer").value = old?.seconds ?? 0;
    const source = $("#tileSource");
    source.oninput = () => {
      const html = /^<(?!iframe\b)/i.test(source.value.trim());
      $("#tileTimer").disabled = html;
    };
    source.oninput();
  }
  function consent(g, value) {
    const id = key + ".dashboard." + g.syncId;
    const match = JSON.stringify([g.plugin.source, g.plugin.seconds]);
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
  function tick() {
    if (!document.hidden) document.querySelectorAll(".tileBody[data-next]").forEach(el=>el.tick?.());
  }
  let timer;
  function schedule() {
    clearInterval(timer);
    if (!document.hidden && document.querySelector(".tileBody[data-next]")) timer = setInterval(tick,1000);
  }
  document.addEventListener("visibilitychange",()=>{ schedule(); tick(); });
  return {editor,validate,mount,schedule,consent};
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
  explorerSetting(row(files, tr("localFolder"),"permFolder",() => linkForm(),tr("add")));
  if (jsonSync.supported) steps.push({title:tr("sync"),note:"permJson",handle:jsonSync.fileAccess,setup:jsonSync.settings});
  if (dailyCopies.supported) steps.push({title:tr("dailyTitle"),note:"dailyHelp",handle:async()=>{
    const c=await jsonSync.dailyConfig();
    return c && {handle:c.root};
  },setup:dailyCopies.settings});
  if (files.querySelector("#useExplorer")) steps.push({title:tr("explorerTitle"),note:"permFolder",access:()=>({permissions:["nativeMessaging"]}),detail:"guideHelper"});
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
