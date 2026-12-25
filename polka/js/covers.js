// Bundled covers are relative, validated paths. Uploaded photos stay in the profile.
const artwork = new Map(
  Object.keys(messages)
    .filter((key) => key.startsWith("art_"))
    .map((key) => ["covers/" + key.slice(4) + ".webp", key]),
);

function isCoverPath(src) {
  return /^covers\/[a-z0-9_-]{1,100}\.webp$/.test(src);
}
function coverUrl(src) {
  if (packImages.has(src)) return packImages.get(src).full;
  return location.protocol === "chrome-extension:" && isCoverPath(src)
    ? chrome.runtime.getURL(src) : src;
}
function thumbnail(path) {
  if (packImages.has(path)) return packImages.get(path).small;
  if (coverPreviews[path]) return coverPreviews[path];
  if (!artwork.has(path) && !bundledArt.has(path)) return "";
  const file = path.replace("covers/", "previews/");
  return location.protocol === "chrome-extension:" ? chrome.runtime.getURL(file) : file;
}
// Random picks are local to this tab. Only the preference is synced.
let coverPicks=new WeakMap();
const sharedPick={};
// New collections use collectionXX and art_xx-... keys. Unprefixed art is Swiss.
const collections=Object.keys(messages).filter(k=>/^collection[A-Z]{2}$/.test(k))
  .map(k=>k.slice(-2));
// Keep the original files available for validation, export and offline restore.
const bundledCollections = [...collections];
const bundledArt = new Map(artwork);
function hiddenCover(path) {
  return !artwork.has(path) && (bundledArt.has(path) || knownPackPath(path));
}
// A missing collection should not override a shared cover. Explicit null
// means the user chose the mountain landscape for this profile.
function usesSharedCover(profile) {
  return !profile.randomCover && (profile.cover === undefined || hiddenCover(profile.cover));
}
function collectionOf(path) {
  const code=/^covers\/([a-z]{2})-/.exec(path)?.[1].toUpperCase();
  return bundledCollections.includes(code) || collections.includes(code) ? code : "CH";
}
function randomOptions(select,prefix="") {
  select.append(new Option(prefix ? tr("randomArt")+" · "+tr("allCollections") : tr("allCollections"),prefix));
  for (const code of collections) select.append(new Option((prefix ? tr("randomArt")+" · " : "")+collectionTitle(code),prefix+code));
}
// Keep the existing single-code format for old profiles and backups.
function chosenCollections(theme) {
  const codes = typeof theme==="string" ? theme.split(",") : [];
  return collections.filter(code=>codes.includes(code));
}
function randomArtwork(owner,theme=owner.randomTheme,exclude) {
  const chosen=chosenCollections(theme);
  const code=chosen.join(",");
  if (exclude || coverPicks.get(owner)?.code!==code) {
    if (!artwork.size) return null;
    const all=Array.from(artwork.keys());
    const choices=chosen.length ? all.filter(path=>chosen.includes(collectionOf(path))) : all;
    let previous;
    try { previous=localStorage.getItem(key+".lastCover"); } catch {}
    const pool=choices.filter(src=>src!==previous && src!==exclude);
    const src=pool[Math.floor(Math.random()*pool.length)] || choices[0] || all[0];
    coverPicks.set(owner,{code,src});
    try {localStorage.setItem(key+".lastCover",src);} catch {}
  }
  return coverPicks.get(owner).src;
}
// Only rotate the visible banner. Never commit transient image changes.
let rotation;
function scheduleCoverRotation(){
  const profile=current();
  const owner=profile.randomCover ? profile :
    usesSharedCover(profile) && state.randomCover ? sharedPick : null;
  const seconds=!state.hideCover && artwork.size ? state.coverInterval : 0;
  const theme=owner===sharedPick ? state.randomTheme : profile.randomTheme;
  if(rotation && rotation.owner===owner && rotation.seconds===seconds && rotation.theme===theme)return;
  clearTimeout(rotation?.timer);
  rotation=null;
  if(!owner || !seconds)return;
  rotation={owner,seconds,theme,timer:setTimeout(()=>{
    rotation=null;
    if(!document.hidden && !dialog.open && !document.querySelector(".masterGate:not([hidden])")){
      randomArtwork(owner,theme,activeCover());
      updateCover();
    }else scheduleCoverRotation();
  },seconds*1000)};
}
function rotationControl(){
  const row=preferenceNode("div","","coverRotation");
  const label=preferenceNode("label",tr("coverInterval"));
  label.htmlFor="coverInterval";
  const input=Object.assign(document.createElement("input"),{
    id:label.htmlFor,type:"range",min:0,max:600,step:10,value:state.coverInterval || 0
  });
  const meter=document.createElement("output");
  const format=new Intl.NumberFormat(language,{style:"unit",unit:"second",unitDisplay:"short"});
  function preview(){
    meter.value=input.valueAsNumber ? format.format(input.valueAsNumber) : tr("coverStill");
    input.setAttribute("aria-valuetext",meter.value);
  }
  input.oninput=preview;
  input.onchange=()=>{
    const next={...state};
    if(input.valueAsNumber)next.coverInterval=input.valueAsNumber;
    else delete next.coverInterval;
    try {savePreference(next);}
    catch(e){input.value=state.coverInterval||0;preview();$("#error").textContent=e.message;}
  };
  preview();
  row.append(label,input,meter);
  return row;
}
function randomCoverControls() {
  const row=preferenceNode("div","","randomCovers");
  row.append(preferenceNode("span",tr("randomArt")));
  const panel=preferenceNode("div","","themeChoices");
  panel.id="themeChoices";
  panel.setAttribute("role","group");
  panel.hidden=true;
  let opened;
  function toggle(shared,id) {
    const target=()=>shared ? state : current();
    const control=preferenceNode("label",tr(id));
    const input=document.createElement("input");
    input.id=id;
    input.type="checkbox";
    input.checked=target().randomCover===true;
    control.append(input);
    const picker=button("",()=>{
      if (opened===picker) return close();
      close();
      opened=picker;
      picker.setAttribute("aria-expanded","true");
      panel.setAttribute("aria-label",tr(id));
      panel.hidden=false;
      draw();
    });
    picker.id=id+"Theme";
    picker.setAttribute("aria-controls",panel.id);
    picker.setAttribute("aria-expanded","false");
    const pair=preferenceNode("div","","randomScope");
    pair.append(control,picker);
    row.append(pair);
    function update(prop,value) {
      const owner=target();
      const next={...owner};
      if (value) next[prop]=value;
      else delete next[prop];
      try {
        savePreference(shared ? next : {...state,profiles:state.profiles.map(p=>p===owner ? next : p)});
        if (prop==="randomCover") {
          coverSettings();
          document.getElementById(id).focus({preventScroll:true});
          return;
        }
      } catch(e) {
        input.checked=target().randomCover===true;
        $("#error").textContent=e.message;
      }
      sync();
    }
    function sync() {
      const chosen=chosenCollections(target().randomTheme);
      const title=chosen.length ? chosen.map(collectionTitle).join(", ") : tr("allCollections");
      picker.title=title;
      picker.setAttribute("aria-label",tr(id)+" · "+title);
      picker.textContent=chosen.length>1 ? collectionTitle(chosen[0])+" +"+(chosen.length-1) : title;
      picker.disabled=!input.checked || !collections.length;
      if (opened===picker) {
        if (picker.disabled) return close();
        for (const check of panel.querySelectorAll("input"))
          check.checked=check.value ? chosen.includes(check.value) : !chosen.length;
      }
    }
    function draw() {
      panel.replaceChildren();
      for (const code of ["",...collections]) {
        const label=preferenceNode("label",code ? collectionTitle(code) : tr("allCollections"));
        const check=Object.assign(document.createElement("input"),{type:"checkbox",value:code});
        check.onchange=()=>{
          const chosen=Array.from(panel.querySelectorAll("input:checked"),box=>box.value).filter(Boolean);
          update("randomTheme",code ? chosen.join(",") : "");
        };
        label.prepend(check);
        panel.append(label);
      }
      sync();
    }
    input.onchange=()=>update("randomCover",input.checked);
    row.addEventListener("packchange",()=>opened===picker ? draw() : sync());
    sync();
  }
  function close() {
    opened?.setAttribute("aria-expanded","false");
    opened=null;
    panel.hidden=true;
    panel.replaceChildren();
  }
  row.onkeydown=event=>{
    if (event.key==="Escape" && opened) {
      event.preventDefault();
      event.stopPropagation();
      opened.focus();
      close();
    }
  };
  toggle(false,"randomProfile");
  toggle(true,"randomShared");
  row.append(panel);
  row.append(rotationControl(),preferenceNode("small",tr("randomThemesHint")));
  return row;
}
function scenePicker(value, profile = false, random = false, theme) {
  const label = document.createElement("label");
  label.textContent = tr(profile ? "profileTheme" : "groupTheme");
  const select = document.createElement("select");
  select.id = profile ? "profileTheme" : "groupTheme";
  select.add(new Option(tr(profile ? "common" : "noScene"), ""));
  if (profile) {
    const randomList=document.createElement("optgroup");
    randomList.label=tr("randomArt");
    randomOptions(randomList,"random");
    const chosen=chosenCollections(theme);
    if (chosen.length>1)
      randomList.append(new Option(tr("randomArt")+" · "+chosen.map(collectionTitle).join(", "),"random"+chosen.join(",")));
    select.append(randomList);
    select.add(new Option(tr("mountains"), "mountains"));
    if (value && !artwork.has(value)) select.add(new Option(tr("customScene"), "custom"));
  }
  for (const region of collections) {
    const list = document.createElement("optgroup");
    list.label = collectionTitle(region);
    for (const [path,key] of artwork) {
      if (collectionOf(path) === region) {
        list.append(new Option(coverTitle(path,key),path));
      }
    }
    select.append(list);
  }
  select.value = random ? "random"+chosenCollections(theme).join(",") : artwork.has(value) ? value : profile && value === null ? "mountains" :
    profile && value ? "custom" : "";
  const selected = () => select.value==="custom" || select.value.startsWith("random") ? value :
    select.value === "mountains" ? null : select.value || undefined;
  const preview = document.createElement("div");
  preview.className = "groupPreview";
  select.onchange = () => {
    const path = select.value.startsWith("random") ? randomArtwork(select,select.value.slice(6)) :
      profile && !select.value ? (state.randomCover ? randomArtwork(sharedPick,state.randomTheme) : state.cover) : selected();
    const src = hiddenCover(path) ? "" : artwork.has(path) ? thumbnail(path) : path ? coverUrl(path) : "";
    preview.hidden = !src;
    preview.style.backgroundImage = src ? 'url("' + src + '")' : "";
  };
  select.onchange();
  label.append(select,preview);
  fields.append(label);
  if(!profile) {
    const gallery=preferenceNode("div","","sceneGallery");
    const group=preferenceNode("div","","sceneGrid");
    const filter=document.createElement("select");
    filter.setAttribute("aria-label",tr("allCollections"));
    filter.id="sceneCollection";
    for(const region of collections) filter.add(new Option(collectionTitle(region),region));
    const clear=button(tr("noScene"),()=>{
      select.value="";
      select.onchange();
    });
    const tools=preferenceNode("div","","sceneTools");
    tools.append(filter,clear);
    gallery.append(tools,group);
    label.after(gallery);
    function mark(){
      clear.disabled=!select.value;
      for(const b of group.children) b.setAttribute("aria-pressed",String(b.dataset.scene===select.value));
    }
    function draw(){
      group.replaceChildren();
      const code=filter.value;
      for(const [path,key] of artwork){
        if(collectionOf(path)!==code)continue;
        const title=coverTitle(path,key);
        const b=button(title,()=>{
          select.value=path;
          select.dispatchEvent(new Event("change",{bubbles:true}));
        });
        b.dataset.scene=path;
        const image=document.createElement("img");
        image.loading="lazy";
        image.alt=title;
        image.src=thumbnail(path);
        b.replaceChildren(image);
        group.append(b);
      }
      group.scrollTop=0;
      mark();
    }
    const update=select.onchange;
    select.onchange=()=>{
      update();
      if(select.value && filter.value!==collectionOf(select.value)){
        filter.value=collectionOf(select.value);
        draw();
      }
      mark();
      const active=group.querySelector('[aria-pressed="true"]');
      if(active)requestAnimationFrame(()=>{
        if(!active.isConnected)return;
        if(active.offsetTop<group.scrollTop || active.offsetTop+active.offsetHeight>group.scrollTop+group.clientHeight)
          group.scrollTop=active.offsetTop-4;
      });
    };
    filter.onchange=draw;
    if(select.value)filter.value=collectionOf(select.value);
    draw();
    select.onchange();
  }
  return selected;
}
function chooseCoverPath() {
  const profile = current();
  modal(tr("coverPath"), '<label>' + tr("coverHelp") +
    '<input id="coverFilename" placeholder="my-snow.webp" maxlength="105" required></label>',
    async () => {
      const input = $("#coverFilename");
      const src = "covers/" + input.value.trim();
      const submit = $("#actions .primary");
      submit.disabled = true;
      try {
        if (!isCoverPath(src)) throw Error();
        const img = new Image();
        img.src = coverUrl(src);
        await img.decode();
        if (!dialog.open || !input.isConnected || profile !== current()) return;
        delete profile.randomCover;
        profile.cover = src;
        requestedPicture = undefined;
        commit();
      } catch {
        if (input.isConnected) $("#error").textContent = tr("coverMissing");
      } finally {
        submit.disabled = false;
      }
    });
  if (isCoverPath(profile.cover)) $("#coverFilename").value = profile.cover.slice(7);
}
let displayedPicture;
let requestedPicture;
let coverVersion = 0;
// Extend only the left quarter. The stretch factor grows exponentially
// toward the left, starting at 1 at the join with the untouched panorama.
let panoramaObserver;
function fitPanorama(scene, image) {
  panoramaObserver?.disconnect();
  scene.querySelector(".panorama")?.remove();
  if (!image || Math.abs(image.naturalWidth / image.naturalHeight - 3) > .01) return;
  const layer = document.createElement("canvas");
  layer.className = "coverPhoto panorama";
  const ctx = layer.getContext("2d");
  if (!ctx) return;
  function draw() {
    if (image.parentNode !== scene) return;
    const w = scene.clientWidth, h = scene.clientHeight;
    if (!h || w <= h * 3) {
      layer.remove();
      layer.width = 0;
      return;
    }
    const scale = Math.min(devicePixelRatio, 4096 / w, image.naturalHeight / h);
    const width = Math.round(w * scale), height = Math.round(h * scale);
    if (width === layer.width && height === layer.height && layer.isConnected) return;
    layer.width = width;
    layer.height = height;
    const sw = image.naturalWidth, sh = image.naturalHeight;
    const join = width - Math.round(height * 2.25);
    const ratio = join / (height * .75);
    // Solve expm1(k)/k = ratio, then invert the mapping per output column.
    let lo = 0, hi = 16;
    for (let i = 0; i < 22; i++) {
      const k = (lo + hi) / 2;
      if (Math.expm1(k) > k * ratio) hi = k;
      else lo = k;
    }
    const factor = Math.expm1(hi) / join;
    const pixel = sh / height;
    for (let x = 0; x < join; x++) {
      const t = Math.log1p((join - x - .5) * factor) / hi;
      const sx = Math.max(0, (1 - t) * sw / 4 - pixel / 2);
      ctx.drawImage(image, sx, 0, pixel, sh, x, 0, 1, height);
    }
    ctx.drawImage(image, sw / 4, 0, sw * .75, sh, join, 0, width - join, height);
    if (!layer.isConnected) image.before(layer);
  }
  panoramaObserver = new ResizeObserver(draw);
  panoramaObserver.observe(scene);
  draw();
}

function updateCover() {
  scheduleCoverRotation();
  $("#scene").hidden = !!state.hideCover;
  if (state.hideCover) $(".oldScene")?.remove();
  const picture = activeCover() || "";
  if (picture === requestedPicture) return;
  requestedPicture = picture;
  const version = ++coverVersion;
  const scene = $("#scene");
  const image = new Image();
  function show(src) {
    if (version !== coverVersion) return;
    const syncTint = () => {
      applyCoverFilter(scene, document.body.style.getPropertyValue("--image-tone") || "none");
    };
    if (src === displayedPicture) {
      $("#scene canvas").hidden = !!src || !collections.length;
      return syncTint();
    }
    const animate = !state.hideCover && displayedPicture !== undefined && scene.animate &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches;
    $(".oldScene")?.remove();
    if (animate) {
      const old = scene.cloneNode(true);
      old.removeAttribute("id");
      old.classList.add("oldScene");
      old.querySelectorAll("[id]").forEach((node) =>
        node.removeAttribute("id")
      );
      const layers = scene.querySelectorAll("canvas");
      old.querySelectorAll("canvas").forEach((layer, i) => {
        if (!layer.hidden) layer.getContext("2d").drawImage(layers[i], 0, 0);
      });
      old.style.background = getComputedStyle($("#hero")).backgroundColor;
      scene.after(old);
      const fade = old.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 540,
        easing: "ease-in-out",
        fill: "forwards",
      });
      fade.onfinish = fade.oncancel = () => old.remove();
    }
    syncTint();
    displayedPicture = src;
    const photo = $("#cover");
    if (src) {
      image.alt = "";
      image.className = "coverPhoto";
      image.id = "cover";
      photo.replaceWith(image);
    } else {
      photo.hidden = true;
      photo.removeAttribute("src");
    }
    fitPanorama(scene, src && artwork.has(src) ? image : null);
    $("#scene canvas").hidden = !!src || !collections.length;
    applyTheme();
  }
  if (!picture || (knownPackPath(picture) && !packImages.has(picture))) return show("");
  image.onload = () => show(picture);
  image.onerror = () => {
    if (version !== coverVersion) return;
    const fallback = thumbnail(picture);
    if (fallback && image.getAttribute("src") !== fallback) {
      image.src = fallback;
    } else show("");
  };
  image.src = coverUrl(picture);
}

function applyHeroHeight(value) {
  const hero = $("#hero");
  hero.classList.toggle("sizedBanner", !!value);
  hero.style.minHeight = value ? value + "px" : "";
}
function heightControl() {
  const row = preferenceNode("div","","heightControl");
  const label = preferenceNode("label",tr("heroHeight"));
  label.htmlFor = "heroHeight";
  const input = Object.assign(document.createElement("input"),{
    type:"range",id:"heroHeight",min:300,max:480,step:4,
  });
  const meter = document.createElement("output");
  const view = preferenceNode("div","","heightView");
  const picture = activeCover();
  if (picture) {
    view.style.backgroundImage = 'url("' + (thumbnail(picture) || coverUrl(picture)) + '")';
    view.style.backgroundPosition = getComputedStyle($("#cover")).objectPosition;
  } else view.hidden = true;
  function preview(value) {
    applyHeroHeight(value);
    const hero = $("#hero");
    input.value = value || hero.offsetHeight;
    meter.value = hero.offsetHeight + " px";
    view.style.aspectRatio = hero.offsetWidth + "/" + hero.offsetHeight;
  }
  function save(value) {
    const next = {...state};
    if (value) next.heroHeight = value;
    else delete next.heroHeight;
    try { savePreference(next); }
    catch (error) { $("#error").textContent = error.message; }
    preview(state.heroHeight);
  }
  input.oninput = () => preview(input.valueAsNumber);
  input.onchange = () => save(input.valueAsNumber);
  row.append(label,input,meter,button(tr("auto"),()=>save()),view);
  preview(state.heroHeight);
  return row;
}
const maxCoverBlur = 5;
// Keep the sharp source in the filter graph. Only two reusable definitions
// are needed, one at banner scale and one for the small settings preview.
function ortonFilter(dream, strength, scale) {
  const id = scale === 1 ? "coverOrton" : "sampleOrton";
  let filter = document.getElementById(id);
  if (!filter) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns,"svg");
    svg.style.cssText = "position:absolute;width:0;height:0;pointer-events:none";
    svg.setAttribute("aria-hidden","true");
    filter = document.createElementNS(ns,"filter");
    filter.id = id;
    filter.setAttribute("color-interpolation-filters","sRGB");
    function stage(name,attrs) {
      const node = document.createElementNS(ns,name);
      for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
      filter.append(node);
    }
    stage("feBlend",{in:"SourceGraphic",in2:"SourceGraphic",mode:"screen",result:"light"});
    stage("feGaussianBlur",{in:"light",edgeMode:"duplicate",result:"soft"});
    stage("feBlend",{in:"light",in2:"soft",mode:"multiply",result:"orton"});
    stage("feComposite",{in:"orton",in2:"soft",operator:"arithmetic",result:"glow"});
    stage("feComposite",{in:"glow",in2:"SourceGraphic",operator:"atop",result:"masked"});
    stage("feComposite",{in:"masked",in2:"SourceGraphic",operator:"arithmetic"});
    svg.append(filter);
    document.body.append(svg);
  }
  const amount = strength / 100;
  const radius = (dream ? 22 : 10) * scale;
  const key = [dream,strength,radius].join(":");
  if (filter.dataset.settings !== key) {
    filter.dataset.settings = key;
    filter.children[1].setAttribute("stdDeviation",radius);
    const softness = dream ? .58 : 0;
    filter.children[3].setAttribute("k2",1-softness);
    filter.children[3].setAttribute("k3",softness);
    filter.lastElementChild.setAttribute("k2",amount);
    filter.lastElementChild.setAttribute("k3",1-amount);
  }
  return "url(#"+id+")";
}
function applyCoverFilter(scene, tint, settings = state, scale = 1) {
  const {coverEffect,coverIntensity} = settings;
  let effect = "";
  if (coverIntensity && coverEffect === "blur") {
    effect = "blur(" + coverIntensity * maxCoverBlur / 100 * scale + "px)";
  } else if (coverIntensity && (coverEffect === "orton" || coverEffect === "dream")) {
    effect = ortonFilter(coverEffect === "dream",coverIntensity,scale);
  }
  scene.style.filter = effect ? (tint === "none" ? "" : tint+" ") + effect : tint;
  if (scene.id === "scene") scene.style.clipPath = effect ? "inset(0 round 23px)" : "";
}

function coverEffectControl() {
  const row = preferenceNode("div","","heightControl blurControl");
  const mode = document.createElement("select");
  mode.id = "coverEffect";
  for (const [value,title] of [["none",tr("effectNone")],["blur",tr("effectBlur")],
    ["orton","Orton"],["dream","Orton Dream"]]) mode.add(new Option(title,value));
  const caption = preferenceNode("label",tr("coverEffect"));
  caption.htmlFor = mode.id;
  const label = preferenceNode("label",tr("effectIntensity"));
  const input = Object.assign(document.createElement("input"),{
    type:"range",id:"coverIntensity",min:0,max:100,step:1,
  });
  label.htmlFor = input.id;
  const meter = document.createElement("output");
  meter.htmlFor.add(input.id);
  const sample = fields.querySelector(".heightView");
  // Keep the native range in place while the dialog becomes transparent.
  // Keyboard changes use the same preview until the adjustment key is released.
  input.onkeydown = event => {
    if (["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","PageUp","PageDown","Home","End"].includes(event.key))
      input.classList.add("adjusting");
  };
  input.onkeyup = input.onblur = () => input.classList.remove("adjusting");
  function preview(settings) {
    mode.value = settings.coverEffect || "none";
    input.disabled = mode.value === "none";
    input.value = settings.coverIntensity || 0;
    meter.value = input.value + "%";
    input.setAttribute("aria-valuetext",meter.value);
    const tint = document.body.style.getPropertyValue("--image-tone") || "none";
    applyCoverFilter($("#scene"),tint,settings);
    if (sample && !sample.hidden) {
      applyCoverFilter(sample,tint,settings,Math.min(.99,220 / $("#hero").offsetWidth));
    }
  }
  function save() {
    const next = {...state};
    if (mode.value === "none") {
      delete next.coverEffect;
      delete next.coverIntensity;
    } else {
      next.coverEffect = mode.value;
      next.coverIntensity = input.valueAsNumber;
    }
    try { savePreference(next); }
    catch (error) { $("#error").textContent = error.message; }
    preview(state);
  }
  mode.onchange = () => {
    if (!input.valueAsNumber && mode.value !== "none") input.value = 50;
    save();
  };
  input.oninput = () => preview({coverEffect:mode.value,coverIntensity:input.valueAsNumber});
  input.onchange = save;
  row.append(caption,mode,label,input,meter);
  preview(state);
  return row;
}

function collectionRail(tabs) {
  const rail = preferenceNode("div", "", "collectionRail");
  function step(direction) {
    const distance = direction * Math.max(100, tabs.clientWidth * .8);
    const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    tabs.scrollBy({left: distance, behavior: smooth ? "smooth" : "instant"});
  }
  function arrow(direction, key) {
    const btn = button(tr(key), () => step(direction));
    btn.setAttribute("aria-label", tr(key));
    btn.textContent = direction < 0 ? "‹" : "›";
    btn.hidden = true;
    return btn;
  }
  const prev = arrow(-1, "scrollCollectionsLeft");
  const next = arrow(1, "scrollCollectionsRight");
  rail.append(prev, tabs, next);
  function edges() {
    prev.disabled = tabs.scrollLeft <= 1;
    next.disabled = tabs.scrollLeft + tabs.clientWidth >= tabs.scrollWidth - 1;
  }
  function reveal(tab) {
    if (!tab) return;
    const box = tabs.getBoundingClientRect();
    const item = tab.getBoundingClientRect();
    const right = tab.nextElementSibling?.id === "removeCoverPack"
      ? tab.nextElementSibling.getBoundingClientRect().right : item.right;
    if (right > box.right - 4) tabs.scrollLeft += right - box.right + 4;
    else if (item.left < box.left + 4) tabs.scrollLeft += item.left - box.left - 4;
  }
  new ResizeObserver(() => {
    if (!rail.clientWidth) return;
    prev.hidden = next.hidden = true;
    if (tabs.scrollWidth > tabs.clientWidth + 1) prev.hidden = next.hidden = false;
    reveal(tabs.querySelector(":focus") || tabs.querySelector("[aria-pressed=true]"));
    edges();
  }).observe(rail);
  tabs.addEventListener("scroll", edges);
  tabs.addEventListener("focusin", event => reveal(event.target));
  tabs.addEventListener("keydown", event => {
    const tab = event.target;
    if (tab.parentElement !== tabs || event.altKey || event.ctrlKey || event.metaKey) return;
    const choices = Array.from(tabs.querySelectorAll("[data-code]"));
    const index = choices.indexOf(tab);
    if (index < 0) return;
    const target = {ArrowLeft: choices[index-1], ArrowRight: choices[index+1],
      Home: choices[0], End: choices.at(-1)}[event.key];
    if (!target?.focus) return;
    event.preventDefault();
    target.focus({preventScroll:true});
    target.click();
  });
  tabs.addEventListener("wheel", event => {
    if (event.ctrlKey || event.shiftKey || event.deltaX || !event.deltaY) return;
    const end = tabs.scrollWidth - tabs.clientWidth;
    if (event.deltaY > 0 ? tabs.scrollLeft >= end - 1 : tabs.scrollLeft <= 1) return;
    event.preventDefault();
    tabs.scrollLeft += event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? tabs.clientWidth : 1);
  }, {passive:false});
  return {rail, reveal};
}
function coverGallery(initial) {
  const gallery = document.createElement("div");
  gallery.className = "coverGallery";
  const tabs = document.createElement("div");
  tabs.className = "coverCollections";
  const {rail, reveal} = collectionRail(tabs);
  function show(code) {
    tabs.querySelector("#removeCoverPack")?.remove();
    for (const tab of tabs.children) tab.setAttribute("aria-pressed", tab.dataset.code===code);
    const active = tabs.querySelector("[aria-pressed=true]");
    if (active && coverPacks.canRemove(code)) {
      const remove = button(tr("delete")+" · "+collectionTitle(code), async () => {
        remove.disabled=true;
        try { await coverPacks.remove(code); }
        finally { remove.disabled=false; }
      }, "trash","danger");
      remove.id="removeCoverPack";
      active.after(remove);
    }
    reveal(active);
    gallery.replaceChildren();
    for (const [src, key] of artwork) {
      if (collectionOf(src) === code) addTile(src, key);
    }
  }
  function addTile(src, key) {
    const tile = button(coverTitle(src,key), () => {
      delete current().randomCover;
      current().cover = src;
      commit();
    });
    tile.setAttribute("aria-pressed", String(activeCover() === src));
    const preview = new Image();
    preview.alt = "";
    preview.loading = "lazy";
    preview.decoding = "sync";
    preview.onerror = () => {
      tile.remove();

    };
    preview.src = thumbnail(src);
    tile.prepend(preview);
    gallery.append(tile);
  }
  function populate(code) {
    tabs.replaceChildren();
    for (const key of collections) {
      const tab=button(collectionTitle(key),()=>show(key));
      tab.dataset.code=key;
      tabs.append(tab);
    }
    rail.hidden = !collections.length;
    const fallback = collectionOf(activeCover());
    show(collections.includes(code) ? code : collections.includes(fallback) ? fallback : collections[0]);
    if (!collections.length) gallery.append(button(tr("packTitle"),coverPacks.open));
  }
  gallery.addEventListener("packchange",()=>{
    const active=tabs.querySelector("[aria-pressed=true]");
    const index=Array.from(tabs.children).indexOf(active);
    const code=active?.dataset.code;
    const missing=!collections.includes(code);
    populate(missing ? collections[index] || collections.at(-1) : code);
    if (missing && dialog.open) tabs.querySelector("[aria-pressed=true]")?.focus({preventScroll:true});
    fields.querySelector(".randomCovers")?.dispatchEvent(new Event("packchange"));
  });
  fields.append(randomCoverControls(), rail, gallery);
  populate(initial);
}
