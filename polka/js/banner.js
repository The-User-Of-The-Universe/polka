const banner = (() => {
  const storageKey = key + ".banner";
  const cities = new Map(Object.entries({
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
  function read() {
    try {
      return JSON.parse(localStorage.getItem(storageKey)) || {};
    } catch {
      return {};
    }
  }
  function position(p) {
    if (!p.enabled) return;
    if (p.city !== "custom") return cities.get(p.city);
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
  let prefs = read(), timer;
  function solarMix() {
    const point = position(prefs);
    return point ? darkness(new Date(), point) : null;
  }
  function disable() {
    const next = { ...prefs, enabled: false };
    localStorage.setItem(storageKey, JSON.stringify(next));
    prefs = next;
  }
  function refresh() {
    const now = new Date(), h = now.getHours();
    const greeting = h < 5 || h >= 23
      ? "nightHello"
      : h < 12
      ? "morning"
      : h < 18
      ? "afternoon"
      : "evening";
    $("h1").textContent = typeof prefs.text === "string" && prefs.text.trim() ||
      tr(greeting);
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
  window.addEventListener("storage", (e) => {
    if (e.key === storageKey || e.key === null) {
      prefs = read();
      refresh();
    }
  });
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
      }<input id="greeting" maxlength="60" placeholder="${
        tr("byTime")
      }"></label>
      <label><input type="checkbox" id="showTime"> ${tr("showTime")}</label>
      <div class="dateline" id="sizePreview" aria-hidden="true"><span></span><span></span></div>
      <div id="sizeSliders"></div>
      <label><input type="checkbox" id="sunlight"> ${tr("sunlight")}</label>
      <div id="solarOptions">
        <label>${tr("office")}<select id="office"></select></label>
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
        const next = draft();
        localStorage.setItem(storageKey, JSON.stringify(next));
        prefs = next;
        refresh();
        dialog.close();
      },
    );
    const city = $("#office"),
      lat = $("#lat"),
      lon = $("#lon"),
      enabled = $("#sunlight");
    $("#greeting").value = prefs.text ?? "";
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
    city.add(new Option(tr("cityPrompt"), ""));
    city.add(new Option(tr("manualCoords"), "custom"));
    for (const name of cities.keys()) city.add(new Option(name, name));
    city.value = prefs.city || "";
    city.required = true;
    lat.value = prefs.lat ?? "";
    lon.value = prefs.lon ?? "";
    function draft() {
      const value = {
        text: $("#greeting").value.trim(),
        clock: $("#showTime").checked,
        dateSize: $("#dateSize").valueAsNumber,
        clockSize: $("#clockSize").valueAsNumber,
        enabled: enabled.checked,
        city: city.value,
      };
      if (city.value === "custom") {
        Object.assign(value, {
          lat: lat.valueAsNumber,
          lon: lon.valueAsNumber,
        });
      }
      return value;
    }
    function preview() {
      city.disabled = $("#solarOptions").hidden = !enabled.checked;
      lat.disabled =
        lon.disabled =
        $("#coordinates").hidden =
          !enabled.checked || city.value !== "custom";
      const point = position(draft());
      $("#nowLevel").value = point
        ? tr(
          "nowLevel",
          Math.round(darkness(new Date(), point) * 100),
        )
        : "";
    }
    for (const el of [enabled, city, lat, lon]) el.oninput = preview;
    preview();
    actions.prepend(button(tr("back"), settings));
  }
  return { open, refresh, solarMix, disable };
})();
