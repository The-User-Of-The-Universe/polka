const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
(async () => {
  const browser = await chromium.launch(
    process.env.POLKA_CHROME ? { channel: "chrome" } : {},
  );
  try {
    const page = await browser.newPage();
    const root = path.join(__dirname, "artwork");
    const previews = path.join(__dirname, "previews");
    fs.mkdirSync(previews, { recursive: true });
    for (const file of fs.readdirSync(root).filter((x) => x.endsWith(".png"))) {
      const { encoded, thumb } = await page.evaluate(async (data) => {
        const img = new Image();
        img.src = "data:image/png;base64," + data;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        canvas.getContext("2d").drawImage(img, 0, 0);
        const encoded = canvas.toDataURL("image/webp", 0.90);
        canvas.width = 384;
        canvas.height = 128;
        const ctx = canvas.getContext("2d");
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, 384, 128);
        return { encoded, thumb: canvas.toDataURL("image/webp", 0.83) };
      }, fs.readFileSync(path.join(root, file)).toString("base64"));
      if (!encoded.startsWith("data:image/webp;base64,")) throw Error(file);
      const buffer = Buffer.from(encoded.split(",")[1], "base64");
      fs.writeFileSync(
        path.join(__dirname, "covers", file.replace(/\.png$/, ".webp")),
        buffer,
      );
      fs.writeFileSync(path.join(previews, file.replace(".png", ".webp")),
        Buffer.from(thumb.split(",")[1], "base64"));
    }
  } finally {
    await browser.close();
  }
})();
