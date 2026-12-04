// TEMPORARY: where a GitHub runner (software WebGL) spends its time on the Kallanai short.
// node scripts/profile.mjs  -> one line per variant: seconds per frame over 8 frames (after one warm-up frame)
import path from "node:path";
import { bundle } from "./lib/bundle.mjs";
import { renderMedia, selectComposition } from "@remotion/renderer";
const OFF = { ink: false, lens: false, pre: false, bloom: false, grade: false };
const VARIANTS = [
  ["all effects, full buffer", {}],
  ["no effects, full buffer", OFF],
  ["all effects, half buffer (dpr 0.5)", { dpr: 0.5 }],
  ["no effects, half buffer", { ...OFF, dpr: 0.5 }],
  ["no ink, no lens", { ink: false, lens: false }],
];
const chromiumOptions = { gl: process.env.REMOTION_GL || "angle" };
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.tsx"), publicDir: path.resolve("public") });
for (const [name, post] of VARIANTS) {
  const inputProps = { post };
  const composition = await selectComposition({ serveUrl, id: "KallanaiShort", chromiumOptions, inputProps });
  await renderMedia({ composition, serveUrl, codec: "h264", outputLocation: "out/warm.mp4", inputProps, chromiumOptions, frameRange: [330, 330], concurrency: 1, timeoutInMilliseconds: 600000 });
  const t = Date.now();
  await renderMedia({ composition, serveUrl, codec: "h264", outputLocation: "out/p.mp4", inputProps, chromiumOptions, frameRange: [331, 338], concurrency: 1, timeoutInMilliseconds: 600000 });
  console.log(`PROFILE ${name}: ${((Date.now() - t) / 8000).toFixed(1)} s/frame`);
}
