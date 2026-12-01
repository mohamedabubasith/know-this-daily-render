// character-kit/cutout.js: animate ARTWORK characters (cut-out animation). Needs rig.js first.
//
// The artwork (drawn once by an artist, or images you made) is split into parts: torso, head, limbs, and swap sets
// for eyes, brows and mouths. A character.json says where each part sits and where it pivots (ARTWORK.md has the
// format; tools/parts2character.py builds it from exported PNG layers). Claude then animates it with the same calls
// as the code-drawn characters: K.turn / K.pose on joints, and the face calls below.
//
//   const ch = Cutout.load(svgGroup, json, "assets/characters/maya/", { x: 540, y: 1700, scale: 0.9 });
//   Cutout.talk(tl, ch, words);  Cutout.eyes(tl, ch, "closed", 2.1);  K.turn(tl, ch.joints.head, 4, 0.3, 2.5);
(function (root) {
  const K = root.CharacterKit;
  const NS = "http://www.w3.org/2000/svg";

  // Mouth shapes: the standard 9-shape cartoon set (same letters as Rhubarb Lip Sync, which animators know):
  //  X rest/closed relaxed · A closed M B P · B slightly open, teeth (most consonants: K S T EE) · C open (EH AE)
  //  D wide open (AA) · E rounded (AO ER) · F puckered (OO W) · G teeth on lip (F V) · H tongue up (L)
  // Plus optional mood shapes the artist may add: smile, grin, frown, flat.
  const FALLBACK = { X: ["X", "A"], A: ["A", "X"], B: ["B", "C", "X"], C: ["C", "B", "D"], D: ["D", "C"], E: ["E", "F", "C"],
    F: ["F", "E", "A"], G: ["G", "B", "A"], H: ["H", "C", "B"], smile: ["smile", "X"], grin: ["grin", "smile", "B"], frown: ["frown", "X"], flat: ["flat", "X"] };

  function img(parent, href, w, h) {
    const e = document.createElementNS(NS, "image");
    e.setAttribute("href", href); e.setAttribute("width", w); e.setAttribute("height", h);
    e.setAttribute("preserveAspectRatio", "none");
    parent.appendChild(e);
    return e;
  }

  // json: { size: [W, H], anchor: [ax, ay] (the canvas point placed at o.x, o.y; usually between the feet),
  //         parts: [{ id, src, w, h, x, y, pivot: [px, py], parent, z, angle }],
  //         swaps: { eyes: { part, x, y, w, h, states: { open: src, ... } }, mouth: {...shapes}, brows: {...} } }
  // Part coordinates: a part's (x, y) is where ITS pivot sits, in its parent's image pixels (the root part: canvas px).
  function load(parentEl, json, base, o) {
    o = o || {};
    base = base || "";
    const s = o.scale || 1, [ax, ay] = json.anchor || [0, 0];
    const rootG = K.el(parentEl, "g", { transform: `translate(${o.x || 0} ${o.y || 0}) scale(${o.flip ? -s : s} ${s}) translate(${-ax} ${-ay})` });
    const byId = {}, joints = {}, spaces = {};
    const parts = json.parts.slice().sort((a, b) => (a.z || 0) - (b.z || 0));
    // build parents before children, keeping z order inside each parent
    const order = [];
    const seen = new Set();
    const visit = (p) => { if (seen.has(p.id)) return; if (p.parent) visit(json.parts.find((q) => q.id === p.parent)); seen.add(p.id); order.push(p); };
    parts.forEach(visit);
    for (const p of order) {
      const host = p.parent ? spaces[p.parent] : rootG;
      const j = K.joint(host, p.x, p.y, p.angle || 0);       // rotate about the pivot with K.turn(tl, joints[id], deg, ...)
      // a part with a lower z than its parent goes BEHIND the parent's image (e.g. the far arm behind the torso)
      const par = p.parent && json.parts.find((q) => q.id === p.parent);
      if (par && (p.z || 0) < (par.z || 0)) host.insertBefore(j.parentNode, host.firstChild);
      const space = K.el(j, "g", { transform: `translate(${-p.pivot[0]} ${-p.pivot[1]})` });
      if (p.src) byId[p.id] = img(space, base + p.src, p.w, p.h);
      joints[p.id] = j; spaces[p.id] = space;
    }
    const ch = { root: rootG, joints, parts: byId, swaps: {}, json, base };
    for (const [kind, sw] of Object.entries(json.swaps || {})) {
      const host = spaces[sw.part];
      if (!host) continue;
      const first = Object.values(sw.states)[0];
      const e = img(host, base + first, sw.w, sw.h);
      e.setAttribute("x", sw.x); e.setAttribute("y", sw.y);
      ch.swaps[kind] = { el: e, states: sw.states, current: Object.keys(sw.states)[0] };
    }
    if (ch.swaps.eyes && ch.swaps.eyes.states.open) setSwap(ch, "eyes", "open");
    if (ch.swaps.mouth) setSwap(ch, "mouth", pick(ch, "X"));
    return ch;
  }

  const pick = (ch, shape) => { const st = ch.swaps.mouth.states; for (const k of FALLBACK[shape] || [shape]) if (st[k]) return k; return Object.keys(st)[0]; };
  function setSwap(ch, kind, state) { const sw = ch.swaps[kind]; if (sw && sw.states[state]) sw.el.setAttribute("href", ch.base + sw.states[state]); }
  function swap(tl, ch, kind, state, at) { const sw = ch.swaps[kind]; if (sw && sw.states[state]) tl.set(sw.el, { attr: { href: ch.base + sw.states[state] } }, at); }
  const eyes = (tl, ch, state, at) => swap(tl, ch, "eyes", state, at);
  const brows = (tl, ch, state, at) => swap(tl, ch, "brows", state, at);
  const mouth = (tl, ch, shape, at) => swap(tl, ch, "mouth", pick(ch, shape), at);

  // Letters -> mouth shapes. Good enough for most lines; for exact sync, feed timings from an offline viseme tool
  // (e.g. Rhubarb Lip Sync's TSV: time + shape letter) with mouthTrack().
  function shapeOf(c, next) {
    if ("mbp".includes(c)) return "A";
    if ("fv".includes(c)) return "G";
    if (c === "l") return "H";
    if (c === "o" && next === "o" || "uw".includes(c)) return "F";
    if ("o".includes(c)) return "E";
    if ("a".includes(c)) return "D";
    if ("ei".includes(c)) return "C";
    if ("y".includes(c)) return "B";
    if ("cdgjknqrstxz".includes(c)) return "B";
    return null;
  }
  // words: [{ w, s, e }] seconds. At most 12 shapes a second; rest shape in pauses longer than 0.15 s.
  function talk(tl, ch, words, rest) {
    rest = rest || "X";
    words.forEach((wd, i) => {
      const L = String(wd.w).toLowerCase().replace(/[^a-z]/g, "");
      let seq = [];
      for (let k = 0; k < L.length; k++) { const s = shapeOf(L[k], L[k + 1]); if (s && s !== seq[seq.length - 1]) seq.push(s); }
      if (!seq.length) seq = ["C"];
      const dur = Math.max(0.08, wd.e - wd.s), n = Math.max(1, Math.min(seq.length, Math.floor(dur * 12)));
      if (seq.length > n) { const step = seq.length / n; seq = Array.from({ length: n }, (_, k) => seq[Math.floor(k * step)]); }
      seq.forEach((s, k) => mouth(tl, ch, s, wd.s + (k * dur) / seq.length));
      const nx = words[i + 1];
      if (!nx || nx.s - wd.e > 0.15) mouth(tl, ch, rest, wd.e);
    });
  }
  // Exact sync from a viseme track: [[timeSeconds, "A"], [0.32, "C"], ...] (e.g. parsed Rhubarb output).
  function mouthTrack(tl, ch, track, offset) { for (const [t, sh] of track) mouth(tl, ch, sh, (offset || 0) + t); }
  function blinks(tl, ch, t0, t1, seed, skip) {
    if (!ch.swaps.eyes || !ch.swaps.eyes.states.closed) return;
    const r = K.rng(seed || 7);
    for (let t = t0 + 0.6 + r() * 1.5; t < t1 - 0.3; t += 2.5 + r() * 2) {
      if ((skip || []).some(([a, b]) => t > a - 0.2 && t < b + 0.2)) continue;
      eyes(tl, ch, "closed", t); eyes(tl, ch, "open", t + 0.1);
    }
  }

  root.Cutout = { load, eyes, brows, mouth, talk, mouthTrack, blinks, FALLBACK };
})(typeof window !== "undefined" ? window : globalThis);
