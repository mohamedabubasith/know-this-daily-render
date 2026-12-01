// Render every <g data-layer="name"> of an SVG/HTML file to its own full-canvas transparent PNG (like an artist's
// "export layers as PNG"):   node render_layers.cjs layers.html out_dir
const { chromium } = require("playwright");
const fs = require("node:fs"), path = require("node:path");
(async () => {
  const [, , file, out] = process.argv;
  const b = await chromium.launch(); const p = await b.newPage();
  await p.route("**/*", (r) => (r.request().url().startsWith("file:") ? r.continue() : r.abort()));
  await p.goto("file://" + path.resolve(file), { waitUntil: "domcontentloaded" });
  const svg = await p.$("svg"); const { w, h } = await p.evaluate(() => ({ w: +document.querySelector("svg").getAttribute("width"), h: +document.querySelector("svg").getAttribute("height") }));
  await p.setViewportSize({ width: w, height: h });
  const names = await p.evaluate(() => [...document.querySelectorAll("[data-layer]")].map((g) => g.dataset.layer));
  for (const n of names) {
    await p.evaluate((n) => document.querySelectorAll("[data-layer]").forEach((g) => (g.style.display = g.dataset.layer === n ? "" : "none")), n);
    const f = path.join(out, n + ".png"); fs.mkdirSync(path.dirname(f), { recursive: true });
    await svg.screenshot({ path: f, omitBackground: true });
  }
  await b.close(); console.log(names.length + " layers -> " + out);
})();
