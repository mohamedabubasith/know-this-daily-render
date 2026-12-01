// stickfigure-dialogue/person.js: the "white-head stick figure" character (needs ../character-kit/rig.js first).
//
// Measured from the reference style (1080x1920 frame):
//  - ink lines are the SAME width on screen in every shot: body/limbs ~10 px, head/hair outline ~7.5 px,
//    face features ~5 px (screen-constant strokes, CharacterKit.screenStrokes)
//  - head = circle; everything else is laid out in head units (R = 100) and scaled by o.R / 100
//  - close-up head R ~ 230 px (centre ~ 540, 860); medium R ~ 230 (head toward one side); wide R ~ 120
//  - shoulders (where the arms leave the body line) sit just under the chin: y = +113 units
(function (root) {
  const K = root.CharacterKit;
  let uid = 0;
  const INK = "#141414";

  // Arc band between radii r0..r1 from angle a0 to a1 (degrees, 0 = right, clockwise on screen): the headset band.
  function band(r0, r1, a0, a1) {
    const P = (r, a) => `${(r * Math.cos((a * Math.PI) / 180)).toFixed(1)} ${(r * Math.sin((a * Math.PI) / 180)).toFixed(1)}`;
    return `M${P(r1, a0)}A${r1} ${r1} 0 0 1 ${P(r1, a1)}L${P(r0, a1)}A${r0} ${r0} 0 0 0 ${P(r0, a0)}Z`;
  }

  // o: { x, y: HEAD CENTRE on screen (px); R: head radius (px);
  //      lw: limb width px (10), ow: outline px (7.5), fw: face line px (5);
  //      headFill: '#fff' | [light, dark] (shaded grey head), hair: 'bob' | null, lashes, lips (colour),
  //      face: { shiftX (units; + = facing right), eyeDX (half spacing), eyeY, rx, ry, mouthY, mouthW,
  //              brows: { y, w, px } | null },
  //      headset: 'left' | 'right' (side of the cup facing camera; boom comes from it) | null, cups: 1 | 2,
//      cupX (units from centre; ~64 for a head turned to profile, the cup sits inside the outline), bandRot (deg),
  //      torso (units, shoulder->hip, 300), arm: [L1, L2] units, leg: [L1, L2] units, seated, lean,
  //      arms: {l, r}: [a1, a2], legs: {l, r}: [a1, a2], foot: +1 / -1 direction feet point }
  // Returns { root, body, headJ, face, arms: {l, r}, legs: {l, r} }.
  function StickPerson(parent, o) {
    const id = "sp" + uid++, R = 100, k = (o.R || 100) / R;
    const lw = o.lw || 10, ow = o.ow || 7.5, fw = o.fw || 5;
    const g = K.el(parent, "g", { transform: `translate(${o.x} ${o.y}) scale(${k.toFixed(4)})` });
    const SH = 113, TORSO = o.torso || 300, HIP = SH + TORSO;
    const arm = o.arm || [150, 140], leg = o.leg || [190, 190];
    // the body pivots at the hip; head and arms ride on it
    const hipG = K.el(g, "g", { transform: `translate(0 ${HIP})` });
    const legs = {};
    for (const s of ["l", "r"]) {
      const a = (o.legs && o.legs[s]) || (o.seated ? [-86, 86] : [s === "l" ? 5 : -5, 0]);
      legs[s] = K.limb(hipG, 0, 0, { L1: leg[0], L2: leg[1], w: lw, ink: INK, a1: a[0], a2: a[1], end: "foot", endR: 14 / k * 1.3, endSide: o.foot || 1 });
    }
    const body = K.joint(hipG, 0, 0, o.lean || 0);
    K.el(body, "line", { x1: 0, y1: 0, x2: 0, y2: -TORSO - 20, stroke: INK, "stroke-width": lw, "stroke-linecap": "round" });
    const arms = {};
    for (const s of ["l", "r"]) {
      const a = (o.arms && o.arms[s]) || (s === "l" ? [22, -6] : [-22, 6]);
      arms[s] = K.limb(body, 0, -TORSO, { L1: arm[0], L2: arm[1], w: lw, ink: INK, a1: a[0], a2: a[1], end: "blob", endR: (lw * 0.62) / k });
    }
    // head: centred at (0,0) of the character when lean = 0
    const headJ = K.joint(body, 0, -TORSO - SH + 100, 0);
    const hc = K.el(headJ, "g", { transform: "translate(0 -100)" });
    let fill = o.headFill || "#ffffff";
    if (Array.isArray(fill)) {
      const svg = parent.ownerSVGElement || parent;
      const defs = svg.querySelector("defs") || K.el(svg, "defs", {});
      // light from the upper right: near-white highlight, mid grey, darker grey on the lower left
      const rg = K.el(defs, "radialGradient", { id: id + "-shade", cx: "0.66", cy: "0.28", r: "0.95", fx: "0.68", fy: "0.24" });
      K.el(rg, "stop", { offset: "0", "stop-color": "#f7f7f8" });
      K.el(rg, "stop", { offset: "0.4", "stop-color": fill[0] });
      K.el(rg, "stop", { offset: "1", "stop-color": fill[1] });
      fill = `url(#${id}-shade)`;
    }
    const F = Object.assign({ shiftX: 0, eyeDX: 30, eyeY: -10, rx: 8, ry: 11, mouthY: 55, mouthW: 48, brows: { y: -42, w: 24, px: 4.5 } }, o.face || {});
    // hair, back layer: crown + curtains silhouette, a little wider than the head
    if (o.hair === "bob") {
      K.el(hc, "path", { d: "M-129 116L-129 -12C-129 -150 129 -150 129 -12L129 116L82 116C90 60 96 20 97 -10L-97 -10C-96 20 -90 60 -82 116Z", fill: "#ffffff", stroke: INK, "stroke-width": ow, "stroke-linejoin": "round" });
    }
    K.el(hc, "circle", { cx: 0, cy: 0, r: R, fill, stroke: INK, "stroke-width": ow });
    if (o.hair === "bob") {
      // front curtains cover the sides of the head; their inner edge is the visible face edge
      for (const s of [-1, 1]) {
        K.el(hc, "path", { d: `M${s * 129} -12L${s * 129} 116L${s * 82} 116C${s * 90} 60 ${s * 97} 18 ${s * 97} -14C${s * 108} -18 ${s * 120} -16 ${s * 129} -12Z`, fill: "#ffffff", stroke: INK, "stroke-width": ow, "stroke-linejoin": "round" });
        // soft grey shadow on the inner lower part of each curtain
        K.el(hc, "path", { d: `M${s * 84} 112C${s * 90} 70 ${s * 95} 40 ${s * 96} 10L${s * 108} 14C${s * 106} 50 ${s * 100} 86 ${s * 98} 112Z`, fill: "#cfcfd2" });
      }
      // centre-parted fringe: two arcs from the parting down to the temples
      K.el(hc, "path", { d: "M-97 -14C-92 -58 -48 -86 -3 -94M97 -14C92 -58 48 -86 3 -94M-3 -94L0 -86L3 -94", fill: "none", stroke: INK, "stroke-width": ow, "stroke-linecap": "round", "stroke-linejoin": "round" });
    }
    const face = K.face(hc, { x: 0, y: 0, ink: INK, w: fw, shiftX: F.shiftX, eyeDX: F.eyeDX, eyeY: F.eyeY, eyeRX: F.rx, eyeRY: F.ry, lashes: !!o.lashes,
      browY: F.brows ? F.brows.y : undefined, browW: F.brows ? F.brows.w : 0, browW2: F.brows ? F.brows.px : 0, mouthY: F.mouthY, mouthW: F.mouthW, lips: o.lips, lipW: fw * 2.6 });
    // headset: band over the top, ear cup(s), boom from the camera-side cup to beside the mouth, black mic
    if (o.headset) {
      const s = o.headset === "left" ? -1 : 1;
      const rot = o.bandRot || 0, cx = o.cupX || 98;
      K.el(hc, "path", { d: band(101, 116, 196 + rot, 344 + rot), fill: "#4b4b4f", stroke: INK, "stroke-width": ow * 0.8, "stroke-linejoin": "round" });
      const cups = o.cups === 2 ? [-1, 1] : [s];
      for (const c of cups) {
        K.el(hc, "rect", { x: c * cx - 17, y: -44, width: 34, height: 66, rx: 15, fill: "#3b3b3f", stroke: INK, "stroke-width": ow * 0.8 });
        K.el(hc, "rect", { x: c * cx - 8, y: -34, width: 16, height: 46, rx: 8, fill: "#57575c" });
      }
      const mx = F.shiftX + s * (F.mouthW * 0.55 + 12), my = F.mouthY + 8;
      K.el(hc, "path", { d: `M${s * cx} 20C${s * cx} 64 ${(s * cx + mx) / 2} ${my + 14} ${mx + s * 6} ${my}`, fill: "none", stroke: INK, "stroke-width": 3.4, "stroke-linecap": "round", "data-scale-stroke": "1" });
      K.el(hc, "ellipse", { cx: mx, cy: my, rx: 10, ry: 6.5, fill: INK, transform: `rotate(${s * -18} ${mx} ${my})` });
    }
    K.screenStrokes(g);
    return { root: g, body, headJ, face, arms, legs };
  }
  root.StickPerson = StickPerson;
})(typeof window !== "undefined" ? window : globalThis);
