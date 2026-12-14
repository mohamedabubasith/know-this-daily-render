// The Well Behind Paati's House, part 1: every scene as a function of the episode time t, keyed to TIMELINE
// (scene and line start times from engine/audio.py). Shadow style: ink figures, moonlight, one warm lantern.
(function () {
const K = window.wellKit, F = window.wellFigures, INK = K.INK, f1 = K.f1, clamp = K.clamp, ease = K.ease, spline = K.spline;
const TL = window.TIMELINE, SENT = window.SENT || null;
const SC = id => TL.scenes.find(s => s.id === id);
const L = i => TL.lines[i];
// start of sentence j inside line i (exact once the voices exist, else a fair guess)
const S = (i, j, guess) => L(i).t + (SENT && SENT[i] && SENT[i][j] != null ? SENT[i][j] : L(i).d * guess);
const win = (t, a, b, r = .3) => ease((t - a) / r) * (1 - ease((t - b) / r));
const svg = (d, defs = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920"><defs>${defs}</defs>${d}</svg>`;
const grainVig = (t, id) => `<radialGradient id="${id}v" cx=".5" cy=".5" r=".8"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".75"/></radialGradient>
  <filter id="${id}g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="${(Math.floor(t * 12) % 9) + 1}"/>
  <feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .5 0"/></filter>`;
const finish = id => `<rect width="1080" height="1920" fill="url(#${id}v)"/><rect width="1080" height="1920" filter="url(#${id}g)" opacity=".12" style="mix-blend-mode:overlay"/>`;
const camT = (z, cx, cy) => `translate(${cx} ${cy}) scale(${z.toFixed(4)}) translate(${-cx} ${-cy})`;

// ---------- 1. arrive: dusk, Selvi walks in with her cloth bag and stops to look at the house ----------
function arrive(t) {
  const s = SC('arrive'), u = t - s.start, D = s.end - s.start;
  const wk = clamp(u / 5.4), walking = u < 5.4;
  const x = -110 + (236 + 110) * (1 - Math.pow(1 - wk, 1.6)), step = u * 5.6;
  const bob = walking ? -Math.abs(Math.sin(step)) * 7 : 0;
  // once she stops she leans back a little, looking up at the house
  const lean = walking ? 1.2 : -1.5 - 2.5 * ease((u - 5.6) / 1.2);
  return window.yardShot(u + 40, { dusk: 1, cam: { z0: 1, z1: 1.06, dur: D, cx: 520, cy: 1400 }, sel: { x, y: 1790 + bob, mode: walking ? 'walk' : 'bag', step, lean },
    flinch: 0, bk: { b0: 999, bd: 1 }, peek: false, win: .35, lantern: false, hs: 'translate(30 72) scale(.95)' });
}

// ---------- 2. warn: the old neighbour at the gate tells her to keep away from the well at night ----------
const NB = { x: 860, y: 1800, sc: 1.05 };
function warn(t) {
  const s = SC('warn'), u = t - s.start, D = s.end - s.start;
  const raise = win(t, L(1).t + .1, L(1).t + L(1).d - .1, .45);
  const ask = win(t, L(2).t - .1, L(2).t + L(2).d + .4, .3);
  return window.yardShot(u + 50, { dusk: .75, cam: { z0: 1.12, z1: 1.16, dur: D, cx: 560, cy: 1520 }, sel: { mode: 'bag', lean: -1 + 2.2 * ask },
    flinch: 0, bk: { b0: 999, bd: 1 }, peek: false, win: .45, lantern: false, nb: Object.assign({ alpha: 1, raise }, NB), gate: { x: 950, y: 1800 } });
}

// ---------- 3. gone: she looks back at the house; when she turns again the gate is empty ----------
function gone(t) {
  const s = SC('gone'), u = t - s.start, D = s.end - s.start, turn = S(3, 1, .42);
  const back = t >= turn;                      // the moment she turns back round
  let d = window.yardShot(u + 60, { dusk: .6, cam: { z0: 1.16, z1: 1.24, dur: D + 2, cx: 640, cy: 1540 },
    sel: { mode: 'bag', lean: back ? -2.5 : -1, flip: !back, x: back ? 236 : 250 }, flinch: 0, bk: { b0: 999, bd: 1 }, peek: false, win: .55, lantern: false,
    nb: back ? null : Object.assign({ alpha: 1, raise: 0 }, NB), gate: { x: 950, y: 1800 } });
  if (back) {
    // a curl of mist where she stood, thinning out
    const k = clamp((t - turn) / 3.2), op = .7 * (1 - k * k);
    const mist = `<g opacity="${f1(op)}" transform="translate(${f1(860 - k * 20)} ${f1(1500 - k * 90)})"><ellipse rx="${f1(110 + k * 90)}" ry="${f1(240 + k * 60)}" fill="#8e9cc6" filter="url(#gMist)"/></g>`;
    d = d.replace('</svg>', `<defs><filter id="gMist" x="-80%" y="-80%" width="260%" height="260%"><feTurbulence type="fractalNoise" baseFrequency=".012" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="90"/><feGaussianBlur stdDeviation="22"/></filter></defs>${mist}</svg>`);
  }
  return d;
}

// ---------- Selvi lying on her mat, sitting up (torso turns about the hip) ----------
function selviBed(sit, t) {
  const br = Math.sin(t * 1.7) * 2;
  const torso = [
    [0, -390], [30, -376], [42, -352], [44, -338], [47, -330], [56, -318], [47, -311], [50, -306], [45, -301], [48, -296], [43, -289], [44, -281],
    [27, -270], [21, -256], [27, -241], [40, -218], [55 + br * .3, -185], [56, -166], [44, -148], [36, -116], [42, -80], [56, -30], [70, 0], [10, 10],
    [-50, 10], [-50, -30], [-46, -50], [-32, -110], [-36, -170], [-34, -230], [-24, -265], [-36, -300], [-44, -332], [-38, -370],
  ];
  let braid = '', jas = '';
  for (let k = 0; k < 13; k++) { const v = k / 12, x = -40 - v * 10, y = -320 + v * 230, r = 12 - v * 3;
    braid += `<ellipse cx="${f1(x + (k % 2 ? 2 : -2))}" cy="${f1(y)}" rx="${f1(r)}" ry="${f1(r * 1.25)}" transform="rotate(${k % 2 ? 20 : -20} ${f1(x)} ${f1(y)})" fill="${INK}"/>`; }
  for (let k = 0; k < 10; k++) { const v = k / 9; jas += `<circle cx="${f1(-34 - v * 12 + Math.sin(k * 1.7) * 3)}" cy="${f1(-346 + v * 90)}" r="${k % 3 ? 5 : 6}" fill="#e9eef8" opacity=".9"/>`; }
  // her hand pressing on the mat as she rises
  const arm = `<path d="M-6,-236 Q-10,-160 10,-110 Q30,-60 60,-14 L46,-4 Q14,-50 -8,-104 Q-30,-160 -22,-230 Z" fill="${INK}"/>`;
  const ang = -84 + 80 * sit;
  const legs = `<path d="${spline([[0, -64], [90, -66], [200, -52], [320, -40], [410, -30], [452, -14], [456, 0], [0, 0]], true)}" fill="${INK}"/><path d="M448,-8 Q470,-12 476,0 L448,2 Z" fill="${INK}"/>`;
  return legs + `<g transform="rotate(${f1(ang)} 0 0)">${braid}<path d="${spline(torso, true)}" fill="${INK}"/>${arm}${jas}</g>`;
}

// ---------- 4. midnight: the wall clock reaches twelve; Selvi wakes and sits up ----------
function midnight(t) {
  const s = SC('midnight'), u = t - s.start, D = s.end - s.start;
  const z = 1 + .05 * ease(u / D);
  const sit = ease((t - S(4, 1, .45) - .1) / 1.0);         // she sits up on the second sentence, "exactly twelve"
  const mHand = u < .2 ? -6 : 0;                             // the minute hand clicks onto twelve with the first chime
  const pend = Math.sin(u * Math.PI) * 14;
  let d = `<g transform="${camT(z, 540, 1200)}">`;
  d += `<rect width="1080" height="1920" fill="url(#mWall)"/>`;
  // barred window with the moonlit sky and a palm outside
  d += `<rect x="110" y="380" width="330" height="420" fill="url(#mSky)"/><circle cx="350" cy="480" r="70" fill="#efe8d0" opacity=".85"/>
    <path d="M110,800 Q200,700 230,560 M230,560 q-60,-20 -120,10 M230,560 q50,-40 120,-30 M230,560 q-30,-50 -90,-60 M230,560 q40,-10 70,40" stroke="#081026" stroke-width="10" fill="none"/>`;
  for (let k = 0; k < 6; k++) d += `<rect x="${130 + k * 56}" y="380" width="14" height="420" fill="${INK}"/>`;
  d += `<path d="M90,360 h370 v460 h-370 z M110,380 v420 h330 v-420 z" fill="#05070f" fill-rule="evenodd"/><rect x="80" y="810" width="390" height="22" fill="#05070f"/>`;
  // moonbeam falling across the floor onto her mat, dust in it
  d += `<path d="M110,800 L440,800 L1000,1720 L330,1760 Z" fill="url(#mBeam)" opacity=".55"/>`;
  for (let k = 0; k < 18; k++) { const px = 300 + ((k * 173) % 500) + Math.sin(u * .6 + k) * 18, py = 900 + ((k * 311) % 700) + ((u * 22 + k * 40) % 60);
    d += `<circle cx="${f1(px)}" cy="${f1(py)}" r="${k % 3 ? 2 : 3}" fill="#dfe6ff" opacity="${f1(.18 + .15 * Math.sin(u * 2 + k))}"/>`; }
  // the pendulum wall clock
  d += `<rect x="690" y="300" width="220" height="640" rx="14" fill="#07090f"/><path d="M680,300 L800,240 L920,300 Z" fill="#07090f"/>
    <circle cx="800" cy="430" r="86" fill="#cfc8ae"/><circle cx="800" cy="430" r="86" fill="none" stroke="#3a2e1c" stroke-width="6"/>`;
  for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; d += `<path d="M${f1(800 + Math.sin(a) * 70)},${f1(430 - Math.cos(a) * 70)}L${f1(800 + Math.sin(a) * 78)},${f1(430 - Math.cos(a) * 78)}" stroke="#2a2216" stroke-width="${k % 3 ? 4 : 8}"/>`; }
  d += `<path d="M800,430 L800,372" stroke="#120e08" stroke-width="9" stroke-linecap="round"/>
    <path d="M800,430 L800,356" stroke="#120e08" stroke-width="5" stroke-linecap="round" transform="rotate(${mHand} 800 430)"/><circle cx="800" cy="430" r="7" fill="#120e08"/>
    <rect x="730" y="560" width="140" height="340" fill="#111726"/>
    <g transform="rotate(${f1(pend)} 800 560)"><path d="M800,560 L800,820" stroke="#b08a3a" stroke-width="5"/><circle cx="800" cy="840" r="30" fill="#c9a24a"/><circle cx="792" cy="832" r="9" fill="#f3dc96" opacity=".8"/></g>`;
  // floor, mat and pillow
  d += `<rect y="1300" width="1080" height="620" fill="url(#mFloor)"/>
    <path d="M60,1520 L1020,1520 L1070,1660 L10,1660 Z" fill="#1b2140"/>`;
  for (let k = 0; k < 11; k++) d += `<path d="M${70 + k * 94},1522 L${30 + k * 100},1658" stroke="#0e1226" stroke-width="3"/>`;
  d += `<path d="M110,1520 L440,1520 L1000,1720 L330,1760 Z" fill="#9fb2ea" opacity=".12"/>`;
  d += `<ellipse cx="150" cy="1560" rx="100" ry="26" fill="#2a3158"/>`;
  // moonlit copy behind her so her outline reads on the mat
  const bed = selviBed(sit, u);
  d += `<g transform="translate(470 1590) scale(1.35)"><g transform="translate(-4 -4)" opacity=".7">${bed.replace(/#03040a/g, '#7d8cc2').replace(/#e9eef8/g, '#7d8cc2')}</g>${bed}</g>`;
  // moonlight edge on her when she sits into the beam
  d += `</g>`;
  return svg(d + finish('m'), `<linearGradient id="mWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05070f"/><stop offset=".6" stop-color="#0b1022"/><stop offset="1" stop-color="#070a16"/></linearGradient>
    <linearGradient id="mSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2a5a"/><stop offset="1" stop-color="#5a6ea8"/></linearGradient>
    <linearGradient id="mBeam" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#9fb2ea" stop-opacity=".5"/><stop offset="1" stop-color="#9fb2ea" stop-opacity="0"/></linearGradient>
    <linearGradient id="mFloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a0d1c"/><stop offset="1" stop-color="#020308"/></linearGradient>` + grainVig(u, 'm'));
}

// ---------- Selvi seen from behind: head, braid with jasmine, shoulders, her right hand holding the lantern up ----------
function backSelvi(t, lampOn, rim) {
  const flick = .5 + .3 * Math.sin(t * 13.1) + .2 * Math.sin(t * 29.7 + 1.3);
  const shape = c => `<ellipse cx="0" cy="0" rx="84" ry="98" fill="${c}"/><path d="M-80,10 q-12,8 -6,26 q8,4 10,-4 z M80,10 q12,8 6,26 q-8,4 -10,-4 z" fill="${c}"/>
    <path d="M-86,40 l0,26 M86,40 l0,26" stroke="${c}" stroke-width="3"/><path d="M-94,64 q8,-10 16,0 q-8,14 -16,0z M78,64 q8,-10 16,0 q-8,14 -16,0z" fill="${c}"/>
    <rect x="-44" y="70" width="88" height="100" fill="${c}"/>
    <path d="M-44,150 Q-150,168 -232,228 Q-300,276 -306,430 L-306,760 L306,760 L306,430 Q300,276 232,228 Q150,168 44,150 Z" fill="${c}"/>
    <path d="M220,250 Q300,240 330,170 Q348,120 340,70 L312,66 Q312,120 296,160 Q262,214 200,224 Z" fill="${c}"/>`;
  let braid = '', jas = '';
  for (let k = 0; k < 16; k++) { const v = k / 15, x = Math.sin(v * 2 + t * .8) * 4, y = 60 + v * 470, r = 15 - v * 4;
    braid += `<ellipse cx="${f1(x + (k % 2 ? 3 : -3))}" cy="${f1(y)}" rx="${f1(r)}" ry="${f1(r * 1.25)}" transform="rotate(${k % 2 ? 22 : -22} ${f1(x)} ${f1(y)})" fill="${INK}"/>`; }
  for (let k = 0; k < 14; k++) { const v = k / 13; jas += `<circle cx="${f1((k % 2 ? 9 : -9) + Math.sin(v * 2) * 3)}" cy="${f1(10 + v * 150)}" r="${k % 3 ? 6 : 7}" fill="#e9eef8" opacity=".92"/>`; }
  const lan = window.wellSelvi.lantern(t, flick, 0).svg;
  let d = '';
  if (rim) d += `<g transform="translate(${rim[0]} ${rim[1]})" opacity="${rim[3] ?? .8}" style="filter:url(#bsGlow)">${shape(rim[2])}</g>`;
  d += shape(INK) + braid + jas;
  if (lampOn) d += `<circle cx="326" cy="120" r="${f1(230 + 20 * flick)}" fill="url(#bsWarm)"/><g transform="translate(326 52)">${lan}</g><circle cx="326" cy="114" r="${f1(60 + 8 * flick)}" fill="url(#bsWarm)"/>`;
  return d;
}
const bsDefs = `<radialGradient id="bsWarm"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".8"/><stop offset=".3" stop-color="#ff9e45" stop-opacity=".35"/><stop offset="1" stop-color="#ff7a20" stop-opacity="0"/></radialGradient>
  <linearGradient id="glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd98a"/><stop offset=".6" stop-color="#ffb04a"/><stop offset="1" stop-color="#e2731e"/></linearGradient>
  <filter id="bsGlow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter>`;

// ---------- 5. creak: from the window, the pulley turns and the rope moves with nobody at the well ----------
function creak(t) {
  const s = SC('creak'), u = t - s.start, D = s.end - s.start;
  // the rope moves in two pulls, with the two creaks
  const pull = ease(clamp(u / 1.1)) * .9 + ease(clamp((u - 1.2) / 1.1)) * .9;
  const z = 1 + .06 * ease(u / D);
  const yard = window.yardShot(u + 70, { dusk: 0, cam: { z0: 1, z1: 1, dur: 10 }, sel: null, flinch: 0, bk: { b0: 999, bd: 1 }, rot: pull * 2.2, peek: false, win: 1, lantern: false });
  const inner = yard.replace('<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">', '<svg x="150" y="250" width="780" height="1010" viewBox="150 640 900 1166" preserveAspectRatio="xMidYMid slice">');
  let d = `<g transform="${camT(z, 540, 900)}">` + inner;
  // the thick wall round the window, the wooden frame, the bars, shutters folded back
  d += `<path d="M-100,-100 H1180 V2020 H-100 Z M150,250 V1260 H930 V250 Z" fill="url(#cWall)" fill-rule="evenodd"/>
    <path d="M128,228 H952 V1282 H128 Z M150,250 V1260 H930 V250 Z" fill="#07060a" fill-rule="evenodd"/>
    <path d="M150,250 L60,180 L60,1330 L150,1260 Z M930,250 L1020,180 L1020,1330 L930,1260 Z" fill="#0c0a10"/>`;
  for (let k = 0; k < 6; k++) d += `<rect x="${200 + k * 132}" y="250" width="22" height="1010" fill="${INK}"/>`;
  d += `<rect x="110" y="1260" width="860" height="40" fill="#07060a"/>`;
  // lantern warmth on the left edges of the bars and the sill
  d += `<g opacity=".35">${[1, 2, 3].map(k => `<rect x="${200 + k * 132}" y="1080" width="3" height="180" fill="#ff9a48"/>`).join('')}<rect x="300" y="1258" width="560" height="4" fill="#ff9a48"/></g>`;
  // Selvi from behind at the window, her lantern raised
  d += `<g transform="translate(400 1470) scale(1.15)">${backSelvi(u, true, [4, -5, '#8fa0d6', .55])}</g>`;
  d += `</g>`;
  return svg(d + finish('c'), `<linearGradient id="cWall" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0d0b10"/><stop offset=".5" stop-color="#16121a"/><stop offset="1" stop-color="#0a090d"/></linearGradient>` + bsDefs + grainVig(u, 'c'));
}

// ---------- 6. well: she calls out; nobody holds the rope; the full bucket comes up in four pulls ----------
function well(t) {
  const s = SC('well'), u = t - s.start, D = s.end - s.start;
  const b0 = L(7).t - s.start - .05, bd = L(7).d + .3;
  const flinch = ease((u - b0 - .15) / .35) * (1 - ease((u - b0 - 1.6) / 1.6));
  const call = win(t, L(6).t - .1, L(6).t + L(6).d + .2, .3);
  return window.yardShot(u + 80, { toff: 80, cam: { z0: .99, z1: 1.09, dur: D }, sel: { lean: -1.5 + 2.6 * call }, flinch, bk: { b0, bd }, rot: Math.sin(u * 5) * .12 * call, peek: false, win: .8 });
}

// ---------- 7. anklet: close on the bucket at the rim; her hand lifts a silver anklet out of the water ----------
function anklet(t) {
  const s = SC('anklet'), u = t - s.start, D = s.end - s.start;
  const t8 = L(8).t, d8 = L(8).d;
  const reach = ease(clamp((t - t8 + .3) / (d8 * .35))), dip = ease(clamp((t - t8 - d8 * .33) / (d8 * .2))), lift = ease(clamp((t - t8 - d8 * .58) / (d8 * .38)));
  const flick = .5 + .3 * Math.sin(u * 13.1) + .2 * Math.sin(u * 29.7 + 1.3);
  const z = 1 + .14 * ease(u / D), BX = 540, TOP = 880, WT = 250, BOT = 1300, BW = 200;
  // the wrist: reaches over the bucket, goes down into the water, comes up holding the anklet
  const W = [-80 + 600 * reach, 700 + 90 * reach + 190 * dip * (1 - lift) - 330 * lift];
  W[0] -= 20 * lift;
  const hold = lift > .02, sway = Math.sin(u * 2.3) * 10 * lift;
  let d = `<g transform="${camT(z, 520, 760)}">`;
  d += `<rect width="1080" height="1920" fill="url(#aSky)"/><circle cx="900" cy="300" r="420" fill="url(#aHalo)"/><circle cx="900" cy="300" r="200" fill="#efe8d0" opacity=".92"/>`;
  // the rope from the handle up to the pulley out of frame
  d += `<path d="M${BX},${TOP - 250} L${BX + 10},-40" stroke="#0a0c14" stroke-width="9"/>`;
  // the bucket sitting on the stone rim: handle, pail, two iron bands, moon on its right edge, lantern on its left
  d += `<path d="M${BX - WT + 14},${TOP + 14} Q${BX},${TOP - 380} ${BX + WT - 14},${TOP + 14}" stroke="${INK}" stroke-width="16" fill="none"/>
    <path d="M${BX - WT},${TOP} L${BX + WT},${TOP} L${BX + BW},${BOT} L${BX - BW},${BOT} Z" fill="#06070d"/>
    <path d="M${BX - WT + 10},${TOP + 90} L${BX + WT - 10},${TOP + 90} M${BX - BW - 18},${BOT - 70} L${BX + BW + 18},${BOT - 70}" stroke="#161b2c" stroke-width="14"/>
    <path d="M${BX + WT - 3},${TOP + 6} L${BX + BW},${BOT}" stroke="#b4c2ea" stroke-width="6" opacity=".75"/>
    <path d="M${BX - WT + 3},${TOP + 6} L${BX - BW},${BOT}" stroke="#ff9a48" stroke-width="6" opacity="${f1(.5 + .25 * flick)}"/>`;
  d += `<ellipse cx="${BX}" cy="${TOP}" rx="${WT}" ry="56" fill="#0c1636"/><ellipse cx="${BX + 60}" cy="${TOP - 6}" rx="90" ry="16" fill="#dfe6ff" opacity="${f1(.35 + .12 * Math.sin(u * 3))}"/>`;
  const rt = t - (t8 + d8 * .4);
  if (rt > 0) for (let k = 0; k < 3; k++) { const r = (rt * 130 + k * 60) % 230; d += `<ellipse cx="${BX - 20}" cy="${TOP + 4}" rx="${f1(r)}" ry="${f1(r * .22)}" fill="none" stroke="#a9bbef" stroke-width="3" opacity="${f1(.6 * (1 - r / 230))}" clip-path="url(#aWater)"/>`; }
  d += `<ellipse cx="${BX}" cy="${TOP}" rx="${WT}" ry="56" fill="none" stroke="#0a0b12" stroke-width="12"/><path d="M${BX - WT + 30},${TOP + 40} Q${BX},${TOP + 70} ${BX + WT - 30},${TOP + 40}" stroke="#b4c2ea" stroke-width="3" fill="none" opacity=".45"/>`;
  // the stone parapet the bucket sits on, lantern light on its left
  d += `<path d="M-100,1290 Q${BX},1380 1180,1290 L1180,2020 L-100,2020 Z" fill="${INK}"/><path d="M-100,1290 Q${BX},1380 1180,1290" stroke="#8f9fd0" stroke-width="3" fill="none" opacity=".4"/>`;
  for (let r = 0; r < 4; r++) for (let k = 0; k < 7; k++) { const x = -60 + k * 180 + (r % 2) * 90, y = 1420 + r * 130; d += `<path d="M${x},${y} h150 M${x + 150},${y} v120" stroke="#141826" stroke-width="5"/>`; }
  d += `<ellipse cx="40" cy="1400" rx="560" ry="320" fill="url(#aWarm)" opacity="${f1(.6 + .15 * flick)}"/>`;
  // her forearm reaching in from the lower left over the rim, bangles at the wrist; moon on its top edge
  const E = [-180, 1560], C = [W[0] * .45 - 40, W[1] - 140 + 200 * lift];
  const B = q => [(1 - q) * (1 - q) * E[0] + 2 * q * (1 - q) * C[0] + q * q * W[0], (1 - q) * (1 - q) * E[1] + 2 * q * (1 - q) * C[1] + q * q * W[1]];
  const Lf = [], Rt = [];
  for (let k = 0; k <= 24; k++) { const q = k / 24, p0 = B(Math.max(0, q - .01)), p1 = B(Math.min(1, q + .01)), dx = p1[0] - p0[0], dy = p1[1] - p0[1], n = Math.hypot(dx, dy) || 1;
    const w = (88 - 40 * q) / 2, [x, y] = B(q); Lf.push([x - dy / n * w, y + dx / n * w]); Rt.push([x + dy / n * w, y - dx / n * w]); }
  const armPoly = 'M' + Lf.concat(Rt.reverse()).map(p => f1(p[0]) + ',' + f1(p[1])).join('L') + 'Z';
  const tg = B(.97), ang = Math.atan2(W[1] - tg[1], W[0] - tg[0]) * 180 / Math.PI;
  const bangles = [0, 1, 2].map(k => `<path d="M${-14 - k * 13},-27 q-7,27 0,54" stroke="#ffb060" stroke-width="5" fill="none" opacity="${f1(.6 + .2 * flick)}"/>`).join('');
  const handOpen = c => `<ellipse cx="34" cy="0" rx="40" ry="28" fill="${c}"/>` + [-19, -6, 7, 19].map((y, k) => `<rect x="52" y="${y - 6}" width="${[54, 64, 62, 50][k]}" height="13" rx="6.5" fill="${c}" transform="rotate(${(k - 1.5) * 5} 52 ${y})"/>`).join('') +
    `<rect x="16" y="-40" width="50" height="14" rx="7" fill="${c}" transform="rotate(-28 16 -34)"/>`;
  const fist = c => `<ellipse cx="34" cy="2" rx="44" ry="36" fill="${c}"/>` + [0, 1, 2, 3].map(k => `<circle cx="${70 - k * 2}" cy="${-22 + k * 15}" r="11" fill="${c}"/>`).join('') + `<rect x="26" y="-44" width="44" height="16" rx="8" fill="${c}" transform="rotate(14 26 -36)"/>`;
  const handG = (c) => `<g transform="translate(${f1(W[0])} ${f1(W[1])}) rotate(${f1(hold ? 70 : ang)})">${hold ? fist(c) : handOpen(c)}</g>`;
  const arm = `<g transform="translate(-3 -5)" opacity=".55"><path d="${armPoly}" fill="#8f9fd0"/>${handG('#8f9fd0')}</g><path d="${armPoly}" fill="${INK}"/>${handG(INK)}
    <g transform="translate(${f1(W[0])} ${f1(W[1])}) rotate(${f1(hold ? 70 : ang)})">${bangles}</g>`;
  // the anklet: a silver chain hanging from her fist in a long loop, little bells all round it, water dripping
  let ank = '';
  if (hold) {
    const P = [W[0] + 30, W[1] + 64], H = 310, Wd = 110, pts = [];
    for (let k = 0; k <= 30; k++) { const a = k / 30 * Math.PI * 2, x = Math.cos(a), y = Math.sin(a) * Math.pow(Math.abs(Math.sin(a / 2)), 1.2);
      const dy = (1 - x) / 2; pts.push([P[0] + y * Wd + sway * dy, P[1] + dy * H]); }
    ank += `<path d="${spline(pts, false)}" stroke="#d8e0f2" stroke-width="6" fill="none"/><path d="${spline(pts, false)}" stroke="#ffffff" stroke-width="2.5" fill="none" stroke-dasharray="4 8"/>`;
    for (let k = 3; k < 29; k += 2) { const [bx, by] = pts[k], g = .5 + .5 * Math.sin(u * 7 + k * 1.3);
      ank += `<circle cx="${f1(bx)}" cy="${f1(by + 14)}" r="11" fill="#c9d3ea"/><circle cx="${f1(bx - 3)}" cy="${f1(by + 9)}" r="3.5" fill="#fff" opacity="${f1(.5 + .5 * g)}"/><path d="M${f1(bx - 5)},${f1(by + 18)} h10" stroke="#4a5060" stroke-width="2.5"/>`;
      if (g > .93) ank += `<path d="M${f1(bx)},${f1(by - 8)} v40 M${f1(bx - 20)},${f1(by + 12)} h40" stroke="#fff" stroke-width="2.5" opacity=".9"/>`; }
    for (let k = 0; k < 4; k++) { const ph = (u * 1.3 + k * .27) % 1, x = P[0] + sway + [-36, 4, 30, -12][k], y = P[1] + H + 10 + ph * ph * 520;
      if (y < TOP - 40) ank += `<path d="M${f1(x)},${f1(y)} q6,12 0,18 q-6,-6 0,-18z" fill="#cfe0ff" opacity="${f1(.85 - ph * .5)}"/>`; }
  }
  d += hold ? arm + ank : `<g clip-path="url(#aAbove)">${arm}</g>`;
  d += `</g>`;
  return svg(d + finish('a'), `<linearGradient id="aSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#060a1a"/><stop offset=".5" stop-color="#18234c"/><stop offset="1" stop-color="#2c3a70"/></linearGradient>
    <radialGradient id="aHalo"><stop offset="0" stop-color="#dfe6ff" stop-opacity=".5"/><stop offset="1" stop-color="#9fb0e0" stop-opacity="0"/></radialGradient>
    <radialGradient id="aWarm"><stop offset="0" stop-color="#ffb060" stop-opacity=".5"/><stop offset="1" stop-color="#ff7a20" stop-opacity="0"/></radialGradient>
    <clipPath id="aWater"><ellipse cx="${BX}" cy="${TOP}" rx="${WT - 8}" ry="50"/></clipPath>
    <clipPath id="aAbove"><path d="M-300,-300 H1400 V2200 H-300 Z M${BX - WT + 8},${TOP} A${WT - 8} 50 0 0 0 ${BX + WT - 8},${TOP} L${BX + BW},${BOT} L${BX - BW},${BOT} Z" clip-rule="evenodd"/></clipPath>` + grainVig(u, 'a'));
}

// ---------- 8. end: a second anklet jingles inside the house; a shadow passes the back-room window ----------
function end(t) {
  const s = SC('end'), u = t - s.start, cut = 1.9;
  if (u < cut) {
    const flinch = ease((u - .5) / .3) * (1 - ease((u - 1.4) / 1));
    return window.yardShot(u + 90, { cam: { z0: 1.06, z1: 1.12, dur: cut, cx: 640, cy: 1440 }, flinch, bk: { b0: -99, bd: 1 }, peek: false, win: 1.4 + .6 * Math.sin(u * 3) });
  }
  const v = u - cut, D = s.end - s.start - cut;
  const z = 1 + .1 * ease(v / D);
  const flick = .6 + .25 * Math.sin(v * 9.3) + .15 * Math.sin(v * 23.1);
  const pass = clamp((t - (L(10).t + L(10).d * .25)) / (L(10).d * .7 + .6));
  let d = `<g transform="${camT(z, 550, 880)}">`;
  d += `<rect width="1080" height="1920" fill="url(#eWall)"/>`;
  for (let r = 0; r < 12; r++) for (let k = 0; k < 6; k++) { const x = -40 + k * 220 + (r % 2) * 110, y = 400 + r * 96; d += `<path d="M${x},${y} h210 M${x + 210},${y} v90" stroke="#06080f" stroke-width="5"/>`; }
  let tiles = 'M-60,420';
  for (let x = -60; x < 1160; x += 40) tiles += ` L${x + 20},440 L${x + 40},420`;
  d += `<path d="M-60,140 L1160,220 L1160,420 ${tiles.slice(1).replace(/^-60,420/, '')} L-60,420 Z" fill="#05060b"/>`;
  // the room inside: lamp-lit, flickering; the shadow passes behind the bars
  const WX0 = 300, WY0 = 640, WW = 500, WH = 470;
  d += `<rect x="${WX0}" y="${WY0}" width="${WW}" height="${WH}" fill="url(#eRoom)" opacity="${f1(.85 + .15 * flick)}"/>`;
  if (pass > 0 && pass < 1) {
    const px = WX0 - 220 + pass * (WW + 440);
    d += `<g clip-path="url(#eWin)"><g transform="translate(${f1(px)} ${WY0 + WH + 420}) scale(1.05)" opacity=".92">${F.presence('#1a0c06')}</g></g>`;
  }
  for (let k = 0; k < 6; k++) d += `<rect x="${WX0 + 34 + k * 82}" y="${WY0}" width="18" height="${WH}" fill="${INK}"/>`;
  d += `<path d="M${WX0 - 30},${WY0 - 30} h${WW + 60} v${WH + 60} h-${WW + 60} z M${WX0},${WY0} v${WH} h${WW} v-${WH} z" fill="#0a0705" fill-rule="evenodd"/><rect x="${WX0 - 50}" y="${WY0 + WH + 30}" width="${WW + 100}" height="26" fill="#0a0705"/>`;
  // warm light spilling out onto the wall round the window
  d += `<ellipse cx="${WX0 + WW / 2}" cy="${WY0 + WH / 2}" rx="520" ry="480" fill="url(#eSpill)" opacity="${f1(.5 + .2 * flick)}"/>`;
  d += `<rect y="1500" width="1080" height="420" fill="#03040a"/>`;
  // Selvi from behind, watching, the window light on her edges
  const tilt = ease((t - L(10).t) / .5) * -2;
  d += `<g transform="translate(250 1560) rotate(${f1(tilt)}) scale(1.2)">${backSelvi(v, true, [-3, -6, '#ffa64d', .5 + .2 * flick])}</g>`;
  d += `</g>`;
  return svg(d + finish('e'), `<linearGradient id="eWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0f20"/><stop offset="1" stop-color="#05070f"/></linearGradient>
    <radialGradient id="eRoom" cx=".45" cy=".55" r=".7"><stop offset="0" stop-color="#ffc06a"/><stop offset=".5" stop-color="#e8782a"/><stop offset="1" stop-color="#5a2208"/></radialGradient>
    <radialGradient id="eSpill"><stop offset="0" stop-color="#ff9a3c" stop-opacity=".35"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient>
    <clipPath id="eWin"><rect x="${WX0}" y="${WY0}" width="${WW}" height="${WH}"/></clipPath>
    <filter id="ghostBlur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="7"/></filter>` + bsDefs + grainVig(v, 'e'));
}

const DRAW = { arrive, warn, gone, midnight, creak, well, anklet, end };
window.episodeFrame = function (t) {
  const sc = TL.scenes.find(s => t >= s.start && t < s.end) || TL.scenes[TL.scenes.length - 1];
  return { id: sc.id, svg: DRAW[sc.id](t), u: t - sc.start };
};
})();
