const $ = (s) => document.querySelector(s);
const icons = {
  chain: "M9 15l6-6M7 11l-2 2a4.25 4.25 0 0 0 6 6l2-2M11 7l2-2a4.25 4.25 0 0 1 6 6l-2 2",
  importArrow: "M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5",
  exportArrow: "M12 15V3M7 8l5-5 5 5M3 15v5h18v-5",
  camera: "M2 7h5l2-3h6l2 3h5v13H2zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  headphones: "M3 15v-3a9 9 0 0 1 18 0v3M3 13h4v7H3zM17 13h4v7h-4z",
  paper: "M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 4h5",
  tasks: "M3 6l2 2 4-5M3 16l2 2 4-5M12 6h9M12 16h9",
  archive: "M2 4h20v5H2zM4 9v11h16V9M10 13h4",
  bookmark: "M6 3h12v18l-6-4-6 4z",
  clockFace: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2",
  bell: "M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM10 20q2 3 4 0M12 2v1",
  bank: "M2 8l10-6 10 6zM5 11v7m5-7v7m4-7v7m5-7v7M2 21h20",
  car: "M3 10l3-6h12l3 6v8H3zM3 10h18M6 14h2m8 0h2M5 18v2m14-2v2",
  plane: "M10 9V4a2 2 0 0 1 4 0v5l8 5v2l-8-2v4l2 2v2l-4-1-4 1v-2l2-2v-4l-8 2v-2z",
  train: "M5 3h14v14H5zM5 10h14M8 14h.5m7 0h.5M8 17l-4 5m12-5 4 5M7 20h10",
  compass: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M17 7l-3 7-7 3 3-7z",
  peaks: "M2 20L10 4l8 16zM14 12l3-5 6 13h-5M7 10l3 2 3-2",
  leaf: "M5 18C0 5 13 7 21 3c0 12-4 20-16 15zM3 21l11-10",
  gift: "M2 8h20v4H2zM4 12v9h16v-9M12 8v13M12 8C1 8 5-4 12 8c11 0 7-12 0 0",
  cap: "M2 9l10-5 10 5-10 5zM6 11v6q6 4 12 0v-6M22 9v7",
  game: "M7 6h10q3 0 4 6l1 5q-1 5-7-1H9q-6 6-7 1l1-5q1-6 4-6zM6 11h4M8 9v4M15 12h.2M18 10h.2",
  keyhole: "M13 13a6 6 0 1 0-2-2l-9 9v2h5v-3h3v-3zM17 7h.2",
  team: "M12 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 21v-2a6 5 0 0 1 12 0v2M16 4a4 4 0 0 1 0 8m1 2q5 1 5 7",
  bulb: "M9 17c0-4-4-4-4-8a7 7 0 0 1 14 0c0 4-4 4-4 8zM10 21h4",
  rocket: "M6 13Q11 2 22 2q0 11-11 16zM9 8H5l-3 5h4m10 2v4l-5 3v-4M6 17l-3 4 4-2M17 9a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  branch: "M8 5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0zM8 19a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0zM21 5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0zM5.5 7.5v9M18.5 7.5c0 7-13 3-13 9",
  coffee: "M3 9h14v6a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM17 10h2a3 3 0 0 1 0 6h-2M6 3v2m4-2v2m4-2v2",
  chat: "M3 4h18v13H9l-6 4zM7 9h10M7 13h6",
  heart: "M12 21 3.7 12.5a5.5 5.5 0 0 1 8.3-7 5.5 5.5 0 0 1 8.3 7Z",
  chart: "M3 3v18h18M7 16v-4m5 4V6m5 10V9",
  cart: "M2 3h3l3 13h11l3-9H6M10 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0M19 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0",
  book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  pin: "M20 10q0 5-8 12-8-7-8-12a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3",
  wifi: "M2 8q10-9 20 0M5 12q7-6 14 0M8 16q4-4 8 0M12 20h.01",
  film: "M3 4h18v16H3zM10 9l5 3-5 3Z",
  terminal: "M3 4h18v16H3zM7 9l3 3-3 3M13 15h4",
  prefKeys: "M2 5h20v14H2z M5 9h1m3 0h1m3 0h1m3 0h1 M5 12h1m3 0h1m3 0h1m3 0h1 M8 15h8",
  prefPaint: "M12 3a9 9 0 1 0 0 18c4 0-1-6 4-6h2c5 0 4-12-6-12Z M7 12h.2 M9 8h.2 M14 7h.2 M17 10h.2",
  prefSun: "M2 17h20M5 21h14M6 17a6 6 0 0 1 12 0 M12 2v5M3 8l2 2M21 8l-2 2",
  prefMusic: "M9 18V6l11-3v12 M9 18a3 2 0 1 1-6 0 3 2 0 1 1 6 0 M20 15a3 2 0 1 1-6 0 3 2 0 1 1 6 0",
  prefDisk: "M3 6q0-5 9-5t9 5q0 4-9 4T3 6v12q0 4 9 4t9-4V6M3 12q0 4 9 4t9-4",
  ticker: "M3 18l6-7 4 4 8-10m-6 0h6v6",
  prefUpdate: "M20 10A8 8 0 0 0 6 6L3 9m0-6v6h6 M4 14a8 8 0 0 0 14 4l3-3m0 6v-6h-6",
  prefHelp: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 3q-1 .5-1 2 M12 17h.1",
  photo:
    "M3 5h18v15H3zM3 17l6-6 5 5 3-3 4 4M17 9a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0",
  person: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a8 5 0 0 1 16 0v2",
  down: "M6 9l6 6 6-6",
  check: "M4 12l5 5L20 6",
  plus: "M12 5v14M5 12h14",
  close: "M6 6l12 12M18 6L6 18",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  star: "M12 2l3 6.5 7 1-5 5 1.2 7L12 18l-6.2 3.5L7 14.5l-5-5 7-1Z",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6",
  moon: "M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z",
  sun:
    "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2M12 21v2M1 12h2M21 12h2M4 4l1.5 1.5M18.5 18.5L20 20M4 20l1.5-1.5M18.5 5.5L20 4",
  monitor: "M4 4h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM12 18v3M8 21h8",
  gear:
    "M9 3l1-1h4l1 3 2 1 3-.3 2 4-2 2v2l1.5 2-2.5 4-3-.7-1.5.8L14 22h-4l-1-2.5-2-1-2.5.5-2-4 2-2v-2L2 9l2-4 3 .6 2-1Z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  more: "M5 12h.1M12 12h.1M19 12h.1",
  trash: "M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7",
  edit: "M4 16L16 4q2-2 4 0t0 4L8 20l-5 1zM14 6l4 4",
  server: "M3 3h18v7H3zM3 14h18v7H3zM7 6.5h1M7 17.5h1",
  home: "M3 10l9-8 9 8v11h-6v-7H9v7H3Z",
  work: "M3 7h18v14H3zM8 7V4h8v3M3 12q9 4 18 0M12 13v2",
  folder: "M2 5h8l2 3h10v12H2Z",
  globe:
    "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20",
  cloud: "M6 19a5 5 0 0 1 0-10 7 7 0 0 1 13 1 4.5 4.5 0 0 1 0 9Z",
  bolt: "M14 2L4 14h7l-1 8 10-13h-7Z",
  water: "M12 2Q5 11 5 15a7 7 0 0 0 14 0Q19 11 12 2Z",
  mail: "M2 5h20v14H2zM2 6l10 8L22 6",
  calendar: "M3 5h18v16H3zM3 10h18M8 3v4M16 3v4",
  code: "M7 6l-6 6 6 6M17 6l6 6-6 6M14 4l-4 16",
  wallet: "M21 8H4a2 2 0 0 1 0-4h14v4M2 6v14h19V8M21 12h-6v4h6",
  shield: "M12 2l9 4q0 12-9 16Q3 18 3 6Z M8 12l3 3 5-6",
};
function icon(k, size = 19) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${
    k === "more" ? 3.5 : 1.8
  }" stroke-linejoin="round" stroke-linecap="round"><path d="${
    icons[k]
  }"/></svg>`;
}
const types = {
  server: "server",
  home: "home",
  work: "work",
  folder: "folder",
  globe: "globe",
  wallet: "wallet",
  cloud: "cloud",
  code: "code",
  star: "star",
  shield: "shield",
  mail: "mail", calendar: "calendar", monitor: "icMonitor", person: "icPerson",
  photo: "icPhoto", prefMusic: "music", prefDisk: "icDisk", gear: "settings",
  search: "search", bolt: "icBolt", water: "water", sun: "icSun",
  chat: "icChat", heart: "icHeart", chart: "icChart", cart: "icCart",
  book: "icBook", pin: "icMap", lock: "icLock", wifi: "icWifi",
  film: "icFilm", terminal: "icTerminal",
  branch: "glyphBranch",
  prefKeys: "glyphPrefKeys",
  grid: "glyphGrid",
  prefUpdate: "glyphPrefUpdate",
  edit: "glyphEdit",
  prefPaint: "glyphPrefPaint",
  camera: "glyphCamera",
  headphones: "glyphHeadphones",
  paper: "glyphPaper",
  tasks: "glyphTasks",
  archive: "glyphArchive",
  bookmark: "glyphBookmark",
  clockFace: "glyphClockFace",
  bell: "glyphBell",
  ticker: "glyphTicker",
  bank: "glyphBank",
  car: "glyphCar",
  plane: "glyphPlane",
  train: "glyphTrain",
  compass: "glyphCompass",
  peaks: "glyphPeaks",
  leaf: "glyphLeaf",
  prefSun: "glyphPrefSun",
  moon: "glyphMoon",
  coffee: "glyphCoffee",
  gift: "glyphGift",
  cap: "glyphCap",
  game: "glyphGame",
  keyhole: "glyphKeyhole",
  team: "glyphTeam",
  bulb: "glyphBulb",
  rocket: "glyphRocket",
};
// System emoji are local text glyphs, including in the offline HTML export.
const groupGlyphs = {
  server: "🖥️", home: "🏠", work: "💼", folder: "📁", globe: "🌐",
  wallet: "💳", cloud: "☁️", code: "💻", star: "⭐", shield: "🛡️",
};
const emojiCategories = {
  icCommon: "⭐ ❤️ 📌 🔗 💡 🚀 🌐 🔒 📁 💼 🏠 ☁️ 🎯 ✅ 🔖 🔥",
  icTech: "🖥️ 💻 📱 🖨️ ⌨️ 🖱️ 💾 💿 📡 🔌 🔋 ⚙️ 🛡️ 🔑 🤖 🧰 🔧 🧲 🛰️ 🧩",
  icOffice: "📧 📅 💬 📚 📝 📰 📎 📋 📊 📂 📒 📐 ✏️ 🗃️ 📞 ✉️ 🎓 🧠 🔬 🧪",
  icMoney: "💳 🛒 📈 🏦 💰 💵 🏷️ 🛍️ 🧾 📉 🪙 💎 🎁 📦 💹 🏪 💶 💷",
  icFun: "🎵 🎬 🎮 📷 🎧 🎸 🎤 🎹 🎨 🎭 📺 📻 🎲 🎻 🥁 🎼 🎟️ 🕹️ 🎥 📸",
  icTrips: "✈️ 🚗 🗺️ 🏔️ 🎿 🚆 🚲 🛳️ ⛺ 🏖️ 🏝️ 🏨 🧳 🚇 🚕 🛵 ⛵ 🧭 🌍 📍",
  icLife: "🍽️ 🛋️ 🛏️ 🧹 🧺 🪴 🍳 ☕ 🍕 🍎 🥗 🍰 🏡 🐶 🐱 🌻 🌳 🌙 ☀️ 💧",
  icSport: "⚽ 🏀 🎾 🏓 🏒 🏆 🥇 🏊 🏃 🧘 🏋️ 🚴 💊 🏥 🩺 🩹",
};
const linkGlyphs = new Set(Object.values(emojiCategories).flatMap(row => row.split(" ")));
const palette = [
  "#1b7764",
  "#c27425",
  "#5963be",
  "#a75b87",
  "#247dba",
  "#6f8441",
];
const quickSave = document.body.classList.contains("quickSave");
const embedded = JSON.parse($("#snapshot").textContent);
const key = "polka.v1." + embedded.id;
const dialog = $("dialog"), fields = $("#fields"), actions = $("#actions");
const warn = (msg) => $("#warning").textContent = msg;
const esc = (s) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
function urlOf(s) {
  s = s.trim();
  if (!s || /^(?!https?:)[a-z][\w+.-]*:(?!\d+(?:[/?#]|$))/i.test(s)) {
    throw Error(tr("urlError"));
  }
  const u = new URL(/^https?:\/\//i.test(s) ? s : "https://" + s);
  if (!["http:", "https:"].includes(u.protocol) || u.username || u.password) {
    throw Error(tr("credentials"));
  }
  return u.href;
}
const searchBookmarks=(()=>{
  function template(value){
    const input=value.trim().replace(/%7Bquery%7D|%s/gi,"{query}");
    const invalid=()=>{throw Error(tr("searchTemplateError"))};
    if(!/^https:\/\/[^/?#\\]+[/?]/i.test(input) || input.split("{query}").length!==2)invalid();
    const url=new URL(urlOf(input));
    if(url.protocol!=="https:" || !/(?:\{query\}|%7Bquery%7D)/i.test(url.pathname+url.search))invalid();
    return url.href.replace(/%7Bquery%7D/gi,"{query}");
  }
  function aiAddress(value,prompt){
    if (typeof prompt!=="string" || !prompt.trim() || prompt.length>4000 ||
        prompt.split("{query}").length>2) throw Error(tr("aiOnce"));
    if (/\{query\}|%7Bquery%7D|%s/i.test(value)) return template(value);
    const url=urlOf(value);
    if (!url.startsWith("https://")) throw Error(tr("aiAddress"));
    return url;
  }
  function mount(link,group){
    const wrap=preferenceNode("div","","linkSearch");
    wrap.dataset.template=link.url;
    wrap.setAttribute("role","search");
    const ai=typeof link.aiPrompt==="string";
    const copy=ai && !link.url.includes("{query}");
    const field=document.createElement(ai?"textarea":"input");
    if (ai) {
      field.rows=1;
      wrap.classList.add("aiRow");
      field.title=new URL(link.url).hostname+" · "+tr(copy?"aiPaste":"aiUrl");
    } else field.type="search";
    field.placeholder=displayName(link);
    field.setAttribute("aria-label",field.placeholder);
    field.autocomplete="off";
    field.spellcheck=false;
    const run=()=>{
      const query=field.value.trim();
      if(!query){field.focus();return;}
      const prompt=!ai ? query : link.aiPrompt.includes("{query}")
        ? link.aiPrompt.replace("{query}",()=>query) : link.aiPrompt+"\n\n"+query;
      if (copy) {
        if (field.readOnly) return;
        field.readOnly=true;
        (async()=>{
          try {
            await navigator.clipboard.writeText(prompt);
            if (!wrap.isConnected) return;
            if (!link.newWindow) location.assign(link.url);
            else if (onlineHints.extension) await chrome.tabs.create({url:link.url});
            else window.open(link.url,"_blank","noopener,noreferrer");
            field.value="";
            if(group) recordOpen(wrap,group,link.url);
          } catch {
            if (!wrap.isConnected) return;
            modal(tr("aiPaste"),'<textarea id="copyPrompt" readonly rows="6"></textarea>');
            const output=$("#copyPrompt");
            output.value=prompt;
            output.select();
            const open=preferenceNode("a",new URL(link.url).hostname+" ↗");
            open.href=link.url;
            open.target="_blank";
            open.rel="noopener noreferrer";
            fields.append(open);
          } finally {field.readOnly=false}
        })();
        return;
      }
      const base=template(link.url);
      const url=new URL(base.replace("{query}",encodeURIComponent(prompt)));
      if(url.origin!==new URL(base).origin)return;
      if(group)recordOpen(wrap,group,link.url);
      field.value="";
      if(link.newWindow)window.open(url.href,"_blank","noopener,noreferrer");
      else location.assign(url.href);
    };
    field.onkeydown=e=>{
      e.stopPropagation();
      if(ai && e.shiftKey) return;
      if(e.key==="Enter" && !e.isComposing){
        e.preventDefault();
        if(!e.repeat)run();
      }
    };
    const title=preferenceNode("b",field.placeholder);
    title.hidden=true;
    wrap.append(title,field);
    if (ai) {
      const go=button(field.title,run,"bolt","aiGo");
      wrap.append(go);
    }
    wrap.onclick=e=>{if(e.target===wrap)field.focus();};
    return wrap;
  }
  return {template,mount,aiAddress};
})();
function bookmarkTags(value) {
  const names=new Map();
  for(const raw of value) {
    if(typeof raw!=="string") throw Error(tr("tagHint"));
    const name=raw.trim().replace(/^#+/,"").trim().replace(/\s+/g," ").normalize();
    if(!name)continue;
    if(name.length>48 || /[,;#]/.test(name)) throw Error(tr("tagHint"));
    const key=name.toLowerCase();
    if(!names.has(key)) names.set(key,name);
  }
  if(names.size>30)throw Error(tr("tagHint"));
  return [...names.values()];
}
function availableTags(){
  const names=new Map();
  for(const p of state.profiles) for(const g of p.groups){
    if(g.vault || g.plugin) continue;
    for(const l of g.links) for(const tag of l.tags || []) names.set(tag.toLowerCase(),tag);
  }
  return [...names.values()].sort((a,b)=>a.localeCompare(b,language));
}
function tagMatch(l,q){
  const tags=(l.tags || []).map(tag=>tag.toLowerCase());
  const terms=q.split("#").map(s=>s.trim().normalize()).filter(Boolean);
  return tags.length>0 && terms.every(term=>tags.some(tag=>tag.startsWith(term)));
}
function showLinkTags(target,link){
  if(!link.tags?.length)return;
  const text=link.tags.map(tag=>"#"+tag).join(" ");
  target.title=[target.title,text].filter(Boolean).join("\n");
  if(target.tagName!=="A")return;
  const title=target.querySelector("b");
  const line=title.querySelector("em") || title.appendChild(document.createElement("em"));
  if(line.textContent) line.append(" · ");
  line.append(preferenceNode("span",text,"linkTags"));
}
function check(data) {
  if (data.version === 1) {
    data = {
      version: 2,
      night: data.night,
      language: data.language,
      active: 0,
      profiles: [{
        name: messages.defaultProfile[0],
        defaultName: true,
        groups: data.groups,
      }],
    };
  }
  if (
    ![2,3].includes(data.version) || !Array.isArray(data.profiles) ||
    !Number.isInteger(data.active) || !data.profiles[data.active]
  ) {
    throw Error(tr("chooseBackup"));
  }
  if (!Number.isInteger(data.columns) || data.columns < 1 || data.columns > 6) {
    delete data.columns;
  }
  if (data.uniformTabs !== true) delete data.uniformTabs;
  // Earlier builds used one scale for both kinds of headings.
  if (Object.hasOwn(data, "headingSize")) {
    data.profileSize ??= data.headingSize;
    data.groupSize ??= data.headingSize;
    delete data.headingSize;
  }
  for (const key of ["profileSize", "groupSize", "bookmarkSize"]) {
    const size = data[key];
    if (!Number.isInteger(size) || size < 80 || size > 150) delete data[key];
  }
  if (data.hideCover !== true) delete data.hideCover;
  if (!Number.isInteger(data.heroHeight) || data.heroHeight < 300 || data.heroHeight > 480) delete data.heroHeight;
  if (!data.coverEffect && Number.isFinite(data.coverBlur) && data.coverBlur >= .05) {
    data.coverEffect = "blur";
    data.coverIntensity = Math.round(Math.min(data.coverBlur,maxCoverBlur) * 100 / maxCoverBlur);
  }
  delete data.coverBlur;
  if (!["blur","orton","dream"].includes(data.coverEffect) ||
      !Number.isInteger(data.coverIntensity) || data.coverIntensity < 0 || data.coverIntensity > 100) {
    delete data.coverEffect;
    delete data.coverIntensity;
  }
  for (const profile of data.profiles) checkProfile(profile);
  // Missing in old backups means preserve this browser's greeting. An
  // explicit empty object in new backups resets it to the defaults.
  if (Object.hasOwn(data, "banner")) data.banner = bannerSettings(data.banner);
  else if (state?.banner) data.banner = state.banner;
  if (data.randomCover!==true) delete data.randomCover;
  if (!Number.isInteger(data.coverInterval) || data.coverInterval<10 || data.coverInterval>600 || data.coverInterval%10) delete data.coverInterval;
  checkCover(data.cover);
  return data;
}
function checkCover(cover) {
  if (
    cover !== undefined &&
    (typeof cover !== "string" ||
      !isCoverPath(cover) && !/^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/]+=*$/.test(cover))
  ) throw Error(tr("badCover"));
}
function checkProfile(data) {
  marketTape.check(data);
  if (!linkGlyphs.has(data.emoji)) delete data.emoji;
  if (data.emoji || !Object.hasOwn(types,data.symbol)) delete data.symbol;
  for (const [key, low, high] of [["hue", -180, 180], ["saturation", 0, 200], ["backgroundSaturation", 0, 400], ["groupTransparency", 0, 100], ["panelTransparency", 0, 100], ["panelBlur", 0, 40]]) {
    const n = data[key];
    if (!Number.isInteger(n) || n < low || n > high) delete data[key];
  }
  if (true !== data.tintCover) delete data.tintCover;
  if (data.randomCover!==true) delete data.randomCover;
  if (data.cover !== null) checkCover(data.cover);
  if (
    typeof data.name !== "string" || !data.name.trim() ||
    !Array.isArray(data.groups)
  ) throw Error(tr("badProfile"));
  for (const g of data.groups) {
    if (!bundledArt.has(g.scene) && !knownPackPath(g.scene)) delete g.scene;
    if (!linkGlyphs.has(g.emoji)) delete g.emoji;
    if (!Number.isInteger(g.pin?.row) || g.pin.row<1 || g.pin.row>100 ||
        !Number.isInteger(g.pin.column) || g.pin.column<0 || g.pin.column>6) delete g.pin;
    if (!Number.isSafeInteger(g.visibleRows) || g.visibleRows < 1) {
      delete g.visibleRows;
    }
    if (
      typeof g.name !== "string" || !Object.hasOwn(types, g.type) ||
      !Number.isInteger(g.color) || !palette[g.color] || !Array.isArray(g.links)
    ) throw Error(tr("badGroup"));
    if (g.vault !== undefined) {
      const box = g.vault;
      if (g.links.length || g.plugin !== undefined || box?.v !== 1 || (box.portfolio!==undefined && box.portfolio!==true) ||
          typeof box.salt !== "string" || !/^[A-Za-z0-9+/]{22}==$/.test(box.salt) ||
          typeof box.iv !== "string" || !/^[A-Za-z0-9+/]{16}$/.test(box.iv) ||
          typeof box.data !== "string" || box.data.length < 24 ||
          !/^[A-Za-z0-9+/]+=*$/.test(box.data)) throw Error(tr("badGroup"));
    }
    if (g.plugin !== undefined) {
      if (g.links.length) throw Error(tr("badGroup"));
      g.plugin = plugins.validate(g.plugin);
    }
    for (const l of g.links) {
      if (typeof l.name !== "string" || typeof l.url !== "string") {
        throw Error(tr("badLink"));
      }
      if (typeof l.sourcePath !== "string") delete l.sourcePath;
      if(Array.isArray(l.tags)) l.tags=bookmarkTags(l.tags);
      else delete l.tags;
      if(l.searchBox===true){
        if(l.folder)throw Error(tr("searchTemplateError"));
        l.url=l.aiPrompt===undefined ? searchBookmarks.template(l.url)
          : searchBookmarks.aiAddress(l.url,l.aiPrompt);
      }else l.url = l.folder === true ? folderUrl(l.url, l.directory === true, l.localFile === true) : bookmarkUrl(l.url);
      if (!linkGlyphs.has(l.emoji)) delete l.emoji;
      if (l.iconUrl) l.iconUrl = urlOf(l.iconUrl);
      if (!Number.isInteger(l.color) || !palette[l.color]) l.color = g.color;
      if (!Object.hasOwn(icons, l.symbol)) delete l.symbol;
    }
  }
  return data;
}
const current = () => state.profiles[state.active];
const guard = window.polkaLock;
async function protectedJSON(value) {
  return JSON.stringify(guard?.active ? await guard.seal(value) : value);
}
async function backupJSON(name,data) {
  try {
    download(name,"application/json",await protectedJSON(davTree.compactState(data)));
  } catch(e) { $("#error").textContent=e.message; }
}
async function readBackup(text,interactive=false) {
  const value=JSON.parse(text);
  if (!value?.polkaLocked) return value;
  if (!guard?.active) throw Error(tr("masterFirst"));
  try { return await guard.read(value); }
  catch(e) {
    if (!interactive) throw e;
    return new Promise((resolve,reject)=>{
      modal(tr("masterUnlock"),'<label>'+tr("masterTitle")+'<input type="password" id="backupPassword" autocomplete="off" required></label>',async()=>{
        try {
          const data=await guard.unlockFile(value,$("#backupPassword").value);
          dialog.removeEventListener("close",cancel);
          resolve(data);
        } catch(err) { $("#error").textContent=err.message; }
      },tr("masterUnlock"));
      const cancel=()=>reject(new DOMException("","AbortError"));
      dialog.addEventListener("close",cancel,{once:true});
    });
  }
}
function passwordSettings() {
  const active=guard.active;
  modal(tr("masterTitle"),
    '<p>'+tr("masterHelp")+'</p>'+
    (active ? "" : vault.advice()+'<label>'+tr("masterTitle")+'<input id="masterPass" type="password" required minlength="8" autocomplete="new-password"></label>'+
    '<label>'+tr("vaultRepeat")+'<input id="masterRepeat" type="password" required autocomplete="new-password"></label>')+
    '<label>'+tr("masterTime")+'<input id="masterMinutes" required type="number" min="1" max="1440" value="'+guard.minutes()+'"></label><small>'+tr("masterSession")+'</small>',
    async function encrypt(confirmed) {
      const btn=$("#actions .primary");
      if (!btn || btn.disabled) return;
      btn.disabled=true;
      $("#keepCurrent")?.remove();
      $("#compareCopies")?.remove();
      $("#error").textContent="";
      try {
        const n=$("#masterMinutes").valueAsNumber;
        if (active) {
          await guard.enable(null,n);
          return dialog.close();
        }
        const password=$("#masterPass").value;
        if (password.length<8 || password!==$("#masterRepeat").value) throw Error(tr("masterMin"));
        await jsonSync.authorize();
        const s=await guard.prepare(password);
        if (!btn.isConnected || !dialog.open) return;
        await jsonSync.protect(s,password,n,false,confirmed);
        location.reload();
      } catch(e) {
        if (!btn.isConnected || !dialog.open) return;
        $("#error").textContent=e.message;
        if (e.external) {
          const keep=button(tr("keepCurrent"),()=>{
            if (btn.form.reportValidity()) encrypt(e.external);
          });
          keep.id="keepCurrent";
          actions.prepend(keep);
          if (e.external.plain) {
            const compare=button(tr("chooseCopy"),()=>jsonSync.settings());
            compare.id="compareCopies";
            fields.append(compare);
          }
        }
      }
      finally { btn.disabled=false; }
    },active?tr("save"):tr("masterProtect"));
  if (active) fields.append(
    button(tr("masterLock"),async()=>{ await pendingLocal; await guard.lock(); }),
    button(tr("removeMaster"),removePassword,"","danger")
  );
}
function removePassword() {
  modal(tr("removeMaster"),"<p>"+tr("plainWarning")+"</p>"+
    (webDav.active()?"<p>"+tr("davPlain")+"</p>":"")+
    '<label>'+tr("masterTitle")+'<input id="confirmMaster" type="password" autocomplete="current-password" required></label>',
    async()=>{
      const field=$("#confirmMaster"), btn=actions.querySelector(".primary");
      if (!field || btn.disabled) return;
      btn.disabled=field.readOnly=true;
      $("#error").textContent="";
      try {
        await jsonSync.authorize();
        if (!field.isConnected || !dialog.open) return;
        await jsonSync.unprotect(field.value,()=>field.isConnected && dialog.open);
      } catch(e) {
        if (!field.isConnected) return;
        $("#error").textContent=e.message;
        field.value="";
        field.readOnly=btn.disabled=false;
        field.focus();
      }
    },tr("decryptAll"));
  actions.prepend(button(tr("cancel"),()=>dialog.close()));
}
let state;
state = check(embedded.data ?? { version: 1, groups: demos });
let raw = null,
  storageInvalid = false,
  onlyFav = false;
try {
  raw = localStorage.getItem(key);
  if (raw !== null) state = check(guard?.consume() ?? JSON.parse(raw));
} catch {
  storageInvalid = true;
  warn(
    tr("badStorage"),
  );
}
let pendingLocal = Promise.resolve();
function noteLocalEdit() {
  try { localStorage.setItem(key+".edited",String(Date.now())); } catch { /* optional metadata */ }
}
function saveLocal(next, restore = false) {
  if (storageInvalid && !restore) throw Error(tr("unread"));
  if (localStorage.getItem(key) !== raw) {
    throw Error(tr("otherTab"));
  }
  if (webDav.active()) davTree.identify(next.profiles);
  for (const profile of next.profiles) {
    if (profile.groups.some(g => g.vault && (g.links.length || g.plugin))) throw Error(tr("badGroup"));
  }
  if (davTree.needsUpgrade(next.profiles)) next.version = 3;
  const value = davTree.backup(next);
  function persist(text) {
    if (guard?.expired || localStorage.getItem(key)!==raw) throw Error(tr("otherTab"));
    localStorage.setItem(key,text);
    if (text!==raw) noteLocalEdit();
    raw=text;
    storageInvalid=false;
    dailyCopies.changed();
    warn("");
  }
  if (!guard?.active) return persist(value);
  const write=pendingLocal.then(async()=>{
    const text=await protectedJSON(JSON.parse(value));
    persist(text);
    jsonSync.changed();
  });
  pendingLocal=write.catch(e=>{
    jsonSync.pause();
    warn(tr("notSaved",e.message));
  });
  return write;
}
function persistDashboard(restore = false) {
  try {
    saveLocal(state, restore);
    jsonSync.changed();
  } catch (err) {
    jsonSync.pause();
    warn(tr("notSaved", err.message));
  }
}
function commit(next = state, restore = false) {
  state = next;
  persistDashboard(restore);
  dialog.close();
  render();
}
function button(title, fn, k = "", cls = "") {
  const b = document.createElement("button");
  b.type = "button";
  b.title = title;
  b.className = cls;
  b.onclick = fn;
  if (k) {
    b.innerHTML = icon(k, 18);
    b.setAttribute("aria-label", title);
  } else b.textContent = title;
  return b;
}
function tint(el, color) {
  el.style.setProperty("--accent", palette[color]);
}
// Reuse the image across search, sorting and other redraws, including failures.
const faviconImages = new WeakMap();
const demoSites = new Set(
  demos[2]?.links.map((link) => new URL(link.url).origin),
);
// Only public icon URLs, never send a bookmark path to a favicon service.
const siteIcons = new Map([
  ["mail.proton.me", "/assets/apple-touch-icon-60x60.png"],
  [
    "chatgpt.com",
    "/cdn/assets/startup-v2/optimized/assets/favicon-48x48.7d42b2e65f.png",
  ],
  [
    "gemini.google.com",
    [
      "https://www.gstatic.com/lamda/images/gemini_sparkle_aurora_33f86dc0c0257da337c63.svg",
      "https://www.gstatic.com/lamda/images/gemini_sparkle_4g_512_lt_f94943af3be039176192d.png",
    ],
  ],
  ...["www.dropbox.com","dropbox.com"].map(host => [host, [
    "https://cfl.dropboxstatic.com/static/metaserver/static/images/favicon.ico",
    "https://cfl.dropboxstatic.com/static/images/favicon.ico",
  ]]),
  ["mail.google.com", "https://ssl.gstatic.com/ui/v1/icons/mail/rfr/gmail.ico"],
  [
    "calendar.google.com",
    "/googlecalendar/images/favicons_2020q4/calendar_31.ico",
  ],
]);
// The extension worker keeps images in Cache Storage. Standalone HTML
// retains the path hint and ordinary browser image caching.
let iconStoragePromise;
function iconStorage() {
  if (location.protocol !== "chrome-extension:" || !navigator.serviceWorker || !window.caches) return null;
  if (!iconStoragePromise) {
    iconStoragePromise = (async () => {
      const worker = navigator.serviceWorker;
      // An active worker can be ready before clients.claim() reaches this tab.
      if (!worker.controller) {
        await new Promise(resolve => {
          function finish() {
            clearTimeout(timer);
            worker.removeEventListener("controllerchange", changed);
            resolve();
          }
          function changed() { if (worker.controller) finish(); }
          const timer = setTimeout(finish, 3500);
          worker.addEventListener("controllerchange", changed);
          changed();
          if (!worker.controller && globalThis.chrome?.runtime?.sendMessage) {
            chrome.runtime.sendMessage({ type: "polka-claim-tab" }).then(changed, () => {});
          }
        });
      }
      return worker.controller ? caches.open("polka-icons-v1") : null;
    })().catch(() => null).then(cache => {
      if (!cache) iconStoragePromise = undefined;
      return cache;
    });
  }
  return iconStoragePromise;
}
function iconToken(id, index) {
  return id.slice(-32) + "-" + index;
}
// Only used as a Cache API key. No request is sent to this address.
function iconStorageKey(id, index) {
  return "https://polka.invalid/icons/" + iconToken(id, index);
}
const iconDay = 24 * 60 * 60 * 1000;
const iconPrefix = key + ".favicons.v1.";
// Discard expired entries even after a bookmark was removed.
async function pruneIcons() {
  try {
    const cache = await iconStorage();
    const last = key + ".iconCleanup";
    if (Date.now() - Number(localStorage.getItem(last)) < iconDay) return;
    localStorage.setItem(last, Date.now());
    const ids = Object.keys(localStorage).filter(id => id.startsWith(iconPrefix));
    for (const id of ids) {
      const entry = cachedIcon(id, Infinity);
      if (!entry) localStorage.removeItem(id);
    }
    if (cache) {
      for (const request of await cache.keys()) {
        const token = request.url.match(/icons\/([a-f0-9]{32})-(\d+)$/);
        if (!token) continue;
        const entry = cachedIcon(iconPrefix + token[1], Infinity);
        if (entry?.index !== Number(token[2])) await cache.delete(request, { ignoreVary: true });
      }
    }
  } catch { /* Private browsing can disable persistent storage. */ }
}
if (!quickSave) setTimeout(pruneIcons, 5000);

async function iconCacheKey(paths) {
  try {
    const data = new TextEncoder().encode(JSON.stringify(paths));
    const digest = await crypto.subtle.digest("SHA-256", data);
    return iconPrefix + Array.from(new Uint8Array(digest, 0, 16),
      n => n.toString(16).padStart(2, "0")).join("");
  } catch {
    return null; // Insecure HTTP contexts may lack Web Crypto.
  }
}
function cachedIcon(id, count) {
  if (!id) return;
  try {
    const entry = JSON.parse(localStorage.getItem(id));
    if (entry && Number.isInteger(entry.index) && entry.index >= -1 &&
        entry.index < count && Number.isFinite(entry.until) && entry.until > Date.now()) {
      return entry;
    }
    if (entry) localStorage.removeItem(id);
  } catch { /* Icon caching is optional. */ }
}

async function resolveIcon(image, paths, retryFailure = false) {
  const id = await iconCacheKey(paths);
  let saved = cachedIcon(id, paths.length);
  if (retryFailure && saved?.index === -1) saved = undefined;
  if (saved?.index === -1) {
    image.retryAt = saved.until;
    return;
  }
  const order = paths.map((_, i) => i);
  if (saved) order.unshift(...order.splice(saved.index, 1));
  function remember(index) {
    const until = Date.now() + (index < 0 ? iconDay : 30 * iconDay);
    if (index < 0) image.retryAt = until;
    if (!id) return;
    try {
      localStorage.setItem(id, JSON.stringify({ index, until }));
    } catch { /* Storage limits must not interfere with bookmarks. */ }
  }
  const cache = id && await iconStorage();
  let position = 0, local = false;
  const found=new Map();
  async function requestIcon() {
    const index=order[position],path=paths[index];
    let src=path;
    if (typeof path!=="string") {
      if (!found.has(path.origin)) found.set(path.origin,await linkPreviews.discoverIcons(path.origin));
      src=found.get(path.origin)[path.slot];
      if (!src) {
        if (++position<order.length) return requestIcon();
        return remember(-1);
      }
    }
    const url=new URL(src);
    local = false;
    if (cache && !url.hash) url.hash = "polka-icon-" + iconToken(id, index);
    image.src = url.href;
  }
  image.onload = () => {
    image.classList.add("loaded");
    const index = order[position];
    if (!local || saved.until - Date.now() < 29 * iconDay) remember(index);
  };
  image.onerror = async () => {
    // Opaque responses can be error pages. Keep only decodable images.
    if (cache) await cache.delete(iconStorageKey(id, order[position]), { ignoreVary: true }).catch(() => {});
    if (!navigator.onLine) return;
    if (local) return requestIcon();
    if (++position < order.length) requestIcon();
    else remember(-1);
  };
  if (cache && saved) {
    const hit = await cache.match(iconStorageKey(id, saved.index), { ignoreVary: true }).catch(() => null);
    if (hit) {
      local = true;
      image.src = chrome.runtime.getURL("newtab/cached-icon/" + iconToken(id, saved.index));
      return;
    }
  }
  requestIcon();
}

// Explicitly saving an unavailable icon can retry it before the daily timeout.
const retryIcons = new WeakSet();
function showFavicon(badge, link, url) {
  if (link.demo && !demoSites.has(url.origin)) return;
  const paths = [
    link.iconUrl,
    siteIcons.get(url.hostname),
    "/favicon.ico",
    "/favicon.svg",
    "/favicon.png",
    "/assets/favicon.ico",
    "/apple-touch-icon.png",
  ].flat().filter(Boolean);
  if (!link.iconUrl && url.port === "9443") {
    paths.unshift("/assets/ico/favicon.ico");
  }
  // Try the public language landing page, never private bookmark paths,
  // searches or fragments. A custom icon always wins.
  const landing=linkPreviews.canDiscover && /^\/[a-z]{2}(?:-[a-z]{2})?\/?$/i.test(url.pathname)
    && !url.search && !url.hash ? url.origin+url.pathname : "";
  let image = faviconImages.get(link);
  if (
    !image || image.retryAt <= Date.now() || image.dataset.origin !== url.origin ||
    image.dataset.landing !== landing || image.dataset.icon !== (link.iconUrl || "")
  ) {
    image = new Image(22, 22);
    image.dataset.origin = url.origin;
    image.dataset.landing=landing;
    image.dataset.icon = link.iconUrl || "";
    image.alt = "";
    image.draggable = false;
    image.referrerPolicy = "no-referrer";
    image.decoding = "async";
    image.loading = "lazy";
    const candidates = [...new Set(paths.map(path => new URL(path, url).href))];
    const root=linkPreviews.iconRoot(url);
    if (root) {
      const addPage=origin=>[0,1,2].map(slot=>({origin,slot}));
      if (landing) candidates.splice(link.iconUrl ? 1 : 0,0,...addPage(landing),...addPage(url.origin));
      for (const origin of new Set([url.origin,root])) {
        if (origin!==url.origin) {
          for (const name of ["/favicon.ico","/favicon.svg","/favicon.png","/apple-touch-icon.png"])
            candidates.push(origin+name);
        }
        if (linkPreviews.canDiscover && (!landing || origin!==url.origin)) candidates.push(...addPage(origin));
      }
    }
    resolveIcon(image, candidates, retryIcons.delete(link));
    faviconImages.set(link, image);
  }
  badge.append(image);
}
window.addEventListener("online", () => {
  for (const group of current().groups) {
    for (const link of group.links) {
      const image = faviconImages.get(link);
      if (image?.complete && !image.naturalWidth && !image.retryAt) faviconImages.delete(link);
    }
  }
  render();
});
function activeCover() {
  if (state.hideCover) return null;
  const owner=current();
  if (owner.randomCover===true) return randomArtwork(owner);
  if (!usesSharedCover(owner)) return owner.cover;
  if (state.randomCover===true) return randomArtwork(sharedPick,state.randomTheme);
  if (state.cover && !hiddenCover(state.cover)) return state.cover;
  if (hiddenCover(owner.cover) || hiddenCover(state.cover)) return artwork.keys().next().value || null;
  return state.cover;
}
const engines = new Map([
  ["google", ["https://www.google.com/search", "q"]],
  ["bing", ["https://www.bing.com/search", "q"]],
  ["yandex", ["https://yandex.ru/search/", "text"]],
]);
// Scroll positions belong to this view, not to the synced bookmark data.
const groupScroll = new WeakMap();
const scrollOwners = new WeakMap();
const systemTheme = matchMedia("(prefers-color-scheme: dark)");
function themeMode() {
  if (banner.solarMix() !== null) return "solar";
  if (["light", "dark", "auto"].includes(state.theme)) return state.theme;
  return typeof state.night === "boolean"
    ? (state.night ? "dark" : "light")
    : "auto";
}
let paintedNight, duskReady = false;
function applyTheme() {
  const mode = themeMode();
  const mix = banner.solarMix() ??
    Number(mode === "auto" ? systemTheme.matches : mode === "dark");
  const night = mix >= 0.6;
  const twilight = mix > 0 && mix < 1;
  const body = document.body;
  body.classList.toggle("night", night);
  body.classList.toggle("twilight", twilight);
  if (twilight) body.style.setProperty("--dusk", String(mix));
  else body.style.removeProperty("--dusk");
  document.documentElement.style.colorScheme = night ? "dark" : "light";
  if (quickSave) return;
  marketTape.show(night);
  // Blend the two cached landscapes without regenerating the grain each minute.
  const dusk = $("#dusk");
  dusk.hidden = state.hideCover || !collections.length || !twilight || !!displayedPicture;
  if (!displayedPicture && paintedNight !== (mix === 1)) {
    paint($("canvas"), mix === 1);
    paintedNight = mix === 1;
  }
  if (!dusk.hidden && !duskReady) {
    paint(dusk, true);
    duskReady = true;
  }
  const toggle = $("#theme");
  for (const option of document.querySelectorAll("#themeMenu button")) {
    const selected = option.dataset.theme === mode;
    option.classList.toggle("selected", selected);
    option.setAttribute("aria-pressed", selected);
    if (selected) {
      toggle.innerHTML = icon(option.dataset.icon);
      toggle.title = tr("theme") + " · " + option.textContent +
        (mode === "auto" ? (" (" + tr(night ? "dark" : "light") + ")") : "");
      toggle.setAttribute("aria-label", toggle.title);
    }
  }
}
systemTheme.addEventListener("change", () => {
  if (themeMode() === "auto") applyTheme();
});
function applyProfileColor(hue = 0, saturation = 100, tintCover = false, backgroundSaturation = saturation, groupTransparency = 0, panelTransparency = 14, panelBlur = 14) {
  const { style, classList } = document.body;
  const changed = Boolean(hue || saturation !== 100);
  const tint = tintCover && changed
    ? `hue-rotate(${hue}deg) saturate(${saturation}%)` : "none";
  if (dialog?.matches(".preferences")) classList.remove("profileFade");
  classList.toggle("profileTone", changed);
  classList.toggle("pageTone", Boolean(hue || backgroundSaturation !== 100));
  for (const [property, value] of Object.entries({
    "panel-blur": panelBlur + "px",
    "panel-alpha": (100 - panelTransparency) + "%",
    "group-alpha": (100 - groupTransparency) + "%",
    tone: hue, chroma: saturation * 0.01, "page-chroma": backgroundSaturation / 100, "image-tone": tint,
  })) style.setProperty("--" + property, value);
  // A pending cover swap needs the outgoing layer's original tint.
  if (!quickSave && requestedPicture === (activeCover() || "")) applyCoverFilter($("#scene"), tint);
}

let lastProfile;
let finishFade;
function applyCurrentColors() {
  const profile = current();
  const classes = document.body.classList;
  if (profile !== lastProfile) {
    clearTimeout(finishFade);
    const animate = !!lastProfile && matchMedia("(prefers-reduced-motion: no-preference)").matches;
    classes.toggle("samePhoto", requestedPicture === (activeCover() || ""));
    classes.toggle("profileFade", animate);
    if (animate) finishFade = setTimeout(() => classes.remove("profileFade"), 560);
    lastProfile = profile;
  }
  applyProfileColor(profile.hue, profile.saturation, profile.tintCover, profile.backgroundSaturation, profile.groupTransparency, profile.panelTransparency, profile.panelBlur);
}
function applyTextSizes(settings) {
  const target = $("main").style;
  target.setProperty("--profile-scale", (settings.profileSize ?? 100) / 100);
  target.setProperty("--group-scale", (settings.groupSize ?? 100) / 100);
  target.setProperty("--bookmark-scale", (settings.bookmarkSize ?? 100) / 100);
}
// Split only a trailing bracketed label, preserving the stored and searchable name.
function titleMarkup(item) {
  const name = displayName(item);
  const suffix = /\[([^\[\]\r\n]+)\]\s*$/.exec(name);
  if (!suffix || !suffix[1].trim() || !name.slice(0, suffix.index).trim()) return esc(name);
  return `<span class="titlePair"><span>${esc(name.slice(0, suffix.index))}</span><span class="statusPill">${esc(suffix[1].trim())}</span></span>`;
}
const linkKeys=(()=>{
  const mac=/Mac|iPhone|iPad/.test(navigator.platform);
  const display=value=>mac ? value.replace(/\bAlt\b/g,"Option") : value;
  function valid(value){
    return typeof value==="string" && /^(?:Ctrl(?:\+Alt)?|Alt)(?:\+Shift)?\+[A-Z0-9]$/.test(value);
  }
  function modifiers(e){
    return [e.ctrlKey && "Ctrl",e.altKey && "Alt",e.shiftKey && "Shift"].filter(Boolean);
  }
  // Use the same physical keys for recording and activation across layouts.
  function keyCap(e){
    return /^(?:Key([A-Z])|Digit([0-9]))$/.exec(e.code)?.slice(1).find(Boolean);
  }
  function editor(link){
    const field=$("#linkKey"), clear=$("#clearLinkKey");
    let previous;
    $("#linkKeyHelp").textContent=display(tr("keyHelp"));
    function set(value){
      field.dataset.shortcut=value;
      field.value=display(value);
      clear.hidden=!value;
    }
    set(valid(link?.shortcut) ? link.shortcut : "");
    field.onfocus=()=>{previous=field.dataset.shortcut;};
    field.onkeydown=e=>{
      if(e.key==="Tab")return;
      e.stopPropagation();
      if(e.key==="Enter" && !e.ctrlKey && !e.altKey)return;
      e.preventDefault();
      if(e.repeat || e.metaKey || e.isComposing || e.getModifierState("AltGraph"))return;
      if(e.key==="Escape"){
        set(previous);
        field.blur();
        return;
      }
      if(e.key==="Backspace" || e.key==="Delete")return set("");
      const cap=keyCap(e);
      if(!cap)return;
      const value=[...modifiers(e),cap].join("+");
      if(valid(value))set(value);
    };
    clear.onclick=()=>{set("");field.focus();};
  }
  function read(owner,link){
    const value=$("#linkKey").dataset.shortcut;
    if(!valid(value))return undefined;
    // Profile shortcuts are global. Bookmark shortcuts are scoped to one profile.
    const conflict=()=>{throw Error(tr("keyTaken",display(value)))};
    if(state.profiles.some(p=>p!==link && p.shortcut===value))conflict();
    for(const profile of owner ? [owner] : state.profiles)for(const group of profile.groups){
      const list=group.vault ? vault.openLinks(group) : group.links;
      if(list.some(l=>l!==link && l.shortcut===value))conflict();
    }
    return value;
  }
  function bind(row,link){
    if(!valid(link.shortcut))return;
    row.dataset.shortcut=link.shortcut;
    const key=preferenceNode("kbd");
    key.setAttribute("aria-hidden","true");
    const tab=row.matches('[role="tab"]');
    if(tab)row.prepend(key);
    else row.firstElementChild.after(key);
    const target=tab ? row : row.querySelector("a,input,textarea");
    target?.setAttribute("aria-keyshortcuts",link.shortcut.replace("Ctrl","Control"));
  }
  let timer,tabOffset;
  function reset(){
    clearTimeout(timer);
    const tabs=$("#profiles");
    if(tabs?.classList.contains("keyFilter")){
      tabs.classList.remove("keyFilter");
      for(const tab of tabs.querySelectorAll(".keyMatch"))tab.classList.remove("keyMatch");
      tabs.scrollLeft=tabOffset;
    }
    const grid=$("#groups");
    if(!grid?.classList.contains("keyFilter"))return;
    grid.classList.remove("keyFilter");
    for(const row of grid.querySelectorAll(".keyMatch"))row.classList.remove("keyMatch");
  }
  function handle(e){
    const down=e.type==="keydown";
    const mod=["Control","Shift","Alt","Option"].includes(e.key);
    const cap=keyCap(e);
    if(e.repeat || (!mod && !down))return;
    if(!mod && !cap)return reset();
    const focus=document.activeElement;
    if(e.metaKey || e.isComposing || e.getModifierState("AltGraph") || dialog.open ||
       document.querySelector("dialog[open]") || $("#query")?.value || focus?.isContentEditable ||
       (focus?.matches("input,textarea,select") && focus.id!=="query"))return reset();
    const held=modifiers(e);
    const pair=held.join("+");
    if(!held.length)return reset();
    const tabs=$("#profiles"),grid=$("#groups");
    const rows=Array.from(document.querySelectorAll('#profiles [role="tab"][data-shortcut],#groups .row[data-shortcut]'));
    if(cap){
      const matches=rows.filter(r=>r.dataset.shortcut===pair+"+"+cap);
      reset();
      if(matches.length!==1)return;
      e.preventDefault();
      if(matches[0].matches('[role="tab"]'))return matches[0].click();
      const target=matches[0].querySelector("a,input,textarea");
      if(target.matches("input,textarea"))target.focus();
      else activateBookmark(target,e);
      return;
    }
    const active=grid?.classList.contains("keyFilter") || tabs?.classList.contains("keyFilter");
    reset();
    const matches=rows.filter(r=>held.every(k=>r.dataset.shortcut.split("+").includes(k)));
    if(!matches.length)return;
    const show=()=>{
      if(dialog.open || !matches[0].isConnected)return;
      linkPreviews.hide();
      for(const row of matches){
        const remaining=row.dataset.shortcut.split("+").filter(k=>!held.includes(k));
        const badge=row.querySelector(":scope > kbd");
        badge.textContent=display(remaining.join(" + "));
        badge.classList.toggle("keyFinal",remaining.length===1);
        row.classList.add("keyMatch");
      }
      if(tabs.querySelector(".keyMatch")){
        tabOffset=tabs.scrollLeft;
        tabs.classList.add("keyFilter");
        tabs.scrollLeft=0;
      }
      if(grid.querySelector(".keyMatch"))grid.classList.add("keyFilter");
    };
    // Avoid reflow for a quick Ctrl+click or normal keyboard editing.
    if(active || held.length>1)show();
    else timer=setTimeout(show,140);
  }
  window.addEventListener("keydown",handle,true);
  window.addEventListener("keyup",handle,true);
  window.addEventListener("blur",reset);
  document.addEventListener("visibilitychange",reset);
  return {editor,read,bind,reset,valid,display};
})();
function render() {
  if (quickSave) return;
  linkKeys.reset();
  marketTape.stopMove();
  vault.sync();
  linkPreviews.hide();
  if (window.polkaLocale && !window.polkaLocale.ready(state.language)) {
    window.polkaLocale.load(state.language).then(render).catch(() => warn(tr("unread")));
    return;
  }
  setLanguage(state.language);
  banner.sync();
  musicRemote.applyTransparency();
  updates.notice();
  applyTextSizes(state);
  $("main").style.setProperty("--columns", state.columns || 3);
  applyTheme();
  applyCurrentColors();
  applyHeroHeight(state.heroHeight);
  updateCover();
  $("#favorites").classList.toggle("selected", onlyFav);
  $("#favorites").setAttribute("aria-pressed", onlyFav);
  $("#favorites").title = onlyFav ? tr("all") : tr("favOnly");
  tabOptions.remember();
  profileTabs();
  const q = $("#query").value.trim().toLowerCase(), grid = $("#groups");
  const engine = $("#engine");
  engine.value = engines.has(state.engine) ? state.engine : "google";
  const provider = engine.selectedOptions[0].textContent;
  const tagging=q.startsWith("#");
  $("#webSearch").hidden = !q || tagging;
  $("#webSearch").title = tr("search") + " · " + provider + " (Enter)";
  // WebKit can defer the scroll event until after a search redraw.
  for (const list of grid.querySelectorAll(".scrollLinks")) {
    const owner = scrollOwners.get(list);
    if (owner) groupScroll.set(owner, list.scrollTop);
  }
  if (drag?.kind==="group") endDrag();
  grid.replaceChildren();
  const visibleGroups = new Map(), visibleLinks = new Map();
  const owners = q ? [current(), ...state.profiles.filter(p => p !== current())] : [current()];
  for (const owner of owners) for (const g of owner.groups) {
    // Never start network-backed widgets from other profiles while typing.
    if ((g.plugin || g.vault) && owner !== current()) continue;
    const links = g.links.filter((l) =>
      (!onlyFav || l.fav) &&
      (tagging ? tagMatch(l,q) : [displayName(g), displayName(l), l.url, l.sourcePath || "", ...(l.tags || [])].some((v) =>
        v.toLowerCase().includes(q)
      ))
    );
    if (
      !links.length && (tagging ? !g.vault || !vault.openLinks(g).some(l=>tagMatch(l,q)) : onlyFav || !displayName(g).toLowerCase().includes(q))
    ) {
      continue;
    }
    if (g.sortByUsage) {
      const counts = new Map(links.map(l => [l, usage(l.url)]));
      links.sort((a, b) => counts.get(b) - counts.get(a));
    }
    const card = document.createElement("article");
    card.innerHTML = `<div class="top"><span class="glyph" aria-hidden="true">${g.emoji ? esc(g.emoji) : icon(g.plugin?.heat?"grid":g.plugin?.view==="tradingview"?"ticker":g.type, 21)}</span><h3>${
      titleMarkup(g)
    }</h3><small>${links.length}</small></div>`;
    const top = card.firstChild;
    if (artwork.has(g.scene)) {
      top.classList.add("sceneHeader");
      top.style.setProperty("--landscape",'url("' + new URL(thumbnail(g.scene),document.baseURI).href + '")');
    }
    if (q && owners.length > 1) {
      const label = document.createElement("div");
      label.className = "resultProfile";
      label.textContent = label.title = displayName(owner);
      card.prepend(label);
    }
    sortable("group", top, card, owner.groups, g, owner);
    if (g.pin && !q && !onlyFav) {
      card.dataset.pinRow=g.pin.row;
      card.dataset.pinColumn=g.pin.column;
      top.title+=" · "+tr("pinGroup");
    }
    visibleGroups.set(g, card);
    if (owner === current() && !g.plugin && !g.vault) localDrop.groups.set(card, g);
    selection.bind(g, card, top);
    if (onlineHints.extension && !g.vault && !g.plugin && g.links.some(l=>!l.searchBox && /^https?:/.test(l.url)))
      top.append(button(tr("sessionOpen"),()=>sessionDialog(g),"monitor","sessionLaunch"));
    tint(top.firstChild, g.color);
    if (!g.plugin && (!g.vault || (!g.vault.portfolio && vault.open(g)))) {
      top.append(button(
        tr("addLink") + " · " + displayName(g),
        () => linkForm(g, null, owner),
        "plus", "groupAdd",
      ));
    }
    top.append(
      button(
        tr("editGroup") + " " + displayName(g),
        () => g.vault?.portfolio ? portfolio.editor(g) : g.plugin ? plugins.editor(g) : groupForm(g, null, owner),
        "more", "editGroup",
      ),
    );
    if (g.vault) {
      vault.mount(g, card, top);
      grid.append(card);
      continue;
    }
    if (g.plugin) {
      grid.append(card);
      plugins.mount(card, g);
      continue;
    }
    const list = document.createElement("div");
    const limited = g.visibleRows > 0 && links.length > g.visibleRows;
    const remember = limited && !q && !onlyFav;
    if (limited) {
      list.className = "scrollLinks";
      list.style.setProperty("--rows", g.visibleRows);
      list.tabIndex = 0;
      list.setAttribute("role", "region");
      list.setAttribute(
        "aria-label",
        displayName(g) + " · " + tr("scroll"),
      );
      if (remember) {
        scrollOwners.set(list, g);
      }
    }
    card.append(list);
    for (const l of links) {
      const row = document.createElement("div");
      row.className = "row";
      visibleLinks.set(l, row);
      let target;
      if(l.searchBox===true){
        target=searchBookmarks.mount(l,g);
      }else{
        const a = document.createElement("a");
        a.href = l.url;
        a.draggable = false;
        const app = appLinks.parse(l.url);
        if (!app && l.newWindow === true) a.target = "_blank";
        a.rel = "noopener noreferrer";
        const url = new URL(l.url);
        const folder = l.folder === true;
        a.innerHTML = `<span class="badge" aria-hidden="true"><span class="glyph">${
          l.emoji ? esc(l.emoji) : app ? appLinks.svg(app.key) : folder ? icon("folder") : l.symbol ? icon(l.symbol) : g.emoji ? esc(g.emoji) : groupGlyphs[g.type] || icon(g.type)
        }</span></span><b>${titleMarkup(l)}</b>`;
        if (l.hideUrl !== true) {
          a.title = l.url;
          const host = document.createElement("em");
          host.textContent = folder ? folderPath(l.url) : app ? app.detail : url.host;
          a.lastElementChild.append(host);
        }
        if (l.sourcePath) {
          const firstLine = l.hideUrl === true ? displayName(l) : l.url;
          a.title = firstLine.replace(/[\r\n]+/g, " ") + "\n" + l.sourcePath;
          a.setAttribute("aria-description", l.sourcePath);
        }
        countOpen(a, g);
        tint(a.firstChild, l.color);
        window.polkaHub?.bind(a.lastElementChild, l.hubId);
        if (folder) bindFolder(a,l);
        else if (!app && !l.emoji) showFavicon(a.firstChild, l, url);
        if(!app && !folder)linkPreviews.bind(row,a,l,url);
        target=a;
      }
      showLinkTags(target,l);
      selection.bindLink(l,row,target);
      row.append(
        target,
        button(
          tr("edit") + " " + displayName(l),
          () => linkForm(g, l, owner),
          "edit",
          "edit",
        ),
        button(
          tr("delLink") + " " + displayName(l),
          () => removeLink(g, l),
          "trash",
          "removeLink",
        ),
        button(
          l.fav ? tr("unfav") : tr("fav"),
          () => {
            l.fav = !l.fav;
            commit();
          },
          "star",
          l.fav ? "on" : "",
        ),
      );
      if(owner===current())linkKeys.bind(row,l);
      sortable("link", row, row, g.links, l, owner);
      list.append(row);
    }
    grid.append(card);
    if (remember && groupScroll.has(g)) list.scrollTop = groupScroll.get(g);
  }
  dashboard.schedule();
  placePinnedGroups();
  selection.sync(visibleGroups, visibleLinks);
  if (!grid.children.length) {
    grid.innerHTML = '<div class="empty">' +
      (q ? tr("noResults") : onlyFav ? tr("noFav") : tr("empty")) +
      "</div>";
    if (!q && !onlyFav && onlineHints.extension && raw===null && !storageInvalid && !guard?.active) {
      grid.querySelector(".empty").append(button(tr("migStart"),migration,"","migStart"));
    }
  }
  const foot = $("footer");
  foot.textContent = tr("local") + " " +
    (q ? visibleLinks.size : current().groups.reduce((n, g) => n + g.links.length, 0));
  if (!q && current().groups.some((g) => g.demo || g.links.some((l) => l.demo))) {
    foot.textContent = tr("examples");
    foot.append(button(tr("removeExamples"), clearDemo));
  }
  if (guard?.active) foot.append(button(tr("masterLock"),async()=>{await pendingLocal; await guard.lock();}));
  else foot.append(button(tr("html"), portable));
  jsonSync.footer(foot);
  webDav.footer(foot);
  dailyCopies.footer(foot);
  suggest.open();
}
