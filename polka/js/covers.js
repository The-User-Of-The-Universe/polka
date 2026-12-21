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
  return location.protocol === "chrome-extension:" && isCoverPath(src)
    ? chrome.runtime.getURL(src) : src;
}
function thumbnail(path) {
  if (coverPreviews[path]) return coverPreviews[path];
  if (!artwork.has(path)) return "";
  const file = path.replace("covers/", "previews/");
  return location.protocol === "chrome-extension:" ? chrome.runtime.getURL(file) : file;
}
function scenePicker(value, profile = false) {
  const label = document.createElement("label");
  label.textContent = tr(profile ? "profileTheme" : "groupTheme");
  const select = document.createElement("select");
  select.id = profile ? "profileTheme" : "groupTheme";
  select.add(new Option(tr(profile ? "common" : "noScene"), ""));
  if (profile) {
    select.add(new Option(tr("mountains"), "mountains"));
    if (value && !artwork.has(value)) select.add(new Option(tr("customScene"), "custom"));
  }
  for (const region of ["collectionCH","collectionCA"]) {
    const list = document.createElement("optgroup");
    list.label = tr(region);
    for (const [path,key] of artwork) {
      if (path.startsWith("covers/ca-") === (region === "collectionCA")) {
        list.append(new Option(tr(key),path));
      }
    }
    select.append(list);
  }
  select.value = artwork.has(value) ? value : profile && value === null ? "mountains" :
    profile && value ? "custom" : "";
  const selected = () => select.value === "custom" ? value :
    select.value === "mountains" ? null : select.value || undefined;
  const preview = document.createElement("div");
  preview.className = "groupPreview";
  select.onchange = () => {
    const path = profile && !select.value ? state.cover : selected();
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
  if (!picture) return show("");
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
function coverGallery() {
  const gallery = document.createElement("div");
  gallery.className = "coverGallery";
  const tabs = document.createElement("div");
  tabs.className = "coverCollections";
  const canadian = path => path?.startsWith("covers/ca-");
  function show(canada) {
    for (const tab of tabs.children) tab.setAttribute("aria-pressed", tab === tabs.children[Number(canada)]);
    gallery.replaceChildren();
    for (const [src, key] of artwork) {
      if (canadian(src) === canada) addTile(src, key);
    }
  }
  function addTile(src, key) {
    const tile = button(tr(key), () => {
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
  tabs.append(button(tr("collectionCH"), () => show(false)),
    button(tr("collectionCA"), () => show(true)));
  fields.append(tabs, gallery);
  show(!!canadian(activeCover()));
}
