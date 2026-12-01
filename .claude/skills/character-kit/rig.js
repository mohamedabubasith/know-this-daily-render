// character-kit/rig.js: build and animate code-drawn cartoon characters in inline SVG with GSAP.
// Used by the three character skills (see ../README.md). Plain script: defines window.CharacterKit (K).
//
// Rules this kit enforces (read CHARACTERS.md for why):
//  - Joints never come apart: every limb is a chain of nested groups, each rotating about its own (0,0) joint,
//    animated through the transform ATTRIBUTE ("rotate(a)"), never GSAP's svgOrigin, so nesting and camera moves
//    cannot shift a pivot.
//  - Clean edges: strokes are round-capped and round-joined, outlines sit on top of fills, one ink width per scale.
//  - Deterministic: everything is a function of timeline time (no Math.random, timers or endless repeats), so any
//    renderer that seeks the timeline (HyperFrames, Playwright) gets the same frame every time.
(function (root) {
  const NS = "http://www.w3.org/2000/svg";

  function el(parent, tag, attrs) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  // Seeded random: use instead of Math.random.
  function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

  const f = (n) => (Math.round(n * 100) / 100).toString();
  const ellipseD = (cx, cy, rx, ry) =>
    `M${f(cx - rx)} ${f(cy)}A${f(rx)} ${f(ry)} 0 1 0 ${f(cx + rx)} ${f(cy)}A${f(rx)} ${f(ry)} 0 1 0 ${f(cx - rx)} ${f(cy)}Z`;

  // ---------------------------------------------------------------- joints
  // A joint is <g transform="translate(x y)"><g transform="rotate(a)">children</g></g>. Returns the inner group.
  // Angles are degrees, clockwise on screen (SVG y points down). 0 = the bone hangs straight down.
  function joint(parent, x, y, angle) {
    const outer = el(parent, "g", { transform: `translate(${f(x)} ${f(y)})` });
    const inner = el(outer, "g", { transform: `rotate(${f(angle || 0)})` });
    inner._a = angle || 0;
    return inner;
  }
  function setTurn(j, deg) { j._a = deg; j.setAttribute("transform", `rotate(${f(deg)})`); }
  // Rotate a joint on the timeline. Use ONLY this (or setTurn before the timeline) on joint groups.
  function turn(tl, j, deg, dur, at, ease) {
    j._a = deg;
    if (!dur) tl.set(j, { attr: { transform: `rotate(${f(deg)})` } }, at);
    else tl.to(j, { attr: { transform: `rotate(${f(deg)})` }, duration: dur, ease: ease || "power2.inOut" }, at);
  }

  // ---------------------------------------------------------------- limbs
  // Two-bone limb (arm or leg) hanging from (x, y) in `parent`.
  // o: { L1, L2, w (ink width), ink, a1, a2 (start angles), cover: {color, w, len} (sleeve / trouser leg drawn
  //      over the upper bone, len 0..1 of L1, or 'full' to also cover the lower bone),
  //      end: 'blob' | 'mitten' | 'shoe' | 'foot' | null, endR, endFill, endSide (+1 points the shoe/mitten right) }
  // Returns { upper, lower, endEl } where upper/lower are joint groups for turn()/pose().
  function limb(parent, x, y, o) {
    const w = o.w, ink = o.ink || "#111";
    const line = (g, L, color, width) =>
      el(g, "line", { x1: 0, y1: 0, x2: 0, y2: f(L), stroke: color, "stroke-width": f(width), "stroke-linecap": "round" });
    const upper = joint(parent, x, y, o.a1 || 0);
    const c = o.cover;
    // a covered bone: ink outline line underneath, coloured line on top, so the cloth gets a clean ink edge
    if (c) { line(upper, o.L1 * (c.len === "full" ? 1 : c.len || 1), ink, c.w + w * 0.9).setAttribute("data-scale-stroke", "1"); }
    else line(upper, o.L1, ink, w);
    if (c) line(upper, o.L1 * (c.len === "full" ? 1 : c.len || 1), c.color, c.w).setAttribute("data-scale-stroke", "1");
    if (c && c.len !== "full" && (c.len || 1) < 1) line(upper, o.L1, ink, w); // bare forearm-side of the upper bone
    const lower = joint(upper, 0, o.L1, o.a2 || 0);
    if (c && c.len === "full") { line(lower, o.L2, ink, c.w + w * 0.9).setAttribute("data-scale-stroke", "1"); line(lower, o.L2, c.color, c.w).setAttribute("data-scale-stroke", "1"); }
    else line(lower, o.L2, ink, w);
    // two round-capped bones meeting at one point already make a seamless round joint; a covered limb needs a
    // disc in the cloth colour so the sleeve/trouser bend has no notch
    if (c && c.len === "full") el(upper, "circle", { cx: 0, cy: f(o.L1), r: f(c.w / 2), fill: c.color, "data-scale-stroke": "1" });
    let endEl = null;
    const r = o.endR || w * 1.1, side = o.endSide || 1, fill = o.endFill || ink;
    const endG = el(lower, "g", { transform: `translate(0 ${f(o.L2)})` });
    if (o.end === "blob") endEl = el(endG, "circle", { cx: 0, cy: f(r * 0.3), r: f(r), fill });
    if (o.end === "mitten") {
      endEl = el(endG, "g", {});
      el(endEl, "ellipse", { cx: 0, cy: f(r * 0.9), rx: f(r * 0.85), ry: f(r * 1.15), fill, stroke: ink, "stroke-width": f(w * 0.5) });
      el(endEl, "ellipse", { cx: f(side * r * 0.8), cy: f(r * 0.45), rx: f(r * 0.38), ry: f(r * 0.55), fill, stroke: ink, "stroke-width": f(w * 0.5) });
    }
    if (o.end === "shoe")
      endEl = el(endG, "path", { d: `M${f(-r * 0.9)} ${f(r * 0.2)}Q${f(-r * 0.9)} ${f(-r * 0.6)} 0 ${f(-r * 0.6)}L${f(side * r * 1.2)} ${f(-r * 0.4)}Q${f(side * r * 2.4)} ${f(-r * 0.2)} ${f(side * r * 2.2)} ${f(r * 0.5)}L${f(-r * 0.9)} ${f(r * 0.5)}Z`.replace(/--/g, ""), fill, stroke: ink, "stroke-width": f(w * 0.4), "stroke-linejoin": "round" });
    if (o.end === "foot")
      endEl = el(endG, "line", { x1: 0, y1: 0, x2: f(side * r * 2), y2: 0, stroke: ink, "stroke-width": f(w), "stroke-linecap": "round" });
    return { upper, lower, endEl };
  }
  // Pose a limb: both angles at once.
  function pose(tl, lb, a1, a2, dur, at, ease) { turn(tl, lb.upper, a1, dur, at, ease); turn(tl, lb.lower, a2, dur, at, ease); }

  // Two-bone IK: angles that put the wrist/ankle of a limb at (tx, ty), all in the limb's parent coordinates.
  // bend +1 / -1 picks which way the elbow/knee points. Returns [a1, a2] for pose()/setTurn().
  function reach(sx, sy, L1, L2, tx, ty, bend) {
    const dx = tx - sx, dy = ty - sy;
    const d = Math.min(L1 + L2 - 0.01, Math.max(Math.abs(L1 - L2) + 0.01, Math.hypot(dx, dy)));
    const base = Math.atan2(dy, dx);
    const k = Math.acos((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d));
    const s = base - (bend || 1) * k;
    const ex = sx + L1 * Math.cos(s), ey = sy + L1 * Math.sin(s);
    const e2 = Math.atan2(ty - ey, tx - ex);
    const D = 180 / Math.PI;
    // bones are drawn along +y, so a bone pointing along angle t (from +x) needs rotate(t - 90)
    return [s * D - 90, (e2 - s) * D];
  }

  // ---------------------------------------------------------------- faces
  // Face features, drawn as ONE <path> each, switched by rewriting `d`/`fill` (replacement animation, like
  // drawn cartoons). No hidden duplicates, so no state to track and no flicker.
  // o: { x, y (face centre in parent), ink, w (ink width), eyeDX, eyeY, eyeRX, eyeRY, lashes (bool),
  //      mouthY, mouthW, browY, browW, browW2 (thickness), look (-1..1 pupils/feature shift), cheek }
  const MOUTH = (w) => {
    const a = w / 2;
    return {
      rest: { d: `M${f(-a * 0.55)} 0Q0 ${f(a * 0.12)} ${f(a * 0.55)} 0`, fill: "none" },
      closed: { d: `M${f(-a * 0.5)} 0L${f(a * 0.5)} 0`, fill: "none" },
      smile: { d: `M${f(-a * 0.75)} ${f(-a * 0.1)}Q0 ${f(a * 0.55)} ${f(a * 0.75)} ${f(-a * 0.1)}`, fill: "none" },
      grin: { d: `M${f(-a * 0.75)} ${f(-a * 0.15)}Q0 ${f(a * 0.05)} ${f(a * 0.75)} ${f(-a * 0.15)}Q0 ${f(a * 0.75)} ${f(-a * 0.75)} ${f(-a * 0.15)}Z`, fill: "#fff" },
      frown: { d: `M${f(-a * 0.6)} ${f(a * 0.2)}Q0 ${f(-a * 0.3)} ${f(a * 0.6)} ${f(a * 0.2)}`, fill: "none" },
      flat: { d: `M${f(-a * 0.45)} 0L${f(a * 0.45)} ${f(-a * 0.05)}`, fill: "none" },
      open: { d: ellipseD(0, a * 0.12, a * 0.38, a * 0.3), fill: "#3a1414" },
      wide: { d: ellipseD(0, a * 0.2, a * 0.55, a * 0.45), fill: "#3a1414" },
      O: { d: ellipseD(0, a * 0.08, a * 0.2, a * 0.26), fill: "#3a1414" },
      // teeth: rounded bar with the line between the rows as a stroked sub-path
      E: { d: `M${f(-a * 0.6)} ${f(-a * 0.12)}Q0 ${f(-a * 0.24)} ${f(a * 0.6)} ${f(-a * 0.12)}Q${f(a * 0.66)} ${f(a * 0.3)} 0 ${f(a * 0.34)}Q${f(-a * 0.66)} ${f(a * 0.3)} ${f(-a * 0.6)} ${f(-a * 0.12)}ZM${f(-a * 0.56)} ${f(a * 0.1)}L${f(a * 0.56)} ${f(a * 0.1)}`, fill: "#fff" },
    };
  };
  function face(parent, o) {
    const ink = o.ink || "#111", w = o.w || 6;
    const g = el(parent, "g", { transform: `translate(${f(o.x)} ${f(o.y)})` });
    const look = el(g, "g", { transform: `translate(${f(o.shiftX !== undefined ? o.shiftX : (o.look || 0) * (o.eyeDX || 30) * 0.6)} 0)` });
    const fc = { root: g, lookG: look, ink, w, o, mouths: MOUTH(o.mouthW || 50), eyes: [], brows: [] };
    const ex = o.eyeDX || 30, ey = o.eyeY || 0, rx = o.eyeRX || 9, ry = o.eyeRY || 12;
    for (const s of [-1, 1]) {
      const eye = el(look, "path", { stroke: ink, "stroke-width": f(w * 0.55), "stroke-linecap": "round", "stroke-linejoin": "round" });
      eye._c = [s * ex, ey];
      fc.eyes.push(eye);
      if (o.browY !== undefined) {
        const bj = joint(look, s * ex, o.browY, 0);
        const bw = o.browW || rx * 2.6;
        el(bj, "path", { d: `M${f(-bw / 2)} 0Q0 ${f(-bw * 0.12)} ${f(bw / 2)} 0`, fill: "none", stroke: ink, "stroke-width": f(o.browW2 || w * 0.8), "stroke-linecap": "round" });
        bj._s = s;
        fc.brows.push(bj);
      }
    }
    // lips: a soft grey band drawn under the mouth ink, same shape, rewritten with it
    if (o.lips) fc.lip = el(look, "path", { transform: `translate(0 ${f(o.mouthY || 40)})`, fill: "none", stroke: o.lips, "stroke-width": f(o.lipW || w * 2.4), "stroke-linecap": "round", "stroke-linejoin": "round" });
    fc.mouth = el(look, "path", { transform: `translate(0 ${f(o.mouthY || 40)})`, stroke: ink, "stroke-width": f(w * 0.75), "stroke-linecap": "round", "stroke-linejoin": "round" });
    setEyes(fc, "open"); setMouth(fc, "rest");
    return fc;
  }
  function eyeD(fc, eye, state) {
    const o = fc.o, rx = o.eyeRX || 9, ry = o.eyeRY || 12, [cx, cy] = eye._c, s = Math.sign(cx);
    const lash = o.lashes ? `M${f(cx + s * rx * 0.35)} ${f(cy - ry * 0.92)}l${f(s * rx * 0.35)} ${f(-ry * 0.45)}M${f(cx + s * rx * 0.78)} ${f(cy - ry * 0.68)}l${f(s * rx * 0.55)} ${f(-ry * 0.38)}M${f(cx + s * rx * 0.98)} ${f(cy - ry * 0.3)}l${f(s * rx * 0.62)} ${f(-ry * 0.2)}` : "";
    if (state === "closed") return { d: `M${f(cx - rx * 1.2)} ${f(cy)}Q${f(cx)} ${f(cy + ry * 0.8)} ${f(cx + rx * 1.2)} ${f(cy)}` + lash, fill: "none" };
    if (state === "half") return { d: `M${f(cx - rx)} ${f(cy)}A${f(rx)} ${f(ry * 0.55)} 0 0 0 ${f(cx + rx)} ${f(cy)}Z` + lash, fill: fc.ink };
    if (state === "happy") return { d: `M${f(cx - rx * 1.2)} ${f(cy + ry * 0.3)}Q${f(cx)} ${f(cy - ry * 0.9)} ${f(cx + rx * 1.2)} ${f(cy + ry * 0.3)}` + lash, fill: "none" };
    if (state === "wide") return { d: ellipseD(cx, cy, rx * 1.25, ry * 1.25) + lash, fill: fc.ink };
    return { d: ellipseD(cx, cy, rx, ry) + lash, fill: fc.ink };
  }
  function setEyes(fc, state) { for (const e of fc.eyes) { const v = eyeD(fc, e, state); e.setAttribute("d", v.d); e.setAttribute("fill", v.fill); } }
  function eyes(tl, fc, state, at) { for (const e of fc.eyes) tl.set(e, { attr: eyeD(fc, e, state) }, at); }
  function setMouth(fc, shape) { const v = fc.mouths[shape]; fc.mouth.setAttribute("d", v.d); fc.mouth.setAttribute("fill", v.fill); if (fc.lip) fc.lip.setAttribute("d", v.d); }
  function mouth(tl, fc, shape, at) { tl.set(fc.mouth, { attr: fc.mouths[shape] }, at); if (fc.lip) tl.set(fc.lip, { attr: { d: fc.mouths[shape].d } }, at); }

  // Brows: moods as [dy, inner-tilt degrees]. Positive tilt lowers the inner end (angry).
  const BROW = { neutral: [0, 0], up: [-10, 0], angry: [4, 18], sad: [-4, -16], worried: [-8, -12], skeptic: [[-12, -4], [4, 14]] };
  function brows(tl, fc, mood, dur, at) {
    const m = BROW[mood] || BROW.neutral;
    fc.brows.forEach((bj, i) => {
      const v = Array.isArray(m[0]) ? m[i] : m;
      const s = bj._s, a = -s * v[1];
      const x = s * (fc.o.eyeDX || 30), y = fc.o.browY + v[0];
      const tr = { attr: { transform: `rotate(${f(a)})` } };
      const outer = bj.parentNode;
      if (!dur) { tl.set(bj, tr, at); tl.set(outer, { attr: { transform: `translate(${f(x)} ${f(y)})` } }, at); }
      else { tl.to(bj, Object.assign({ duration: dur, ease: "power2.out" }, tr), at); tl.to(outer, { attr: { transform: `translate(${f(x)} ${f(y)})` }, duration: dur, ease: "power2.out" }, at); }
    });
  }
  // Shift eyes, brows and mouth together toward where the character looks (-1 left .. 1 right).
  function look(tl, fc, dir, dur, at) {
    tl.to(fc.lookG, { attr: { transform: `translate(${f(dir * (fc.o.eyeDX || 30) * 0.6)} 0)` }, duration: dur || 0.25, ease: "power2.inOut" }, at);
  }

  // Blinks every 2.5-4.5 s between t0 and t1 (3 frames closed at 30 fps), deterministic from `seed`.
  // `skip`: [[a,b],...] spans where the eyes are acting (no blink there).
  function blinks(tl, fc, t0, t1, seed, skip) {
    const r = rng(seed || 7);
    for (let t = t0 + 0.6 + r() * 1.5; t < t1 - 0.3; t += 2.5 + r() * 2) {
      if ((skip || []).some(([a, b]) => t > a - 0.2 && t < b + 0.2)) continue;
      eyes(tl, fc, "closed", t); eyes(tl, fc, "open", t + 0.1);
    }
  }

  // Lip-sync from word timings. words: [{ w: "hello", s: 1.2, e: 1.6 }, ...] (seconds on this timeline).
  // Letters become mouth shapes (vowels open, o/u/w round, e/i teeth, m/b/p closed), at most 12 changes a
  // second, mouth back to rest in pauses longer than 0.15 s. `restShape` is the face's mood while silent.
  function talk(tl, fc, words, restShape) {
    const rest = restShape || "rest";
    const shapeOf = (c) => ("mbp".includes(c) ? "closed" : "ouw".includes(c) ? "O" : "eiy".includes(c) ? "E" : "a".includes(c) ? "open" : "fv".includes(c) ? "E" : "lrntdszkgch".includes(c) ? null : null);
    words.forEach((wd, i) => {
      const letters = String(wd.w).toLowerCase().replace(/[^a-z]/g, "");
      let seq = [];
      for (const c of letters) { const s = shapeOf(c); if (s && s !== seq[seq.length - 1]) seq.push(s); }
      if (!seq.length) seq = ["open"];
      const dur = Math.max(0.08, wd.e - wd.s);
      const n = Math.max(1, Math.min(seq.length, Math.floor(dur * 12)));
      // keep vowels first when we must drop shapes
      if (seq.length > n) seq = seq.filter((s, k) => s !== "closed" || k === 0).slice(0, n);
      seq.forEach((s, k) => mouth(tl, fc, s, wd.s + (k * dur) / seq.length));
      const next = words[i + 1];
      if (!next || next.s - wd.e > 0.15) mouth(tl, fc, rest, wd.e);
    });
  }

  // Finite yoyo loop for idle motion (breathing, bobbing). Never use repeat: -1.
  function amb(tl, target, vars, half, at, total) {
    tl.to(target, Object.assign({ duration: half, ease: "sine.inOut", repeat: Math.max(1, Math.round(total / half) - 1), yoyo: true }, vars), at);
  }
  // Idle sway on a joint (head, body): rotate between -deg and +deg around its current angle.
  function sway(tl, j, deg, half, at, total) {
    const a = j._a || 0;
    tl.set(j, { attr: { transform: `rotate(${f(a - deg)})` } }, at);
    amb(tl, j, { attr: { transform: `rotate(${f(a + deg)})` } }, half, at, total);
  }

  // ---------------------------------------------------------------- hand-drawn look (style: boiling doodle)
  // Adds <defs> with: #boil (wobbly line filter; its feTurbulence seed is stepped by boil()), #texGrass and
  // #texPaper (fill textures that keep the shape's alpha). Returns { boilTurb }.
  function doodleDefs(svg, o) {
    o = o || {};
    const defs = el(svg, "defs", {});
    const fb = el(defs, "filter", { id: o.boilId || "boil", x: "-5%", y: "-5%", width: "110%", height: "110%" });
    const turb = el(fb, "feTurbulence", { type: "fractalNoise", baseFrequency: o.boilFreq || "0.022", numOctaves: 2, seed: 1, result: "n" });
    el(fb, "feDisplacementMap", { in: "SourceGraphic", in2: "n", scale: o.boilAmp || 7, xChannelSelector: "R", yChannelSelector: "G", result: "b" });
    // marker roughness: a fine, static jitter on top of the slow boil, so edges look inked, not vector-clean
    el(fb, "feTurbulence", { type: "fractalNoise", baseFrequency: o.roughFreq || "0.35", numOctaves: 1, seed: 9, result: "r" });
    el(fb, "feDisplacementMap", { in: "b", in2: "r", scale: o.roughAmp || 3, xChannelSelector: "R", yChannelSelector: "G" });
    // streaky grass/paper fibre texture multiplied into the fill, clipped to the fill's own shape
    const tex = (id, freq, oct, k) => {
      const ft = el(defs, "filter", { id, x: "0", y: "0", width: "100%", height: "100%" });
      el(ft, "feTurbulence", { type: "fractalNoise", baseFrequency: freq, numOctaves: oct, seed: 3, result: "t" });
      el(ft, "feColorMatrix", { in: "t", type: "matrix", values: `0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 ${k} ${-k * 0.45}`, result: "a" });
      el(ft, "feComposite", { in: "a", in2: "SourceGraphic", operator: "in", result: "shade" });
      el(ft, "feFlood", { "flood-color": "#000", result: "black" });
      el(ft, "feComposite", { in: "black", in2: "shade", operator: "in", result: "dark" });
      el(ft, "feMerge", {}).append(el(null, "feMergeNode", { in: "SourceGraphic" }), el(null, "feMergeNode", { in: "dark" }));
    };
    tex("texGrass", "0.9 0.035", 2, 1.4);
    tex("texPaper", "0.55", 3, 0.9);
    // straw fibres: short light and dark strokes, mostly near-vertical, tiled. Use as an OVERLAY fill
    // (fill="url(#straw)") on top of a flat colour, for the ground and inside characters.
    const straw = (id, n, seed, light, dark) => {
      const pt = el(defs, "pattern", { id, width: 420, height: 420, patternUnits: "userSpaceOnUse" });
      const r = rng(seed);
      for (let i = 0; i < n; i++) {
        const x = r() * 420, y = r() * 420, L = 10 + r() * 34, a = ((r() - 0.5) * 70 + (r() < 0.25 ? 90 : 0)) * Math.PI / 180;
        const dx = Math.sin(a) * L, dy = Math.cos(a) * L, isL = r() < 0.62;
        for (const [ox, oy] of [[0, 0], [-420, 0], [0, -420], [420, 0], [0, 420]])
          el(pt, "line", { x1: (x + ox).toFixed(1), y1: (y + oy).toFixed(1), x2: (x + ox + dx).toFixed(1), y2: (y + oy + dy).toFixed(1),
            stroke: isL ? light : dark, "stroke-width": (0.9 + r() * 1.6).toFixed(1), "stroke-linecap": "round", opacity: (0.25 + r() * 0.45).toFixed(2) });
      }
    };
    straw("straw", o.strawCount || 260, 5, o.strawLight || "#d8dcae", o.strawDark || "#3f4a2a");
    straw("strawFine", 200, 11, "#e6dfc4", "#4a4436");
    return { boilTurb: turb };
  }
  // Step the line wobble on twos: a new drawing every 1/fps s, cycling through `cycle` drawings like hand-drawn
  // "boiling" line art. Call once for the whole scene length D.
  function boil(tl, turb, D, fps, cycle) {
    fps = fps || 12; cycle = cycle || 3;
    for (let k = 1, t = 1 / fps; t < D; k++, t += 1 / fps) tl.set(turb, { attr: { seed: 1 + (k % cycle) } }, t);
  }
  // Hold poses on twos: wrap a tween so it moves in steps of 1/fps (limited animation feel).
  const stepsEase = (dur, fps) => `steps(${Math.max(1, Math.round(dur * (fps || 12)))})`;

  // ---------------------------------------------------------------- captions
  // One HTML span per word inside `box`, each visible from its start until the next word starts.
  // o: { upper (bool), pop (bool: small scale pop on each word), cls (class for spans) }
  function wordCaptions(tl, box, words, o) {
    o = o || {};
    words.forEach((wd, i) => {
      const sp = document.createElement("span");
      sp.className = o.cls || "cap-word";
      sp.textContent = o.upper ? String(wd.w).toUpperCase() : wd.w;
      sp.style.opacity = "0";
      box.appendChild(sp);
      const end = words[i + 1] ? words[i + 1].s : wd.e + 0.4;
      tl.set(sp, { opacity: 1 }, wd.s);
      if (o.pop) tl.fromTo(sp, { scale: 0.82 }, { scale: 1, duration: 0.12, ease: "back.out(3)" }, wd.s);
      tl.set(sp, { opacity: 0 }, end);
    });
  }

  // Keep every ink line the same width ON SCREEN whatever the character's scale (how drawn cartoons look: a
  // close-up and a wide shot use the same pen). Elements marked data-scale-stroke (cloth, straps) keep scaling.
  function screenStrokes(rootEl) {
    rootEl.querySelectorAll("[stroke]").forEach((e) => { if (!e.hasAttribute("data-scale-stroke")) e.setAttribute("vector-effect", "non-scaling-stroke"); });
  }

  // ---------------------------------------------------------------- finish (from the cartoon-motion "finish recipe"
  // and character-body-animation rules): brush lines and cel shading, so shapes stop looking computed.
  let _fid = 0;
  function defsOf(node) { const svg = node.ownerSVGElement || node; return svg.querySelector("defs") || el(svg, "defs", {}); }
  function blurFilter(node, std) {
    const id = "kblur" + String(std).replace(".", "_"), defs = defsOf(node);
    if (!defs.querySelector("#" + id)) { const fl = el(defs, "filter", { id, x: "-30%", y: "-30%", width: "160%", height: "160%" }); el(fl, "feGaussianBlur", { stdDeviation: std }); }
    return `url(#${id})`;
  }
  // Brush line: the path drawn as a filled ribbon whose width swells in the middle and tapers at the ends (open
  // paths), or breathes gently around a closed path, like an ink pen. o: { w (width in this group's units),
  // taper (0..1, end width as a fraction of w; 0.35), ink, vary (closed paths: +-fraction; 0.18), seed }.
  function brush(parent, d, o) {
    o = o || {};
    const w = o.w || 8, ink = o.ink || "#141414", taper = o.taper ?? 0.35, vary = o.vary ?? 0.18;
    const tmp = el(parent, "path", { d, fill: "none" });
    const L = tmp.getTotalLength(), closed = /z\s*$/i.test(d.trim());
    const n = Math.max(12, Math.ceil(L / 3)), pts = [];
    for (let i = 0; i <= n; i++) { const q = tmp.getPointAtLength((L * i) / n); pts.push([q.x, q.y]); }
    tmp.remove();
    const ph = (o.seed || 1) * 1.7;
    const width = (u) => closed ? w * (1 + vary * (0.6 * Math.sin(2 * Math.PI * u * 2 + ph) + 0.4 * Math.sin(2 * Math.PI * u * 3 + ph * 2)))
      : w * (taper + (1 - taper) * Math.pow(Math.sin(Math.PI * u), 0.6));
    const left = [], right = [];
    for (let i = 0; i <= n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1]; const m = Math.hypot(tx, ty) || 1; tx /= m; ty /= m;
      const hw = width(i / n) / 2;
      left.push([pts[i][0] - ty * hw, pts[i][1] + tx * hw]); right.push([pts[i][0] + ty * hw, pts[i][1] - tx * hw]);
    }
    const P = (q) => q[0].toFixed(1) + " " + q[1].toFixed(1);
    let out;
    if (closed) out = "M" + left.map(P).join("L") + "Z M" + right.reverse().map(P).join("L") + "Z";
    else {
      const r0 = width(0) / 2, r1 = width(1) / 2;
      out = "M" + left.map(P).join("L") + `A${r1.toFixed(1)} ${r1.toFixed(1)} 0 0 1 ` + P(right[n]) + "L" + right.slice().reverse().map(P).join("L") + `A${r0.toFixed(1)} ${r0.toFixed(1)} 0 0 1 ` + P(left[0]) + "Z";
    }
    return el(parent, "path", { d: out, fill: ink, "fill-rule": "evenodd" });
  }
  // Cel-shaded fill of a closed path: base colour, a soft shadow crescent on the side away from the light, an
  // optional highlight and grain. o: { fill, shade, light: [lx, ly] (direction TO the light, default upper left),
  // depth (shadow width in units), soft (blur), hi: { x, y, rx, ry, o } highlight, grain (0..1) }. Returns the group.
  function shaded(parent, d, o) {
    o = o || {};
    const id = "kclip" + (_fid++), defs = defsOf(parent);
    el(el(defs, "clipPath", { id }), "path", { d });
    const g = el(parent, "g", { "clip-path": `url(#${id})` });
    const [lx, ly] = o.light || [-0.7, -0.7], dep = o.depth ?? 14, soft = o.soft ?? 3;
    el(g, "path", { d, fill: o.shade || "#cfcfcf" });
    el(g, "path", { d, fill: o.fill || "#ffffff", transform: `translate(${(lx * dep).toFixed(1)} ${(ly * dep).toFixed(1)})`, filter: blurFilter(parent, soft) });
    if (o.hi) el(g, "ellipse", { cx: o.hi.x, cy: o.hi.y, rx: o.hi.rx, ry: o.hi.ry, fill: "#ffffff", opacity: o.hi.o ?? 0.55, filter: blurFilter(parent, o.hi.soft ?? 4) });
    if (o.grain) {
      const fid = "kgrain", defsG = defsOf(parent);
      if (!defsG.querySelector("#" + fid)) {
        const fl = el(defsG, "filter", { id: fid, x: 0, y: 0, width: "100%", height: "100%" });
        el(fl, "feTurbulence", { type: "fractalNoise", baseFrequency: "0.9", numOctaves: 2, seed: 4, result: "t" });
        el(fl, "feColorMatrix", { in: "t", type: "matrix", values: "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.9 -0.3" });
      }
      el(g, "rect", { x: -2000, y: -2000, width: 4000, height: 4000, filter: `url(#${fid})`, opacity: o.grain });
    }
    return g;
  }

  root.CharacterKit = { el, rng, ellipseD, joint, setTurn, turn, limb, pose, reach, face, setEyes, eyes, setMouth, mouth,
    brows, look, blinks, talk, amb, sway, doodleDefs, boil, stepsEase, wordCaptions, screenStrokes, brush, shaded };
})(typeof window !== "undefined" ? window : globalThis);
