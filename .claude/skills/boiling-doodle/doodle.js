// boiling-doodle/doodle.js: hand-drawn "boiling line" characters (needs ../character-kit/rig.js first).
// Marker outlines + textured fills; the wobble comes from CharacterKit.doodleDefs/boil (one SVG filter whose noise
// seed is stepped 12 times a second), so every line shimmers like redrawn paper animation while nothing moves.
(function (root) {
  const K = root.CharacterKit;
  const INK = "#0f0f0f", W = 10; // ~19 px on a close-up (scale ~2.1), ~8 px in a wide shot: lines scale with the drawing

  // A filled, outlined shape: texture-filtered fill underneath, marker stroke on top (stroke never filtered by the
  // texture, so edges stay crisp and black). tex: 'grass' | 'paper' | null.
  // tex: 'straw' (default: flat colour + straw-fibre overlay, the reference look), 'paper' (speckled, for white fur),
  //      null (flat colour only).
  function shape(g, d, fill, o) {
    o = o || {};
    if (fill && fill !== "none") {
      K.el(g, "path", { d, fill, filter: o.tex === "paper" ? "url(#texPaper)" : "" });
      if (o.tex === undefined || o.tex === "straw") K.el(g, "path", { d, fill: "url(#strawFine)", opacity: 0.8 });
    }
    if (o.w !== 0) K.el(g, "path", { d, fill: "none", stroke: o.ink || INK, "stroke-width": o.w || W, "stroke-linecap": "round", "stroke-linejoin": "round" });
  }
  const line = (g, d, w, ink) => K.el(g, "path", { d, fill: "none", stroke: ink || INK, "stroke-width": w || W, "stroke-linecap": "round", "stroke-linejoin": "round" });

  // ------------------------------------------------------------- Bear (tall, deadpan shopkeeper)
  // Eyes are short vertical marks that change to glances, closes and wide-eyed by rewriting `d`.
  // eyes: small solid ink ovals with a short lower-lid tick (as in the reference); rewritten per state
  const BEAR_EYES = {
    calm: (s) => K.ellipseD(s * 34, -2, 8, 14) + `M${s * 34 - 9} 18L${s * 34 + 9} 18`,
    side: (s) => K.ellipseD(s * 34 - 9, 0, 7, 13) + `M${s * 34 - 18} 18L${s * 34} 18`,      // glance left
    wide: (s) => K.ellipseD(s * 34, -2, 11, 17),
    closed: (s) => `M${s * 34 - 14} 2Q${s * 34} 12 ${s * 34 + 14} 2`,
  };
  function Bear(parent, o) {
    const g = K.el(parent, "g", { transform: `translate(${o.x} ${o.y}) scale(${o.scale || 1})`, filter: "url(#boil)" });
    const fur = o.fur || "#8e896c", apron = o.apron || "#c5d93f";
    // body (origin at the belly button, body goes up to the neck ~ -420)
    shape(g, "M-150 260C-170 60 -150 -180 -120 -330C-110 -380 110 -380 120 -330C150 -180 170 60 150 260Z", fur);
    shape(g, "M-80 -40L80 -40L96 250L-96 250Z", apron, { tex: null });
    line(g, "M-80 -40C-70 -150 -40 -250 -20 -330M80 -40C70 -150 40 -250 20 -330", 9);
    // head on a joint at the neck (tilts are stepped on twos)
    const headJ = K.joint(g, 0, -340, 0);
    shape(headJ, "M-118 -40C-128 -150 -60 -230 0 -230C60 -230 128 -150 118 -40C112 30 60 60 0 60C-60 60 -112 30 -118 -40Z", fur);
    shape(headJ, "M-108 -170C-150 -190 -150 -250 -100 -250C-70 -250 -60 -220 -66 -200Z", fur);
    shape(headJ, "M108 -170C150 -190 150 -250 100 -250C70 -250 60 -220 66 -200Z", fur);
    shape(headJ, "M-56 -20C-56 -70 56 -70 56 -20C56 20 -56 20 -56 -20Z", "#b3ab8a");   // muzzle
    shape(headJ, "M-16 -46C-16 -58 16 -58 16 -46C16 -36 -16 -36 -16 -46Z", INK, { tex: null });          // nose
    const face = K.el(headJ, "g", { transform: "translate(0 -110)" });
    const eyes = [-1, 1].map((s) => K.el(face, "path", { d: BEAR_EYES.calm(s), fill: INK, stroke: INK, "stroke-width": 5, "stroke-linecap": "round" }));
    const brows = [-1, 1].map((s) => { const j = K.joint(face, s * 36, -36, s * -14); line(j, "M-22 0L22 0", 13); j._s = s; return j; });
    const mouth = line(headJ, "M-20 6Q0 14 20 6", 8);
    // arm folded across the chest: shoulder joint + forearm joint, moved in held poses
    const arm = K.joint(g, -110, -280, -20);
    shape(arm, "M-30 0C-34 80 -30 150 -20 190L30 190C34 140 34 70 30 0Z", fur);
    const fore = K.joint(arm, 6, 180, -80);
    shape(fore, "M-28 0C-30 70 -26 130 -14 170C10 190 40 170 34 140C30 90 30 40 28 0Z", fur);
    line(fore, "M-6 158L-2 176M10 162L14 178", 7);
    return { root: g, headJ, eyes, brows, mouth, arm, fore };
  }
  function bearEyes(tl, b, state, at) { b.eyes.forEach((e, i) => tl.set(e, { attr: { d: BEAR_EYES[state](i ? 1 : -1), fill: state === "closed" ? "none" : INK } }, at)); }

  // ------------------------------------------------------------- Cat (small, round, huge eyes)
  function Cat(parent, o) {
    const g = K.el(parent, "g", { transform: `translate(${o.x} ${o.y}) scale(${o.scale || 1})`, filter: "url(#boil)" });
    const fur = o.fur || "#f2efe6", patch = o.patch || "#9a968c";
    shape(g, "M-110 190C-150 60 -110 -40 0 -50C110 -40 150 60 110 190Z", fur, { tex: "paper" });     // body
    shape(g, "M70 -10C110 0 130 60 120 120C100 90 80 50 60 30Z", patch, { tex: "paper", w: 0 });   // back patch
    const headJ = K.joint(g, 0, -40, 0);
    shape(headJ, "M-150 -110C-160 -190 -140 -250 -120 -280L-60 -220C-20 -232 20 -232 60 -220L120 -280C140 -250 160 -190 150 -110C140 -20 70 10 0 10C-70 10 -140 -20 -150 -110Z", fur, { tex: "paper" });
    shape(headJ, "M-128 -250L-104 -200L-80 -226Z", "#e9a7b0", { tex: null, w: 6 });
    shape(headJ, "M128 -250L104 -200L80 -226Z", "#e9a7b0", { tex: null, w: 6 });
    shape(headJ, "M-150 -130C-150 -190 -110 -220 -70 -205C-90 -170 -100 -140 -120 -110Z", patch, { tex: "paper", w: 0 });
    const face = K.el(headJ, "g", { transform: "translate(0 -120)" });
    const eyes = [-1, 1].map((s) => {
      const eg = K.el(face, "g", { transform: `translate(${s * 52} 0)` });
      K.el(eg, "circle", { cx: 0, cy: 0, r: 36, fill: "#9fe0ee", stroke: INK, "stroke-width": 9 });
      const pupil = K.el(eg, "circle", { cx: 0, cy: 4, r: 16, fill: INK });
      K.el(eg, "circle", { cx: -10, cy: -10, r: 8, fill: "#fff" });
      const lid = K.el(eg, "path", { d: "M-40 -40L40 -40L40 -40L-40 -40Z", fill: fur, stroke: INK, "stroke-width": 8, "stroke-linejoin": "round" });
      return { eg, pupil, lid };
    });
    shape(face, "M-14 42L14 42L0 58Z", "#e46a7a", { tex: null, w: 6 });               // nose
    line(face, "M0 58Q-12 74 -26 66M0 58Q12 74 26 66", 6);                             // mouth
    line(face, "M-70 54L-140 44M-70 66L-138 74M70 54L140 44M70 66L138 74", 5);       // whiskers
    // paw holding a cup with a straw (the cup is part of the paw group so it moves with it)
    const paw = K.joint(g, -40, 40, 0);
    shape(paw, "M-60 -70L40 -70L30 70L-50 70Z", "#ffffff", { tex: "paper" });
    shape(paw, "M-56 -40L36 -40L33 0L-53 0Z", "#93c24a", { tex: null, w: 0 });
    line(paw, "M-6 -70L10 -150L40 -160", 8);
    shape(paw, "M20 -10C60 -20 80 20 50 40C30 50 10 40 10 30Z", fur, { tex: "paper" });
    return { root: g, headJ, eyes, paw };
  }
  // Eyelid: 0 open .. 1 closed; pupils look: dx in px.
  function catLids(tl, c, amount, at) {
    const y = -40 + amount * 80;
    c.eyes.forEach((e) => tl.set(e.lid, { attr: { d: `M-40 -40L40 -40L40 ${y}Q0 ${y + 12} -40 ${y}Z` } }, at));
  }
  function catLook(tl, c, dx, dy, at) { c.eyes.forEach((e) => tl.set(e.pupil, { attr: { cx: dx, cy: 4 + (dy || 0) } }, at)); }

  root.Doodle = { INK, W, shape, line, Bear, bearEyes, Cat, catLids, catLook };
})(typeof window !== "undefined" ? window : globalThis);
