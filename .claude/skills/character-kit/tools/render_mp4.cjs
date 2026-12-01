// Render a character composition to MP4: seeks the GSAP timeline frame by frame, screenshots, encodes with ffmpeg.
//   node render_mp4.cjs scene.html out.mp4 [--fps 30] [--audio voice.wav] [--font Family=/path/font.ttf]
// GSAP_FILE=/path/gsap.min.js serves GSAP offline. Remote requests other than GSAP are blocked (use --font for fonts).
const { chromium } = require("playwright");
const fs = require("node:fs"), path = require("node:path"), { execFileSync } = require("node:child_process");
(async () => {
  const [, , file, out, ...rest] = process.argv;
  const opt = {}; for (let i = 0; i < rest.length; i += 2) opt[rest[i].replace(/^--/, "")] = rest[i + 1];
  const fps = Number(opt.fps || 30);
  const b = await chromium.launch(); const p = await b.newPage();
  await p.route("**/*", (r) => { const u = r.request().url();
    if (u.startsWith("file:") || u.startsWith("data:")) return r.continue();
    if (/gsap/.test(u) && process.env.GSAP_FILE) return r.fulfill({ contentType: "text/javascript", body: fs.readFileSync(process.env.GSAP_FILE, "utf8") });
    if (/gsap/.test(u)) return r.continue(); return r.abort(); });
  await p.goto("file://" + path.resolve(file), { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => window.__timelines && Object.keys(window.__timelines).length > 0, null, { timeout: 15000 });
  if (opt.font) { const [fam, f] = opt.font.split("=");
    await p.addStyleTag({ content: `@font-face{font-family:"${fam}";src:url("file://${path.resolve(f)}");font-weight:100 900;}` });
    await p.evaluate(async (fam) => { await document.fonts.load(`600 40px "${fam}"`); await document.fonts.load(`500 40px "${fam}"`); await document.fonts.ready; }, fam); }
  const info = await p.evaluate(() => { const r = document.querySelector("[data-composition-id]");
    return { id: r.dataset.compositionId, w: +r.dataset.width, h: +r.dataset.height, d: +(r.dataset.duration || 0) }; });
  await p.setViewportSize({ width: info.w, height: info.h });
  const tl = `window.__timelines[${JSON.stringify(info.id)}]`;
  const D = info.d || (await p.evaluate(`${tl}.duration()`)), n = Math.round(D * fps);
  const dir = fs.mkdtempSync(path.join(path.dirname(path.resolve(out)), ".frames-"));
  for (let i = 0; i < n; i++) {
    await p.evaluate(`void ${tl}.seek(${i / fps}, false)`);
    await p.screenshot({ path: path.join(dir, `f${String(i).padStart(5, "0")}.jpg`), type: "jpeg", quality: 92 });
    if (i % fps === 0) process.stdout.write(`\r${i}/${n}`);
  }
  await b.close();
  const args = ["-y", "-v", "error", "-framerate", String(fps), "-i", path.join(dir, "f%05d.jpg")];
  if (opt.audio) args.push("-i", opt.audio);
  args.push("-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-preset", "medium");
  if (opt.audio) args.push("-c:a", "aac", "-b:a", "192k", "-shortest");
  args.push(out);
  execFileSync("ffmpeg", args, { stdio: "inherit" });
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`\n${out}: ${n} frames, ${D}s`);
})().catch((e) => { console.error(e); process.exit(1); });
