// Render KallanaiShort with every post effect proven (ink, lens blur, bloom, grade).
// Adapted from the skill's render_draft.mjs + fx_gate.mjs + render_final.mjs for this project: entry src/index.tsx,
// Remotion's own headless shell with ANGLE (never the desktop Chrome), temp files inside the project (out/tmp),
// no audio. The skill warns that a plain `npx remotion render` can drop the effects without any error, so:
//   draft: renders, and fails if an effect never printed "[FX] <name> active" in the browser log.
//   final: 1. gate: A/B stills per effect on the --gate frames (effect ON vs that effect OFF must differ visibly)
//          2. render (h264, crf 16)
//          3. a frame pulled from the mp4 must be closer to the gate's ON still than to every OFF still
//          and writes <out>_fxcheck.md. Exit code 1 if anything is not green.
// usage:
//   node scripts/kallanai-render.mjs draft out/kallanai-draft.mp4 [--range a-b] [--scale 0.5] [--concurrency n]
//   node scripts/kallanai-render.mjs final out/kallanai-final.mp4 [--range a-b] [--scale 1] [--gate 330,1300] [--concurrency n]
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
const TMP = path.resolve("out/tmp"); fs.mkdirSync(TMP, { recursive: true }); process.env.TMPDIR = process.env.TEMP = process.env.TMP = TMP;
const { bundle } = await import("./lib/bundle.mjs");
const { renderMedia, renderStill, selectComposition } = await import("@remotion/renderer");

const args = process.argv.slice(2), [mode, out] = args;
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
if (!["draft", "final"].includes(mode) || !out) { console.error("usage: node scripts/kallanai-render.mjs draft|final <out.mp4> [--range a-b] [--scale s] [--gate f,f] [--concurrency n]"); process.exit(2); }
const COMP = "KallanaiShort", FX = ["ink", "lens", "bloom", "grade"], final = mode === "final";
const range = opt("--range", null)?.split("-").map(Number) ?? null;
const scale = Number(opt("--scale", final ? "1" : "0.5"));
const chromiumOptions = { gl: process.env.REMOTION_GL || "angle" }; // "swangle" on a GitHub runner (no GPU)
const t0 = Date.now();
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.tsx"), publicDir: path.resolve("public") });
const rows = [];
let ok = true;
const row = (check, pass, evidence) => { if (pass === false) ok = false; rows.push(`| ${check} | ${pass === null ? "n/a" : pass ? "OK" : "FAIL"} | ${evidence} |`); };

// pixel diff through ffmpeg: mean absolute difference (0-255) and % of pixels that differ by more than 3/255
const diff = (a, b) => {
  const o = execSync(`ffmpeg -v error -i "${a}" -i "${b}" -filter_complex "[0:v]scale=540:960:flags=area,format=gbrp[x];[1:v]scale=540:960:flags=area,format=gbrp[y];[x][y]blend=all_mode=difference,format=gray,signalstats,metadata=print:file=-" -f null -`, { encoding: "utf8" });
  const mean = Number(/YAVG=([\d.]+)/.exec(o)?.[1] ?? 0);
  const o2 = execSync(`ffmpeg -v error -i "${a}" -i "${b}" -filter_complex "[0:v]scale=540:960:flags=area,format=gbrp[x];[1:v]scale=540:960:flags=area,format=gbrp[y];[x][y]blend=all_mode=difference,format=gray,lut=y='if(gt(val,3),255,0)',signalstats,metadata=print:file=-" -f null -`, { encoding: "utf8" });
  return { mean, pct: (Number(/YAVG=([\d.]+)/.exec(o2)?.[1] ?? 0) / 255) * 100 };
};

// ---- 1. gate (final only) ----
const gateDir = out.replace(/\.mp4$/, "_gate"), gateFrames = opt("--gate", "330,1300").split(",").map(Number);
const inRange = (f) => !range || (f >= range[0] && f <= range[1]);
if (final) {
  fs.mkdirSync(gateDir, { recursive: true });
  const still = async (frame, post, file) => {
    const inputProps = { post }, logs = [];
    const composition = await selectComposition({ serveUrl, id: COMP, chromiumOptions, inputProps });
    await renderStill({ composition, serveUrl, frame, output: file, imageFormat: "png", scale: 0.5, inputProps, chromiumOptions, timeoutInMilliseconds: 180000,
      onBrowserLog: (l) => { if (l.text.includes("[FX]")) logs.push(l.text.trim()); } });
    return logs;
  };
  const best = Object.fromEntries(FX.map((n) => [n, { pct: 0, frame: null, logOn: false, logOff: true }]));
  for (const f of gateFrames) {
    const on = path.join(gateDir, `f${f}_on.png`), onLogs = await still(f, {}, on);
    for (const n of FX) {
      const off = path.join(gateDir, `f${f}_no-${n}.png`), offLogs = await still(f, { [n]: false }, off), d = diff(on, off), b = best[n];
      if (onLogs.some((l) => l.startsWith(`[FX] ${n} active`))) b.logOn = true;
      if (offLogs.some((l) => l.startsWith(`[FX] ${n} active`))) b.logOff = false;
      if (d.pct > b.pct) Object.assign(b, { pct: d.pct, frame: f });
      console.log(`gate f${f} ${n.padEnd(5)}: ${d.pct.toFixed(2)} % px changed, mean ${d.mean.toFixed(2)}/255`);
    }
  }
  // bloom only acts on pixels brighter than 1.0 (sun disc, glints): it must run, but a frame may have nothing for it to change
  for (const n of FX) { const b = best[n], need = n === "bloom" ? 0 : 0.5; row(`gate: ${n}`, b.pct >= need && b.logOn && b.logOff, `log ON ${b.logOn ? "yes" : "NO"} / OFF ${b.logOff ? "silent" : "STILL LOGS"}; A/B best f${b.frame}: ${b.pct.toFixed(2)} % px changed`); }
  if (!ok) { report(); process.exit(1); }
}

// ---- 2. render ----
const composition = await selectComposition({ serveUrl, id: COMP, chromiumOptions });
const logs = new Set();
let last = -1;
const t1 = Date.now();
await renderMedia({ composition, serveUrl, codec: "h264", crf: final ? 16 : 20, scale, outputLocation: out, chromiumOptions, timeoutInMilliseconds: 300000,
  ...(range ? { frameRange: range } : {}), ...(opt("--concurrency", null) ? { concurrency: Number(opt("--concurrency", null)) } : {}),
  onBrowserLog: (l) => { if (l.text.includes("[FX]")) logs.add(l.text.trim().replace(/ \(.*\)$/, "")); },
  onProgress: ({ progress }) => { const p = Math.floor(progress * 10); if (p !== last) { last = p; console.log(`render ${Math.round(progress * 100)} %  (${((Date.now() - t1) / 1000).toFixed(0)} s)`); } } });
const secs = (Date.now() - t1) / 1000, n = range ? range[1] - range[0] + 1 : composition.durationInFrames;
for (const fx of FX) row(`render log: ${fx}`, logs.has(`[FX] ${fx} active`), logs.has(`[FX] ${fx} active`) ? "printed during the render" : "never printed");

// ---- 3. the rendered file really has the effects (final only) ----
if (final) for (const f of gateFrames.filter(inRange)) {
  const vf = path.join(gateDir, `final_f${f}.png`), idx = f - (range ? range[0] : 0), on = path.join(gateDir, `f${f}_on.png`);
  execSync(`ffmpeg -v error -y -i "${out}" -vf "select=eq(n\\,${idx})" -frames:v 1 "${vf}"`);
  const dOn = diff(vf, on).mean;
  for (const fx of FX) {
    const off = path.join(gateDir, `f${f}_no-${fx}.png`);
    if (diff(on, off).pct < 0.5) { row(`file frame ${f} vs ${fx} OFF`, null, `${fx} does not show in frame ${f}`); continue; }
    const dOff = diff(vf, off).mean;
    row(`file frame ${f} vs ${fx} OFF`, dOn < dOff, `mean |d| to ON ${dOn.toFixed(2)} vs to ${fx}-OFF ${dOff.toFixed(2)}`);
  }
}
report();
console.log(`${mode}: ${out}  ${n} frames in ${secs.toFixed(0)} s (${(n / secs).toFixed(2)} fps), total with bundle${final ? " + gate" : ""} ${((Date.now() - t0) / 1000).toFixed(0)} s`);
process.exit(ok ? 0 : 1);

function report() {
  const md = [`# FX check: ${COMP} -> ${out} (${mode}, scale ${scale}${range ? `, frames ${range[0]}-${range[1]}` : ""})`, "", "| check | status | evidence |", "|---|---|---|", ...rows, "",
    ok ? "**ALL GREEN: the render has every effect.**" : "**NOT GREEN: an effect is missing; do not deliver this file.**"].join("\n");
  fs.writeFileSync(out.replace(/\.mp4$/, "_fxcheck.md"), md + "\n");
  console.log("\n" + md + "\n");
}
