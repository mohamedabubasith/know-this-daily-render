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
    // legs: two rounded trouser tubes with a hairline gap, then shoes (drawn on g so they never sway)
    for (const s of [-1, 1]) {
      // stance: each leg splays ~4 degrees out from the hip, like the reference
      const lg = K.el(g, "g", { transform: `rotate(${-s * (o.stance ?? 4)} ${s * 20} ${BOT})` });
      K.el(lg, "path", { d: `M${s * 2} ${BOT - 6}L${s * 38} ${BOT - 6}L${s * 37} ${BOT + LEG - 14}Q${s * 37} ${BOT + LEG} ${s * 23} ${BOT + LEG}Q${s * 6} ${BOT + LEG} ${s * 5} ${BOT + LEG - 14}Z`, fill: pants, stroke: INK, "stroke-width": 5, "stroke-linejoin": "round" });
      // shoe: wide rounded black shape pointing outward
      K.el(lg, "path", { d: `M${s * 2} ${BOT + LEG - 6}C${s * 2} ${BOT + LEG - 26} ${s * 46} ${BOT + LEG - 26} ${s * 64} ${BOT + LEG - 8}C${s * 76} ${BOT + LEG + 6} ${s * 68} ${BOT + LEG + 18} ${s * 48} ${BOT + LEG + 18}L${s * 10} ${BOT + LEG + 18}C${s * 0} ${BOT + LEG + 18} ${s * 0} ${BOT + LEG + 6} ${s * 2} ${BOT + LEG - 6}Z`, fill: "#232326" });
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
      K.el(lb.upper, "path", { d: `M-16 -12L16 -12L${21} ${len}L${-21} ${len}Z`, fill: shirt, stroke: INK, "stroke-width": 5, "stroke-linejoin": "round" });
      if (o.sleeves === "rolled") K.el(lb.upper, "rect", { x: -23, y: len - 12, width: 46, height: 16, rx: 5, fill: shirt, stroke: INK, "stroke-width": 5 });
      arms[s] = lb;
    }
    // shirt: boxy, shoulders slightly sloped
    K.el(body, "path", { d: `M-58 ${TOP - BOT + 8}Q0 ${TOP - BOT - 4} 58 ${TOP - BOT + 8}L60 0L-60 0Z`, fill: shirt, stroke: INK, "stroke-width": 5, "stroke-linejoin": "round" });
    if (o.overalls) {
      const ov = o.overalls, y0 = TOP - BOT;
      K.el(body, "path", { d: `M-40 ${y0 + 70}L40 ${y0 + 70}L46 0L-46 0Z`, fill: ov, stroke: INK, "stroke-width": 5, "stroke-linejoin": "round" });
      for (const s of [-1, 1]) {
        K.el(body, "path", { d: `M${s * 30} ${y0 + 72}L${s * 44} ${y0 + 4}L${s * 54} ${y0 + 8}L${s * 42} ${y0 + 74}Z`, fill: ov, stroke: INK, "stroke-width": 4, "stroke-linejoin": "round" });
        K.el(body, "circle", { cx: s * 34, cy: y0 + 78, r: 4.5, fill: "#c9a24e", stroke: INK, "stroke-width": 2.5 });
      }
      K.el(body, "path", { d: `M-20 ${y0 + 92}L20 ${y0 + 92}L18 ${y0 + 124}Q0 ${y0 + 132} -18 ${y0 + 124}Z`, fill: "none", stroke: INK, "stroke-width": 3.5, "stroke-linejoin": "round" });
      // shirt collar points
      K.el(body, "path", { d: `M-22 ${y0 + 4}L-4 ${y0 + 26}L-2 ${y0 + 6}M22 ${y0 + 4}L4 ${y0 + 26}L2 ${y0 + 6}`, fill: o.shirt, stroke: INK, "stroke-width": 3.5, "stroke-linejoin": "round" });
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
    K.el(hc, "circle", { cx: 0, cy: 0, r: R, fill: `url(#${gid})`, stroke: INK, "stroke-width": 6.7 });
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
