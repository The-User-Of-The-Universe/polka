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

function coverGallery() {
  const gallery = document.createElement("div");
  gallery.className = "coverGallery";
  for (const [src, key] of artwork) {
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
      if (!gallery.childElementCount) gallery.remove();
    };
    preview.src = thumbnail(src);
    tile.prepend(preview);
    gallery.append(tile);
  }
  fields.append(gallery);
}
