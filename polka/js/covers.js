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
  if (!artwork.has(path)) return "";
  const file = path.replace("covers/", "previews/");
  return location.protocol === "chrome-extension:" ? chrome.runtime.getURL(file) : file;
}
// Random picks are local to this tab. Only the preference is synced.
let coverPicks=new WeakMap();
const sharedPick={};
// New collections use collectionXX and art_xx-... keys. Unprefixed art is Swiss.
const collections=Object.keys(messages).filter(k=>/^collection[A-Z]{2}$/.test(k))
  .map(k=>k.slice(-2));
function collectionOf(path) {
  const code=/^covers\/([a-z]{2})-/.exec(path)?.[1].toUpperCase();
  return collections.includes(code) ? code : "CH";
}
function randomOptions(select,prefix="") {
  select.append(new Option(prefix ? tr("randomArt")+" · "+tr("allCollections") : tr("allCollections"),prefix));
  for (const code of collections) select.append(new Option((prefix ? tr("randomArt")+" · " : "")+collectionTitle(code),prefix+code));
}
function randomArtwork(owner,theme=owner.randomTheme,exclude) {
  const code=collections.includes(theme) ? theme : "";
  if (exclude || coverPicks.get(owner)?.code!==code) {
    const all=Array.from(artwork.keys());
    const choices=code ? all.filter(path=>collectionOf(path)===code) : all;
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
    profile.cover===undefined && state.randomCover ? sharedPick : null;
  const seconds=state.coverInterval;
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
  function toggle(shared,id) {
    const target=shared ? state : current();
    function update(prop,value) {
      const next={...target};
      if (value) next[prop]=value;
      else delete next[prop];
      try {
        savePreference(shared ? next : {...state,profiles:state.profiles.map(p=>p===target ? next : p)});
        coverSettings();
        document.getElementById(id+(value && prop==="randomCover" || prop==="randomTheme" ? "Theme" : "")).focus();
      } catch(e) {
        input.checked=target.randomCover===true;
        select.value=target.randomTheme || "";
        $("#error").textContent=e.message;
      }
    }
    const control=preferenceNode("label",tr(id));
    const input=document.createElement("input");
    input.id=id;
    input.type="checkbox";
    input.checked=target.randomCover===true;
    input.onchange=()=>update("randomCover",input.checked);
    control.append(input);
    const select=document.createElement("select");
    select.id=id+"Theme";
    select.setAttribute("aria-label",tr("randomArt")+" · "+tr(id));
    randomOptions(select);
    select.value=collections.includes(target.randomTheme) ? target.randomTheme : "";
    select.disabled=!input.checked;
    select.onchange=()=>update("randomTheme",select.value);
    const pair=preferenceNode("div","","randomScope");
    pair.append(control,select);
    row.append(pair);
  }
  toggle(false,"randomProfile");
  toggle(true,"randomShared");
  row.append(rotationControl(),preferenceNode("small",tr("randomHint")));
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
  select.value = random ? "random"+(collections.includes(theme) ? theme : "") : artwork.has(value) ? value : profile && value === null ? "mountains" :
    profile && value ? "custom" : "";
  const selected = () => select.value==="custom" || select.value.startsWith("random") ? value :
    select.value === "mountains" ? null : select.value || undefined;
  const preview = document.createElement("div");
  preview.className = "groupPreview";
  select.onchange = () => {
    const path = select.value.startsWith("random") ? randomArtwork(select,select.value.slice(6)) :
      profile && !select.value ? (state.randomCover ? randomArtwork(sharedPick,state.randomTheme) : state.cover) : selected();
    const src = artwork.has(path) ? thumbnail(path) : path ? coverUrl(path) : "";
    preview.hidden = !src;
    preview.style.backgroundImage = src ? 'url("' + src + '")' : "";
  };
  select.onchange();
  label.append(select,preview);
  fields.append(label);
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
function updateCover() {
  scheduleCoverRotation();
  const picture = activeCover() || "";
  if (picture === requestedPicture) return;
  requestedPicture = picture;
  const version = ++coverVersion;
  const scene = $("#scene");
  const image = new Image();
  function show(src) {
    if (version !== coverVersion) return;
    const syncTint = () => {
      scene.style.filter = document.body.style.getPropertyValue("--image-tone") || "none";
    };
    if (src === displayedPicture) return syncTint();
    const animate = displayedPicture !== undefined && scene.animate &&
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
    $("#scene canvas").hidden = !!src;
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
function coverGallery(initial) {
  const gallery = document.createElement("div");
  gallery.className = "coverGallery";
  const tabs = document.createElement("div");
  tabs.className = "coverCollections";
  function show(code) {
    for (const tab of tabs.children) tab.setAttribute("aria-pressed", tab.dataset.code===code);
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
  for (const code of collections) {
    const tab=button(collectionTitle(code),()=>show(code));
    tab.dataset.code=code;
    tabs.append(tab);
  }
  fields.append(randomCoverControls(),tabs, gallery);
  show(collections.includes(initial) ? initial : collectionOf(activeCover()));
}
