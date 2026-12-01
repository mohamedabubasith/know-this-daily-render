// Render frames of a character composition so you can LOOK at them (contact sheet + single frames).
//
//   node preview.cjs <scene.html> <outdir> [--times 0.5,1,2.4] [--frames 8] [--strip 1.2:12] [--scale 0.5]
//
//   --times    exact seconds to grab
//   --frames   N frames spread evenly over the composition (default 8)
//   --strip    START:N  N consecutive frames at 24 fps from START (check lip-sync, blinks, line boil, joints)
//   --scale    output scale of each frame (default 0.5 => 540x960 per frame)
// Writes <outdir>/frame-<t>.png and <outdir>/sheet.png (all frames in a grid). Read sheet.png first.
//
// The page must register its paused GSAP timeline as window.__timelines[<id>] (HyperFrames convention) and its
// root element must carry data-composition-id, data-width, data-height and data-duration.
// GSAP is loaded from the CDN; offline, set GSAP_FILE=/path/to/gsap.min.js to serve a local copy instead.
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");

(async () => {

const [, , file, outdir, ...rest] = process.argv;
if (!file || !outdir) { console.error("usage: node preview.cjs <scene.html> <outdir> [--times a,b] [--frames N] [--strip S:N] [--scale k]"); process.exit(2); }
const opt = {};
for (let i = 0; i < rest.length; i += 2) opt[rest[i].replace(/^--/, "")] = rest[i + 1];
const scale = Number(opt.scale || 0.5);
fs.mkdirSync(outdir, { recursive: true });

const log = (m) => process.env.PREVIEW_DEBUG && console.error("[preview] " + m);
const browser = await chromium.launch();
const page = await browser.newPage();
// Local files load normally. GSAP comes from GSAP_FILE when set. Web fonts and anything else remote are skipped
// unless PREVIEW_NET=1, so a slow or blocked network never hangs the preview (fallback fonts are used instead).
await page.route("**/*", (r) => {
  const u = r.request().url();
  if (u.startsWith("file:") || u.startsWith("data:")) return r.continue();
  if (/gsap(\.min)?\.js/.test(u) && process.env.GSAP_FILE) return r.fulfill({ contentType: "text/javascript", body: fs.readFileSync(process.env.GSAP_FILE, "utf8") });
  if (/gsap/.test(u) || process.env.PREVIEW_NET === "1") return r.continue();
  return r.abort();
});
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
log("goto");
await page.goto("file://" + path.resolve(file), { waitUntil: "domcontentloaded", timeout: 20000 });
try { await page.waitForFunction(() => window.__timelines && Object.keys(window.__timelines).length > 0, null, { timeout: 15000 }); }
catch (e) { console.error("No timeline registered (window.__timelines). Page errors:\n" + (errors.join("\n") || "none")); await browser.close(); process.exit(1); }
log("timeline ready");
const info = await page.evaluate(() => {
  const r = document.querySelector("[data-composition-id]");
  return { id: r.dataset.compositionId, w: +r.dataset.width, h: +r.dataset.height, d: +(r.dataset.duration || 0) };
});
const tl = `window.__timelines[${JSON.stringify(info.id)}]`;
const D = info.d || (await page.evaluate(`${tl}.duration()`));
await page.setViewportSize({ width: info.w, height: info.h });

let times;
if (opt.times) times = opt.times.split(",").map(Number);
else if (opt.strip) { const [s, n] = opt.strip.split(":").map(Number); times = Array.from({ length: n }, (_, k) => s + k / 24); }
else { const n = Number(opt.frames || 8); times = Array.from({ length: n }, (_, k) => (D * (k + 0.5)) / n); }

const shots = [];
for (const t of times) {
  await page.evaluate(`void ${tl}.seek(${t}, false)`); // void: never send the timeline object back
  await page.waitForTimeout(40); // let the seek paint (screenshot also waits for a fresh frame)
  log("shot " + t);
  const buf = await page.screenshot({ scale: "css" });
  const p = path.join(outdir, `frame-${t.toFixed(2)}.png`);
  fs.writeFileSync(p, buf);
  shots.push({ t, b64: buf.toString("base64") });
}
// contact sheet
const cols = Math.min(shots.length, opt.strip ? 6 : 4);
const fw = Math.round(info.w * scale * (opt.strip ? 0.6 : 1)), fh = Math.round(info.h * scale * (opt.strip ? 0.6 : 1));
log("sheet");
const sheet = await browser.newPage({ viewport: { width: cols * fw, height: Math.ceil(shots.length / cols) * (fh + 28) } });
await sheet.setContent(`<body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(${cols},${fw}px);font:600 18px sans-serif;color:#fff">` +
  shots.map((s) => `<div><img src="data:image/png;base64,${s.b64}" style="width:${fw}px;height:${fh}px;display:block"><div style="height:28px;padding-left:6px">t=${s.t.toFixed(2)}s</div></div>`).join("") + "</body>");
await sheet.screenshot({ path: path.join(outdir, "sheet.png"), fullPage: true });
await browser.close();
console.log(JSON.stringify({ composition: info.id, duration: D, frames: shots.map((s) => s.t), sheet: path.join(outdir, "sheet.png"), errors }, null, 1));
if (errors.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
