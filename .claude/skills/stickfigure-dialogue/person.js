// stickfigure-dialogue/person.js: the "white-head stick figure" character (needs ../character-kit/rig.js first).
// One function, StickPerson(parent, o), returns handles to animate with CharacterKit.
//
// Proportions are in head units (head radius R = 100) and scaled by o.scale, so every character in a film keeps
// the same line weight relative to its head: ink 9 for limbs, 8 for the head outline (about 8% of R).
(function (root) {
  const K = root.CharacterKit;
  let uid = 0;

  // o: { x, y (hip point on screen), scale, seated (bool), lean (deg, body tilt; + leans right),
  //      headFill: '#fff' | gradient stops [light, dark], hair: 'bob' | null, lashes, headset: 'left'|'right'|null,
  //      look (-1..1 face turn), arms: {l:[a1,a2], r:[a1,a2]}, legs: {l:[a1,a2], r:[a1,a2]}, ink }
  // Returns { root, body, headJ, face, arms: {l, r}, legs: {l, r} }.
  function StickPerson(parent, o) {
    const id = "sp" + uid++;
    const R = 100, W = 9, ink = o.ink || "#141414";
    const g = K.el(parent, "g", { transform: `translate(${o.x} ${o.y}) scale(${o.scale || 1})` });
    const body = K.joint(g, 0, 0, o.lean || 0); // the whole upper body pivots at the hip
    const TORSO = 290, SH = -TORSO + 10;
    // legs first (behind), from the hip
    const legs = {};
    for (const s of ["l", "r"]) {
      const a = (o.legs && o.legs[s]) || (o.seated ? [-88, 88] : [s === "l" ? 6 : -6, 0]);
      legs[s] = K.limb(g, s === "l" ? -6 : 6, 0, { L1: 175, L2: 170, w: W, ink, a1: a[0], a2: a[1], end: "foot", endR: 14, endSide: o.seated ? 1 : s === "l" ? -1 : 1 });
    }
    // torso: one line hip -> neck
    K.el(body, "line", { x1: 0, y1: 0, x2: 0, y2: -TORSO, stroke: ink, "stroke-width": W, "stroke-linecap": "round" });
    // arms from the shoulder point
    const arms = {};
    for (const s of ["l", "r"]) {
      const a = (o.arms && o.arms[s]) || (s === "l" ? [18, -8] : [-18, 8]);
      arms[s] = K.limb(body, 0, SH, { L1: 135, L2: 125, w: W, ink, a1: a[0], a2: a[1], end: "blob", endR: 10 });
    }
    // head on a neck joint so it can nod / tilt
    const headJ = K.joint(body, 0, -TORSO + 8, 0);
    const hc = K.el(headJ, "g", { transform: `translate(0 ${-R * 0.92})` });
    let fill = o.headFill || "#ffffff";
    if (Array.isArray(fill)) {
      const defs = K.el(parent.ownerSVGElement || parent, "defs", {});
      const rg = K.el(defs, "radialGradient", { id: id + "-shade", cx: "38%", cy: "35%", r: "75%" });
      K.el(rg, "stop", { offset: "0.55", "stop-color": fill[0] });
      K.el(rg, "stop", { offset: "1", "stop-color": fill[1] });
      fill = `url(#${id}-shade)`;
    }
    const lookX = (o.look || 0) * 34;
    // hair behind the head (the back of the bob)
    if (o.hair === "bob")
      K.el(hc, "path", { d: `M${-R * 1.12} ${R * 0.78}L${-R * 1.08} ${-R * 0.1}C${-R * 1.08} ${-R * 1.25} ${R * 1.08} ${-R * 1.25} ${R * 1.08} ${-R * 0.1}L${R * 1.12} ${R * 0.78}Z`, fill: "#ffffff", stroke: ink, "stroke-width": 8, "stroke-linejoin": "round" });
    K.el(hc, "circle", { cx: 0, cy: 0, r: R, fill, stroke: ink, "stroke-width": 8 });
    if (o.hair === "bob") {
      // front of the bob: fringe + side curtains, drawn OVER the head, leaving the face open
      const cx = lookX * 0.5;
      K.el(hc, "path", {
        d: `M${-R * 1.1} ${R * 0.78}L${-R * 1.04} ${-R * 0.15}C${-R * 1.02} ${-R * 1.18} ${R * 1.02} ${-R * 1.18} ${R * 1.04} ${-R * 0.15}L${R * 1.1} ${R * 0.78}L${R * 0.74} ${R * 0.78}` +
          `C${R * 0.8} ${R * 0.2} ${R * 0.78} ${-R * 0.25} ${cx + R * 0.42} ${-R * 0.52}C${cx + R * 0.15} ${-R * 0.36} ${cx - R * 0.35} ${-R * 0.5} ${cx - R * 0.62} ${-R * 0.42}` +
          `C${-R * 0.8} ${-R * 0.1} ${-R * 0.82} ${R * 0.3} ${-R * 0.74} ${R * 0.78}Z`,
        fill: "#ffffff", stroke: ink, "stroke-width": 8, "stroke-linejoin": "round",
      });
      // soft grey strands for volume
      for (const s of [-1, 1]) K.el(hc, "path", { d: `M${s * R * 0.92} ${-R * 0.2}C${s * R * 0.95} ${R * 0.2} ${s * R * 0.95} ${R * 0.5} ${s * R * 0.93} ${R * 0.7}`, fill: "none", stroke: "#cfcfcf", "stroke-width": 7, "stroke-linecap": "round" });
    }
    // face (features shift with `look`; brows sit above the eyes)
    const face = K.face(hc, { x: 0, y: 0, ink, w: 8, eyeDX: 30, eyeY: -2, eyeRX: 9, eyeRY: 13, lashes: !!o.lashes, browY: -34, browW: 26, browW2: 6, mouthY: 44, mouthW: 46, look: o.look || 0 });
    // headset: band over the top, ear cup on one side, boom to the mouth
    if (o.headset) {
      const s = o.headset === "left" ? -1 : 1;
      K.el(hc, "path", { d: `M${-R * 1.02} ${-R * 0.05}C${-R * 1.0} ${-R * 1.32} ${R * 1.0} ${-R * 1.32} ${R * 1.02} ${-R * 0.05}`, fill: "none", stroke: ink, "stroke-width": 22, "stroke-linecap": "round" });
      K.el(hc, "path", { d: `M${-R * 1.02} ${-R * 0.05}C${-R * 1.0} ${-R * 1.32} ${R * 1.0} ${-R * 1.32} ${R * 1.02} ${-R * 0.05}`, fill: "none", stroke: "#4a4a4a", "stroke-width": 11, "stroke-linecap": "round" });
      const cx = s * R * 0.98;
      K.el(hc, "path", { d: `M${cx} ${R * 0.2}C${cx + s * 10} ${R * 0.62} ${s * R * 0.72} ${R * 0.62} ${lookX + s * R * 0.6} ${R * 0.62}`, fill: "none", stroke: ink, "stroke-width": 7, "stroke-linecap": "round" });
      K.el(hc, "ellipse", { cx: lookX + s * R * 0.58, cy: R * 0.62, rx: 13, ry: 9, fill: "#3a3a3a", stroke: ink, "stroke-width": 5 });
      K.el(hc, "rect", { x: cx - 26, y: -R * 0.22, width: 52, height: 76, rx: 24, fill: "#3d3d3d", stroke: ink, "stroke-width": 7 });
      K.el(hc, "rect", { x: cx - 12, y: -R * 0.12, width: 24, height: 54, rx: 11, fill: "#555" });
    }
    return { root: g, body, headJ, face, arms, legs };
  }
  root.StickPerson = StickPerson;
})(typeof window !== "undefined" ? window : globalThis);
