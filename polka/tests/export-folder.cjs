// Simulate a user selecting only the test build directory on a file: page.
const fs = require("node:fs");
const path = require("node:path");
module.exports = async (page, folder) => {
  const dir = path.resolve(__dirname, "../..", folder);
  const files = {};
  for (const file of ["js/polka.js", "css/style.css", "icons/32.png",
    ...fs.readdirSync(path.join(dir, "previews")).filter(n => n.endsWith(".webp")).map(n => "previews/" + n)]) {
    files[file] = fs.readFileSync(path.join(dir, file)).toString("base64");
  }
  await page.evaluate(data => {
    window.showDirectoryPicker = async () => ({
      getDirectoryHandle: async dir => ({
        getFileHandle: async name => ({
          getFile: async () => new File([Uint8Array.from(atob(data[dir + "/" + name]), c => c.charCodeAt(0))],
            name, { type: name.endsWith(".png") ? "image/png" : name.endsWith(".webp") ? "image/webp" : "text/plain" }),
        }),
      }),
    });
  }, files);
};
