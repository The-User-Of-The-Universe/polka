const languages = {
  ru: "Русский",
  en: "English",
  de: "Deutsch",
  fr: "Français",
  it: "Italiano",
  es: "Español",
  "zh-CN": "简体中文",
};
const defaultLanguage = "en";
let language = window.polkaLocale?.active ?? defaultLanguage, column = Object.keys(languages).indexOf(language);
function tr(key, ...args) {
  return messages[key][column].replace(/\{(\d+)\}/g, (_, i) => String(args[i]));
}
const examples = new Map(
  [
    "demoServer",
    "bills",
    "work",
    "power",
    "water",
    "globe",
    "insurance",
    "mail",
    "calendar",
    "drive",
  ].map((key) => [messages[key][0], key]),
);
function displayName(item) {
  if (item.defaultName && item.name === messages.defaultProfile[0]) {
    return tr("defaultProfile");
  }
  const key = item.demo && examples.get(item.name);
  return key ? tr(key) : item.name;
}
let initialized = false;
function setLanguage(value) {
  const locale = resolveLanguage(value, Object.keys(languages));
  if (initialized && language === locale) return;
  initialized = true;
  language = locale;
  column = Object.keys(languages).indexOf(language);
  document.documentElement.lang = language;
  document.title = tr("brand") + " · " + tr("links");
  for (const el of document.querySelectorAll("[data-text]")) {
    const text = Array.from(el.childNodes).find((n) =>
      n.nodeType === Node.TEXT_NODE && n.textContent.trim()
    );
    if (text) text.textContent = tr(el.dataset.text);
  }
  for (const attr of ["title", "aria-label", "placeholder"]) {
    for (const el of document.querySelectorAll("[data-" + attr + "]")) {
      el.setAttribute(attr, tr(el.getAttribute("data-" + attr)));
    }
  }
  banner.refresh();
}
window.addEventListener("languagechange", () => {
  if (state.language === "auto") render();
});
function languageSelector() {
  const label = document.createElement("label");
  label.textContent = tr("language") + " / Language";
  if (language === "en") label.textContent = "Language";
  const select = document.createElement("select");
  select.id = "language";
  select.add(new Option(tr("browserLanguage"), "auto"));
  for (const [id, name] of Object.entries(languages)) {
    select.add(new Option(name, id));
  }
  const choice = state.language === "auto" ? "auto" : language;
  select.value = choice;
  select.onchange = async () => {
    if (window.polkaLocale) {
      select.disabled = true;
      try { await window.polkaLocale.load(select.value); }
      catch {
        select.value = choice;
        select.disabled = false;
        warn(tr("unread"));
        return;
      }
      if (!select.isConnected) return;
    }
    state.language = select.value;
    commit();
    settings();
    $("#language").focus();
  };
  label.append(select);
  return label;
}
