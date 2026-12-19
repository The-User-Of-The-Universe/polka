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
const previews = JSON.parse(read("previews.json"));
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
const favicon = readFileSync(new URL("icons/32.png", import.meta.url)).toString("base64");
const doc = read("template.html")
  .replace("<title>", '<link rel="icon" href="data:image/png;base64,' + favicon + '">\n<title>')
  .replace(
    "default-src 'self';",
    "default-src 'none'; script-src 'unsafe-inline'; img-src 'self' data: https: http:;",
  )
  .replace(
    '<link rel="stylesheet" href="css/style.css">',
    () => "<style>" + read("css/style.css") + read("css/plugins.css") + read("../hub/static/hub.css") + "</style>",
  )
  .replace(
    /<script src="js\/hills.js".*<\/script>/,
    () =>
      '<script id="snapshot" type="application/json">' + snapshot +
      "</script>\n" +
      "<script>\n" + demoSource + "\n</script>\n" +
      "<script>const coverPreviews = " + JSON.stringify(previews) + ";</script>\n" +
      "<script>const bundledChanges = " + JSON.stringify(changes) + ";</script>\n" +
      "<script>const polkaVersion = " + JSON.stringify(buildVersion) + ";</script>\n" +
      "<script>const messages = " + JSON.stringify(messages) + ";</script>\n" +
      ["js/i18n.js", "js/hills.js", "js/plugins.js", "js/plugin-examples.js", "js/covers.js", "js/app.js", "js/autosave.js", "js/banner.js", "js/search.js", "js/link-previews.js", "js/bookmark-review.js", "js/bookmarks.js", "js/updates.js", "js/music.js", "js/forms.js", "../hub/static/hub.js"].map((name) =>
        "<script>\n" + read(name) + "\n</script>"
      ).join("\n"),
  );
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
if (
  !doc.includes("const messages = ") || !doc.includes("function render()") ||
  doc.includes("<script src=")
) throw Error("Incomplete build");
const output = new URL(share ? "../dist/" : "../build/", import.meta.url);
mkdirSync(output, { recursive: true });
mkdirSync(new URL("covers/", output), {recursive:true});
for (const key of Object.keys(messages).filter(key => key.startsWith("art_"))) {
  const file = "covers/" + key.slice(4) + ".webp";
  if(!/^data:image\/webp;base64,[a-zA-Z0-9+/=]+$/.test(previews[file])) throw Error("Missing preview " + file);
  copyFileSync(new URL(file, import.meta.url),new URL(file, output));
}
if (share) {
  writePage("polka.html");
  writePage("index.html");
} else writePage("polka.html");
