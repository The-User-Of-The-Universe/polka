import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { argv } from "node:process";
const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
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
const doc = read("template.html")
  .replace(
    "default-src 'self';",
    "default-src 'none'; script-src 'unsafe-inline'; img-src data: https: http:;",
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
      "<script>const messages = " + JSON.stringify(messages) + ";</script>\n" +
      ["js/i18n.js", "js/hills.js", "js/plugins.js", "js/plugin-examples.js", "js/app.js", "js/autosave.js", "js/banner.js", "js/forms.js", "../hub/static/hub.js"].map((name) =>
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
if (share) {
  writePage("Polka-Clean.html");
  writePage("index.html");
} else writePage("Polka.html");
