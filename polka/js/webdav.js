// WebDAV is opt-in and available only in a packaged extension.
const webDav = (() => {
  const enabled = !!window.polkaLocale && !!navigator.locks && !!window.indexedDB;
  const marker = key + ".webdav", lock = "polka-json:/newtab/index.html|" + key;
  let db, timer, running = 0, message = "", failed = false;
  const active = () => enabled && localStorage.getItem(marker) === "1";
  function open() {
    return db ??= new Promise((resolve,reject) => {
      const request = indexedDB.open("polka-dav",1);
      request.onupgradeneeded = () => request.result.createObjectStore("sync");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  async function store(value) {
    const database = await open();
    return new Promise((resolve,reject) => {
      const tx = database.transaction("sync",value === undefined ? "readonly" : "readwrite");
      const table = tx.objectStore("sync");
      const op = value === undefined ? table.get(key) : value === null ? table.delete(key) : table.put(value,key);
      tx.oncomplete = () => resolve(op.result);
      tx.onabort = () => reject(tx.error);
    });
  }
  function notify(text,error = false) {
    message = text;
    failed = error;
    for (const el of document.querySelectorAll("#davStatus,#davInfo")) {
      el.textContent = "WebDAV · " + text;
      el.dataset.level = error ? "error" : "ok";
    }
  }
  function footer(foot) {
    if (!active()) return;
    const badge = button("",showSettings);
    badge.id = "davStatus";
    foot.prepend(badge);
    notify(message || tr("waiting"),failed);
  }
  function ensure(test,reason="davInvalid") {
    if (!test) throw Error(tr(reason));
  }
  function endpoint(value) {
    const url = new URL(value);
    ensure(url.protocol === "https:" && !url.username && !url.password &&
      !url.hash && !url.search && !/\.json\/?$/i.test(url.pathname),"davUrl");
    url.pathname = url.pathname.replace(/\/*$/,"/") + "polka-sync.json";
    return url.href;
  }
  const grant = url => ({origins:[new URL(url).origin+"/*"]});
  async function request(config, extra = {}, payload) {
    const headers = new Headers(extra);
    const bytes = new TextEncoder().encode(config.user+":"+config.password);
    headers.set("Authorization","Basic "+btoa(String.fromCharCode(...bytes)));
    if (payload) headers.set("Content-Type","application/json");
    const res = await fetch(config.url,{
      method:payload ? "PUT" : "GET", headers, body:payload,
      credentials:"omit", referrerPolicy:"no-referrer", redirect:"error",
      cache:"no-store", signal:AbortSignal.timeout(18000),
    });
    if ([401,403].includes(res.status)) throw Error(tr("davDenied"));
    return res;
  }
  function validate(profiles) {
    check({version:2,profiles,active:0});
    davTree.identify(profiles,true);
    return profiles;
  }
  function available() {
    return !storageInvalid && raw === localStorage.getItem(key) && !drag &&
      (!dialog.open || !!$("#davInfo") || quickSave);
  }
  // Journal both sides before PUT. A lost response can then be recognized
  // after restart, even if a second client has committed in the meantime.
  async function exchange(c) {
    ensure(await chrome.permissions.contains(grant(c.url)),"access");
    for (let attempt=0;attempt<4;attempt++) {
      const unchanged = !c.pending && c.etag && davTree.same(state.profiles,c.base);
      const res = await request(c,unchanged ? {"If-None-Match":c.etag} : {});
      if (unchanged && res.status === 304) {
        if (!available() || !davTree.same(state.profiles,c.base)) return changed();
        c.time = Date.now();
        await store(c);
        return showResult(c);
      }
      const create = res.status === 404 && !c.base;
      ensure(create || res.status === 200,"davInvalid");
      let etag = res.headers.get("ETag");
      ensure(create || /^"[^"]+"$/.test(etag || ""),"davTag");
      const doc = create ? {polkaDav:1,collection:crypto.randomUUID(),profiles:[],writes:[]} : await res.json();
      ensure(doc?.polkaDav === 1 && typeof doc.collection === "string" &&
        (!c.collection || c.collection === doc.collection) && Array.isArray(doc.writes));
      const remote = create ? [] : validate(doc.profiles);
      if (!available()) return notify(tr("davWait"));
      let before = raw;
      const original = structuredClone(state);
      const local = structuredClone(state.profiles);
      if (!c.base && !before && remote.length) local.length = 0;
      davTree.identify(local);
      const applied = c.pending && doc.writes.includes(c.pending.token);
      if (!c.base && !applied) davTree.pair(local,remote);
      if (local.length && !davTree.same(original.profiles,local)) {
        // Persist identity before network I/O, even if the tab closes during PUT.
        state = {...original,profiles:local};
        saveLocal(state);
        before = raw;
        render();
      }
      const base = applied ? c.pending.local : c.base || [];
      const {profiles,conflicts} = davTree.merge(base,local,remote);
      validate(profiles);
      const selected = local[original.active]?.syncId;
      const next = {...original,profiles,active:Math.max(0,profiles.findIndex(p=>p.syncId===selected))};
      const write = !davTree.same(davTree.compactProfiles(profiles), davTree.compactProfiles(remote));
      const change = !davTree.same(original,next);
      if (conflicts) c.conflict = true;
      if ((change || write) && (!c.history.length || !davTree.same(c.history[0].local,original))) {
        c.history.unshift({local:original,remote,time:Date.now()});
        c.history.length = Math.min(c.history.length,5);
      }
      if (write) {
        const token = crypto.randomUUID();
        c.pending = {token,local};
        const packed = davTree.forServer(profiles,remote);
        const body = JSON.stringify({polkaDav:1,polkaVersion,collection:doc.collection,profiles:packed,writes:[...doc.writes.slice(-63),token]});
        await store(c);
        if (!available() || before !== raw) return changed();
        const put = await request(c,create ? {"If-None-Match":"*"} : {"If-Match":etag},body);
        if (put.status === 412) continue;
        ensure([200,201,204].includes(put.status));
        const verify = await request(c);
        ensure(verify.status===200 && /^"[^"]+"$/.test(verify.headers.get("ETag") || ""),"davTag");
        etag = verify.headers.get("ETag");
        const committed = await verify.json();
        ensure(committed?.collection===doc.collection && committed.writes?.includes(token));
        if (!davTree.same(committed.profiles,packed)) continue;
      }
      if (before !== raw || !available()) return changed();
      if (change || !davTree.same(state.profiles,profiles)) {
        // Save recovery copies before changing local storage, including on pulls.
        await store(c);
        if (before !== raw || !available()) return changed();
        saveLocal(next);
        state = next;
        render();
      }
      c.base = profiles;
      c.etag = etag;
      c.collection = doc.collection;
      delete c.pending;
      c.time = Date.now();
      await store(c);
      showResult(c);
      return;
    }
    throw Error(tr("davWait"));
  }
  function showResult(c) {
    const time = new Date(c.time).toLocaleTimeString(language);
    notify(c.conflict ? tr("davConflict") : tr("saved")+" "+time,!!c.conflict);
  }
  async function run(force=false) {
    // Forced saves must queue behind an in-flight poll, including on startup.
    if (!active() || (running && !force)) return;
    running++;
    try {
      await navigator.locks.request(lock,async () => {
        if (!active() || !available()) return;
        const c = await store();
        ensure(c);
        if (!force && !c.pending && Date.now()-c.time < 15000 && davTree.same(state.profiles,c.base)) {
          showResult(c);
          return;
        }
        notify(tr("waiting"));
        await exchange(c);
      });
    } catch (err) {
      notify(err instanceof TypeError || err.name==="TimeoutError" ? tr("davNetwork") : err.message,true);
    } finally { running--; }
  }
  function changed() {
    if (!active()) return;
    clearTimeout(timer);
    timer = setTimeout(()=>run(true),800);
  }
  function showSettings() {
    if (!active() && location.pathname === "/newtab/index.html") return permissionPage("dav");
    settings();
  }
  function settings() {
    modal("WebDAV · Nextcloud","");
    const info = preferenceNode("p",message);
    info.id = "davInfo";
    fields.append(info);
    const report = err => notify(err.message,true);
    if (active()) {
      notify(message || tr("waiting"),failed);
      store().then(c => {
        if (!info.isConnected) return;
        fields.append(preferenceNode("small",c?.url || ""),button(tr("davNow"),()=>run(true)),
          button(tr("disconnect"),()=>navigator.locks.request(lock,async()=>{
            localStorage.removeItem(marker);
            await store(null);
            message="";
            dialog.close();
            render();
          }).catch(report)));
        if (!c) return;
        if (c.conflict) fields.append(button(tr("davAck"),()=>navigator.locks.request(lock,async()=>{
          const latest = await store();
          if (!latest) return;
          latest.conflict=false;
          await store(latest);
          notify(tr("saved"));
          settings();
        }).catch(report)));
        const history = document.createElement("details");
        history.append(preferenceNode("summary",tr("davHistory")));
        for (const snap of c.history) {
          const when = new Date(snap.time).toLocaleString(language);
          for (const source of ["local","remote"]) {
            if (source==="remote" && !snap.remote.length) continue;
            const data = source==="local" ? snap.local : {version:2,active:0,profiles:snap.remote};
            history.append(button(when+" · "+(source==="local"?tr("localCopy"):"WebDAV"),()=>
              download("polka-"+source+"-"+snap.time+".json","application/json",davTree.backup(data))));
          }
        }
        fields.append(history);
      }).catch(report);
      return;
    }
    info.textContent = tr("davInstructions");
    function input(type,label) {
      const el = document.createElement("input");
      el.type=type;
      el.required=true;
      el.autocomplete="off";
      el.maxLength=2048;
      const row = preferenceNode("label",label);
      row.append(el);
      fields.append(row);
      return el;
    }
    const url = input("url",tr("davFolder"));
    url.placeholder="https://cloud.example/remote.php/dav/files/user/Polka/";
    const user = input("text",tr("davUser"));
    const password = input("password",tr("davPassword"));
    const connect = button(tr("davJoin"),async()=>{
      if (!$("form").reportValidity()) return;
      connect.disabled=true;
      try {
        const c = {url:endpoint(url.value.trim()),user:user.value.trim(),password:password.value,history:[]};
        ensure(c.user && !c.user.includes(":"),"davDenied");
        ensure(await chrome.permissions.request(grant(c.url)),"access");
        await navigator.locks.request(lock,async()=>{
          ensure(info.isConnected && dialog.open && !active() && !await jsonSync.bound(),"davExclusive");
          ensure(available(),"stopped");
          await store(c);
          localStorage.setItem(marker,"1");
          password.value="";
        });
        dialog.close();
        render();
        await run(true);
        if (!dialog.open && !quickSave) settings();
      } catch(err) { report(err); }
      finally {connect.disabled=false;}
    },"","primary");
    actions.append(connect);
  }
  if (enabled && !quickSave) {
    const poll = () => { if (!document.hidden && active()) run(); };
    window.addEventListener("focus",poll);
    window.addEventListener("online",poll);
    window.addEventListener("storage",e=>{if (e.key===marker) render();});
    document.addEventListener("visibilitychange",poll);
    setInterval(poll,60000);
    setTimeout(poll,100);
  }
  return {enabled,active,showSettings,settings,run,changed,footer};
})();
