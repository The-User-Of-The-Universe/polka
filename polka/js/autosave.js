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
  function database() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open("polka-files", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("links");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  async function binding(value) {
    db ??= await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(
        "links",
        value === undefined ? "readonly" : "readwrite",
      );
      const store = tx.objectStore("links");
      const req = value === undefined
        ? store.get(id)
        : value === null
        ? store.delete(id)
        : store.put(value, id);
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
    const badge = button("", settings);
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
    const reason = err.name === "NotAllowedError"
      ? tr("access")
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
  async function read(handle) {
    const file = await handle.getFile();
    const text = await file.text();
    return { text, hash: await fingerprint(text) };
  }
  // Browsing other profiles on a reader must not stall incoming updates.
  function localHash(local, readOnly) {
    if (!readOnly) return fingerprint(local);
    const data = JSON.parse(local);
    delete data.active;
    delete data.polkaVersion;
    return fingerprint(JSON.stringify(data));
  }
  async function remember(handle, hash, local, readOnly = record?.readOnly === true) {
    const next = {
      handle,
      hash,
      readOnly,
      local: await localHash(local, readOnly),
      time: Date.now(),
    };
    await binding(next);
    record = next;
    if (raw === local) saved();
    else changed();
  }
  async function write(handle, expected) {
    if (record?.readOnly) throw Error(tr("readOnlyStatus"));
    assertLocal();
    const local = raw;
    if (!local) throw Error(tr("noData"));
    const snapshot = JSON.parse(local);
    // A newly connected file may be the first save after upgrading.
    snapshot.banner ??= state.banner;
    const output = davTree.backup(snapshot);
    show("JSON · " + tr("writing"), "pending");
    const stream = await handle.createWritable();
    try {
      await stream.write(output);
      // A sync client may have replaced the file while the stream was open.
      if ((await read(handle)).hash !== expected) {
        throw Error(tr("conflict"));
      }
      assertLocal();
      // The captured snapshot is complete. remember() queues newer edits.
      await stream.close();
    } catch (err) {
      await stream.abort().catch(() => {});
      throw err;
    }
    await remember(handle, await fingerprint(output), local);
  }
  async function sync() {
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
    assertLocal();
    const { handle } = record;
    const permission = await handle.queryPermission(access(record.readOnly));
    needsWrite = !record.readOnly && permission !== "granted";
    if (permission !== "granted" && (!needsWrite || await handle.queryPermission(access(true)) !== "granted")) {
      show("JSON · " + tr(permission === "denied" ? "noAccess" : "access"), "error");
      return;
    }
    const file = await read(handle);
    const local = raw;
    const dirty = local !== null && await localHash(local, record.readOnly) !== record.local;
    assertLocal();
    if (local !== raw) return changed();
    if (file.hash !== record.hash || local === null) {
      const data = check(JSON.parse(file.text));
      if (local !== null && davTree.same(davTree.compactState(data), davTree.compactState(JSON.parse(local)))) {
        return remember(handle, file.hash, local);
      }
      if (dirty || dialog.open || drag) {
        show("JSON · " + tr("conflict"), "error");
        return;
      }
      if (record.readOnly && local !== null) {
        const index = data.profiles.findIndex(p => p.name === current().name);
        if (index >= 0) data.active = index;
      }
      saveLocal(data);
      state = data;
      resetView();
      render();
      await remember(handle, file.hash, raw);
    } else if (dirty && record.readOnly) {
      show("JSON · " + tr("localEditsOnly"), "error");
    } else if (dirty && needsWrite) {
      show("JSON · " + tr("jsonDirty"), "error");
    } else if (dirty) await write(handle, file.hash);
    else saved();
  }
  function changed() {
    if (webDav.active()) return webDav.changed();
    if (!record || blocked) return;
    clearTimeout(timer);
    show("JSON · " + tr("waiting"), "pending");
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
    needsWrite = false;
    show("");
    if (load) {
      const data = check(JSON.parse(file.text));
      saveLocal(data, true);
      state = data;
      blocked = false;
      resetView();
      render();
      await remember(handle, file.hash, raw, readOnly);
    } else {
      assertLocal();
      if (!raw) saveLocal(state);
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
      const data = check(JSON.parse(file.text));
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
      const mode = access(record.readOnly);
      if (await record.handle.requestPermission(mode) !== "granted") {
        throw Error(tr("noAccess"));
      }
      dialog.close();
      await enqueue(sync);
    } catch (err) {
      error(err);
    }
  }
  function settings() {
    if (webDav.active()) return modal(tr("sync"),tr("davExclusive"));
    modal(
      tr("sync"),
      supported ? tr("instructions") : tr("unsupported"),
    );
    if (!supported) return;
    const line = document.createElement("div");
    line.id = "fileStatus";
    line.textContent = status || tr("offline");
    fields.append(line);
    if (record) {
      const name = document.createElement("b");
      name.textContent = record.handle.name;
      fields.append(
        name,
        button(tr("retry"), retry),
        button(tr("localCopy"), () =>
          download(
            "polka-local.json",
            "application/json",
            davTree.backup(state),
          )),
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
  async function flush() {
    clearTimeout(timer);
    if (record && !blocked) await enqueue(sync);
    return level === "error" ? status : "";
  }
  return { bound: async () => supported && !!await binding(), settings, footer, changed, pause, ready: () => running, flush };
})();
