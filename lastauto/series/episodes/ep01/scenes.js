// The Last Auto to Madurai (கடைசி ஆட்டோ), episode 1. Every time is keyed to the voice lines (L0..L9).
// Cast: Murugan (old auto driver), Malli (the woman in the white saree), the narrator (never on screen).
// Rules this file keeps, so the acting matches the words:
//  - a mouth opens only while its own character's line is playing, and follows that line's voice level (MOUTH);
//  - the narrator never moves a mouth; when the narrator or a radio speaks, every face on screen is shut;
//  - each gesture starts at the sentence it belongs to (SENT gives where each sentence of a line starts).
window.buildEpisode = (world, S) => {
  const { scene, ov, T, ups, clamp, eout } = S;
  const TL = window.TIMELINE, WHO = window.WHO, MOUTH = window.MOUTH || [], SENT = window.SENT || [];
  const P = Toon.P;
  Object.assign(Toon.FACES, {
    fear: {b: [-10, -6], eye: 'wide', m: 'frown'},
    eerie: {b: [3, -3], eye: 'open', m: 'smile'},
    downcast: {b: [0, 0], eye: 'down', m: 'flat'},
    calm: {b: [0, 0], eye: 'open', m: 'flat'},
    surprise: {b: [-13, -11], eye: 'wide', m: 'flat'},
    tired: {b: [-2, 3], eye: 'squint', m: 'flat'},
  });

  // ---------- time helpers ----------
  const lineOf = (t) => TL.lines.findIndex((l) => t >= l.t && t < l.t + l.d);
  const talk = (who, t) => {
    const i = lineOf(t);
    if (i < 0 || WHO[i] !== who) return 0;
    const m = MOUTH[i] || [], f = Math.floor((t - TL.lines[i].t) * 30);
    return m[f] || 0;
  };
  const VIS = window.VIS || [];
  // what a character's mouth is doing now: talk = how open (only during its own line), vis = shape of the sound
  const say = (who, t) => {
    const i = lineOf(t);
    if (i < 0 || WHO[i] !== who) return {talk: 0, vis: 'A'};
    const f = Math.floor((t - TL.lines[i].t) * 30), v = (VIS[i] || '')[f] || '-';
    if (v === '-') return {talk: 0, vis: 'A'};
    return {talk: clamp(.3 + .7 * (talk(who, t) || 0)), vis: v};
  };
  const S2T = (i) => +(sent(i, 1)).toFixed(3);   // a time number for FX.cam keys
  const breath = (t, k = 1) => Math.sin(t * 2.1) * 1.4 * k;
  const sent = (i, j) => TL.lines[i].t + ((SENT[i] || [])[j] ?? TL.lines[i].d * j / 2);   // when sentence j of line i starts
  const blink = (t, seed) => { const p = (t + seed * 1.37) % 3.6; return p < 0.06 ? 1 : p < 0.11 ? 0.5 : 0; };
  const lerp = (a, b, k) => a + (b - a) * k;
  const prog = (t, a, b) => clamp((t - (typeof a === 'number' ? a : T(a))) / ((typeof b === 'number' ? b : T(b)) - (typeof a === 'number' ? a : T(a))));
  const live = (sc) => (t) => t >= T(sc.id) && t < T(sc.id + 'e');
  const NSs = 'http://www.w3.org/2000/svg';
  const G = (parent, attrs = {}) => { const g = document.createElementNS(NSs, 'g'); for (const k in attrs) g.setAttribute(k, attrs[k]); parent.appendChild(g); return g; };
  const html = (g, s) => { g.innerHTML = s; };
  const OL = '#120d14';
  const shake = (t, amp, f = 31) => amp * (Math.sin(t * f) * .6 + Math.sin(t * f * 1.7 + 1) * .4);

  // ---------- characters ----------
  const MURUGAN = {skin: '#7a4a2e', skinD: '#5c3420', shirt: '#b49b5e', shirtD: '#8c7444', top: 'shirt', legs: 'pants', pants: '#ece6d6',
    shoe: '#7a4a2e', shoeD: '#5c3420', sole: '#3a2a20', hair: '#e6e2da', stache: '#f2efe8', num: null, trim: '#b49b5e', build: 1.05};
  const MALLI = {skin: '#cdb3a0', skinD: '#ab8f7c', shirt: '#f3f0e8', shirtD: '#d9d3c4', top: 'tee', legs: 'pants', pants: '#f3f0e8', pantW: 26,
    skirtColor: '#f3f0e8', shoe: '#cdb3a0', shoeD: '#ab8f7c', sole: '#ab8f7c', hair: '#15101a', braid: true, jasmine: true,
    pallu: '#ebe6da', palluBorder: '#c9a227', pale: true, num: null, trim: '#f3f0e8', build: .86};
  const DRIVE = {tor: 8, hd: -2, turn: .3, nua: 80, nfa: 12, fua: 74, ffa: 18, nth: 90, nsh: -90, fth: 86, fsh: -88, hand: 'fist', fhand: 'fist'};
  const SIT = {tor: 2, hd: 0, turn: .3, nua: 14, nfa: 70, fua: 10, ffa: 76, nth: 90, nsh: -90, fth: 86, fsh: -88};
  const STAND = Object.assign({}, P.stand, {turn: .3, skirt: 1});
  const pose = (...ps) => Object.assign({}, ...ps);
  // a driver keeps his body and hands on the handlebar and turns only his head back over his shoulder (k 0..1)
  const glance = (k) => k <= 0 ? {} : k < .5 ? {hturn: lerp(.3, 1, k * 2)} : {hback: 1, hturn: lerp(1, .5, (k - .5) * 2)};
  // place a rig so that its head lands on (hx, hy): for close-ups where only the head and shoulders are in frame
  const atHead = (rig, p, hx, hy, dir, s, t) => {
    rig.set(p, 0, 0, dir, s, t); const [x, y] = rig.at('head');
    rig.set(p, hx - x, hy - y, dir, s, t);
  };

  // ---------- the auto-rickshaw (side view, facing right). Origin: ground under the middle. ----------
  // Layers: back (hood, seat backs), mid (people), front (body panels, wheels, handlebar). Seat height y = -330.
  function makeAuto(parent) {
    const g = G(parent), back = G(g), mid = G(g), front = G(g);
    back.innerHTML = `
      <path d="M-450,-300 L-450,-690 Q-450,-830 -320,-830 L330,-830 Q356,-830 356,-800 L356,-772 L-300,-772 Q-392,-772 -392,-690 L-392,-300 Z" fill="#1d1d24" stroke="${OL}" stroke-width="9" stroke-linejoin="round"/>
      <path d="M-436,-700 Q-430,-812 -322,-816" stroke="#3a3a46" stroke-width="10" fill="none" stroke-linecap="round"/>
      <rect x="-392" y="-560" width="300" height="240" rx="26" fill="#6b1f2a" stroke="${OL}" stroke-width="8"/>
      <rect x="-380" y="-548" width="276" height="34" rx="14" fill="#8a2d3a"/>
      <rect x="20" y="-520" width="70" height="200" rx="20" fill="#3c2a26" stroke="${OL}" stroke-width="7"/>
      <path d="M346,-772 L392,-470" stroke="${OL}" stroke-width="16" stroke-linecap="round"/><path d="M346,-772 L392,-470" stroke="#2c2c34" stroke-width="8" stroke-linecap="round"/>`;
    front.innerHTML = `
      <path d="M-460,-330 L-60,-330 L-40,-250 L120,-250 L130,-330 L300,-330 Q390,-330 420,-250 L432,-110 Q432,-90 412,-90 L-440,-90 Q-460,-90 -460,-110 Z" fill="#f2c230" stroke="${OL}" stroke-width="10" stroke-linejoin="round"/>
      <path d="M-460,-200 L432,-200" stroke="#1d1d24" stroke-width="22"/>
      <path d="M-450,-318 L-70,-318" stroke="#fff3b8" stroke-width="8" opacity=".6" stroke-linecap="round"/>
      <path d="M300,-330 Q330,-460 392,-470 L410,-470 Q436,-380 430,-250" fill="#f2c230" stroke="${OL}" stroke-width="10" stroke-linejoin="round"/>
      <path d="M318,-340 Q345,-440 388,-452" stroke="#9fd2ff" stroke-width="16" fill="none" opacity=".55" stroke-linecap="round"/>
      <ellipse cx="420" cy="-250" rx="20" ry="26" fill="#fff6c0" stroke="${OL}" stroke-width="6"/>
      <rect x="-470" y="-250" width="26" height="40" rx="6" fill="#d33" stroke="${OL}" stroke-width="5"/>
      <text x="-230" y="-128" font-family="Anton" font-size="44" fill="#1d1d24" text-anchor="middle">TN 59</text>`;
    const wheels = G(front), bar = G(front), mirror = G(front);
    return {g, back, mid, front, wheels, bar, mirror};
  }
  function wheel(x, y, r, spin) {
    let s = `<g transform="translate(${x} ${y})"><circle r="${r}" fill="#1a1a1f" stroke="${OL}" stroke-width="8"/><circle r="${r * .52}" fill="#9aa0aa" stroke="${OL}" stroke-width="6"/>`;
    for (let k = 0; k < 5; k++) { const a = spin + k * 1.2566; s += `<path d="M0,0 L${(Math.cos(a) * r * .5).toFixed(1)},${(Math.sin(a) * r * .5).toFixed(1)}" stroke="${OL}" stroke-width="6"/>`; }
    return s + `<circle r="9" fill="${OL}"/></g>`;
  }
  // draw the moving parts of an auto: wheels, the handlebar to wherever the driver's hands are, the mirror
  function autoParts(A, spin, hands) {
    html(A.wheels, wheel(-270, -70, 74, spin) + wheel(340, -66, 66, spin * 1.1) +
      `<path d="M-370,-150 Q-270,-190 -170,-150" stroke="${OL}" stroke-width="14" fill="none"/><path d="M262,-150 Q340,-188 418,-150" stroke="${OL}" stroke-width="14" fill="none"/>`);
    let b = `<path d="M352,-330 L320,-430" stroke="${OL}" stroke-width="16" stroke-linecap="round"/>`;
    if (hands) for (const [x, y] of hands) b += `<path d="M320,-430 L${x.toFixed(1)},${y.toFixed(1)}" stroke="${OL}" stroke-width="13" stroke-linecap="round"/>`;
    else b += `<path d="M320,-430 L262,-440" stroke="${OL}" stroke-width="13" stroke-linecap="round"/>`;
    html(A.bar, b);
    html(A.mirror, `<path d="M372,-640 L392,-700" stroke="${OL}" stroke-width="8"/><rect x="362" y="-742" width="70" height="44" rx="12" fill="#c7ccd4" stroke="${OL}" stroke-width="7"/>`);
  }
  // rig position inside the auto (auto coordinates): driver hips at x 150, passenger hips at x -250, seats at y -330
  const SEAT_Y = -330, HIP_DROP = 128;           // a seated rig's feet are ~128 px below its hips at scale 1
  const driverAt = (rig, p, dir, s, t) => rig.set(p, 150, SEAT_Y + HIP_DROP * s, dir, s, t);
  const riderAt = (rig, p, dir, s, t) => rig.set(p, -250, SEAT_Y + HIP_DROP * s, dir, s, t);
  // hand positions of a rig, in its parent's coordinates
  const hands = (rig) => [rig.at('hand'), rig.at('fhand')];

  // ---------- scenery ----------
  function night(svg, W, id, horizon = 1240) {
    svg.defs.insertAdjacentHTML('beforeend', `
      <linearGradient id="sky${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#04040b"/><stop offset=".55" stop-color="#121a35"/><stop offset="1" stop-color="#2a2140"/></linearGradient>
      <linearGradient id="road${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#23222b"/><stop offset="1" stop-color="#0b0a0f"/></linearGradient>
      <radialGradient id="moon${id}"><stop offset="0" stop-color="#f4f1dc" stop-opacity=".55"/><stop offset="1" stop-color="#f4f1dc" stop-opacity="0"/></radialGradient>`);
    W.insertAdjacentHTML('beforeend', `<rect x="-600" y="-400" width="2400" height="${horizon + 400}" fill="url(#sky${id})"/>
      <circle cx="820" cy="300" r="220" fill="url(#moon${id})"/><circle cx="820" cy="300" r="70" fill="#efe9cf"/><circle cx="845" cy="285" r="62" fill="#c9c3a8" opacity=".25"/>
      <path d="M560,330 q60,-50 140,-20 q50,-40 120,-10 q70,-30 130,20 q-90,30 -390,10z" fill="#0b0b18" opacity=".85"/>`);
  }
  // a gopuram (temple tower) silhouette: stacked tiers narrowing upward
  function gopuram(x, base, w, h, col = '#0d0b1a') {
    let s = '', tiers = 7, th = h / tiers;
    for (let i = 0; i < tiers; i++) { const w0 = w * (1 - i * .11), w1 = w * (1 - (i + 1) * .11), y0 = base - i * th, y1 = y0 - th;
      s += `<path d="M${x - w0 / 2},${y0} L${x - w1 / 2},${y1} L${x + w1 / 2},${y1} L${x + w0 / 2},${y0} Z" fill="${col}"/><path d="M${x - w1 / 2 + 6},${y1 + 8} H${x + w1 / 2 - 6}" stroke="#1c1830" stroke-width="5"/>`; }
    const top = base - h;
    s += `<path d="M${x - w * .2},${top} Q${x},${top - 70} ${x + w * .2},${top} Z" fill="${col}"/>`;
    for (let k = -2; k <= 2; k++) s += `<path d="M${x + k * w * .07},${top - 30 + Math.abs(k) * 12} v-36" stroke="${col}" stroke-width="8"/>`;
    return s;
  }
  function town(W, base, shift = 0) {
    const g = G(W);
    g.insertAdjacentHTML('beforeend', gopuram(300 + shift * .2, base - 60, 260, 820) + gopuram(980 + shift * .2, base - 60, 180, 560));
    const sky = FX.skyline(g, -300, 1500, base, '#141225', 11, 140, 380, '#d9a441');
    sky.setAttribute('opacity', '.95');
    return g;
  }
  function road(W, id, y) {
    W.insertAdjacentHTML('beforeend', `<rect x="-600" y="${y}" width="2400" height="1200" fill="url(#road${id})"/><rect x="-600" y="${y}" width="2400" height="10" fill="#3a3846"/>`);
  }
  function railing(W, y, shift = 0) {
    let s = `<rect x="-600" y="${y - 150}" width="2400" height="22" fill="#5b5966" stroke="${OL}" stroke-width="6"/><rect x="-600" y="${y - 60}" width="2400" height="16" fill="#4a4856" stroke="${OL}" stroke-width="5"/>`;
    for (let x = -600 + (((shift % 160) + 160) % 160); x < 1800; x += 160) s += `<rect x="${x}" y="${y - 160}" width="26" height="160" fill="#6a6874" stroke="${OL}" stroke-width="5"/>`;
    W.insertAdjacentHTML('beforeend', s);
  }
  // the view from the driver's seat: black canopy roof and pillars, the wet road ahead lit by the headlight
  function cabin(svg, W, id, horizon = 900) {
    svg.defs.insertAdjacentHTML('beforeend', `<linearGradient id="cab${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05050c"/><stop offset="1" stop-color="#1a2240"/></linearGradient>
      <radialGradient id="hl${id}" cx=".5" cy="1" r=".8"><stop offset="0" stop-color="#fff2b8" stop-opacity=".35"/><stop offset="1" stop-color="#fff2b8" stop-opacity="0"/></radialGradient>`);
    let r = `<rect x="-300" y="-300" width="1700" height="${horizon + 300}" fill="url(#cab${id})"/>`;
    r += `<path d="M-300,${horizon} L1400,${horizon} L1400,2300 L-300,2300 Z" fill="#15141b"/>`;
    r += `<path d="M380,${horizon} L700,${horizon} L1300,2300 L-220,2300 Z" fill="#26252e"/><path d="M380,${horizon} L700,${horizon} L1300,2300 L-220,2300 Z" fill="url(#hl${id})"/>`;
    for (let k = 0; k < 5; k++) { const y = horizon + 30 + k * k * 60; r += `<rect x="${532 - 4 - k * 6}" y="${y}" width="${8 + k * 12}" height="${16 + k * 18}" fill="#d8d3b0" opacity=".55"/>`; }
    r += `<path d="M-300,${horizon - 40} H1400" stroke="#2a2836" stroke-width="10"/>`;
    for (let x = -260; x < 1400; x += 190) r += `<rect x="${x}" y="${horizon - 70}" width="10" height="70" fill="#34323f"/>`;
    W.insertAdjacentHTML('beforeend', r);
  }
  function canopy(W) {
    W.insertAdjacentHTML('beforeend', `<path d="M-300,-300 H1400 V170 Q540,250 -300,170 Z" fill="#141419" stroke="${OL}" stroke-width="10"/>
      <path d="M-300,150 Q540,228 1400,150" stroke="#2e2e38" stroke-width="12" fill="none"/>
      <path d="M-300,150 L-120,150 L-40,2300 L-300,2300 Z" fill="#141419" stroke="${OL}" stroke-width="10"/><path d="M1400,150 L1200,150 L1120,2300 L1400,2300 Z" fill="#141419" stroke="${OL}" stroke-width="10"/>`);
  }
  // headlight beam ahead of an auto at (x, y, s)
  const beam = (x, y, s, on = 1) => `<path d="M${x + 420 * s},${y - 250 * s} L${x + 1300 * s},${y - 420 * s} L${x + 1300 * s},${y + 40 * s} Z" fill="#fff4c0" opacity="${(.18 * on).toFixed(3)}"/>`;
  const scentCurls = (x0, y0, x1, y1, t, n = 4) => {
    let s = '';
    for (let i = 0; i < n; i++) { const ph = (t * .35 + i / n) % 1, x = lerp(x0, x1, ph), y = lerp(y0, y1, ph) + Math.sin(t * 3 + i) * 20;
      s += `<path d="M${x.toFixed(1)},${y.toFixed(1)} q20,-24 40,0 q20,24 40,0 q20,-24 40,0" stroke="#e9f7f0" stroke-width="7" fill="none" stroke-linecap="round" opacity="${(Math.sin(ph * Math.PI) * .7).toFixed(2)}"/>`;
      s += `<circle cx="${(x + 60).toFixed(1)}" cy="${(y - 28).toFixed(1)}" r="9" fill="#fbfaf2" opacity="${(Math.sin(ph * Math.PI) * .9).toFixed(2)}"/>`; }
    return s;
  };

  // =========================== street: the last ride of the night ===========================
  {
    const sc = scene(world, 'street', 'cut'), svg = sc.svg, W = G(svg);
    night(svg, W, 'st'); FX.stars(W, 40, 1080, 700, 4, .5);
    const bg = town(W, 1240); road(W, 'st', 1240);
    const lightG = G(W); FX.streetlight(lightG, 900, 1500, 680, '#ffd27a', svg);
    const beamG = G(W), autoW = G(W), A = makeAuto(autoW), mur = new Toon(A.mid, MURUGAN);
    const rain = G(W); FX.rain(rain, 'street', 'stope', 110);
    ups.push((t) => {
      if (!live(sc)(t)) return;
      const k = eout(prog(t, 'street', 'L0%80')), x = lerp(-700, 470, k), bob = Math.sin(t * 18) * 4 * (1 - k);
      autoW.setAttribute('transform', `translate(${x.toFixed(1)} ${(1500 + bob).toFixed(1)}) scale(.95)`);
      html(beamG, beam(x, 1500, .95));
      driverAt(mur, pose(DRIVE, {face: 'tired', tor: 8 + breath(t), hd: -2 + 6 * Math.max(0, Math.sin(t * 1.3)), blink: blink(t, 1), ...say('murugan', t)}), 1, 1.05, t);
      autoParts(A, -t * 9 * (1 - k), hands(mur));
      bg.setAttribute('transform', `translate(${(-k * 60).toFixed(1)} 0)`);
    });
    FX.cam(W, [['street', 540, 960, 1.0], ['L0%60', 520, 1000, 1.04, 0, 'out'], ['streete', 520, 1010, 1.06]], 540, 960);
    ov(sc, `கடைசி ஆட்டோ<small>பாகம் 1 · மதுரை</small>`, 'top:150px', 'slam@0.15', 'street..L0%85', 'logo');
  }

  // =========================== stop: the woman under the streetlight ===========================
  // The auto rolls in and brakes; she is already waving it down. She speaks (L1). He is startled on
  // "இந்த நேரத்துலயா?", then points his thumb to the back seat on "சரி, ஏறுங்கம்மா" (L2). After that she walks
  // round behind the auto and sits down in the back; he watches her over his shoulder.
  {
    const sc = scene(world, 'stop', 'cut'), svg = sc.svg, W = G(svg);
    night(svg, W, 'sp'); FX.stars(W, 40, 1080, 700, 4, .5);
    town(W, 1240).setAttribute('transform', 'translate(-60 0)'); road(W, 'sp', 1240);
    const glow = G(W), lightG = G(W); FX.streetlight(lightG, 870, 1500, 680, '#ffd27a', svg);
    const malliG = G(W), mal = new Toon(malliG, MALLI);                 // behind the auto: she walks round its far side
    const beamG = G(W), autoW = G(W), A = makeAuto(autoW), seated = new Toon(A.mid, MALLI), mur = new Toon(A.mid, MURUGAN);
    const rain = G(W); FX.rain(rain, 'stop', 'stope', 110);
    const AX = 250, AY = 1500, AS = .9, SEAT_X = AX - 250 * AS;
    const WALK0 = 'L2e+.25', WALK1 = 'L2e+1.75';
    ups.push((t) => {
      if (!live(sc)(t)) return;
      // the auto rolls in and brakes before she speaks
      const roll = eout(prog(t, 'stop', 'L1-.15')), ax = lerp(-420, AX, roll), brake = Math.sin(prog(t, 'L1-.45', 'L1-.05') * Math.PI);
      autoW.setAttribute('transform', `translate(${ax.toFixed(1)} ${AY}) rotate(${(brake * 1.6).toFixed(2)}) scale(${AS})`);
      html(beamG, beam(ax, AY, AS));
      // the streetlight flickers while she talks
      const fl = within(t, 'L1', 'L1e') ? (Math.sin(t * 40) > .3 ? 1 : .35) : 1;
      lightG.style.opacity = fl;
      html(glow, `<ellipse cx="800" cy="1500" rx="230" ry="40" fill="#ffd27a" opacity="${(.22 * fl).toFixed(2)}"/>`);
      // Murugan
      const s2 = sent(2, 1), startle = prog(t, 'L2-.15', 'L2+.15') * (1 - prog(t, s2 - .1, s2 + .2));
      const thumb = prog(t, s2, s2 + .35) * (1 - prog(t, 'L2e+.2', 'L2e+.6'));
      const watch = prog(t, 'L2e+.2', 'L2e+.6');
      const mFace = t >= T('L2-.15') && t < s2 ? 'surprise' : t >= T('L1') && t < T('L2e') ? 'worry' : 'tired';
      let mp = pose(DRIVE, {face: mFace, look: 1, tor: 8 - 10 * startle + breath(t), hd: -2 - 8 * startle, blink: blink(t, 1), ...say('murugan', t)});
      if (thumb > 0) mp = Object.assign(Toon.mix(mp, pose(mp, {nua: -40, nfa: 70, hand: 'fist', turn: .45, hd: -2}), eout(thumb)), {face: mFace, ...say('murugan', t), look: thumb > .5 ? -1 : 1});
      if (watch > 0 && thumb <= 0) mp = pose(mp, glance(eout(watch)), {face: 'worry', look: 1, blink: blink(t, 1)});
      driverAt(mur, mp, 1, 1.05, t);
      autoParts(A, -ax / 60, thumb > 0 ? [mur.at('fhand')] : hands(mur));
      // Malli: hand up while the auto comes, she speaks, then she walks to the back seat
      const up = 1 - prog(t, 'L1e', 'L1e+.4');
      const walk = prog(t, WALK0, WALK1), walking = walk > 0 && walk < 1;
      const mx = lerp(800, SEAT_X + 40, walk);
      let mpose = pose(STAND, {turn: .45, face: 'calm', blink: blink(t, 4), ...say('malli', t), hd: 4,
        nua: lerp(6, 118, eout(up)), nfa: lerp(14, -20, up), hand: up > .5 ? 'open' : 'fist'});
      if (walking) mpose = pose(STAND, Toon.cycle(t * 6.5, .8, 'walk'), {turn: .3, face: 'calm', hd: 10, blink: 0, skirt: 1});
      mal.set(mpose, mx, 1500 + Math.sin(t * 2) * 3, -1, 1.0, t);
      malliG.style.opacity = walk >= 1 ? 0 : 1;
      riderAt(seated, pose(SIT, {face: 'downcast', hd: 40, blink: 0}), 1, 1.0, t);
      seated.root.style.opacity = walk >= 1 ? 1 : 0;
    });
    FX.cam(W, [['stop', 520, 1060, 1.04], ['L1-.2', 600, 1060, 1.1, 0, 'out'], ['L2-.1', 470, 1120, 1.14, 0, 'out'], ['L2e+.1', 430, 1080, 1.06, 0, 'out'], ['stope', 400, 1080, 1.06]], 540, 960);
  }
  function within(t, a, b) { return t >= T(a) && t < T(b); }

  // =========================== ride: no words, only jasmine ===========================
  {
    const sc = scene(world, 'ride', 'cut'), svg = sc.svg, W = G(svg);
    night(svg, W, 'rd'); FX.stars(W, 40, 1080, 700, 4, .5);
    const bg = town(W, 1240); road(W, 'rd', 1240);
    const lane = G(W), poles = G(W), beamG = G(W);
    const autoW = G(W), A = makeAuto(autoW), mur = new Toon(A.mid, MURUGAN), mal = new Toon(A.mid, MALLI);
    const scent = G(autoW);
    const rain = G(W); FX.rain(rain, 'ride', 'ridee', 120);
    ups.push((t) => {
      if (!live(sc)(t)) return;
      const run = (t - T('ride')) * 520;
      bg.setAttribute('transform', `translate(${(-(run * .15) % 1400).toFixed(1)} 0)`);
      let d = ''; for (let i = -1; i < 9; i++) d += `<rect x="${(i * 260 - (run % 260)).toFixed(1)}" y="1620" width="140" height="14" fill="#d8d3b0" opacity=".6"/>`; html(lane, d);
      let p = ''; for (let i = -1; i < 4; i++) { const x = i * 620 - ((run * 1.3) % 620); p += `<path d="M${x.toFixed(1)},1260 V700 q0,-30 40,-30 h40" stroke="#2c2f3d" stroke-width="12" fill="none"/><ellipse cx="${(x + 90).toFixed(1)}" cy="672" rx="22" ry="10" fill="#ffd27a"/>`; } html(poles, p);
      const bob = Math.sin(t * 14) * 5;
      autoW.setAttribute('transform', `translate(470 ${(1480 + bob).toFixed(1)}) scale(.98)`);
      html(beamG, beam(470, 1480, .98));
      const sniff = prog(t, sent(3, 1), sent(3, 1) + .4) * (1 - prog(t, 'L3e', 'L3e+.5'));
      driverAt(mur, pose(DRIVE, {face: sniff > .5 ? 'smile' : 'tired', tor: 8 + breath(t), hd: -2 - 12 * sniff, blink: sniff > .5 ? 1 : blink(t, 1), ...say('murugan', t)}), 1, 1.05, t);
      riderAt(mal, pose(SIT, {face: 'downcast', hd: 40, nua: 30, nfa: 80, blink: 0, ...say('malli', t)}), 1, 1.0, t);
      autoParts(A, -t * 12, hands(mur));
      html(scent, t > sent(3, 1) - .2 ? scentCurls(-240, -620, 120, -660, t) : '');
    });
    FX.cam(W, [['ride', 540, 1080, 1.1], ['L3%50', 520, 1060, 1.16, 0, 'out'], ['ridee', 500, 1040, 1.2]], 540, 960);
  }

  // =========================== mirror: nobody in the back ===========================
  {
    const sc = scene(world, 'mirror', 'cut'), svg = sc.svg, W = G(svg);
    svg.defs.insertAdjacentHTML('beforeend', `<clipPath id="mclip"><rect x="200" y="340" width="760" height="400" rx="60"/></clipPath>
      <linearGradient id="mglass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2b3350"/><stop offset="1" stop-color="#0d1020"/></linearGradient>`);
    cabin(svg, W, 'mi', 820); canopy(W);
    const rainWS = G(W); FX.rain(rainWS, 'mirror', 'mirrore', 70, 'rgba(190,215,255,.3)', 7);
    W.insertAdjacentHTML('beforeend', `
      <path d="M560,300 L600,120" stroke="${OL}" stroke-width="26"/><path d="M560,300 L600,120" stroke="#5c6070" stroke-width="12"/>
      <rect x="180" y="320" width="800" height="440" rx="74" fill="#9aa0ad" stroke="${OL}" stroke-width="12"/>
      <rect x="200" y="340" width="760" height="400" rx="60" fill="url(#mglass)"/>
      <g clip-path="url(#mclip)">
        <rect x="200" y="340" width="760" height="400" fill="#1d1d24"/>
        <rect x="420" y="430" width="330" height="250" rx="28" fill="#6b1f2a" stroke="${OL}" stroke-width="8"/>
        <rect x="432" y="444" width="306" height="34" rx="14" fill="#8a2d3a"/>
        <rect x="380" y="640" width="420" height="120" fill="#f2c230" stroke="${OL}" stroke-width="8"/>
        <rect x="240" y="370" width="120" height="260" rx="20" fill="#11141f"/><rect x="800" y="370" width="130" height="260" rx="20" fill="#11141f"/>
      </g>
      <path d="M230,380 L330,350 M240,430 L420,350" stroke="#fff" stroke-width="10" opacity=".18" stroke-linecap="round"/>`);
    const rainM = G(W); rainM.setAttribute('clip-path', 'url(#mclip)'); FX.rain(rainM, 'mirror', 'mirrore', 50, 'rgba(190,215,255,.35)', 3);
    const headG = G(W), mur = new Toon(headG, MURUGAN), sweat = G(W);
    W.insertAdjacentHTML('beforeend', `<path d="M-300,1700 Q540,1600 1400,1700 L1400,2300 L-300,2300 Z" fill="#f2c230" stroke="${OL}" stroke-width="12"/>
      <path d="M-300,1760 Q540,1662 1400,1760" stroke="#1d1d24" stroke-width="26" fill="none"/>
      <path d="M60,1640 Q300,1560 560,1610" stroke="${OL}" stroke-width="34" fill="none" stroke-linecap="round"/><path d="M60,1640 Q300,1560 560,1610" stroke="#3b3b46" stroke-width="20" fill="none" stroke-linecap="round"/>`);
    ups.push((t) => {
      if (!live(sc)(t)) return;
      // he glances up into the mirror before he speaks, then the shock lands with his line
      const look = eout(prog(t, 'mirror', 'mirror+.5')), shock = prog(t, 'L4-.25', 'L4+.05');
      const p = pose(SIT, {turn: .8, tor: shake(t, 1.2 * shock), hd: lerp(4, -16, look) - 6 * shock, look: .3, face: shock > .5 ? 'fear' : 'tired', blink: shock > .5 ? 0 : blink(t, 2),
        ...say('murugan', t), nua: 8, nfa: 10, fua: 8, ffa: 10});
      atHead(mur, p, 400 + shake(t, 3 * shock), 1010, 1, 2.4, t);
      html(sweat, shock > 0 ? `<path d="M${(250).toFixed(0)},${(1140 + 60 * ((t * .8) % 1)).toFixed(1)} q12,22 0,34 q-12,-12 0,-34z" fill="#bfe7ff" stroke="${OL}" stroke-width="4" opacity="${shock.toFixed(2)}"/>` : '');
    });
    FX.cam(W, [['mirror', 540, 960, 1.0], ['L4', 560, 900, 1.06, 0, 'snap'], ['mirrore', 560, 890, 1.09]], 540, 960);
  }

  // =========================== turn: she is there after all ===========================
  {
    const sc = scene(world, 'turn', 'cut'), svg = sc.svg, W = G(svg);
    night(svg, W, 'tn'); FX.stars(W, 40, 1080, 700, 4, .4);
    W.insertAdjacentHTML('beforeend', `<rect x="-600" y="1080" width="2400" height="200" fill="#0c1424"/><path d="M-600,1140 H1800" stroke="#33415f" stroke-width="5" opacity=".6"/>`);
    road(W, 'tn', 1260); railing(W, 1260);
    const autoW = G(W), A = makeAuto(autoW), mur = new Toon(A.mid, MURUGAN), mal = new Toon(A.mid, MALLI), glowG = G(autoW);
    const rain = G(W); FX.rain(rain, 'turn', 'turne', 100);
    autoW.setAttribute('transform', 'translate(560 1560) scale(1.05)');
    ups.push((t) => {
      if (!live(sc)(t)) return;
      // The auto has stopped at the bridge. Murugan stays in his seat, hands on the handlebar, and turns only his
      // head back over his shoulder; he trembles, mouth shut. She lifts her head, then speaks smiling.
      const lift = eout(prog(t, 'L5-.6', 'L5-.05'));
      const k = eout(prog(t, 'turn+.1', 'L5-.35')), back = k >= .5;
      const mp = pose(DRIVE, {face: back ? 'fear' : 'worry', tor: 8 + (back ? shake(t, 1.2) : 0), hd: -2, blink: back ? 0 : blink(t, 2), look: 1, ...say('murugan', t)}, glance(k));
      driverAt(mur, mp, 1, 1.05, t);
      riderAt(mal, pose(SIT, {face: lift > .6 ? 'eerie' : 'downcast', hd: lerp(26, -4, lift), turn: .4, nua: 20, nfa: 70, blink: 0, ...say('malli', t)}), 1, 1.0, t);
      autoParts(A, 0, hands(mur));
      const [hx, hy] = mal.at('head');
      html(glowG, `<circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="150" fill="#bff5e4" opacity="${(.12 * lift).toFixed(2)}"/>`);
    });
    FX.cam(W, [['turn', 540, 1080, 1.3], ['L5', 480, 1010, 1.45, 0, 'out'], ['turne', 470, 1000, 1.5]], 540, 960);
  }

  // =========================== coin: 1985 ===========================
  {
    const sc = scene(world, 'coin', 'cut'), svg = sc.svg, W = G(svg);
    // inside the auto, stopped on the Vaigai bridge: canopy roof above, the open side shows the bridge railing and the
    // river at night, the yellow body of the auto below
    svg.defs.insertAdjacentHTML('beforeend', `<linearGradient id="skyco" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05050c"/><stop offset="1" stop-color="#1c2444"/></linearGradient>`);
    let cb = `<rect x="-300" y="-300" width="1700" height="1300" fill="url(#skyco)"/><circle cx="880" cy="430" r="46" fill="#efe9cf" opacity=".8"/>`;
    cb += `<rect x="-300" y="1000" width="1700" height="500" fill="#0a1222"/>`;
    for (let i = 0; i < 9; i++) cb += `<ellipse cx="${-200 + i * 190}" cy="${1060 + (i % 3) * 30}" rx="40" ry="5" fill="#ffd27a" opacity=".25"/>`;
    cb += `<rect x="-300" y="820" width="1700" height="26" fill="#5b5966" stroke="${OL}" stroke-width="6"/><rect x="-300" y="930" width="1700" height="20" fill="#4a4856" stroke="${OL}" stroke-width="5"/>`;
    for (let x = -280; x < 1400; x += 170) cb += `<rect x="${x}" y="810" width="30" height="190" fill="#6a6874" stroke="${OL}" stroke-width="5"/>`;
    W.insertAdjacentHTML('beforeend', cb + `<rect x="-300" y="1300" width="1700" height="1000" fill="#f2c230" stroke="${OL}" stroke-width="10"/><path d="M-300,1420 H1400" stroke="#1d1d24" stroke-width="26"/>`);
    canopy(W);
    const rainW = G(W); FX.rain(rainW, 'coin', 'coine', 70, 'rgba(190,215,255,.3)', 5);
    const rigG = G(W), mur = new Toon(rigG, MURUGAN), ghostHand = G(W), coinG = G(W), big = G(W);
    const coinSVG = (x, y, r, rot = 0, label = true) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(1)})"><circle r="${r}" fill="#b98c3a" stroke="${OL}" stroke-width="${Math.max(4, r * .08).toFixed(1)}"/><circle r="${r * .8}" fill="none" stroke="#8a6524" stroke-width="${(r * .05).toFixed(1)}"/>` +
      (label ? `<text y="${(r * .2).toFixed(1)}" font-family="Anton" font-size="${(r * .55).toFixed(1)}" text-anchor="middle" fill="#5a3f12">1985</text><text y="${(-r * .38).toFixed(1)}" font-family="'Baloo Thambi 2'" font-weight="800" font-size="${(r * .22).toFixed(1)}" text-anchor="middle" fill="#5a3f12">ஒரு ரூபாய்</text>` : '') + `</g>`;
    ups.push((t) => {
      if (!live(sc)(t)) return;
      // the pale hand comes down from the top left and lets go; the coin drops into his palm before he speaks
      const reach = eout(prog(t, 'coin', 'coin+.5')), back = prog(t, 'coin+.75', 'coin+1.2'), fall = clamp(prog(t, 'coin+.5', 'coin+.8'));
      const s2 = sent(6, 1), zoom = eout(prog(t, s2 - .1, s2 + .35));
      const p = pose(SIT, {face: t >= s2 - .1 ? 'fear' : 'calm', turn: .5, tor: 6, hd: lerp(18, -4, zoom), look: 0, nua: 52, nfa: 40, hand: 'open', fua: 20, ffa: 60, blink: blink(t, 3), ...say('murugan', t)});
      mur.set(p, 700, 2050, -1, 2.2, t);
      const [hx, hy] = mur.at('hand');
      const hdx = lerp(-200, hx - 30, reach * (1 - back)), hdy = lerp(-200, hy - 260, reach * (1 - back));
      html(ghostHand, `<path d="M-300,-300 L${hdx.toFixed(1)},${hdy.toFixed(1)}" stroke="${OL}" stroke-width="72" stroke-linecap="round"/><path d="M-300,-300 L${hdx.toFixed(1)},${hdy.toFixed(1)}" stroke="#d7c4b4" stroke-width="58" stroke-linecap="round"/>
        <ellipse cx="${(hdx + 10).toFixed(1)}" cy="${(hdy + 46).toFixed(1)}" rx="52" ry="64" fill="#d7c4b4" stroke="${OL}" stroke-width="7"/><path d="M${(hdx - 20).toFixed(1)},${(hdy + 90).toFixed(1)} q6,40 14,44 M${(hdx + 6).toFixed(1)},${(hdy + 100).toFixed(1)} q4,40 10,46 M${(hdx + 32).toFixed(1)},${(hdy + 96).toFixed(1)} q2,36 6,40" stroke="#d7c4b4" stroke-width="18" stroke-linecap="round" fill="none"/><path d="M${(hdx - 44).toFixed(1)},${(hdy - 30).toFixed(1)} l70,40" stroke="#c9a227" stroke-width="14" stroke-linecap="round"/>`);
      ghostHand.style.opacity = 1 - back;
      const cy = fall < 1 ? lerp(hdy + 70, hy - 26, fall * fall) : hy - 26;
      const show = t >= T('coin+.45');
      html(coinG, show && zoom < .98 ? coinSVG(hx, cy, 34, fall * 300, false) : '');
      html(big, zoom > 0 ? coinSVG(lerp(hx, 540, zoom), lerp(hy - 26, 640, zoom), lerp(34, 260, zoom), Math.sin(t * 2) * 4) + (zoom > .9 ? `<circle cx="540" cy="640" r="${(300 + 30 * Math.sin(t * 6)).toFixed(1)}" fill="none" stroke="#ffcf5a" stroke-width="6" opacity=".4"/>` : '') : '');
    });
    FX.cam(W, [['coin', 560, 1100, 1.0], ['L6', 560, 1100, 1.04, 0, 'out'], ['coine', 540, 1000, 1.06]], 540, 960);
  }

  // =========================== empty: only wet jasmine ===========================
  {
    const sc = scene(world, 'empty', 'cut'), svg = sc.svg, W = G(svg);
    night(svg, W, 'em'); FX.stars(W, 40, 1080, 700, 4, .4);
    W.insertAdjacentHTML('beforeend', `<rect x="-600" y="1080" width="2400" height="200" fill="#0c1424"/>`);
    road(W, 'em', 1260); railing(W, 1260);
    const autoW = G(W), A = makeAuto(autoW), mur = new Toon(A.mid, MURUGAN), seatG = G(A.mid);
    const rain = G(W); FX.rain(rain, 'empty', 'emptye', 90);
    autoW.setAttribute('transform', 'translate(560 1560) scale(1.05)');
    ups.push((t) => {
      if (!live(sc)(t)) return;
      const k = eout(prog(t, 'L7-.1', 'L7+.6')), fear = prog(t, 'L7+.3', 'L7+.7');
      driverAt(mur, pose(DRIVE, {face: fear > .5 ? 'fear' : 'worry', tor: 8 + shake(t, 1.6 * fear), hd: -2, look: 1, blink: fear > .5 ? 0 : blink(t, 2), ...say('murugan', t)}, glance(k)), 1, 1.05, t);
      autoParts(A, 0, hands(mur));
      // the jasmine string on the empty seat, drops of water falling from it
      let j = ''; for (let k = 0; k < 10; k++) j += `<circle cx="${-330 + k * 18}" cy="${-340 + Math.sin(k) * 6}" r="11" fill="#fbfaf2" stroke="${OL}" stroke-width="3"/>`;
      for (let k = 0; k < 3; k++) { const ph = (t * .9 + k / 3) % 1; j += `<path d="M${-300 + k * 50},${(-320 + ph * 230).toFixed(1)} q8,14 0,22 q-8,-8 0,-22z" fill="#9fd8ff" opacity="${(1 - ph).toFixed(2)}"/>`; }
      html(seatG, j);
    });
    FX.cam(W, [['empty', 545, 1100, 1.0], ['L7+1.5', 545, 1100, 1.04], [S2T(7) + '', 320, 1170, 1.7, 0, 'io'], ['emptye', 315, 1175, 1.75]], 540, 960);
  }

  // =========================== radio: her voice comes back ===========================
  {
    const sc = scene(world, 'radio', 'flash'), svg = sc.svg, W = G(svg);
    // the auto's dashboard at night: windscreen and wet road above, the radio set into the yellow dash
    cabin(svg, W, 'ra', 560); canopy(W);
    const rainR = G(W); FX.rain(rainR, 'radio', 'radioe', 60, 'rgba(190,215,255,.3)', 9);
    W.insertAdjacentHTML('beforeend', `<path d="M-300,700 Q540,620 1400,700 L1400,2300 L-300,2300 Z" fill="#26252e" stroke="${OL}" stroke-width="12"/>
      <path d="M-300,712 Q540,632 1400,712" stroke="#f2c230" stroke-width="30" fill="none"/>
      <path d="M-300,1300 Q540,1230 1400,1300 L1400,2300 L-300,2300 Z" fill="#1a1920"/>
      <rect x="120" y="760" width="620" height="360" rx="30" fill="#1b1b22" stroke="${OL}" stroke-width="12"/>
      <circle cx="240" cy="1040" r="46" fill="#3b3b46" stroke="${OL}" stroke-width="8"/><circle cx="620" cy="1040" r="46" fill="#3b3b46" stroke="${OL}" stroke-width="8"/>`);
    const lcd = G(W), rigG = G(W), mur = new Toon(rigG, MURUGAN), wash = G(W);
    ups.push((t) => {
      if (!live(sc)(t)) return;
      const on = prog(t, 'radio', 'radio+.25'), v = talk('malli', t), dead = prog(t, 'L8e+.2', 'L8e+.4');
      let s = `<rect x="170" y="800" width="520" height="170" rx="16" fill="${dead > .5 ? '#10160f' : '#173d22'}" stroke="${OL}" stroke-width="8"/>`;
      if (dead < .5) {
        s += `<text x="200" y="860" font-family="Anton" font-size="44" fill="#7dff9a" opacity="${(.6 + .4 * on).toFixed(2)}">FM 19.85</text>`;
        for (let k = 0; k < 12; k++) { const h = 8 + 90 * v * (.55 + .45 * Math.abs(Math.sin(k * 1.7 + t * 9))); s += `<rect x="${200 + k * 40}" y="${(950 - h).toFixed(1)}" width="26" height="${h.toFixed(1)}" fill="#7dff9a" opacity="${(.4 + .6 * on).toFixed(2)}"/>`; }
      }
      html(lcd, s);
      html(wash, `<rect x="-300" y="-300" width="1700" height="2600" fill="#7dff9a" opacity="${(dead < .5 ? .05 + .1 * v : 0).toFixed(3)}"/>`);
      atHead(mur, pose(SIT, {face: 'fear', turn: .55, tor: 4 + shake(t, 1.2), hd: 12, look: 0, nua: 30, nfa: 90, blink: 0, ...say('murugan', t)}), 860 + shake(t, 2), 600, -1, 2.3, t);
    });
    FX.cam(W, [['radio', 540, 960, 1.0], ['L8%50', 480, 980, 1.08, 0, 'out'], ['radioe', 460, 990, 1.12]], 540, 960);
  }

  // =========================== end: the Vaigai bridge, 1985 ===========================
  {
    const sc = scene(world, 'end', 'cut'), svg = sc.svg, W = G(svg);
    night(svg, W, 'en', 1100); FX.stars(W, 60, 1080, 800, 5, .6);
    // the bridge: arches over the river, with its reflection
    let b = `<rect x="-300" y="1100" width="1700" height="1300" fill="#0a1222"/>`;
    b += `<rect x="-300" y="1000" width="1700" height="40" fill="#151320" stroke="${OL}" stroke-width="6"/>`;
    for (let i = 0; i < 6; i++) { const x = -200 + i * 280; b += `<path d="M${x},1040 Q${x + 140},1180 ${x + 280},1040" fill="none" stroke="#151320" stroke-width="34"/><rect x="${x - 18}" y="1040" width="36" height="200" fill="#151320"/>`; }
    for (let i = 0; i < 6; i++) { const x = -200 + i * 280; b += `<path d="M${x},1440 Q${x + 140},1300 ${x + 280},1440" fill="none" stroke="#1b2740" stroke-width="20" opacity=".5"/>`; }
    W.insertAdjacentHTML('beforeend', b);
    const tail = G(W), figure = G(W), figT = new Toon(figure, MALLI);
    ups.push((t) => {
      if (!live(sc)(t)) return;
      const k = prog(t, 'end', 'L9e');
      const x = lerp(900, -200, k);
      html(tail, `<g transform="translate(${x.toFixed(1)} 1000) scale(.16)"><rect x="-450" y="-420" width="880" height="400" rx="60" fill="#0b0b10"/><circle cx="-440" cy="-220" r="40" fill="#ff3030"/></g><circle cx="${(x - 70).toFixed(1)}" cy="965" r="22" fill="#ff3030" opacity=".35"/>`);
      const appear = prog(t, 'L9e+.2', 'L9e+.9');
      figT.set(pose(STAND, {face: 'calm', turn: .9, blink: 0}), 820, 1000, -1, .28, t);
      figure.style.opacity = appear * (.8 + .2 * Math.sin(t * 9));
    });
    FX.cam(W, [['end', 540, 960, 1.0], ['ende', 560, 980, 1.06]], 540, 960);
    ov(sc, '1985', 'left:0;right:0;top:230px;text-align:center;font:400 300px/1 Anton;color:#ff4a4a;opacity:.85;text-shadow:0 0 40px #ff2020', 'slam@end+.1', '', '');
    ov(sc, 'வைகை பாலத்துல என்ன நடந்துச்சு?', 'top:580px', 'up@L9%10', '', 'ask');
    ov(sc, 'பாகம் 2 · நாளை', 'top:1560px;font-size:70px;color:#ffcf5a', 'up@L9e+.3', '', 'ask');
  }
};
