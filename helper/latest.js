(async () => {
  const repo = "The-User-Of-The-Universe/polka";
  const root = "https://github.com/" + repo + "/releases/";
  const el = id => document.getElementById(id);
  const ru = navigator.language.startsWith("ru");
  if (ru) {
    document.documentElement.lang = "ru";
    el("status").textContent = "Проверяем последнюю стабильную версию на GitHub…";
    el("note").textContent = "Для установки или обновления запустите установщик. Перед запуском сверьте SHA-256.";
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    let best;
    for (let page = 1; ; page++) {
      const response = await fetch("https://api.github.com/repos/" + repo + "/releases?per_page=100&page=" + page,
        {cache:"no-cache", credentials:"omit", signal:controller.signal});
      if (!response.ok) throw Error();
      const releases = await response.json();
      for (const r of releases) {
        if (r.draft || r.prerelease || !/^helper-\d+\.\d+\.\d+$/.test(r.tag_name)) continue;
        const asset = name => r.assets.find(a => a.name === name && a.state === "uploaded" && a.size > 0);
        const exe = asset("PolkaHelperSetup.exe");
        if (!exe || !asset("PolkaHelperSetup.exe.sha256")) continue;
        const version = r.tag_name.slice(7);
        if (!best || version.localeCompare(best.version,"en",{numeric:true}) > 0)
          best = {version, tag:r.tag_name, digest:exe.digest};
      }
      if (releases.length < 100) break;
    }
    if (!best) throw Error();
    const url = root + "download/" + best.tag + "/PolkaHelperSetup.exe";
    el("release").href = root + "tag/" + best.tag;
    el("release").textContent = "GitHub · " + best.version;
    el("checksum").href = url + ".sha256";
    el("checksum").hidden = false;
    if (/^sha256:[a-f0-9]{64}$/.test(best.digest)) el("digest").textContent = best.digest;
    el("download").href = url;
    el("download").hidden = false;
    el("status").textContent = (ru ? "Стабильная версия " : "Stable version ") + best.version;
    if (location.hash === "#download") location.replace(url);
  } catch {
    el("status").textContent = ru ? "Не удалось проверить версию. Выберите выпуск Helper на GitHub." :
      "Could not check the version. Choose a Helper release on GitHub.";
  } finally {
    clearTimeout(timeout);
  }
})();
