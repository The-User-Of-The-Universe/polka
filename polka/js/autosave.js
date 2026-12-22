// Handles stay in this browser. Only the versioned Polka data goes into JSON.
const jsonSync = (() => {
  const supported = !!(window.showSaveFilePicker && window.showOpenFilePicker &&
    navigator.locks && window.indexedDB);
  // All extension entry points use the original dashboard binding.
  const path = location.protocol === "chrome-extension:" ? "/newtab/index.html" : location.pathname;
  const id = path + "|" + key;
  const access = readOnly => ({ mode: readOnly ? "read" : "readwrite" });
  const types = [{
    description: "Polka JSON",
    accept: { "application/json": [".json"] },
  }];
  let record = null,
    timer,
    busy = false,
    blocked = false,
    status = "",
    level = "",
    needsWrite = false,
    db;
  let running = Promise.resolve();
  const marker=key+".incomingJSON";
  const recovery="recovery:"+id;
  const previous="previous:"+id;
  let waiting=false, missing=false;
  async function permission(handle,readOnly=false,ask=true) {
    const mode=access(readOnly);
    try {
      if (await handle.queryPermission(mode)==="granted") return;
      if (ask && await handle.requestPermission(mode)==="granted") return;
    } catch(e) {
      if (!["NotAllowedError","SecurityError"].includes(e.name)) throw e;
    }
    throw Object.assign(Error(tr(handle.kind==="directory"?"folderAccess":"access")+" · "+(handle.name || tr("dailyTitle"))),{name:"NotAllowedError",target:handle});
  }
  async function authorize() {
    const linked=await binding();
    if (linked) await permission(linked.handle,linked.readOnly);
    const c=await binding(undefined,"daily:"+id);
    if (c) await permission(c.root);
  }
  function promptIncoming(dirty) {
    if (waiting) return;
    waiting=true;
    clearTimeout(timer);
    if (!localStorage.getItem(marker)) localStorage.setItem(marker,dirty?"dirty":"1");
    const gate=document.createElement("dialog");
    gate.id="incomingJSON";
    const form=document.createElement("form");
    const title=document.createElement("strong");
    title.textContent=tr("masterTitle")+" · "+record.handle.name;
    const note=document.createElement("div");
    note.textContent=tr("incomingHelp")+(dirty?" "+tr("chooseCopy"):"");
    const input=document.createElement("input");
    input.type="password";
    input.id="unlockPassword";
    input.required=true;
    input.autocomplete="off";
    input.placeholder=tr("masterTitle");
    input.setAttribute("aria-label",input.placeholder);
    const submit=document.createElement("button");
    submit.className="primary";
    submit.textContent=tr("masterUnlock");
    const notice=document.createElement("div");
    notice.setAttribute("role","alert");
    form.append(title,note,input,submit,notice);
    gate.append(form);
    document.body.append(gate);
    gate.oncancel=e=>e.preventDefault();
    gate.onkeydown=e=>e.stopPropagation();
    gate.showModal();
    input.focus();
    form.onsubmit=async e=>{
      e.preventDefault();
      if (submit.disabled) return;
      submit.disabled=true;
      notice.textContent="";
      try {
        await authorize();
        let decision;
        if (dirty) {
          const choice=form.querySelector(".jsonChoices :checked");
          if (!choice) {
            const file=await read(record.handle);
            const data=check(await guard.read(JSON.parse(file.text),"json",input.value));
            const here=check(await readBackup(raw));
            const list=versions(form,here,data,file,record);
            submit.before(list);
            list.snapshot={handle:record.handle,hash:file.hash,local:raw};
            note.textContent=tr("copyWarning");
            submit.textContent=tr("useCopy");
            list.onchange=()=>{submit.disabled=false;};
            submit.disabled=true;
            return;
          }
          decision={...choice.closest(".jsonChoices").snapshot,choice:choice.value};
        }
        await protect({},input.value,guard.minutes(),true,decision);
        location.reload();
      } catch(err) {
        notice.textContent=err.message;
        form.querySelector(".jsonChoices")?.remove();
        submit.textContent=tr("masterUnlock");
        if (err.name!=="NotAllowedError") input.value="";
        submit.disabled=false;
        input.focus();
      }
    };
  }
  window.addEventListener("storage",e=>{
    if (guard && !guard.active && e.key===marker && e.newValue && !waiting) location.reload();
  });
  function database() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open("polka-files", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("links");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  async function binding(value, slot = id) {
    db ??= await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(
        "links",
        value === undefined ? "readonly" : "readwrite",
      );
      const store = tx.objectStore("links");
      const req = value === undefined
        ? store.get(slot)
        : value === null
        ? store.delete(slot)
        : store.put(value, slot);
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(tx.error);
    });
  }
  async function fingerprint(text) {
    const bytes = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(text),
    );
    return Array.from(
      new Uint8Array(bytes),
      (x) => x.toString(16).padStart(2, "0"),
    ).join("");
  }
  function show(text, kind = "ok") {
    status = text;
    level = kind;
    const badge = $("#jsonStatus");
    if (badge) {
      badge.hidden = !status;
      badge.textContent = status;
      badge.dataset.level = level;
      badge.title = record?.handle.name || tr("sync");
    }
    if ($("#fileStatus")) $("#fileStatus").textContent = status;
  }
  function footer(foot) {
    const badge = button("", () => missing && record && !comparable ? retry() : settings());
    badge.id = "jsonStatus";
    badge.setAttribute("aria-live", "polite");
    foot.prepend(badge);
    show(status, level);
  }
  function saved() {
    if (!record.readOnly && needsWrite) return show("JSON · " + tr("jsonWrite"), "error");
    if (record.readOnly) return show("JSON · " + tr("readOnlyStatus"));
    show(
      "JSON · " + tr("saved") + " " +
        new Date(record.time).toLocaleTimeString(language),
    );
  }
  function pause() {
    blocked = true;
    clearTimeout(timer);
    if (record) show("JSON · " + tr("paused"), "error");
  }
  function error(err) {
    if (err.name==="NotAllowedError") missing=true;
    const reason = err.target ? err.message : err.name === "InvalidStateError" ? tr("conflict") : err.name === "NotAllowedError"
      ? tr("access")+" · "+(record?.handle.name || "JSON")
      : err.name === "NotFoundError"
      ? tr("missing")
      : err.name === "SyntaxError"
      ? tr("badJson")
      : err.message;
    show("JSON · " + reason, "error");
  }
  function assertLocal() {
    if (storageInvalid || blocked || localStorage.getItem(key) !== raw) {
      throw Error(
        tr("stopped"),
      );
    }
  }
  // Serialise saves across tabs. Recheck both copies after acquiring the lock.
  function enqueue(fn) {
    running = running.then(() =>
      navigator.locks.request("polka-json:" + id, async () => {
        busy = true;
        try {
          await fn();
        } finally {
          busy = false;
        }
      })
    ).catch(error);
    return running;
  }
  // Store only a pending decision with the binding. Neither snapshot is
  // duplicated in plaintext and no decision is inferred from a timestamp.
  let comparable=false;
  async function flagConflict(link=record) {
    comparable=true;
    if (!link.conflict) {
      link={...link,conflict:true};
      await binding(link);
    }
    record=link;
    show("JSON · "+tr("conflict"),"error");
  }
  function summary(data,time) {
    const groups=data.profiles.flatMap(p=>p.groups);
    const count=groups.reduce((n,g)=>n+g.links.length,0);
    return tr("copyStats",count,time ? new Date(time).toLocaleString(language) : tr("unknownTime"))+
      (groups.some(g=>g.vault) ? " · "+tr("exceptLocked") : "");
  }
  // Match sibling containers once. Never inspect or flatten locked groups.
  function mergeCopies(local,remote) {
    const merged=structuredClone(local), rows=[];
    if (remote.version===3) merged.version=3;
    function combine(dest,source,child,visit,compatible=()=>true) {
      const free=new Set(dest);
      for (const other of source) {
        const match=[...free].find(x=>other.syncId && x.syncId===other.syncId && compatible(x,other))
          || [...free].find(x=>x.name===other.name && compatible(x,other));
        if (match) free.delete(match);
        const item=match || {...structuredClone(other),[child]:[]};
        if (!match) dest.push(item);
        visit(item,other[child]);
      }
      for (const item of free) visit(item,[]);
    }
    combine(merged.profiles,remote.profiles,"groups",(profile,groups)=>{
      combine(profile.groups,groups,"links",(group,links)=>{
        if (group.vault || group.plugin) return;
        const path=displayName(profile)+" / "+displayName(group);
        const byURL=items=>{
          const map=new Map();
          for (const item of items) if (!map.has(item.url)) map.set(item.url,item);
          return map;
        };
        const here=byURL(group.links), there=byURL(links);
        group.links=[...here.values()];
        for (const [url,item] of here) {
          const other=there.get(url);
          if (!other) rows.push([tr("thisBrowser")+" · "+path,item.name,url]);
          else {
            const changed=Object.keys({...item,...other}).filter(k=>
              !["syncId","url"].includes(k) && !davTree.same(item[k],other[k]));
            if (changed.length) rows.push([tr("diffChanged")+" · "+path,
              item.name+" ⇄ "+other.name+" · "+changed.join(", "),url]);
          }
        }
        for (const [url,item] of there) {
          if (here.has(url)) continue;
          rows.push([tr("linkedCopy")+" · "+path,item.name,url]);
          group.links.push(structuredClone(item));
        }
      },(x,y)=>davTree.same(x.vault,y.vault) && davTree.same(x.plugin,y.plugin));
    });
    return {merged:check(merged),rows};
  }
  function differences(list,rows) {
    const view=document.createElement("div");
    view.className="jsonDiff";
    view.hidden=true;
    const page=document.createElement("div");
    const controls=document.createElement("div");
    const index=document.createElement("span");
    let pos=0;
    const back=button("‹",()=>draw(pos-1)), forward=button("›",()=>draw(pos+1));
    const toggle=button(tr("showDiff",rows.length),()=>{
      view.hidden=!view.hidden;
      list.classList.toggle("reviewing",!view.hidden);
      toggle.textContent=view.hidden ? tr("showDiff",rows.length) : tr("back");
      const apply=list.closest("dialog").querySelector("button.primary");
      if (apply) apply.disabled=!view.hidden || !list.querySelector(":checked");
      if (!view.hidden) draw(0);
    });
    toggle.disabled=!rows.length;
    controls.append(back,index,forward);
    view.append(page,controls);
    list.append(toggle,view);
    function draw(n) {
      pos=n;
      const count=Math.ceil(rows.length/3);
      index.textContent=(pos+1)+" / "+count;
      back.disabled=!pos;
      forward.disabled=pos===count-1;
      page.replaceChildren();
      for (const row of rows.slice(pos*3,pos*3+3)) {
        const item=document.createElement("div");
        for (const [i,line] of row.entries()) {
          const part=document.createElement(i===0?"strong":"div");
          part.title=part.textContent=line;
          item.append(part);
        }
        page.append(item);
      }
    }
  }
  function versions(root,local,remote,file,link) {
    const list=document.createElement("div");
    list.className="jsonChoices";
    const {merged,rows}=mergeCopies(local,remote);
    list.merged=merged;
    for (const [value,name,stats] of [
      ["local",tr("thisBrowser"),summary(local,Number(localStorage.getItem(key+".edited")))],
      ["file",tr("linkedCopy")+" · "+link.handle.name,summary(remote,file.lastModified)],
      ...link.readOnly ? [] : [["merge",tr("mergeBoth"),tr("mergeHint",
        merged.profiles.reduce((n,p)=>n+p.groups.reduce((v,g)=>v+g.links.length,0),0))]]
    ]) {
      const row=document.createElement("label");
      const radio=document.createElement("input");
      radio.type="radio";
      radio.name="jsonChoice";
      radio.value=value;
      radio.disabled=value==="local" && link.readOnly;
      radio.required=true;
      const title=document.createElement("strong");
      title.textContent=name;
      const info=document.createElement("span");
      info.textContent=stats;
      row.append(radio,title,info);
      list.append(row);
    }
    differences(list,rows);
    root.append(list);
    return list;
  }
  function compare() {
    const link=record, local=raw;
    let list,file;
    modal(tr("chooseCopy"),"",async()=>{
      const choice=list?.querySelector(":checked")?.value;
      if (!choice || apply.disabled) return;
      apply.disabled=true;
      try {
        await permission(link.handle,choice==="file");
        await navigator.locks.request("polka-json:"+id,async()=>{
          await pendingLocal;
          assertLocal();
          const latest=await binding();
          if (!latest?.conflict || !await latest.handle.isSameEntry(link.handle) ||
              latest.readOnly!==link.readOnly || local!==raw ||
              (await read(link.handle)).hash!==file.hash) throw Error(tr("conflict"));
          assertLocal();
          if (local!==raw || !apply.isConnected || !dialog.open) throw Error(tr("conflict"));
          record=latest;
          if (choice==="merge") {
            await write(link.handle,file.hash,list.merged);
            resetView();
            render();
          } else if (choice==="local") await write(link.handle,file.hash);
          else {
            const next=check(await readBackup(file.text));
            if (local!==raw) throw Error(tr("conflict"));
            await saveLocal(next);
            state=next;
            resetView();
            render();
            await remember(link.handle,file.hash,raw);
          }
          if (apply.isConnected) dialog.close();
        });
      } catch(e) {
        if (!apply.isConnected) return;
        $("#error").textContent=e.message;
        if (list) list.inert=true;
        actions.prepend(button(tr("retry"),compare));
      }
    },tr("useCopy"));
    const apply=actions.querySelector(".primary");
    apply.disabled=true;
    actions.prepend(button(tr("cancel"),()=>dialog.close()));
    const note=document.createElement("div");
    note.textContent=tr("copyWarning");
    fields.append(note);
    (async()=>{
      file=await read(link.handle);
      const incoming=JSON.parse(file.text);
      if (Boolean(incoming?.polkaLocked)!==Boolean(guard?.active) ||
          (link.format===3 && [1,2].includes(incoming.version))) throw Error(tr("syncRollback"));
      const remote=check(await readBackup(file.text));
      const here=check(await readBackup(local));
      if (!apply.isConnected || !dialog.open) return;
      list=versions(fields,here,remote,file,link);
      list.onchange=()=>{apply.disabled=false;};
      fields.append(button(tr("localCopy"),()=>download("polka-local.json","application/json",local)));
    })().catch(e=>{
      if (!apply.isConnected) return;
      $("#error").textContent=e.message;
      actions.prepend(button(tr("retry"),retry));
    });
  }
  async function read(handle) {
    let text,lastModified;
    for (let i=0;;i++) {
      try {
        const file=await handle.getFile();
        lastModified=file.lastModified;
        text=await file.text();
        break;
      } catch(e) {
        if (e.name!=="InvalidStateError" || i===2) throw e;
        await new Promise(resolve=>setTimeout(resolve,150*(i+1)));
      }
    }
    return { text, lastModified, hash: await fingerprint(text) };
  }
  // Browsing other profiles on a reader must not stall incoming updates.
  async function localHash(local, readOnly) {
    if (!readOnly) return fingerprint(local);
    const data = await readBackup(local);
    delete data.active;
    delete data.polkaVersion;
    return fingerprint(JSON.stringify(data));
  }
  async function remember(handle, hash, local, readOnly = record?.readOnly === true, format = guard?.active ? 4 : JSON.parse(local).version) {
    comparable=false;
    const next = {
      handle,
      decisions:true,
      salt:record?.salt,
      hash,
      readOnly,
      format,
      local: await localHash(local, readOnly),
      time: Date.now(),
    };
    await binding(next);
    record = next;
    if (raw === local) saved();
    else changed();
  }
  async function write(handle, expected, merged) {
    if (record?.readOnly) throw Error(tr("readOnlyStatus"));
    assertLocal();
    const before=raw;
    const local=merged ? await protectedJSON(davTree.compactState(merged)) : raw;
    if (!local) throw Error(tr("noData"));
    const parsed = await readBackup(local);
    const snapshot = parsed.version === 1 ? check(parsed) : parsed;
    if (record?.format === 3 || davTree.needsUpgrade(snapshot.profiles)) snapshot.version = 3;
    // A newly connected file may be the first save after upgrading.
    snapshot.banner ??= state.banner;
    const output = !guard?.active ? davTree.backup(snapshot) :
      record?.salt && record.salt!==JSON.parse(local).salt ?
        JSON.stringify(await guard.forSalt(davTree.compactState(snapshot),record.salt)) : local;
    show("JSON · " + tr("writing"), "pending");
    const stream = await handle.createWritable();
    try {
      await stream.write(output);
      // A sync client may have replaced the file while the stream was open.
      if ((await read(handle)).hash !== expected) {
        throw Error(tr("conflict"));
      }
      assertLocal();
      if (merged && before!==raw) throw Error(tr("conflict"));
      // The captured snapshot is complete. remember() queues newer edits.
      await stream.close();
    } catch (err) {
      await stream.abort().catch(() => {});
      throw err;
    }
    if (merged) {
      assertLocal();
      if (before!==raw) throw Error(tr("conflict"));
      localStorage.setItem(key,local);
      noteLocalEdit();
      raw=local;
      state=merged;
      dailyCopies.changed();
    }
    await remember(handle, await fingerprint(output), local, false, guard?.active ? 4 : snapshot.version);
  }
  async function sync(retryState=true) {
    if (waiting) return;
    try { await reconcile(); }
    catch(e) {
      // A synced file can be replaced even during close(). Reconcile from
      // disk once, never replay a write using the previous fingerprint.
      if (record && e.message===tr("conflict")) return flagConflict();
      if (retryState && e.name==="InvalidStateError") {
        await new Promise(resolve=>setTimeout(resolve,350));
        return sync(false);
      }
      if (e.name==="InvalidStateError" && record) return flagConflict();
      if (e.name==="NotAllowedError" && record) missing=true;
      throw e;
    }
  }
  async function reconcile() {
    await pendingLocal;
    if (!record || blocked) return;
    const stored = await binding();
    if (!stored || !(await stored.handle.isSameEntry(record.handle))) {
      pause();
      show(
        "JSON · " + tr("changed"),
        "error",
      );
      return;
    }
    record = stored;
    comparable=false;
    assertLocal();
    const { handle } = record;
    const grant = await handle.queryPermission(access(record.readOnly));
    missing=grant!=="granted";
    if (guard && !guard.active && localStorage.getItem(marker) && missing) {
      return promptIncoming(record.conflict || localStorage.getItem(marker)==="dirty");
    }
    needsWrite = !record.readOnly && grant !== "granted";
    if (grant !== "granted" && (!needsWrite || await handle.queryPermission(access(true)) !== "granted")) {
      show("JSON · " + tr("access")+" · "+handle.name, "error");
      return;
    }
    const file = await read(handle);
    if (guard && !guard.active && localStorage.getItem(marker) && !guard.isBox(JSON.parse(file.text))) {
      localStorage.removeItem(marker);
    }
    const local = raw;
    const dirty = local !== null && await localHash(local, record.readOnly) !== record.local;
    assertLocal();
    if (local !== raw) return changed();
    // Older builds only displayed conflicts. Treat the first divergent file
    // after upgrading as undecided even if the local fingerprint is clean.
    const legacy=!record.decisions && !record.readOnly;
    if (record.conflict || file.hash !== record.hash || local === null || (guard && !guard.active && record.format===4)) {
      const incoming = JSON.parse(file.text);
      if (guard && !guard.active && guard.isBox(incoming)) {
        if (dirty || legacy || record.conflict) await flagConflict();
        return promptIncoming(dirty || record.conflict);
      }
      if (guard?.active && !guard.isBox(incoming)) return show("JSON · "+tr("syncRollback"),"error");
      const protectedFile = record.format === 3 ||
        (record.format === undefined && local !== null && JSON.parse(local).version === 3);
      if (protectedFile && [1,2].includes(incoming?.version)) {
        // Leave both copies and the last agreed hash intact, including on retry.
        return show("JSON · " + tr("syncRollback"), "error");
      }
      const data = check(await readBackup(file.text));
      if (record.conflict && local!==null) return flagConflict();
      if (local !== null && davTree.same(davTree.compactState(data), davTree.compactState(await readBackup(local)))) {
        return remember(handle, file.hash, local);
      }
      if (dirty || dialog.open || drag || (legacy && local!==null)) return flagConflict();
      if (record.readOnly && local !== null) {
        const index = data.profiles.findIndex(p => p.name === current().name);
        if (index >= 0) data.active = index;
      }
      await saveLocal(data);
      state = data;
      resetView();
      render();
      await remember(handle, file.hash, raw);
    } else if (dirty && record.readOnly) {
      show("JSON · " + tr("localEditsOnly"), "error");
    } else if (dirty && needsWrite) {
      show("JSON · " + tr("jsonDirty"), "error");
    } else if (dirty) await write(handle, file.hash);
    else {
      if (!record.decisions) {
        record={...record,decisions:true};
        await binding(record);
      }
      saved();
    }
  }
  function changed() {
    if (waiting) return;
    if (webDav.active()) return webDav.changed();
    if (!record || blocked) return;
    clearTimeout(timer);
    if (!record.conflict) show("JSON · " + tr("waiting"), "pending");
    timer = setTimeout(() => enqueue(sync), 650);
  }
  async function attach(handle, file, load, readOnly = false) {
    if (webDav.active()) throw Error(tr("davExclusive"));
    if (!load) assertLocal();
    if (localStorage.getItem(key) !== raw) {
      throw Error(tr("reload"));
    }
    // Never let the previous binding receive data imported from another file.
    await binding(null);
    clearTimeout(timer);
    record = null;
    needsWrite = missing = false;
    show("");
    if (load) {
      const data = check(await readBackup(file.text));
      await saveLocal(data, true);
      state = data;
      blocked = false;
      resetView();
      render();
      if (guard?.active) record={salt:JSON.parse(file.text).salt};
      await remember(handle, file.hash, raw, readOnly);
    } else {
      assertLocal();
      if (!raw) await saveLocal(state);
      await write(handle, file.hash);
    }
  }
  async function choose(existing, readOnly = false) {
    try {
      const handle = existing
        ? (await showOpenFilePicker({ types, multiple: false }))[0]
        : await showSaveFilePicker({
          types,
          suggestedName: embedded.id === "clean-1"
            ? "polka-bookmarks.json"
            : "polka.json",
        });
      if (!/\.json$/i.test(handle.name)) {
        throw Error(tr("extension"));
      }
      if (await handle.requestPermission(access(readOnly)) !== "granted") {
        throw Error(tr("denied"));
      }
      const file = await read(handle);
      if (!file.text && !existing) {
        dialog.close();
        return enqueue(() => attach(handle, file, false));
      }
      if (guard?.active && !guard.isBox(JSON.parse(file.text))) throw Error(tr("masterOnly"));
      const data = check(await readBackup(file.text,true));
      confirmChange(
        tr("connectQ"),
        tr(readOnly ? "readOnlyHint" : "connectHint", handle.name, data.profiles.length),
        () => {
          dialog.close();
          enqueue(async () => {
            if ((await read(handle)).hash !== file.hash) {
              throw Error(tr("reselect"));
            }
            await attach(handle, file, true, readOnly);
          });
        },
        tr("connect"),
      );
    } catch (err) {
      if (err.name !== "AbortError") {
        $("#error").textContent = tr("connectFail") + " " + err.message;
      }
    }
  }
  async function retry() {
    try {
      await permission(record.handle,record.readOnly);
      dialog.close();
      await enqueue(sync);
      if (record?.conflict && !waiting && comparable) compare();
    } catch (err) {
      error(err);
    }
  }
  function settings() {
    if (record?.conflict && !waiting && comparable) return compare();
    if (webDav.active()) return modal(tr("sync"),tr("davExclusive"));
    modal(
      tr("sync"),
      supported ? tr(guard?.active ? "masterOnly" : "instructions") : tr("unsupported"),
    );
    if (!supported) return;
    const line = document.createElement("div");
    line.id = "fileStatus";
    binding(undefined,recovery).then(copy=>{
      if (copy && line.isConnected) line.after(button(tr(guard?.isBox(copy)?"recoveryCopy":"plainRecovery"),()=>
        download("polka-recovery.json","application/json",JSON.stringify(copy))));
    });
    binding(undefined,previous).then(copies=>{
      if (!line.isConnected) return;
      for (const {box,time} of copies || []) {
        const label=tr(guard?.isBox(box)?"previousFile":"plainPrevious")+" · "+new Date(time).toLocaleString(language);
        line.after(button(label,()=>download("polka-before-"+time+".json","application/json",JSON.stringify(box))));
      }
    });
    line.textContent = status || tr("offline");
    fields.append(line);
    if (record) {
      const name = document.createElement("b");
      name.textContent = record.handle.name;
      fields.append(
        name,
        button(tr("retry"), retry),
        button(tr("localCopy"), () =>
          backupJSON("polka-local.json",state)),
        button(tr("disconnect"), () => {
          clearTimeout(timer);
          dialog.close();
          enqueue(async () => {
            await binding(null);
            record = null;
            show("");
          });
        }),
      );
      if (level === "error") {
        line.textContent += " " + tr("before");
      }
    }
    fields.append(
      button(tr("newJson"), () => choose(false)),
      button(tr("openJson"), () => choose(true)),
      button(tr("readOnlyJson"), () => choose(true, true)),
    );
  }
  if (supported) {
    enqueue(async () => {
      record = await binding();
      if (record) await sync();
      if (record?.conflict && comparable && !waiting && !quickSave && !dialog.open && !storageInvalid && !blocked) compare();
    });
    function poll() {
      if (
        record && !busy && !blocked && !dialog.open && !drag &&
        document.visibilityState === "visible"
      ) enqueue(sync);
    }
    window.addEventListener("focus", poll);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && record && level === "pending") enqueue(sync);
      else if (!document.hidden) poll();
    });
    setInterval(poll, 30000);
  }
  // Recovery records live outside the main JSON. Convert them in both
  // directions so enabling protection again never leaves a plaintext copy.
  async function convertCopies(secret) {
    const edits=[];
    async function convert(box) {
      if (guard.isBox(box)===!!secret) return box;
      return secret ? guard.seal(box,"json",secret) : guard.read(box);
    }
    const copy=await binding(undefined,recovery);
    if (copy) edits.push([recovery,await convert(copy),copy]);
    const versions=await binding(undefined,previous);
    if (versions) {
      const updated=[];
      for (const item of versions) updated.push({...item,box:await convert(item.box)});
      edits.push([previous,updated,versions]);
    }
    return edits;
  }
  async function storeEdits(edits,index) {
    if (!edits.length) return;
    db ??= await database();
    await new Promise((resolve,reject)=>{
      const tx=db.transaction("links","readwrite");
      tx.oncomplete=resolve;
      tx.onabort=()=>reject(tx.error);
      try {
        for (const edit of edits) tx.objectStore("links").put(edit[index],edit[0]);
      } catch(e) { tx.abort(); reject(e); }
    });
  }
  async function unprotect(password,open) {
    clearTimeout(timer);
    await running;
    await pendingLocal;
    await navigator.locks.request("polka-json:"+id,()=>navigator.locks.request("polka-history:"+key,async()=>{
      const before=raw;
      const current=()=>{
        assertLocal();
        if (!open() || before!==raw || guard.expired) throw Error(tr("stopped"));
      };
      current();
      const box=JSON.parse(before);
      if (!guard.active || !guard.isBox(box) || !password) throw Error(tr("masterBad"));
      // Always reauthenticate against the actual local snapshot.
      const data=await guard.read(box,"json",password);
      check(structuredClone(data));
      const plain=JSON.stringify(data);
      const edits=await convertCopies(null);
      const steps=[];
      async function replace(handle,expected,text) {
        if ((await read(handle)).hash!==expected) throw Error(tr("conflict"));
        const out=await handle.createWritable();
        try {
          await out.write(text);
          if ((await read(handle)).hash!==expected) throw Error(tr("conflict"));
          await out.close();
        } catch(e) {await out.abort().catch(()=>{});throw e;}
      }
      async function plan(handle,file,body) {
        const after=await fingerprint(body);
        steps.push({
          run:()=>replace(handle,file.hash,body),
          undo:()=>replace(handle,after,file.text)
        });
        return after;
      }
      const linked=await binding();
      if (linked) {
        if (linked.conflict) throw Error(tr("conflict"));
        await permission(linked.handle,linked.readOnly,false);
        const file=await read(linked.handle);
        const external=JSON.parse(file.text);
        const protectedFile=guard.isBox(external);
        if (protectedFile && linked.readOnly) throw Error(tr("readOnlyStatus"));
        if (protectedFile && file.hash!==linked.hash) throw Error(tr("conflict"));
        const remote=await guard.read(external);
        check(structuredClone(remote));
        const different=!davTree.same(remote,data);
        // A second device may already have converted the shared file.
        // Never replace a different plaintext version on this path.
        const hash=protectedFile ? await plan(linked.handle,file,plain) : file.hash;
        edits.push([id,{...linked,hash,local:await localHash(plain,linked.readOnly),
          format:data.version,conflict:!protectedFile && different,decisions:true,
          salt:undefined,time:Date.now()},linked]);
      }
      const dailySlot="daily:"+id;
      const history=await binding(undefined,dailySlot);
      if (history) {
        await permission(history.root,false,false);
        const dir=await history.root.getDirectoryHandle(history.folder);
        const files={};
        for (const [date,hash] of Object.entries(history.files)) {
          if (!/^\d{4}-\d\d-\d\d$/.test(date)) throw Error(tr("dailyConflict"));
          const handle=await dir.getFileHandle("polka-"+date+".json");
          const file=await read(handle);
          if (file.hash!==hash) throw Error(tr("dailyConflict"));
          const value=await guard.read(JSON.parse(file.text));
          check(structuredClone(value));
          files[date]=await plan(handle,file,JSON.stringify(value));
        }
        edits.push([dailySlot,{...history,files,protected:false},history]);
      }
      if (webDav.active()) steps.push(await webDav.prepareRemoval());
      steps.push({run:()=>storeEdits(edits,1),undo:()=>storeEdits(edits,2)});
      const done=[];
      try {
        for (const step of steps) {
          current();
          await step.run();
          done.push(step);
        }
        current();
        localStorage.setItem(key,plain);
      } catch(e) {
        let partial=false;
        for (const step of done.reverse()) {
          try {await step.undo();} catch {partial=true;}
        }
        if (partial) throw Error(tr("partialChange"));
        throw e;
      }
      blocked=true;
      await guard.disable();
    }));
  }
  async function protect(s,password,minutes,receiving=false,confirmed) {
    try { await migrate(s,password,minutes,receiving,confirmed); }
    catch(e) {
      if (e.name==="InvalidStateError") throw Error(tr("conflict"));
      if (e.name==="NotAllowedError" && !e.target) {
        await authorize();
        throw Error(tr("retry"));
      }
      throw e;
    }
  }
  async function migrate(s,password,minutes,receiving,confirmed) {
    await running;
    await pendingLocal;
    clearTimeout(timer);
    await navigator.locks.request("polka-json:"+id,async()=>{
      assertLocal();
      const prior=raw;
      const checkCurrent=()=>{
        if (prior!==raw || prior!==localStorage.getItem(key)) throw Error(tr("otherTab"));
      };
      let next=state;
      const linked=await binding();
      let original,adopting=false;
      if (confirmed && (!linked || !await linked.handle.isSameEntry(confirmed.handle) ||
          confirmed.local!==prior)) throw Error(tr("conflict"));
      if (receiving && (!linked || !await linked.handle.isSameEntry(record.handle))) throw Error(tr("changed"));
      if (linked) {
        await permission(linked.handle,linked.readOnly,false);
        original=await read(linked.handle);
        if (confirmed && original.hash!==confirmed.hash) throw Error(tr("conflict"));
        const box=JSON.parse(original.text);
        async function preserveExternal(value) {
          if (linked.readOnly) throw Error(tr("readOnlyStatus"));
          if (!confirmed) {
            await flagConflict(linked);
            throw Object.assign(Error(linked.handle.name+" · "+tr("externalChoice")),{
              external:{handle:linked.handle,hash:original.hash,local:prior,plain:!guard.isBox(box)}
            });
          }
          const copies=await binding(undefined,previous) || [];
          const saved=await guard.seal(value,"json",s);
          copies.push({time:Date.now(),box:saved});
          await binding(copies,previous);
        }
        if (guard.isBox(box)) {
          const external=await guard.read(box,"json",password);
          const incoming=check(structuredClone(external));
          adopting=true;
          next=incoming;
          Object.assign(s,await guard.prepare(password,box.salt));
          if (prior && (linked.conflict || await localHash(prior,linked.readOnly)!==linked.local)) {
            if (receiving && !confirmed) throw Error(tr("conflict"));
            if (receiving && confirmed.choice==="file") await binding(await guard.seal(JSON.parse(prior),"json",s),recovery);
            else {
              await preserveExternal(external);
              adopting=false;
              next=confirmed?.choice==="merge" ? mergeCopies(check(JSON.parse(prior)),incoming).merged : state;
            }
          }
        } else {
          if (receiving) throw Error(tr("conflict"));
          if (linked.readOnly) throw Error(tr("readOnlyStatus"));
          if (linked.conflict || original.hash!==linked.hash) {
            check(structuredClone(box));
            // Ignore whitespace and object key order only. Unknown fields matter.
            if (!prior || !davTree.same(box,JSON.parse(prior))) await preserveExternal(box);
          }
        }
      }
      checkCurrent();
      const dav=webDav.active() ? await webDav.prepareProtection(s,password) : null;
      const local=JSON.stringify(await guard.seal(davTree.compactState(next),"json",s));
      // Test the encrypted size before changing external files.
      const probe=key+".sizeProbe";
      try {
        const growth=local.length-(prior?.length || 0);
        if (growth>0) localStorage.setItem(probe,"0".repeat(growth));
      } finally { localStorage.removeItem(probe); }
      await dailyCopies.protect(s,password);
      checkCurrent();
      if (dav) await dav();
      checkCurrent();
      if (adopting) {
        if ((await read(linked.handle)).hash!==original.hash) throw Error(tr("conflict"));
      } else if (linked) {
        const out=await linked.handle.createWritable();
        try {
          await out.write(local);
          checkCurrent();
          if ((await read(linked.handle)).hash!==original.hash) throw Error(tr("conflict"));
          await out.close();
        } catch(e) { await out.abort().catch(()=>{}); throw e; }
      }
      checkCurrent();
      await storeEdits(await convertCopies(s),1);
      checkCurrent();
      localStorage.setItem(key,local);
      noteLocalEdit();
      raw=local;
      state=next;
      await guard.enable(s,minutes);
      for (const k of Object.keys(localStorage)) {
        if (k.startsWith(key+".dashboard.") || k===key+".banner") localStorage.removeItem(k);
      }
      localStorage.removeItem(marker);
      if (linked) {
        record={...linked,salt:undefined};
        await remember(linked.handle,adopting ? original.hash : await fingerprint(local),local,linked.readOnly,4);
      }
      await dailyCopies.flush();
    });
  }
  async function flush() {
    await pendingLocal;
    clearTimeout(timer);
    if (record && !blocked) await enqueue(sync);
    return level === "error" ? status : "";
  }
  return { supported, protect, unprotect, authorize, fileAccess:async()=>{const c=await binding();return c && {handle:c.handle,readOnly:c.readOnly};}, permission, get waiting(){return waiting;}, fingerprint, dailyConfig:value => binding(value, "daily:" + id), request:()=>record && !webDav.active() ? retry() : settings(), bound: async () => supported && !!await binding(), settings, footer, changed, pause, ready: () => running, flush };
})();
