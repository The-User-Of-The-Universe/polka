import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { argv } from "node:process";
const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const changes = JSON.parse(read("changes.json"));
const buildVersion = JSON.parse(read("../package.json")).version;
if (!changes[buildVersion]) throw Error("Add release notes for " + buildVersion);
for(const [v, entry] of Object.entries(changes)){
  const lines = [...(entry.features || []), ...(entry.fixes || [])];
  if (Object.keys(entry).some(k => !["features","fixes"].includes(k) || !Array.isArray(entry[k]))) throw Error("Invalid release categories for " + v);
  if (!/^\d+\.\d+\.\d+$/.test(v) || !lines.length ||
      lines.some(line => !Array.isArray(line) || line.length !== 7 || line.some(t=>typeof t !== "string" || !t.trim() || t.includes("<")))) {
    throw Error("Invalid release notes for " + v);
  }
}
const messages = JSON.parse(read("locales/translations.json"));
for (const [key, values] of Object.entries(messages)) {
  const tokens = (s) => JSON.stringify((s.match(/\{\d+\}/g) || []).sort());
  if (
    values.length !== 7 ||
    values.some((s) =>
      !s.trim() || tokens(s) !== tokens(values[0]) || /[<>]/.test(s)
    )
  ) throw Error("Invalid translation: " + key);
}
// Build the distribution from an allowlist of sources, never from an exported page.
const share = argv.includes("--share");
const snapshot = JSON.stringify({ id: share ? "clean-1" : "main" });
const demoSource = share ? "const demos = [];" : read("js/demos.js");
const css = ["css/style.css", "css/plugins.css", "../hub/static/hub.css"].map(read).join("\n");
// Public Suffix List (MPL 2.0), bundled as ASCII rules for URL.hostname.
const suffixes=read("public_suffix_list.dat").split(/\r?\n/).map(s=>s.trim())
  .filter(s=>s && !s.startsWith("//")).map(s=>{
    const prefix=s.match(/^(\*\.|!)/)?.[0] || "";
    return prefix+new URL("https://"+s.slice(prefix.length)).hostname;
  });
const program = [
  "// Public Suffix List · https://publicsuffix.org/list/public_suffix_list.dat · https://mozilla.org/MPL/2.0/",
  "const publicSuffixes = "+JSON.stringify(suffixes.join(" "))+";",
  demoSource,
  "const coverPreviews = {};",
  "const bundledChanges = " + JSON.stringify(changes) + ";",
  "const polkaVersion = " + JSON.stringify(buildVersion) + ";",
  "const messages = " + JSON.stringify(messages) + ";",
  ...["js/locale-choice.js", "js/i18n.js", "js/hills.js", "js/plugins.js", "js/plugin-examples.js", "js/covers.js", "js/cover-packs.js", "js/web-clip.js", "js/dashboard.js", "js/market-map.js", "js/agenda.js", "js/portfolio.js", "js/market-tape.js", "js/app-links.js", "js/app.js", "js/vault.js", "js/autosave.js", "js/daily.js", "js/dav-tree.js", "js/webdav.js", "js/solar-cities.js", "js/banner.js", "js/search.js", "js/link-previews.js", "js/bookmark-review.js", "js/bookmarks.js", "js/updates.js", "js/music.js", "js/forms.js", "../hub/static/hub.js"].map(read),
].join("\n;\n");
const doc = read("template.html")
  .replace("<title>", '<link rel="icon" href="icons/32.png">\n<title>')
  .replace("default-src 'self';", "default-src 'none'; script-src 'self'; img-src 'self' blob: data: https: http:;")
  .replace("connect-src https:", "connect-src 'self' https:")
  .replace(/<script src="js\/hills.js".*<\/script>/, () =>
    '<script id="snapshot" type="application/json">' + snapshot +
    '</script>\n<script src="js/polka.js"></script>');
function writePage(filename) {
  const url = new URL(filename, output);
  if (
    existsSync(url) &&
    !readFileSync(url, "utf8").includes(
      'id="snapshot" type="application/json">' + snapshot + "</script>",
    )
  ) {
    throw Error(
      "Refusing to replace an unrecognized or personal HTML file: " + filename,
    );
  }
  writeFileSync(url, doc);
}
if (!program.includes("function render()") || !doc.includes('src="js/polka.js"')) {
  throw Error("Incomplete build");
}
const output = new URL(share ? "../dist/" : "../build/", import.meta.url);
mkdirSync(output, { recursive: true });
for (const directory of ["covers/", "previews/", "icons/", "css/", "js/"]) {
  mkdirSync(new URL(directory, output), { recursive: true });
}
writeFileSync(new URL("css/style.css", output), css);
writeFileSync(new URL("js/polka.js", output), program);
copyFileSync(new URL("icons/32.png", import.meta.url), new URL("icons/32.png", output));
for (const key of Object.keys(messages).filter(key => key.startsWith("art_"))) {
  for (const directory of ["covers", "previews"]) {
    const file = directory + "/" + key.slice(4) + ".webp";
    copyFileSync(new URL(file, import.meta.url), new URL(file, output));
  }
}
if (share) {
  writePage("polka.html");
  writePage("index.html");
} else writePage("polka.html");
