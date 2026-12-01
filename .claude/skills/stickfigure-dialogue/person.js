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
    // FINISH (cartoon-motion recipe): fills are cel-shaded, outlines are brush ribbons (thicker in the middle,
    // tapered ends) instead of one-width strokes. owL = outline width in head units so it stays ~ow px on screen.
    const owL = ow / k, shadeOf = Array.isArray(o.headFill) ? o.headFill : null;
    const ink = (d, w, taper) => K.brush(hc, d, { w: w || owL, taper: taper ?? 0.45, ink: INK, seed: d.length });
    const HAIR_BACK = "M-129 116L-129 -12C-129 -150 129 -150 129 -12L129 116L82 116C90 60 96 20 97 -10L-97 -10C-96 20 -90 60 -82 116Z";
    if (o.hair === "bob") {
      K.shaded(hc, HAIR_BACK, { fill: "#ffffff", shade: "#dcdce1", light: [0, -1], depth: 26, soft: 8 });
      ink(HAIR_BACK, owL * 1.05);
    }
    const HEAD = "M-100 0A100 100 0 1 0 100 0A100 100 0 1 0 -100 0Z";
    if (shadeOf) {
      // grey head lit from the upper right: soft shadow crescent lower left, highlight upper right
      K.shaded(hc, HEAD, { fill: shadeOf[0], shade: shadeOf[1], light: [0.62, -0.78], depth: 34, soft: 10, hi: { x: 34, y: -50, rx: 30, ry: 20, o: 0.7, soft: 9 }, grain: 0.05 });
    } else {
      K.shaded(hc, HEAD, { fill: "#ffffff", shade: "#e7e7eb", light: [0.3, -0.95], depth: 12, soft: 6 });
    }
    ink(HEAD, owL);
    if (o.hair === "bob") {
      for (const s of [-1, 1]) {
        const C = `M${s * 129} -12L${s * 129} 116L${s * 82} 116C${s * 87} 60 ${s * 86} 4 ${s * 80} -30C${s * 98} -34 ${s * 116} -26 ${s * 129} -12Z`;
        // curtain: white, shading toward the inner lower edge (under the head)
        K.shaded(hc, C, { fill: "#ffffff", shade: "#c9c9ce", light: [s * 1, -0.35], depth: 16, soft: 5 });
        ink(C, owL);
        // strand lines: thin, tinted grey (inner detail lines are never full black)
        ink(`M${s * 112} -4C${s * 116} 34 ${s * 116} 72 ${s * 113} 104`, owL * 0.45, 0.1).setAttribute("fill", "#b4b4ba");
      }
      // centre-parted fringe: two brush arcs from the parting to the temples + two soft strands near the parting
      ink("M-80 -30C-72 -58 -30 -78 -3 -92", owL * 1.1, 0.3);
      ink("M80 -30C72 -58 30 -78 3 -92", owL * 1.1, 0.3);
      ink("M-3 -92L0 -84L3 -92", owL * 0.8, 0.6);
      for (const s of [-1, 1]) ink(`M${s * 6} -84C${s * 26} -72 ${s * 46} -58 ${s * 62} -40`, owL * 0.4, 0.1).setAttribute("fill", "#c2c2c8");
    }
    const face = K.face(hc, { x: 0, y: 0, ink: INK, w: fw, shiftX: F.shiftX, eyeDX: F.eyeDX, eyeY: F.eyeY, eyeRX: F.rx, eyeRY: F.ry, lashes: !!o.lashes,
      browY: F.brows ? F.brows.y : undefined, browW: F.brows ? F.brows.w : 0, browW2: F.brows ? F.brows.px : 0, mouthY: F.mouthY, mouthW: F.mouthW, lips: o.lips, lipW: fw * 2.6 });
    // headset: band over the top, ear cup(s), boom from the camera-side cup to beside the mouth, black mic
    if (o.headset) {
      const s = o.headset === "left" ? -1 : 1;
      const rot = o.bandRot || 0, cx = o.cupX || 98;
      const B = band(103, 113, 200 + rot, 340 + rot);
      K.shaded(hc, B, { fill: "#5a5a60", shade: "#323236", light: [0, -1], depth: 5, soft: 2 });
      ink(B, owL * 0.8, 0.8);
      const cups = o.cups === 2 ? [-1, 1] : [s];
      for (const c of cups) {
        const ccx = c * cx, cy = o.cupY ?? 4, CUP = `M${ccx - 25} ${cy}A25 34 0 1 0 ${ccx + 25} ${cy}A25 34 0 1 0 ${ccx - 25} ${cy}Z`;
        K.shaded(hc, CUP, { fill: "#4c4c52", shade: "#26262a", light: [0.4, -0.9], depth: 12, soft: 4, hi: { x: ccx + 6, y: cy - 18, rx: 6, ry: 13, o: 0.4, soft: 3 } });
        ink(CUP, owL * 0.9, 0.8);
        K.el(hc, "ellipse", { cx: ccx + c * 3, cy: cy + 2, rx: 13, ry: 22, fill: "#646469", opacity: 0.85 });
      }
      const mx = F.shiftX + s * (F.mouthW * 0.5 + 16), my = F.mouthY + 12;
      const BOOM = `M${s * cx} ${(o.cupY ?? 4) + 30}C${s * cx - s * 2} 74 ${(s * cx + mx) / 2} ${my + 18} ${mx + s * 10} ${my}`;
      K.brush(hc, BOOM, { w: 5.5, taper: 0.8, ink: INK });
      K.el(hc, "ellipse", { cx: mx, cy: my, rx: 15, ry: 9, fill: "#1b1b1e", transform: `rotate(${s * -18} ${mx} ${my})` });
      K.el(hc, "ellipse", { cx: mx - s * 3, cy: my - 3, rx: 5, ry: 2.5, fill: "#5a5a60", transform: `rotate(${s * -18} ${mx} ${my})` });
    }
    K.screenStrokes(g);
    return { root: g, body, headJ, face, arms, legs };
  }
  root.StickPerson = StickPerson;
})(typeof window !== "undefined" ? window : globalThis);
