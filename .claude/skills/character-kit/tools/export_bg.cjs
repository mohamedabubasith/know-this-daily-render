// Export a scene's background and foreground around a character slot as PNGs (placeholder backgrounds):
//   node export_bg.cjs scene.html "#shotA" "#her" out_dir name
// Children of <shot> before <slot> -> <name>-bg.png (opaque); after it -> <name>-fg.png (transparent).
const { chromium } = require("playwright");
const fs = require("node:fs"), path = require("node:path");
(async () => {
  const [, , file, shot, slot, out, name] = process.argv;
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.route("**/*", (r) => { const u = r.request().url(); if (u.startsWith("file:")) return r.continue();
    if (/gsap/.test(u) && process.env.GSAP_FILE) return r.fulfill({ contentType: "text/javascript", body: fs.readFileSync(process.env.GSAP_FILE, "utf8") }); return r.abort(); });
  await p.goto("file://" + path.resolve(file), { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(300);
  const mode = async (m) => p.evaluate(([shot, slot, m]) => {
    document.querySelectorAll("#root > div").forEach((d) => (d.style.display = "none"));       // no text layers
    const s = document.querySelector(shot), kids = [...s.children], i = kids.indexOf(document.querySelector(slot));
    [...document.querySelector("svg").children].forEach((c) => { if (c.tagName !== "defs") c.style.display = c === s ? "" : "none"; });
    s.style.opacity = 1;
    kids.forEach((k, j) => (k.style.display = (m === "bg" ? j < i : j > i) ? "" : "none"));
    document.documentElement.style.background = "transparent"; document.body.style.background = "transparent"; document.querySelector("#root").style.background = "transparent";
  }, [shot, slot, m]);
  fs.mkdirSync(out, { recursive: true });
  await mode("bg"); await p.screenshot({ path: path.join(out, name + "-bg.png") });
  await mode("fg"); await p.screenshot({ path: path.join(out, name + "-fg.png"), omitBackground: true });
  await b.close(); console.log("ok", name);
})();
