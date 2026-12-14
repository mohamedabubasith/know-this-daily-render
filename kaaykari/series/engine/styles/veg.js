// Kaaykari Veedu: the vegetable cast as SVG puppets. Each character is redrawn from scratch on every frame from a
// state object, so the drawing is a pure function of time (any frame can be rendered in any order).
//   const v = new Veg(parentG, 'thakkali');
//   v.set({x, y, s, dir, talk, face, look, blink, arms, tilt, squash, tears, fume, t});
// x, y: where the feet touch the floor. talk 0..1: mouth opening (from the voice envelope). face: smile, grin,
// angry, smug, sad, cry, shock, sleepy, stern. arms: down, wave, hips, flex, point, up, cover, cross, shrug, yawn.
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const OUT = '#2b1810';
  const r = (n) => Math.round(n * 10) / 10;
  const P = (pts) => pts.map(([x, y]) => `${r(x)},${r(y)}`).join(' ');

  // body shapes: w, h of the body, its centre height above the feet (legs below), face height, eye size, colours
  const KINDS = {
    thakkali: {w: 290, h: 250, leg: 70, fy: -10, ex: 52, er: 34, col: '#e8392f', sh: '#b5231c', hi: '#ff8a6e', mw: 70, arm: 92},
    vengayam: {w: 250, h: 300, leg: 64, fy: 20, ex: 46, er: 30, col: '#b2507f', sh: '#7d2f58', hi: '#e39bbd', mw: 66, arm: 92},
    murungai: {w: 92, h: 560, leg: 74, fy: -170, ex: 26, er: 22, col: '#7aa83e', sh: '#4f7a22', hi: '#b6d77a', mw: 42, arm: 110},
    urulai:   {w: 270, h: 215, leg: 56, fy: -6, ex: 50, er: 30, col: '#d0a062', sh: '#a2733a', hi: '#f0cf98', mw: 62, arm: 80},
    pavakkai: {w: 150, h: 390, leg: 66, fy: -60, ex: 34, er: 25, col: '#58a03a', sh: '#336e1f', hi: '#a8d97c', mw: 46, arm: 96},
  };

  function bodyPath(kind, k) {
    const w = k.w / 2, h = k.h / 2;
    switch (kind) {
      case 'thakkali': // round, slightly flat, with a dip at the top
        return `M0,${-h + 14} C${w * .45},${-h - 6} ${w},${-h * .55} ${w},${0} C${w},${h * .72} ${w * .55},${h} 0,${h} C${-w * .55},${h} ${-w},${h * .72} ${-w},0 C${-w},${-h * .55} ${-w * .45},${-h - 6} 0,${-h + 14}Z`;
      case 'vengayam': // round bottom, tapering to a point on top
        return `M0,${-h - 40} C${w * .2},${-h * .55} ${w},${-h * .25} ${w},${h * .25} C${w},${h * .8} ${w * .5},${h} 0,${h} C${-w * .5},${h} ${-w},${h * .8} ${-w},${h * .25} C${-w},${-h * .25} ${-w * .2},${-h * .55} 0,${-h - 40}Z`;
      case 'murungai': // a long thin pod, slightly bent
        return `M${-w * .55},${-h} Q0,${-h - 34} ${w * .55},${-h} L${w},${h - 40} Q${w * .9},${h} 0,${h} Q${-w * .9},${h} ${-w},${h - 40}Z`;
      case 'urulai': // a lumpy potato
        return `M${-w * .2},${-h} C${w * .4},${-h - 10} ${w * .95},${-h * .7} ${w},${-h * .1} C${w * 1.04},${h * .5} ${w * .7},${h} ${w * .05},${h} C${-w * .6},${h * 1.02} ${-w * 1.02},${h * .6} ${-w},${h * .05} C${-w * .98},${-h * .6} ${-w * .7},${-h * .96} ${-w * .2},${-h}Z`;
      case 'pavakkai': // a long ridged gourd, pointed at both ends
        return `M0,${-h - 30} C${w * .7},${-h * .8} ${w},${-h * .3} ${w},${h * .2} C${w},${h * .7} ${w * .5},${h} 0,${h + 24} C${-w * .5},${h} ${-w},${h * .7} ${-w},${h * .2} C${-w},${-h * .3} ${-w * .7},${-h * .8} 0,${-h - 30}Z`;
    }
  }

  // details drawn on the body (under the face)
  function details(kind, k, st) {
    const w = k.w / 2, h = k.h / 2, o = [];
    if (kind === 'thakkali') {
      o.push(`<ellipse cx="${-w * .45}" cy="${-h * .42}" rx="26" ry="15" fill="${k.hi}" opacity=".8" transform="rotate(-35 ${-w * .45} ${-h * .42})"/>`);
      // calyx (green star) and stem, with a pink bow: the heroine
      const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 18 : 62; pts.push([Math.cos(a) * rr * 1.25, -h + 18 + Math.sin(a) * rr * .45]); }
      o.push(`<polygon points="${P(pts)}" fill="#3f9a3a" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/>`);
      o.push(`<path d="M0,${-h + 6} q6,-34 -6,-56" fill="none" stroke="#2f7a2a" stroke-width="14" stroke-linecap="round"/>`);
      o.push(`<g transform="translate(46 ${-h + 4}) rotate(18)"><path d="M0,0 l-30,-18 v36z M0,0 l30,-18 v36z" fill="#ff5fa2" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"/><circle r="9" fill="#ff8cc0" stroke="${OUT}" stroke-width="4"/></g>`);
    }
    if (kind === 'vengayam') {
      for (const f of [-.62, -.3, .3, .62]) o.push(`<path d="M${f * 0.2 * w},${-h - 20} C${f * w * .9},${-h * .2} ${f * w * 1.15},${h * .5} ${f * w * .55},${h * .97}" fill="none" stroke="${k.hi}" stroke-width="6" opacity=".7"/>`);
      o.push(`<path d="M0,${-h - 38} q-10,-40 -30,-62 M0,${-h - 38} q12,-44 34,-58" fill="none" stroke="#8f9a3a" stroke-width="11" stroke-linecap="round"/>`);
      for (let i = -2; i <= 2; i++) o.push(`<path d="M${i * 12},${h - 2} q${i * 4},16 ${i * 8 - 4},26" fill="none" stroke="#e9d6b0" stroke-width="5" stroke-linecap="round"/>`);
      if (st.peel > 0) { // a peeled outer layer curling away
        const p = st.peel;
        o.push(`<path d="M${w * .55},${-h * .5} C${w * (1 + .6 * p)},${-h * (.4 + .3 * p)} ${w * (1.2 + .5 * p)},${h * .1} ${w * (.95 + .5 * p)},${h * .55}" fill="none" stroke="${k.sh}" stroke-width="${16 * p + 4}" stroke-linecap="round"/>`);
      }
    }
    if (kind === 'murungai') {
      for (const f of [-.45, 0, .45]) o.push(`<path d="M${f * w},${-h + 6} L${f * w * 1.4},${h - 30}" stroke="${k.sh}" stroke-width="5" opacity=".55"/>`);
      for (let i = 0; i < 6; i++) { const y = -h + 120 + i * 80; o.push(`<path d="M${-w * .85},${y} q${w * .85},14 ${w * 1.7},0" fill="none" stroke="${k.sh}" stroke-width="4" opacity=".5"/>`); }
      // red sports headband
      o.push(`<path d="M${-w * .72},${-h + 40} Q0,${-h + 54} ${w * .72},${-h + 40} L${w * .76},${-h + 66} Q0,${-h + 80} ${-w * .76},${-h + 66}Z" fill="#e8343d" stroke="${OUT}" stroke-width="5"/>`);
      o.push(`<path d="M${w * .7},${-h + 52} l34,-6 l-8,26z M${w * .7},${-h + 56} l30,22" fill="#e8343d" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"/>`);
    }
    if (kind === 'urulai') {
      for (const [x, y, s] of [[-.6, .45, 9], [.62, .3, 8], [.35, .7, 7], [-.25, .78, 6], [.8, -.35, 6], [-.82, -.2, 7]]) o.push(`<ellipse cx="${x * w}" cy="${y * h}" rx="${s}" ry="${s * .7}" fill="${k.sh}" opacity=".8"/>`);
      o.push(`<ellipse cx="${-w * .4}" cy="${-h * .5}" rx="34" ry="14" fill="${k.hi}" opacity=".7" transform="rotate(-20 ${-w * .4} ${-h * .5})"/>`);
      // a striped nightcap: always sleepy
      o.push(`<path d="M${-w * .55},${-h * .78} Q${-w * .1},${-h - 40} ${w * .5},${-h * .8} Q${w * .3},${-h - 120} ${w * 1.05},${-h - 70}" fill="#5b7bd5" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/>`);
      o.push(`<path d="M${-w * .3},${-h * .92} Q${w * .05},${-h - 14} ${w * .4},${-h * .95}" fill="none" stroke="#fff" stroke-width="9" opacity=".8"/>`);
      o.push(`<circle cx="${w * 1.05}" cy="${-h - 70}" r="17" fill="#fff" stroke="${OUT}" stroke-width="5"/>`);
    }
    if (kind === 'pavakkai') {
      let s = 7;
      for (let i = 0; i < 46; i++) {
        s = (s * 9301 + 49297) % 233280; const a = s / 233280; s = (s * 9301 + 49297) % 233280; const b = s / 233280;
        const y = -h + 10 + a * (h * 2 - 10), half = w * Math.sqrt(Math.max(0, 1 - Math.pow((y - h * .2) / (h * 1.25), 2)));
        const x = (b * 2 - 1) * half * .82;
        o.push(`<ellipse cx="${r(x)}" cy="${r(y)}" rx="9" ry="12" fill="${i % 3 ? k.hi : k.sh}" opacity=".55"/>`);
      }
      o.push(`<path d="M0,${-h - 30} q10,-30 34,-40" fill="none" stroke="#3a6a1f" stroke-width="10" stroke-linecap="round"/>`);
    }
    return o.join('');
  }

  // face: eyes (white, pupils, lids), brows, mouth. mood decides brow angles, lids and the closed mouth shape
  const MOOD = {
    smile:  {brow: [6, 0], lid: 0, mouth: 'smile'},
    grin:   {brow: [10, 0], lid: 0, mouth: 'grin'},
    angry:  {brow: [-24, 8], lid: .25, mouth: 'frown'},
    smug:   {brow: [-14, 14], lid: .35, mouth: 'smirk'},
    sad:    {brow: [22, -4], lid: .2, mouth: 'frown'},
    cry:    {brow: [26, -6], lid: .45, mouth: 'wail'},
    shock:  {brow: [8, -18], lid: 0, mouth: 'o'},
    sleepy: {brow: [4, 2], lid: .62, mouth: 'flat'},
    stern:  {brow: [-16, 6], lid: .2, mouth: 'flat'},
  };

  function face(kind, k, st) {
    const m = MOOD[st.face] || MOOD.smile, o = [], er = k.er, ex = k.ex, fy = k.fy;
    const lid = Math.max(m.lid, st.blink || 0), lx = (st.look?.[0] || 0) * er * .38, ly = (st.look?.[1] || 0) * er * .3;
    for (const sd of [-1, 1]) {
      const cx = sd * ex, cy = fy;
      o.push(`<ellipse cx="${cx}" cy="${cy}" rx="${er}" ry="${er * 1.12}" fill="#fff" stroke="${OUT}" stroke-width="6"/>`);
      if (lid < .92) {
        o.push(`<circle cx="${r(cx + lx)}" cy="${r(cy + ly + lid * er * .3)}" r="${er * .5}" fill="#1c1010"/>`);
        o.push(`<circle cx="${r(cx + lx - er * .16)}" cy="${r(cy + ly - er * .2 + lid * er * .3)}" r="${er * .17}" fill="#fff"/>`);
      }
      if (lid > 0) { // upper lid in body colour coming down
        const ly2 = cy - er * 1.12 + lid * er * 2.24;
        o.push(`<path d="M${cx - er - 4},${cy - er * 1.3} L${cx + er + 4},${cy - er * 1.3} L${cx + er + 4},${r(ly2)} Q${cx},${r(ly2 + (lid > .9 ? 10 : 4))} ${cx - er - 4},${r(ly2)}Z" fill="${k.col}"/>`);
        o.push(`<path d="M${cx - er},${r(ly2)} Q${cx},${r(ly2 + (lid > .9 ? 10 : 4))} ${cx + er},${r(ly2)}" fill="none" stroke="${OUT}" stroke-width="6" stroke-linecap="round"/>`);
      }
      if (kind === 'thakkali') for (const a of [-.9, -.5, -.1]) o.push(`<path d="M${r(cx + sd * Math.cos(a + 1.57) * er * .1 + sd * er * Math.sin(-a) * .2)},${r(cy - er * 1.05)} l${r(sd * (10 + 8 * (a + 1)))},${-14}" stroke="${OUT}" stroke-width="5" stroke-linecap="round"/>`);
      // brows: inner end height (+ = lower for angry)
      const [ang, lift] = m.brow, by = cy - er * 1.35 - lift, bw = er * 1.05;
      const inner = by - (ang > 0 ? ang * .9 : ang * .9) * -1, outer = by;
      o.push(`<path d="M${cx - sd * bw * .2},${r(by + (-ang) * .9)} Q${cx + sd * bw * .4},${r(by - 10)} ${cx + sd * bw},${r(outer + ang * .2)}" fill="none" stroke="${OUT}" stroke-width="${kind === 'vengayam' ? 13 : 9}" stroke-linecap="round"/>`);
      void inner;
      if (kind === 'pavakkai') o.push(`<circle cx="${cx}" cy="${cy}" r="${er * 1.38}" fill="none" stroke="#3a2a1a" stroke-width="7"/>`);
      if (kind === 'thakkali' || kind === 'urulai') o.push(`<ellipse cx="${cx + sd * er * .6}" cy="${cy + er * 1.55}" rx="${er * .55}" ry="${er * .28}" fill="#ff6f8a" opacity=".55"/>`);
    }
    if (kind === 'pavakkai') o.push(`<path d="M${-ex + k.er * 1.38},${fy} Q0,${fy - 10} ${ex - k.er * 1.38},${fy}" fill="none" stroke="#3a2a1a" stroke-width="7"/>`);
    // mouth
    const my = fy + er * 1.9, mw = k.mw, open = Math.max(0, Math.min(1, st.talk || 0));
    if (kind === 'vengayam') o.push(`<path d="M${-mw * .95},${my - 14} q${mw * .45},-22 ${mw * .95},-4 q${mw * .5},-18 ${mw * .95},4" fill="none" stroke="#1c1010" stroke-width="12" stroke-linecap="round"/><path d="M${-mw * .95},${my - 14} q-14,-2 -18,-20 M${mw * .95},${my - 14} q14,-2 18,-20" fill="none" stroke="#1c1010" stroke-width="9" stroke-linecap="round"/>`);
    const shape = open > .07 ? 'open' : m.mouth;
    if (shape === 'open' || shape === 'o' || shape === 'wail') {
      const oo = shape === 'o' ? .75 : shape === 'wail' ? Math.max(.6, open) : open;
      const w = shape === 'o' ? mw * .42 : mw * (.55 + .3 * oo), hgt = 10 + mw * .75 * oo;
      const smileLift = ['smile', 'grin', 'smug'].includes(st.face) ? .35 : 0;
      o.push(`<path d="M${-w},${my} Q0,${r(my - 10 * smileLift)} ${w},${my} Q${w * .9},${r(my + hgt)} 0,${r(my + hgt * 1.05)} Q${-w * .9},${r(my + hgt)} ${-w},${my}Z" fill="#5a1418" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/>`);
      if (hgt > 22) o.push(`<ellipse cx="0" cy="${r(my + hgt * .78)}" rx="${r(w * .5)}" ry="${r(hgt * .22)}" fill="#ff6f7d"/>`);
      if (smileLift && hgt > 18) o.push(`<path d="M${-w * .75},${my + 2} Q0,${my - 6} ${w * .75},${my + 2} L${w * .7},${my + 9} Q0,${my + 2} ${-w * .7},${my + 9}Z" fill="#fff"/>`);
    } else if (shape === 'smile') o.push(`<path d="M${-mw * .55},${my} Q0,${my + mw * .5} ${mw * .55},${my}" fill="none" stroke="${OUT}" stroke-width="8" stroke-linecap="round"/>`);
    else if (shape === 'grin') o.push(`<path d="M${-mw * .7},${my - 4} Q0,${my + mw * .9} ${mw * .7},${my - 4}Z" fill="#5a1418" stroke="${OUT}" stroke-width="6"/><path d="M${-mw * .6},${my} Q0,${my + 8} ${mw * .6},${my} L${mw * .55},${my + 10} Q0,${my + 16} ${-mw * .55},${my + 10}Z" fill="#fff"/>`);
    else if (shape === 'frown') o.push(`<path d="M${-mw * .5},${my + 16} Q0,${my - 14} ${mw * .5},${my + 16}" fill="none" stroke="${OUT}" stroke-width="8" stroke-linecap="round"/>`);
    else if (shape === 'smirk') o.push(`<path d="M${-mw * .5},${my + 6} Q${mw * .1},${my + 16} ${mw * .6},${my - 12}" fill="none" stroke="${OUT}" stroke-width="8" stroke-linecap="round"/>`);
    else o.push(`<path d="M${-mw * .4},${my + 4} L${mw * .4},${my + 4}" stroke="${OUT}" stroke-width="8" stroke-linecap="round"/>`);
    // tears: juice streams and drops
    if (st.tears > 0) {
      const t = st.t || 0, col = kind === 'thakkali' ? '#ff8f8f' : '#8fd3ff';
      for (const sd of [-1, 1]) {
        const x0 = sd * (ex + er * .4), y0 = fy + er * .9, len = 40 + 140 * st.tears;
        o.push(`<path d="M${x0},${y0} q${sd * 14},${len * .5} ${sd * 4},${len}" fill="none" stroke="${col}" stroke-width="${12 * st.tears + 4}" stroke-linecap="round" opacity=".9"/>`);
        for (let i = 0; i < 3; i++) { const ph = ((t * 1.6 + i / 3) % 1); o.push(`<ellipse cx="${r(x0 + sd * (8 + ph * 30))}" cy="${r(y0 + len + ph * 160)}" rx="9" ry="13" fill="${col}" opacity="${r(st.tears * (1 - ph))}"/>`); }
      }
    }
    return o.join('');
  }

  // arm poses: [upper arm, forearm (absolute)] in degrees from straight down, + = away from the body; per side [left, right]
  function armAngles(pose, t, side) {
    const wob = Math.sin(t * 11) * 22;
    switch (pose) {
      case 'wave': return side > 0 ? [150, 175 + wob] : [18, 22];
      case 'hips': return [48, -70];
      case 'flex': return [92, 185 + Math.sin(t * 8) * 6];
      case 'point': return side > 0 ? [88, 92] : [20, 26];
      case 'up': return [158, 175 + wob * .3];
      case 'cover': return [26, -150];
      case 'cross': return [14, -88];
      case 'shrug': return [62, 130];
      case 'yawn': return side > 0 ? [120, 200] : [20, 24];
      case 'present': return side > 0 ? [70, 60] : [55, 45];
      default: return [16, 22];
    }
  }

  function limbs(kind, k, st, front) {
    const o = [], w = k.w / 2, t = st.t || 0, L = k.arm / 2;
    if (!front) { // legs and feet
      for (const sd of [-1, 1]) {
        const step = st.walk ? Math.sin(t * 14 + (sd > 0 ? Math.PI : 0)) * 18 : 0;
        const hx = sd * Math.min(w * .42, 46), hy = -k.leg;
        o.push(`<path d="M${hx},${hy} L${hx + step * .5},-14" stroke="${OUT}" stroke-width="12" stroke-linecap="round"/>`);
        o.push(`<ellipse cx="${hx + step * .5 + sd * 14}" cy="-10" rx="30" ry="15" fill="#3a2a26" stroke="${OUT}" stroke-width="5"/>`);
      }
      return o.join('');
    }
    for (const sd of [-1, 1]) {
      const [a, f] = armAngles(sd > 0 ? st.arms : (st.armsL || st.arms), t, sd);
      const sx = sd * (kind === 'murungai' ? w + 4 : w * .9), sy = -k.leg - k.h / 2 + (kind === 'murungai' ? -40 : kind === 'pavakkai' ? 30 : 16);
      const rad = (d) => d * Math.PI / 180;
      const ex = sx + sd * Math.sin(rad(a)) * L, ey = sy + Math.cos(rad(a)) * L;
      const hx = ex + sd * Math.sin(rad(f)) * L, hy = ey + Math.cos(rad(f)) * L;
      const bulge = st.arms === 'flex' && kind === 'murungai' ? `<ellipse cx="${r((sx + ex) / 2)}" cy="${r((sy + ey) / 2 - 12)}" rx="26" ry="20" fill="${k.col}" stroke="${OUT}" stroke-width="5"/>` : '';
      o.push(`<path d="M${r(sx)},${r(sy)} Q${r(ex)},${r(ey)} ${r(ex)},${r(ey)} L${r(hx)},${r(hy)}" fill="none" stroke="${OUT}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>${bulge}`);
      o.push(`<circle cx="${r(hx)}" cy="${r(hy)}" r="19" fill="#fff" stroke="${OUT}" stroke-width="6"/>`);
    }
    return o.join('');
  }

  class Veg {
    constructor(parent, kind) {
      this.kind = kind; this.k = KINDS[kind];
      this.root = document.createElementNS(NS, 'g'); parent.appendChild(this.root);
    }
    set(st) {
      const k = this.k, kind = this.kind, t = st.t || 0;
      const s = st.s || 1, dir = st.dir || 1, sq = st.squash || 1;
      const bob = (st.bob ?? 1) * Math.sin(t * 3.1 + (st.phase || 0)) * 5 + (st.talk || 0) * -8;
      const hide = st.hidden ? ' display="none"' : '';
      const body = `<path d="${bodyPath(kind, k)}" fill="${k.col}" stroke="${OUT}" stroke-width="7" stroke-linejoin="round"/>`;
      const fume = st.fume > 0 ? this.fumes(st.fume, t) : '';
      const zz = st.zz ? this.zzz(t) : '';
      this.root.innerHTML =
        `<g${hide} transform="translate(${r(st.x)} ${r(st.y)}) scale(${s * dir} ${s})">` +
        `<ellipse cx="0" cy="0" rx="${k.w * .5 + 20}" ry="18" fill="#000" opacity=".22"/>` +
        `<g transform="translate(0 ${r(bob)}) rotate(${r(st.tilt || 0)} 0 ${-k.leg}) scale(${r(2 - sq)} ${r(sq)})">` +
        limbs(kind, k, st, false) +
        `<g transform="translate(0 ${-k.leg - k.h / 2})">${body}${details(kind, k, st)}<g transform="scale(${dir} 1)">${face(kind, k, st)}</g></g>` +
        limbs(kind, k, st, true) + `</g>${fume}${zz}</g>`;
      return this;
    }
    fumes(p, t) { // onion tear-gas: purple puffs drifting out
      const o = [];
      for (let i = 0; i < 9; i++) {
        const ph = (t * .5 + i / 9) % 1, ang = -2.4 + i * .45, d = 120 + ph * 360 * p;
        o.push(`<circle cx="${r(Math.cos(ang) * d)}" cy="${r(-this.k.leg - this.k.h * .6 + Math.sin(ang) * d * .5 - ph * 80)}" r="${r(26 + ph * 50)}" fill="#c58ae0" opacity="${r(p * .55 * (1 - ph))}"/>`);
      }
      return o.join('');
    }
    zzz(t) {
      const o = [];
      for (let i = 0; i < 3; i++) { const ph = (t * .45 + i / 3) % 1; o.push(`<text x="${r(this.k.w * .45 + ph * 90)}" y="${r(-this.k.leg - this.k.h - 20 - ph * 200)}" font-family="Bangers" font-size="${r(46 + ph * 40)}" fill="#fff" stroke="${OUT}" stroke-width="5" paint-order="stroke" opacity="${r(1 - ph)}">Z</text>`); }
      return o.join('');
    }
  }
  Veg.KINDS = KINDS;
  window.Veg = Veg;
})();
