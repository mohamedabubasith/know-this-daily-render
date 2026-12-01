// stickman-interview/person.js: the "dressed stickman" character (needs ../character-kit/rig.js first).
// Big beige round head, dot eyes, clothes worn over a stick skeleton, black mitten hands, black shoes.
// Units: head radius R = 100; o.scale sizes the whole figure. Ink 9 on limbs, 7 on the head and clothes.
(function (root) {
  const K = root.CharacterKit;

  // o: { x, ground (y of the soles on screen), scale, skin, shirt, pants, overalls (colour or null), look (-1..1),
  //      arms: {l:[a1,a2], r:[a1,a2]}, ink }
  // Returns { root, body, headJ, face, arms: {l, r}, legs: {l, r}, hand(side) -> group at the mitten,
  //           local(X, Y) -> [x, y] in body coordinates (for CharacterKit.reach) }.
  function Stickman(parent, o) {
    const ink = o.ink || "#161616", W = 9, s = o.scale || 1;
    const LEG = [150, 150], HIP = -(LEG[0] + LEG[1]) - 18;
    const g = K.el(parent, "g", { transform: `translate(${o.x} ${o.ground}) scale(${s})` });
    const body = K.joint(g, 0, HIP, 0);
    const shirt = o.shirt || "#7fb6dc", pants = o.overalls || o.pants || "#28303d";
    // legs: full-length trouser cover (ink edge under colour), shoes pointing outward
    const legs = {};
    for (const [side, x] of [["l", -28], ["r", 28]])
      legs[side] = K.limb(g, x, HIP, { L1: LEG[0], L2: LEG[1], w: W, ink, a1: 0, a2: 0, cover: { color: pants, w: 44, len: "full" }, end: "shoe", endR: 22, endFill: ink, endSide: side === "l" ? -1 : 1 });
    // torso: shirt as a trapezoid with an ink edge; overalls bib + straps on top when given
    const TOP = -250;
    K.el(body, "path", { d: `M-72 ${TOP + 8}Q0 ${TOP - 6} 72 ${TOP + 8}L64 6L-64 6Z`, fill: shirt, stroke: ink, "stroke-width": 7, "stroke-linejoin": "round" });
    if (o.overalls) {
      K.el(body, "path", { d: `M-58 -120L58 -120L64 6L-64 6Z`, fill: o.overalls, stroke: ink, "stroke-width": 7, "stroke-linejoin": "round" });
      for (const sx of [-1, 1]) K.el(body, "path", { d: `M${sx * 50} -118L${sx * 56} ${TOP + 6}`, stroke: o.overalls, "stroke-width": 20, "stroke-linecap": "round" });
      K.el(body, "path", { d: `M-24 -96L24 -96L22 -54Q0 -44 -22 -54Z`, fill: "none", stroke: ink, "stroke-width": 5, "stroke-linejoin": "round" });
      // collar of the shirt underneath
      K.el(body, "path", { d: `M-30 ${TOP + 4}L0 ${TOP + 40}L30 ${TOP + 4}`, fill: "none", stroke: ink, "stroke-width": 6, "stroke-linejoin": "round" });
    }
    // arms: short sleeve over the upper bone, bare stick forearm, mitten hand
    const arms = {};
    for (const [side, x] of [["l", -66], ["r", 66]]) {
      const a = (o.arms && o.arms[side]) || (side === "l" ? [14, -4] : [-14, 4]);
      arms[side] = K.limb(body, x, TOP + 22, { L1: 120, L2: 118, w: W, ink, a1: a[0], a2: a[1], cover: { color: shirt, w: 40, len: 0.55 }, end: "mitten", endR: 20, endFill: ink, endSide: side === "l" ? 1 : -1 });
    }
    // neck + head (head on a joint for nods and tilts)
    K.el(body, "line", { x1: 0, y1: TOP + 4, x2: 0, y2: TOP - 30, stroke: ink, "stroke-width": W, "stroke-linecap": "round" });
    const headJ = K.joint(body, 0, TOP - 20, 0);
    const hc = K.el(headJ, "g", { transform: "translate(0 -96)" });
    K.el(hc, "circle", { cx: 0, cy: 0, r: 100, fill: o.skin || "#ece4c6", stroke: ink, "stroke-width": 7 });
    const face = K.face(hc, { x: 0, y: 0, ink, w: 8, eyeDX: 30, eyeY: -4, eyeRX: 8, eyeRY: 10, browY: -34, browW: 30, browW2: 5, mouthY: 38, mouthW: 50, look: o.look || 0 });
    const hand = (side) => arms[side].endEl.parentNode;
    const local = (X, Y) => [(X - o.x) / s, (Y - o.ground) / s - HIP];
    return { root: g, body, headJ, hc, face, arms, legs, hand, local, shoulder: (side) => [side === "l" ? -66 : 66, TOP + 22] };
  }

  // A handheld microphone, drawn in the hand's frame (hand hangs along +y).
  function microphone(hand, angle) {
    const m = K.el(hand, "g", { transform: `translate(0 22) rotate(${angle || 0})` });
    K.el(m, "rect", { x: -9, y: -6, width: 18, height: 70, rx: 7, fill: "#3b3b40", stroke: "#161616", "stroke-width": 5 });
    K.el(m, "circle", { cx: 0, cy: 80, r: 24, fill: "#55555c", stroke: "#161616", "stroke-width": 5 });
    return m;
  }
  // "Deal with it" pixel sunglasses, centred on the eyes; animate the returned group's y.
  function pixelShades(hc) {
    const g = K.el(hc, "g", {});
    const px = 9, rows = ["1111111111111111111", "1122211111112221111", "1112221111111222111", "0111111000011111110", "0011110000001111100"];
    rows.forEach((r, y) => [...r].forEach((c, x) => { if (c !== "0") K.el(g, "rect", { x: -86 + x * px, y: -26 + y * px, width: px + 0.5, height: px + 0.5, fill: c === "2" ? "#ffffff" : "#000000" }); }));
    return g;
  }
  root.Stickman = Stickman;
  root.StickmanProps = { microphone, pixelShades };
})(typeof window !== "undefined" ? window : globalThis);
