// stickman-interview/person.js: the "dressed stickman" character (needs ../character-kit/rig.js first).
//
// Measured from the reference style (1080x1920 frame, locked two-shot):
//  - head R ~ 140 px (host) / ~ 128 px (guest), centres at y ~ 700; feet at y ~ 1480
//  - in head units (R = 100): neck 100..123, shirt 123..290, trouser legs 290..530, shoes at ~ 540
//  - ink is screen-constant: head 6.7 px, arm sticks 7.5 px, clothes outlines 5 px
//  - skin beige #ebe3c4; dot eyes; thin brows; small mouth; black mitten hands; wide black shoes pointing outward
(function (root) {
  const K = root.CharacterKit;
  const INK = "#1b1b1b";

  // o: { x, y: HEAD CENTRE (px), R (px), skin, shirt, sleeves: 'short' | 'rolled', pants, overalls (colour|null),
  //      face: { shiftX, eyeDX, eyeY, rx, ry, mouthY, mouthW, brows: { y, w, px } },
  //      arms: { l: [a1, a2], r: [a1, a2] } }
  // Returns { root, body, headJ, hc, face, arms, hand(side), local(X, Y), shoulder(side) }.
  function Stickman(parent, o) {
    const R = 100, k = (o.R || 140) / R;
    const g = K.el(parent, "g", { transform: `translate(${o.x} ${o.y}) scale(${k.toFixed(4)})` });
    const shirt = o.shirt || "#8cc4e8", pants = o.overalls || o.pants || "#273246";
    const TOP = 123, BOT = o.bot || 290, LEG = o.leg || 242; // taller characters: raise bot/leg (units), e.g. farmer 310/297
    const body = K.joint(g, 0, BOT, 0); // body sways at the hip; legs stay planted
    // FINISH (cartoon-motion recipe): cloth is cel-shaded (light from the upper left), inner detail lines are a
    // darker tint of the cloth colour, only the silhouette uses the ink outline.
    const tint = (hex, f) => { const n = parseInt(hex.slice(1), 16), c = (v) => Math.round(v * (1 - f)).toString(16).padStart(2, "0");
      return "#" + c(n >> 16) + c((n >> 8) & 255) + c(n & 255); };
    const cloth = (parent, d, color, o2) => { o2 = o2 || {};
      K.shaded(parent, d, { fill: color, shade: tint(color, o2.f ?? 0.2), light: o2.light || [-0.85, -0.5], depth: o2.depth ?? 16, soft: o2.soft ?? 4 });
      return K.el(parent, "path", { d, fill: "none", stroke: INK, "stroke-width": o2.w ?? 5, "stroke-linejoin": "round" }); };
    const detail = (parent, d, color, w) => K.el(parent, "path", { d, fill: "none", stroke: tint(color, 0.32), "stroke-width": w || 2.6, "stroke-linecap": "round", "stroke-linejoin": "round" });
    // legs: two rounded trouser tubes with a hairline gap, then shoes (drawn on g so they never sway)
    for (const s of [-1, 1]) {
      // stance: each leg splays ~4 degrees out from the hip, like the reference
      const lg = K.el(g, "g", { transform: `rotate(${-s * (o.stance ?? 4)} ${s * 20} ${BOT})` });
      cloth(lg, `M${s * 2} ${BOT - 6}L${s * 38} ${BOT - 6}L${s * 37} ${BOT + LEG - 14}Q${s * 37} ${BOT + LEG} ${s * 23} ${BOT + LEG}Q${s * 6} ${BOT + LEG} ${s * 5} ${BOT + LEG - 14}Z`, pants, { depth: 10, f: 0.28 });
      detail(lg, `M${s * 21} ${BOT + 30}L${s * 21} ${BOT + LEG - 30}`, pants, 2.2);               // trouser crease
      // shoe: wide rounded black shape pointing outward
      K.el(lg, "path", { d: `M${s * 2} ${BOT + LEG - 6}C${s * 2} ${BOT + LEG - 26} ${s * 46} ${BOT + LEG - 26} ${s * 64} ${BOT + LEG - 8}C${s * 76} ${BOT + LEG + 6} ${s * 68} ${BOT + LEG + 18} ${s * 48} ${BOT + LEG + 18}L${s * 10} ${BOT + LEG + 18}C${s * 0} ${BOT + LEG + 18} ${s * 0} ${BOT + LEG + 6} ${s * 2} ${BOT + LEG - 6}Z`, fill: "#232326" });
      K.el(lg, "path", { d: `M${s * 18} ${BOT + LEG - 12}Q${s * 38} ${BOT + LEG - 18} ${s * 54} ${BOT + LEG - 8}`, fill: "none", stroke: "#ffffff", "stroke-width": 3, opacity: 0.28, "stroke-linecap": "round" }); // shoe shine
    }
    // arms first (behind the shirt edge), from the shoulder corners; sleeve shapes ride on the upper bone
    const arms = {};
    const SHX = 56, SHY = TOP + 16;
    for (const s of ["l", "r"]) {
      const sx = s === "l" ? -1 : 1;
      const a = (o.arms && o.arms[s]) || [sx * 8, sx * -4];
      // body coords: origin at the hip
      const lb = K.limb(body, sx * SHX, SHY - BOT, { L1: 100, L2: 98, w: 7.5, ink: INK, a1: a[0], a2: a[1], end: "mitten", endR: 14, endFill: INK, endSide: -sx });
      // sleeve: a short, slightly flared tube in the upper-arm frame (rotates with the arm)
      const len = o.sleeves === "rolled" ? 78 : 52;
      const sw = o.sleeves === "rolled" ? [13, 15] : [16, 21];   // long rolled sleeves follow the arm; T-shirt sleeves flare
      cloth(lb.upper, `M${-sw[0]} -12L${sw[0]} -12L${sw[1]} ${len}L${-sw[1]} ${len}Z`, shirt, { depth: 9 });
      detail(lb.upper, `M${-sx * 8} ${len * 0.35}Q0 ${len * 0.5} ${sx * 10} ${len * 0.62}`, shirt);   // fold
      if (o.sleeves === "rolled") cloth(lb.upper, `M-18 ${len - 12}L18 ${len - 12}L18 ${len + 4}L-18 ${len + 4}Z`, shirt, { depth: 6, f: 0.25 });
      arms[s] = lb;
    }
    // shirt: boxy, shoulders slightly sloped
    // shirt: rounded, sloping shoulders, body slightly narrower at the waist (reference T-shirt silhouette)
    { const y0 = TOP - BOT;
      cloth(body, `M-30 ${y0}Q0 ${y0 - 5} 30 ${y0}Q52 ${y0 + 4} 58 ${y0 + 24}L57 ${y0 + 60}L54 0L-54 0L-57 ${y0 + 60}L-58 ${y0 + 24}Q-52 ${y0 + 4} -30 ${y0}Z`, shirt, { depth: 20 }); }
    { const y0 = TOP - BOT;
      if (!o.overalls) detail(body, `M-17 ${y0 + 4}Q0 ${y0 + 22} 17 ${y0 + 4}`, shirt, 3);          // T-shirt neckline
      detail(body, `M-44 -30Q-34 -16 -36 -4M40 -40Q32 -22 38 -6`, shirt);                         // hem folds
      detail(body, `M-56 -8L56 -8`, shirt, 2); }
    if (o.overalls) {
      const ov = o.overalls, y0 = TOP - BOT;
      cloth(body, `M-38 ${y0 + 40}L38 ${y0 + 40}L48 0L-48 0Z`, ov, { depth: 14 });
      K.el(body, "path", { d: `M-32 ${y0 + 48}L32 ${y0 + 48}L41 -6M-32 ${y0 + 48}L-41 -6`, fill: "none", stroke: tint(ov, -0.35), "stroke-width": 2, "stroke-dasharray": "6 5", opacity: 0.8 }); // stitching
      for (const s of [-1, 1]) {
        cloth(body, `M${s * 28} ${y0 + 42}L${s * 40} ${y0 + 2}L${s * 50} ${y0 + 6}L${s * 39} ${y0 + 44}Z`, ov, { depth: 5, w: 4 });
        K.el(body, "circle", { cx: s * 32, cy: y0 + 47, r: 4.5, fill: "#c9a24e", stroke: INK, "stroke-width": 2.5 });
      }
      K.el(body, "path", { d: `M-20 ${y0 + 62}L20 ${y0 + 62}L18 ${y0 + 96}Q0 ${y0 + 104} -18 ${y0 + 96}Z`, fill: "none", stroke: INK, "stroke-width": 3.5, "stroke-linejoin": "round" });
      // shirt: pointed collar and a button placket showing above the bib
      K.el(body, "path", { d: `M0 ${y0 + 4}L0 ${y0 + 40}`, stroke: tint(o.shirt, 0.35), "stroke-width": 2.5 });
      for (const by of [y0 + 18, y0 + 32]) K.el(body, "circle", { cx: 0, cy: by, r: 2.6, fill: tint(o.shirt, 0.45) });
      K.el(body, "path", { d: `M-26 ${y0 - 2}L-3 ${y0 + 6}L-14 ${y0 + 24}Z M26 ${y0 - 2}L3 ${y0 + 6}L14 ${y0 + 24}Z`, fill: tint(o.shirt, -0.08), stroke: INK, "stroke-width": 3.5, "stroke-linejoin": "round" });
    }
    // arms in front of the clothes, so a hand at the chest (mic to own mouth, hand on heart) stays visible
    for (const sd of ["l", "r"]) body.appendChild(arms[sd].upper.parentNode);
    // neck + head
    K.el(body, "line", { x1: 0, y1: TOP - BOT + 4, x2: 0, y2: -BOT + 96, stroke: INK, "stroke-width": 7.5, "stroke-linecap": "round" });
    const headJ = K.joint(body, 0, -BOT + 100, 0);
    const hc = K.el(headJ, "g", { transform: "translate(0 -100)" });
    // skin with a soft shade toward the lower right (light from the upper left), like the reference
    const svg = parent.ownerSVGElement || parent, defs = svg.querySelector("defs") || K.el(svg, "defs", {});
    const gid = "skin" + Math.round(o.x) + "_" + Math.round(o.y);
    const rg = K.el(defs, "radialGradient", { id: gid, cx: "0.42", cy: "0.38", r: "0.68" });
    K.el(rg, "stop", { offset: "0.7", "stop-color": o.skin || "#ece4c6" });
    K.el(rg, "stop", { offset: "1", "stop-color": o.skinShade || "#d9cfa9" });
    const HEAD = "M-100 0A100 100 0 1 0 100 0A100 100 0 1 0 -100 0Z";
    K.shaded(hc, HEAD, { fill: o.skin || "#ece4c6", shade: o.skinShade || "#d3c79f", light: [-0.6, -0.8], depth: 22, soft: 9,
      hi: { x: -34, y: -48, rx: 26, ry: 15, o: 0.5, soft: 7 } });
    K.el(hc, "circle", { cx: 0, cy: 0, r: R, fill: "none", stroke: INK, "stroke-width": 6.7 });
    const F = Object.assign({ shiftX: 0, eyeDX: 27, eyeY: 2, rx: 6.3, ry: 8.4, mouthY: 46, mouthW: 56, brows: { y: -26, w: 26, px: 3.6 } }, o.face || {});
    const face = K.face(hc, { x: 0, y: 0, ink: INK, w: 4.2, shiftX: F.shiftX, eyeDX: F.eyeDX, eyeY: F.eyeY, eyeRX: F.rx, eyeRY: F.ry,
      browY: F.brows ? F.brows.y : undefined, browW: F.brows ? F.brows.w : 0, browW2: F.brows ? F.brows.px : 0, mouthY: F.mouthY, mouthW: F.mouthW });
    K.screenStrokes(g);
    const hand = (side) => arms[side].endEl.parentNode;
    // screen point -> body (hip-joint) coordinates, for K.reach
    const local = (X, Y) => [(X - o.x) / k, (Y - o.y) / k - BOT];
    return { root: g, body, headJ, hc, face, arms, hand, local, shoulder: (side) => [side === "l" ? -SHX : SHX, SHY - BOT], F };
  }

  // Handheld microphone in the hand frame: black grip, dark grey ball pointing along the forearm.
  function microphone(hand, angle) {
    const m = K.el(hand, "g", { transform: `translate(0 14) rotate(${angle || 0})` });
    K.el(m, "path", { d: "M-7 0L7 0L9 46L-9 46Z", fill: "#2b2b2f", stroke: INK, "stroke-width": 3 });
    K.el(m, "rect", { x: -11, y: 40, width: 22, height: 12, rx: 3, fill: "#5d5d63", stroke: INK, "stroke-width": 3 });
    K.el(m, "circle", { cx: 0, cy: 66, r: 17, fill: "#3d3d42", stroke: INK, "stroke-width": 3 });
    K.el(m, "path", { d: "M-10 58Q0 52 10 58", fill: "none", stroke: "#77777d", "stroke-width": 2.5 });
    m.querySelectorAll("[stroke]").forEach((e) => e.setAttribute("vector-effect", "non-scaling-stroke"));
    return m;
  }
  // "Deal with it" pixel sunglasses sized to the face; animate the returned group's y.
  function pixelShades(hc, cx) {
    const g = K.el(hc, "g", {});
    const px = 8, rows = ["11111111111111111111", "01122211111111222110", "01112221111111122210", "00111111000011111100", "00011110000001111000"];
    const x0 = (cx || 0) - (rows[0].length * px) / 2;
    rows.forEach((r, y) => [...r].forEach((c, x) => { if (c !== "0") K.el(g, "rect", { x: x0 + x * px, y: -16 + y * px, width: px + 0.6, height: px + 0.6, fill: c === "2" ? "#ffffff" : "#000000" }); }));
    return g;
  }
  root.Stickman = Stickman;
  root.StickmanProps = { microphone, pixelShades };
})(typeof window !== "undefined" ? window : globalThis);
