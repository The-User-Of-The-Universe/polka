// Extension only. All resources are bundled and available offline.
window.polkaLocale = (() => {
  const ids = ["ru", "en", "de", "fr", "it", "es", "zh-CN"];
  const normalize = id => resolveLanguage(id, ids);
  const cache = new Map();
  const messages = {}, changes = {};
  function read(file) {
    if (!cache.has(file)) {
      cache.set(file, fetch(chrome.runtime.getURL("newtab/" + file.toLowerCase() + ".json"))
        .then(response => {
          if (!response.ok) throw Error(file);
          return response.json();
        }).catch(error => { cache.delete(file); throw error; }));
    }
    return cache.get(file);
  }
  function merge(pack, id, labels, notes) {
    const index = ids.indexOf(id);
    for (const [key, text] of Object.entries(pack.messages)) {
      (labels[key] ??= [])[index] = text;
    }
    for (const [version, sections] of Object.entries(pack.changes)) {
      const entry = notes[version] ??= {};
      for (const [kind, lines] of Object.entries(sections)) {
        const rows = entry[kind] ??= [];
        lines.forEach((line, i) => { (rows[i] ??= [])[index] = line; });
      }
    }
  }
  let active;
  async function load(value) {
    const id = normalize(value);
    const pack = await read("locale-" + id);
    for (const [key, name] of Object.entries(pack.defaults)) (messages[key] ??= [])[0] = name;
    merge(pack, id, messages, changes);
    active = id;
  }
  async function portable(source) {
    const labels = {}, notes = {};
    let cities;
    for (const id of ids) {
      merge(await read("locale-" + id), id, labels, notes);
      const rows = await read("cities-" + id);
      cities ??= rows.map(([lat, lon, code, name, , area]) => [lat, lon, code, name, [], area]);
      rows.forEach((row, i) => cities[i][4].push(row[4]));
    }
    const literal = data => JSON.stringify(data).replaceAll("<", "\\u003c");
    return source.replace("const messages = window.polkaLocale.messages;", () => "const messages = " + literal(labels) + ";")
      .replace("const bundledChanges = window.polkaLocale.changes;", () => "const bundledChanges = " + literal(notes) + ";")
      .replace("const solarCities = null;", () => "const solarCities = " + literal(cities) + ";");
  }
  return { get active() { return active; }, messages, changes, load, portable, ready: value => active === normalize(value),
    cities: id => read("cities-" + normalize(id)) };
})();

(async () => {
  document.body.hidden = true;
  let id;
  try {
    const snapshot = JSON.parse(document.querySelector("#snapshot").textContent);
    const data=JSON.parse(localStorage.getItem("polka.v1." + snapshot.id));
    id = data?.polkaLocked ? "auto" : data?.language;
  } catch { /* The dashboard handles unreadable settings. */ }
  try { await window.polkaLocale.load(id); }
  catch { await window.polkaLocale.load("en"); }
  function script(file) {
    return new Promise((resolve, reject) => {
      const tag = document.createElement("script");
      tag.src = file;
      tag.onload = resolve;
      tag.onerror = reject;
      document.body.append(tag);
    });
  }
  await window.polkaLock.gate();
  document.documentElement.style.visibility="hidden";
  await script("app.js");
  await jsonSync.ready();
  document.documentElement.style.visibility="";
  if (jsonSync.waiting) {
    document.querySelector("#unlockPassword")?.focus();
    return;
  }
  if (!document.querySelector("dialog[open]") && document.activeElement===document.body)
    document.querySelector("#query")?.focus({preventScroll:true});
  if (document.body.classList.contains("quickSave")) await script("quick-save.js");
})().catch(() => { document.documentElement.style.visibility=""; document.body.hidden = false; document.body.textContent = "Polka: missing local files. Reinstall the complete extension."; });
