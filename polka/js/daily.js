// One ordinary, restorable JSON per local calendar day. Handles and checksums
// stay on the device. Never rotate untracked or externally changed files.
const dailyCopies = (() => {
  const supported = !!(jsonSync.supported && window.showDirectoryPicker);
  const config = jsonSync.dailyConfig;
  const access = { mode: "readwrite" };
  const lock = fn => navigator.locks.request("polka-history:" + key, fn);
  let timer, problem = "";
  function day(offset = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return [d.getFullYear(), d.getMonth()+1, d.getDate()].map(n => String(n).padStart(2,"0")).join("-");
  }
  async function currentHash(file) {
    return jsonSync.fingerprint(await (await file.getFile()).text());
  }
  async function snapshot(c) {
    if (jsonSync.waiting || !c || storageInvalid || !raw || localStorage.getItem(key) !== raw) return;
    if (c.protected && !guard?.isBox(JSON.parse(raw))) throw Error(tr("masterFirst"));
    const value = raw, today = day(), cutoff = day(1 - c.days);
    await jsonSync.permission(c.root,false,false);
    const dir = await c.root.getDirectoryHandle(c.folder, {create:true});
    const name = "polka-" + today + ".json";
    const hash = await jsonSync.fingerprint(value);
    let file;
    try {
      file = await dir.getFileHandle(name);
    } catch (e) {
      if (e.name !== "NotFoundError") throw e;
    }
    const prior = file && await currentHash(file);
    if (prior !== hash) {
      if (file && prior !== c.files[today]) throw Error(tr("dailyConflict"));
      file ??= await dir.getFileHandle(name, {create:true});
      const stream = await file.createWritable();
      try {
        await stream.write(value);
        if (prior ? await currentHash(file) !== prior : (await file.getFile()).size !== 0)
          throw Error(tr("dailyConflict"));
        await stream.close();
      } catch (e) {
        await stream.abort().catch(() => {});
        throw e;
      }
      if (await currentHash(file) !== hash) throw Error(tr("dailyConflict"));
    }
    if (c.files[today] !== hash) {
      c.files[today] = hash;
      await config(c);
    }
    for (const date of Object.keys(c.files)) {
      if (date >= cutoff || !/^\d{4}-\d\d-\d\d$/.test(date)) continue;
      const old = "polka-" + date + ".json";
      try {
        if (await currentHash(await dir.getFileHandle(old)) === c.files[date])
          await dir.removeEntry(old);
      } catch (e) {
        if (e.name !== "NotFoundError") throw e;
      }
      delete c.files[date];
      await config(c);
    }
  }
  async function protect(s,password) {
    if (!supported) return;
    await lock(async()=>{
      const c=await config();
      if (!c) return;
      await jsonSync.permission(c.root,false,false);
      const dir=await c.root.getDirectoryHandle(c.folder);
      const open=async date=>{
        if (!/^\d{4}-\d\d-\d\d$/.test(date)) throw Error(tr("dailyConflict"));
        const file=await dir.getFileHandle("polka-"+date+".json");
        const text=await (await file.getFile()).text();
        if (await jsonSync.fingerprint(text)!==c.files[date]) throw Error(tr("dailyConflict"));
        const box=JSON.parse(text);
        const data=await guard.read(box,"json",password);
        check(structuredClone(data));
        return {file,data};
      };
      for (const date of Object.keys(c.files)) await open(date);
      c.protected=true;
      await config(c);
      for (const date of Object.keys(c.files)) {
        const {file,data}=await open(date);
        const text=JSON.stringify(await guard.seal(data,"json",s));
        const out=await file.createWritable();
        try {
          await out.write(text);
          if (await currentHash(file)!==c.files[date]) throw Error(tr("dailyConflict"));
          await out.close();
        } catch(e) { await out.abort().catch(()=>{}); throw e; }
        c.files[date]=await jsonSync.fingerprint(text);
        await config(c);
      }
    });
  }
  function status(message) {
    problem = message;
    const el = document.getElementById("dailyWarning");
    if (el) {
      el.hidden = !message;
      el.textContent = tr("dailyTitle") + " · " + message;
    }
  }
  function footer(foot) {
    if (!supported) return;
    const warn = button("", request);
    warn.id = "dailyWarning";
    foot.append(warn);
    status(problem);
  }
  async function request() {
    try {
      const c=await config();
      if (!c || await c.root.queryPermission(access)==="granted") return settings();
      await jsonSync.permission(c.root);
      await flush();
      if (problem) return settings();
      dialog.close();
    } catch(e) { status(e.message); settings(); }
  }
  async function flush() {
    clearTimeout(timer);
    if (!supported) return;
    try {
      await lock(async () => snapshot(await config()));
      status("");
    } catch (e) {
      status(e.message || tr("noAccess"));
    }
  }
  function changed() {
    if (!supported) return;
    clearTimeout(timer);
    timer = setTimeout(flush, 450);
  }
  async function settings() {
    modal(tr("dailyTitle"), "");
    const note = preferenceNode("p", tr("dailyHelp"));
    fields.append(note);
    try {
      const c = await config();
      if (!note.isConnected) return;
      const label = preferenceNode("label", tr("dailyDays"));
      const days = Object.assign(document.createElement("input"), {
        type:"number", min:1, max:365, required:true, value:c?.days ?? 10, id:"dailyDays",
      });
      label.append(days);
      fields.append(label);
      function action(title, run) {
        const b = button(tr(title), async () => {
          if (title !== "dailyStop" && !days.reportValidity()) return;
          b.disabled = true;
          try {
            await run();
            await flush();
            if (note.isConnected) await settings();
          } catch (e) {
            if (note.isConnected && e.name !== "AbortError") $("#error").textContent = e.message;
          } finally {
            b.disabled = false;
          }
        });
        b.id = title;
        fields.append(b);
      }
      if (c) {
        fields.append(preferenceNode("p", c.root.name + "/" + c.folder + " · " +
          (Object.keys(c.files).sort().at(-1) || "…")));
        action("dailySave", async () => {
          if (await c.root.requestPermission(access) !== "granted") throw Error(tr("noAccess"));
          await lock(async () => {
            const latest = await config();
            if (latest?.folder !== c.folder) throw Error(tr("otherTab"));
            await config({...latest, days:days.valueAsNumber});
          });
        });
        action("dailyStop", () => lock(async () => {
          if ((await config())?.folder === c.folder) await config(null);
        }));
      } else {
        action("dailyPick", async () => {
          const root = await window.showDirectoryPicker({...access, id:"polka-history"});
          await lock(async () => {
            if (await config()) throw Error(tr("otherTab"));
            await config({root, days:days.valueAsNumber, folder:"Polka-" + crypto.randomUUID().slice(0,12), files:{}});
          });
        });
      }
      $("#error").textContent = problem;
    } catch (e) {
      if (note.isConnected) $("#error").textContent = e.message;
    }
  }
  if (supported) {
    window.addEventListener("load", () => jsonSync.ready().then(changed));
    document.addEventListener("visibilitychange", () => document.hidden ? flush() : changed());
    setInterval(() => { if (!document.hidden) changed(); }, 3600000);
  }
  return {supported, request, settings, changed, flush, footer, protect};
})();
