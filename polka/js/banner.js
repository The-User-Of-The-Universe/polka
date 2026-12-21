// JSON is user supplied. Keep only display settings, never permissions or credentials.
function bannerSettings(value) {
  const result = {};
  if (!value || typeof value !== "object") return result;
  if (Number.isInteger(value.musicTransparency) && value.musicTransparency >= 0 &&
      value.musicTransparency <= 100 && value.musicTransparency !== 12) {
    result.musicTransparency = value.musicTransparency;
  }
  for (const field of ["clock", "hideGreeting"]) {
    if (value[field] === true) result[field] = true;
  }
  for (const field of ["clockSize", "dateSize"]) {
    const n = value[field];
    if (Number.isInteger(n) && n >= 80 && n <= 300 && n !== 100) result[field] = n;
  }
  for (const [field, limit] of [["name", 40], ["text", 60]]) {
    if (typeof value[field] === "string" && value[field].trim()) {
      result[field] = value[field].trim().slice(0, limit);
    }
  }
  if (Number.isFinite(value.lat) && Math.abs(value.lat) <= 90 &&
      Number.isFinite(value.lon) && Math.abs(value.lon) <= 180) {
    Object.assign(result, {city:"custom", lat:value.lat, lon:value.lon});
  } else if (typeof value.city === "string" && value.city !== "custom") {
    result.city = value.city.slice(0, 80);
  }
  if (value.enabled === true && result.city) result.enabled = true;
  return result;
}

const banner = (() => {
  // Migrate the pre-JSON preferences only when the local collection lacks them.
  if (!state.banner) {
    try {
      state.banner = bannerSettings({
        ...JSON.parse(localStorage.getItem(key + ".banner")),
        musicTransparency: Number(localStorage.getItem(key + ".musicHost.transparency") ?? 12),
      });
    } catch {
      state.banner = {};
    }
  }
  // Keep previously saved city IDs valid. New selections store coordinates.
  const legacyCities = new Map(Object.entries({
    Basel: [47.56, 7.59],
    Bern: [46.95, 7.45],
    Genève: [46.2, 6.14],
    Lausanne: [46.52, 6.63],
    Lugano: [46, 8.95],
    Luzern: [47.05, 8.31],
    "St. Gallen": [47.42, 9.38],
    Winterthur: [47.5, 8.72],
    Zug: [47.17, 8.52],
    Zürich: [47.38, 8.54],
    Amsterdam: [52.37, 4.9],
    Barcelona: [41.39, 2.17],
    Berlin: [52.52, 13.41],
    Bruxelles: [50.85, 4.35],
    Dubai: [25.2, 55.27],
    Frankfurt: [50.11, 8.68],
    Hamburg: [53.55, 10],
    İstanbul: [41, 28.98],
    Kyiv: [50.45, 30.52],
    Lisboa: [38.72, -9.14],
    London: [51.51, -0.13],
    "Los Angeles": [34.05, -118.24],
    Madrid: [40.42, -3.7],
    Milano: [45.46, 9.19],
    München: [48.14, 11.58],
    "New York": [40.71, -74.01],
    Paris: [48.86, 2.35],
    Praha: [50.08, 14.44],
    Roma: [41.9, 12.5],
    Singapore: [1.35, 103.82],
    Sydney: [-33.87, 151.21],
    Tokyo: [35.68, 139.69],
    Toronto: [43.65, -79.38],
    Warszawa: [52.23, 21.01],
    Wien: [48.21, 16.37],
    Алматы: [43.24, 76.89],
    Минск: [53.9, 27.56],
    Москва: [55.75, 37.62],
    "Санкт-Петербург": [59.94, 30.32],
  }));
  function scale(n) {
    return Number.isInteger(n) && n >= 80 && n <= 300 ? n : 100;
  }
  function position(p) {
    if (!p.enabled) return;
    if (p.city !== "custom") return legacyCities.get(p.city);
    if (
      Number.isFinite(p.lat) && Math.abs(p.lat) <= 90 &&
      Number.isFinite(p.lon) && Math.abs(p.lon) <= 180
    ) return [p.lat, p.lon];
  }
  // NOAA solar equations in UTC, east positive. No timezone lookup needed.
  // https://gml.noaa.gov/grad/solcalc/solareqns.PDF
  function darkness(date, [lat, lon]) {
    const year = date.getUTCFullYear(), start = Date.UTC(year, 0, 1);
    const g = 2 * Math.PI * (date - start - 43200000) /
      (Date.UTC(year + 1, 0, 1) - start);
    const { cos, sin, asin } = Math, rad = Math.PI / 180;
    const eq = 229.18 *
      (0.000075 + 0.001868 * cos(g) - 0.032077 * sin(g) -
        0.014615 * cos(2 * g) - 0.040849 * sin(2 * g));
    const dec = 0.006918 - 0.399912 * cos(g) + 0.070257 * sin(g) -
      0.006758 * cos(2 * g) + 0.000907 * sin(2 * g) - 0.002697 * cos(3 * g) +
      0.00148 * sin(3 * g);
    const angle =
      (date.getUTCHours() * 15 + date.getUTCMinutes() / 4 + lon + eq / 4 -
        180) * rad;
    const elevation =
      asin(sin(lat * rad) * sin(dec) + cos(lat * rad) * cos(dec) * cos(angle)) /
      rad;
    // Ease from civil twilight to full brightness at 12 degrees.
    const t = Math.min(1, Math.max(0, (elevation + 6) / 18));
    return 1 - t * t * (3 - 2 * t);
  }
  let prefs = state.banner, timer;
  function solarMix() {
    const point = position(state.banner || {});
    return point ? darkness(new Date(), point) : null;
  }
  function greetingText(key) {
    const custom = typeof prefs.text === "string" && prefs.text.trim();
    const name = typeof prefs.name === "string" ? prefs.name.trim() : "";
    if (custom) {
      const template = name ? custom : custom.replace(/[,，]?\s*\[name\](?:[,，]\s*)?/gi, " ");
      const result = template.replace(/\[name\]/gi, () => name).trim();
      if (result) return name ? result : result.replace(/ +([!?.！。？])/gu, "$1");
    }
    const text = tr(key);
    if (!name) return text;
    if (language === "ru") return name + ", " + text.toLocaleLowerCase("ru");
    if (language === "zh-CN") return name + "，" + text;
    const base = text.replace(/\s*!$/, "");
    if (language === "en") return base + ", " + name + ".";
    if (language === "fr") return base + " " + name + " !";
    if (language === "de") return base + " " + name + "!";
    return base + ", " + name + "!";
  }
  function refresh() {
    prefs = state.banner || {};
    const now = new Date(), h = now.getHours();
    const greeting = h < 5 || h >= 23
      ? "nightHello"
      : h < 12
      ? "morning"
      : h < 18
      ? "afternoon"
      : "evening";
    $("h1").hidden = prefs.hideGreeting === true;
    $("h1").textContent = $("h1").hidden ? "" : greetingText(greeting);
    $("#date").textContent = now.toLocaleDateString(language, {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
    for (const id of ["date", "clock"]) {
      $("#" + id).style.fontSize = scale(prefs[id + "Size"]) + "%";
    }
    $("#clock").hidden = !prefs.clock;
    $("#clock").textContent = prefs.clock
      ? now.toLocaleTimeString(language, {
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      })
      : "";
    applyTheme();
    clearTimeout(timer);
    timer = setTimeout(refresh, 60000 - Date.now() % 60000);
  }
  function sync() {
    if (prefs !== state.banner) refresh();
  }
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refresh();
  });
  window.addEventListener("pageshow", refresh);
  function open(enableSolar = false) {
    modal(
      tr("banner"),
      `
      <label>${
        tr("greeting")
      }<input id="greeting" maxlength="60" aria-describedby="greetingHint" placeholder="${
        tr("byTime")
      }"></label>
      <label>${tr("greetingName")}<input id="greetingName" autocomplete="off" maxlength="40"
        placeholder="${tr("greetingAutoName")}"></label>
      <small id="greetingHint">${tr("greetingHint")}</small>
      <label><input type="checkbox" id="hideGreeting"> ${tr("hideGreeting")}</label>
      <label><input type="checkbox" id="showTime"> ${tr("showTime")}</label>
      <div class="dateline" id="sizePreview" aria-hidden="true"><span></span><span></span></div>
      <div id="sizeSliders"></div>
      <label><input type="checkbox" id="sunlight"> ${tr("sunlight")}</label>
      <div id="solarOptions">
        <div class="latitudeHeader">
          <label for="latitudeRange">${tr("lat")}</label>
          <output id="latitudeValue" for="latitudeRange"></output>
        </div>
        <input type="range" id="latitudeRange" min="-90" max="90" step="0.1">
        <div class="latitudeScale" aria-hidden="true">
          <span>−90° · ${tr("south")}</span><span>0°</span><span>${tr("north")} · +90°</span>
        </div>
        <input id="citySearch" type="search" autocomplete="off" spellcheck="false"
          aria-label="${tr("citySearch")}" aria-controls="latitudeCities"
          placeholder="${tr("citySearch")} · ${tr("solarCities")}">
        <div id="latitudeCities" role="group" aria-label="${tr("solarCities")}"></div>
        <small>${tr("solarHint")}</small>
        <div id="coordinates">
          <label>${
        tr("lat")
      }<input type="number" step="any" min="-90" max="90" placeholder="−90 … 90" id="lat" required></label>
          <label>${
        tr("lon")
      }<input type="number" step="any" min="-180" max="180" placeholder="−180 … 180" id="lon" required></label>
        </div>
        <output id="nowLevel"></output>
      </div>
      <small>${tr("localBanner")}</small>`,
      () => {
        const next = { ...draft(), musicTransparency:prefs.musicTransparency };
        if (!saved && !edited && !next.enabled) {
          delete next.lat;
          delete next.lon;
        }
        savePreference({ ...state, banner: bannerSettings(next) });
        dialog.close();
      },
    );
    const lat = $("#lat"),
      lon = $("#lon"),
      enabled = $("#sunlight");
    $("#greeting").value = prefs.text ?? "";
    $("#greetingName").value = prefs.name ?? "";
    const hideGreeting = $("#hideGreeting");
    hideGreeting.checked = prefs.hideGreeting === true;
    hideGreeting.onchange = () => {
      $("#greeting").disabled = $("#greetingName").disabled = hideGreeting.checked;
    };
    hideGreeting.onchange();
    $("#showTime").checked = !!prefs.clock;
    for (const id of ["date", "clock"]) {
      const name = id + "Size", label = document.createElement("label");
      const range = document.createElement("input"),
        out = document.createElement("output");
      range.id = name;
      range.type = "range";
      range.min = "80";
      range.max = "300";
      range.step = "5";
      range.value = scale(prefs[name]);
      const sample = $("#sizePreview").children[id === "date" ? 0 : 1];
      sample.textContent = $("#" + id).textContent ||
        new Date().toLocaleTimeString(language, {
          hour: "2-digit",
          minute: "2-digit",
        });
      range.oninput = () => {
        out.value = sample.style.fontSize = range.value + "%";
        range.setAttribute("aria-valuetext", out.value);
      };
      range.oninput();
      label.append(tr(name), out, range);
      $("#sizeSliders").append(label);
    }
    $("#showTime").onchange = () => {
      $("#clockSize").disabled = $("#sizePreview").lastElementChild.hidden = !$(
        "#showTime",
      ).checked;
    };
    $("#showTime").onchange();
    enabled.checked = enableSolar === true || !!prefs.enabled;
    const range = $("#latitudeRange"), list = $("#latitudeCities");
    const search = $("#citySearch");
    const normalize = text => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
    const cityName = names => typeof names === "string" ? names : names[column];
    const saved = position({ ...prefs, enabled: true });
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    const zoneName = zone.split("/").pop().replaceAll("_", " ");
    let cities = solarCities;
    let requested = false, edited = false;
    const zoneMatch = () => cities?.find(c => c[3] === zoneName ||
      (Array.isArray(c[4]) && c[4][1] === zoneName));
    // A time zone is only a starting point, never a location request.
    const year = new Date().getFullYear();
    const offset = Math.max(new Date(year, 0, 1).getTimezoneOffset(),
      new Date(year, 6, 1).getTimezoneOffset());
    const point = saved || zoneMatch() || [0, Math.max(-180, Math.min(180, -offset / 4))];
    lat.value = point[0];
    lon.value = point[1];
    function draft() {
      const value = {
        ...(hideGreeting.checked ? {hideGreeting:true} : {}),
        text: $("#greeting").value.trim(),
        name: $("#greetingName").value.trim(),
        clock: $("#showTime").checked,
        dateSize: $("#dateSize").valueAsNumber,
        clockSize: $("#clockSize").valueAsNumber,
        enabled: enabled.checked,
        city: "custom",
        lat: lat.valueAsNumber,
        lon: lon.valueAsNumber,
      };
      if (!enabled.checked && !position({ ...value, enabled: true })) {
        value.lat = point[0];
        value.lon = point[1];
      }
      return value;
    }
    const degrees = value => value.toLocaleString(language, {
      maximumFractionDigits: 2, signDisplay: "exceptZero",
    }) + "°";
    const shortRegion = {
      ru: { NA: "СА", SA: "ЮА", EU: "ЕВ", AS: "АЗ", AF: "АФ", OC: "ОК" },
      "zh-CN": { NA: "北美", SA: "南美", EU: "欧洲", AS: "亚洲", AF: "非洲", OC: "大洋洲" },
    }[language];
    const places = new Intl.DisplayNames(language, { type: "region" });
    function suggest(latitude) {
      const countries = new Set();
      if (!cities) {
        if (requested) return;
        requested = true;
        window.polkaLocale.cities(language).then(rows => {
          if (!list.isConnected) return;
          cities = rows;
          const match = zoneMatch();
          if (!saved && !edited && match) {
            lat.value = match[0];
            lon.value = match[1];
          }
          preview();
        }).catch(() => { list.textContent = tr("solarEmpty"); });
        return;
      }
      const query = normalize(search.value.trim());
      list.setAttribute("aria-label", tr(query ? "citySearch" : "solarCities"));
      const nearest = query
        ? cities.map(city => {
            const keys = [cityName(city[4]), city[3]].map(normalize);
            const rank = keys.includes(query) ? 0 : keys.some(k => k.startsWith(query)) ? 1
              : keys.some(k => k.includes(query)) ? 2 : 3;
            return { city, rank };
          }).filter(row => row.rank < 3).sort((a, b) => a.rank - b.rank).map(row => row.city)
        : cities.filter(c => Math.abs(c[0] - latitude) <= 2)
            .sort((a, b) => Math.abs(a[0] - latitude) - Math.abs(b[0] - latitude));
      const items = [];
      for (const [y, x, country, , names, region] of nearest) {
        if (!query && countries.has(country)) continue;
        countries.add(country);
        const item = button("", () => {
          search.value = "";
          edited = true;
          lat.value = y;
          lon.value = x;
          preview();
          list.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
        });
        item.dataset.country = country;
        const codes = region.split("/");
        const area = codes.map(code => tr("region" + code)).join(" / ");
        const name = cityName(names);
        item.title = [name, places.of(country), area, degrees(y) + ", " + degrees(x)].join(" · ");
        item.setAttribute("aria-label", item.title);
        const label = document.createElement("span");
        label.textContent = name;
        item.setAttribute("aria-pressed", y === latitude && x === lon.valueAsNumber);
        const caption = document.createElement("small");
        caption.textContent = codes.map(code => shortRegion?.[code] ?? code).join("/") + " · " + degrees(y);
        item.append(label, caption);
        items.push(item);
        if (items.length === 4) break;
      }
      list.replaceChildren(...items);
      if (!items.length) list.textContent = tr(query ? "cityMissing" : "solarEmpty");
      list.scrollTop = 0;
    }
    function preview() {
      const off = !enabled.checked;
      range.disabled = lat.disabled = lon.disabled = $("#solarOptions").hidden = off;
      if (off) return;
      const y = lat.valueAsNumber;
      if (lat.validity.valid) {
        range.value = y;
        range.setAttribute("aria-valuetext", degrees(y));
        $("#latitudeValue").value = degrees(y);
        suggest(y);
      } else {
        $("#latitudeValue").value = "";
        if (search.value.trim()) suggest(y);
        else list.replaceChildren();
      }
      const location = position(draft());
      $("#nowLevel").value = location
        ? tr("nowLevel", Math.round(darkness(new Date(), location) * 100))
        : "";
    }
    search.oninput = () => suggest(lat.valueAsNumber);
    search.onkeydown = event => {
      if (event.isComposing) return;
      if (event.key === "Enter" || event.key === "ArrowDown") {
        event.preventDefault();
        const first = list.querySelector("button");
        if (event.key === "Enter" && search.value.trim()) first?.click();
        else first?.focus();
      } else if (event.key === "Escape" && search.value) {
        event.preventDefault();
        event.stopPropagation();
        search.value = "";
        preview();
      }
    };
    range.oninput = () => {
      search.value = "";
      edited = true;
      lat.value = range.value;
      preview();
    };
    enabled.oninput = preview;
    for (const el of [lat, lon]) el.oninput = () => { search.value = ""; edited = true; preview(); };
    preview();
    if (enableSolar === true) range.focus();
    if (!$("#prefBack")) actions.prepend(button(tr("back"), settings));
  }
  return { open, refresh, solarMix, sync };
})();
