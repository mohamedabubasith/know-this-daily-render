// Kaaykari Veedu, episode 1: "Welcome to the house". Every time is keyed to the voice lines (L0..L10).
// Cast: thakkali, vengayam, murungai, urulai, pavakkai (Veg puppets) and the unseen host, Periya Karandi (a ladle).
window.buildEpisode = (world, S) => {
  const { scene, ov, T, ups, clamp, eout } = S;
  const TL = window.TIMELINE, WHO = window.WHO, MOUTH = window.MOUTH || [];
  const FLOOR = 1262;

  // ---------- voice helpers ----------
  const lineOf = (t) => TL.lines.findIndex((l) => t >= l.t && t < l.t + l.d);
  const talk = (who, t) => {
    const i = lineOf(t);
    if (i < 0 || WHO[i] !== who) return 0;
    const m = MOUTH[i] || [], f = Math.floor((t - TL.lines[i].t) * 30);
    return m.length ? (m[f] || 0) : (0.5 + 0.5 * Math.sin(t * 22)) * 0.8;
  };
  const blink = (t, seed) => { const p = (t + seed * 1.37) % 3.4; return p < 0.06 ? 1 : p < 0.11 ? 0.5 : 0; };
  const within = (t, a, b) => t >= T(a) && t < T(b);
  const lerp = (a, b, k) => a + (b - a) * k;
  const prog = (t, a, b) => clamp((t - T(a)) / (T(b) - T(a)));
  const live = (sc) => (t) => t >= T(sc.id) && t < T(sc.id + 'e');

  // ---------- set pieces ----------
  const NSs = 'http://www.w3.org/2000/svg';
  const G = (parent, attrs = {}) => { const g = document.createElementNS(NSs, 'g'); for (const k in attrs) g.setAttribute(k, attrs[k]); parent.appendChild(g); return g; };

  function room(svg, g, dark = 0) {
    const u = svg.parentNode.dataset.scene || Math.round(dark * 100);
    svg.defs.insertAdjacentHTML('beforeend', `
      <linearGradient id="wall${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbe8bd"/><stop offset="1" stop-color="#f2cf8f"/></linearGradient>
      <linearGradient id="wood${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c98a4e"/><stop offset=".25" stop-color="#a86a35"/><stop offset="1" stop-color="#6e4120"/></linearGradient>
      <pattern id="tile${u}" width="120" height="120" patternUnits="userSpaceOnUse"><rect width="120" height="120" fill="none" stroke="#e0b979" stroke-width="5"/><circle cx="60" cy="60" r="10" fill="#e9c07a" opacity=".6"/></pattern>`);
    let s = `<rect x="-400" y="-200" width="1880" height="1500" fill="url(#wall${u})"/><rect x="-400" y="-200" width="1880" height="1480" fill="url(#tile${u})"/>`;
    // window with sky and a coconut tree
    s += `<g transform="translate(110 360)"><rect width="330" height="380" rx="18" fill="#8fd6ff" stroke="#6b3d1c" stroke-width="18"/><circle cx="250" cy="90" r="46" fill="#fff3a6"/>
      <path d="M60,380 C70,250 90,170 120,120" stroke="#8a5a2b" stroke-width="16" fill="none"/><path d="M120,120 q-70,-10 -110,40 M120,120 q-30,-60 -90,-70 M120,120 q40,-60 100,-50 M120,120 q70,10 100,70" stroke="#3f9a3a" stroke-width="18" fill="none" stroke-linecap="round"/>
      <path d="M165,0 V380 M0,190 H330" stroke="#6b3d1c" stroke-width="12"/></g>`;
    // shelf with spice jars
    s += `<g transform="translate(560 430)"><rect x="-10" y="150" width="440" height="22" fill="#8a5528" stroke="#5a3415" stroke-width="5"/>`;
    [['#e8c23a', 0], ['#c0392b', 110], ['#7b4a2a', 220], ['#3f9a3a', 330]].forEach(([c, x], i) => { s += `<rect x="${x + 10}" y="${50 + (i % 2) * 20}" width="80" height="${100 - (i % 2) * 20}" rx="14" fill="#e9f5ff" opacity=".9" stroke="#5a3415" stroke-width="5"/><rect x="${x + 16}" y="${90}" width="68" height="${56}" rx="10" fill="${c}"/><rect x="${x + 6}" y="${40 + (i % 2) * 20}" width="88" height="20" rx="6" fill="#d9534f" stroke="#5a3415" stroke-width="5"/>`; });
    s += `</g>`;
    // the house's eye logo (a CCTV-ish eye with a ladle)
    s += `<g transform="translate(900 210)"><circle r="70" fill="#2a1d3a" stroke="#ffc83d" stroke-width="10"/><ellipse rx="46" ry="28" fill="#fff"/><circle r="18" fill="#2a1d3a"/><circle cx="-6" cy="-6" r="6" fill="#fff"/></g>`;
    // counter top
    s += `<rect x="-400" y="1180" width="1880" height="900" fill="url(#wood${u})"/><rect x="-400" y="1180" width="1880" height="18" fill="#e2a96b"/>`;
    for (let i = 0; i < 9; i++) s += `<path d="M${-300 + i * 200},1240 q60,20 140,0" stroke="#7a4a22" stroke-width="5" fill="none" opacity=".5"/>`;
    g.insertAdjacentHTML('beforeend', s);
    if (dark) g.insertAdjacentHTML('beforeend', `<rect x="-400" y="-200" width="1880" height="2300" fill="#0d0718" opacity="${dark}"/>`);
  }

  // the sambar pot: a steel vessel, boiling sambar, a drumstick poking out, steam
  function potSVG(x, y, s, t, boil = 1) {
    let o = `<g transform="translate(${x} ${y}) scale(${s})">`;
    o += `<ellipse cx="0" cy="8" rx="250" ry="34" fill="#000" opacity=".25"/>`;
    o += `<path d="M-230,-300 C-250,-120 -220,-10 -150,0 L150,0 C220,-10 250,-120 230,-300Z" fill="#b9c3cc" stroke="#2b1810" stroke-width="9"/>`;
    o += `<path d="M-190,-260 C-200,-140 -180,-60 -140,-30" stroke="#eef3f7" stroke-width="22" fill="none" stroke-linecap="round" opacity=".8"/>`;
    o += `<ellipse cx="0" cy="-300" rx="236" ry="52" fill="#8f9aa4" stroke="#2b1810" stroke-width="9"/><ellipse cx="0" cy="-296" rx="206" ry="38" fill="#d9822b"/>`;
    for (let i = 0; i < 7; i++) { const ph = (t * (0.9 + boil) + i / 7) % 1, bx = Math.sin(i * 2.3) * 150, by = -296 + Math.cos(i * 1.7) * 18; o += `<circle cx="${bx}" cy="${by}" r="${(8 + ph * 18) * boil}" fill="#f0a54a" stroke="#a5531a" stroke-width="4" opacity="${1 - ph}"/>`; }
    o += `<path d="M90,-330 L150,-470" stroke="#5f8f2c" stroke-width="22" stroke-linecap="round"/><path d="M-60,-320 q-10,-30 6,-50 q22,8 14,40z" fill="#e8392f" stroke="#2b1810" stroke-width="5"/>`;
    for (let i = 0; i < 4; i++) { const ph = (t * 0.5 + i / 4) % 1; o += `<path d="M${-120 + i * 80},${-340 - ph * 300} q${30 * Math.sin(t * 2 + i)},-40 0,-80 q-30,-40 0,-80" stroke="#fff" stroke-width="${24 - ph * 14}" fill="none" stroke-linecap="round" opacity="${0.55 * (1 - ph) * boil}"/>`; }
    o += `<path d="M-236,-250 q-60,0 -60,50 q0,40 50,40" fill="none" stroke="#2b1810" stroke-width="12"/><path d="M236,-250 q60,0 60,50 q0,40 -50,40" fill="none" stroke="#2b1810" stroke-width="12"/>`;
    return o + `</g>`;
  }

  // the host: Periya Karandi, a big steel ladle with a face, hanging in from the top
  function ladleSVG(x, y, ang, t, tk, mood = 'smile') {
    const open = clamp(tk), b = blink(t, 7);
    let o = `<g transform="translate(${x} ${y}) rotate(${ang})">`;
    o += `<rect x="-22" y="-1400" width="44" height="1300" rx="20" fill="#aab4bd" stroke="#2b1810" stroke-width="8"/><rect x="-10" y="-1400" width="10" height="1280" fill="#eef3f7" opacity=".7"/>`;
    o += `<ellipse cx="0" cy="40" rx="170" ry="140" fill="#c3ccd4" stroke="#2b1810" stroke-width="10"/><ellipse cx="-60" cy="-10" rx="50" ry="26" fill="#f4f8fb" opacity=".8" transform="rotate(-25 -60 -10)"/>`;
    for (const sd of [-1, 1]) {
      o += `<ellipse cx="${sd * 58}" cy="20" rx="34" ry="${38 * (1 - b * .9) + 2}" fill="#fff" stroke="#2b1810" stroke-width="7"/>`;
      if (b < .5) o += `<circle cx="${sd * 58}" cy="28" r="17" fill="#1c1010"/><circle cx="${sd * 58 - 6}" cy="22" r="6" fill="#fff"/>`;
      o += `<path d="M${sd * 30},${mood === 'stern' ? -18 : -30} L${sd * 90},${mood === 'stern' ? -36 : -34}" stroke="#2b1810" stroke-width="11" stroke-linecap="round"/>`;
    }
    const h = 10 + 60 * open;
    o += open > .07 ? `<path d="M-46,92 Q0,86 46,92 Q40,${92 + h} 0,${96 + h} Q-40,${92 + h} -46,92Z" fill="#5a1418" stroke="#2b1810" stroke-width="7"/>`
      : `<path d="M-40,96 Q0,${mood === 'stern' ? 92 : 120} 40,96" fill="none" stroke="#2b1810" stroke-width="9" stroke-linecap="round"/>`;
    // a bow tie: the host is formal
    o += `<path d="M0,-120 l-50,-26 v52z M0,-120 l50,-26 v52z" fill="#ffc83d" stroke="#2b1810" stroke-width="6" stroke-linejoin="round"/>`;
    return o + `</g>`;
  }
  const html = (g, s) => { g.innerHTML = s; };

  // name card for an intro scene
  const card = (sc, name, tag, colour, at, end) =>
    ov(sc, `<div class="card" style="--c:${colour}"><b>${name}</b><i>${tag}</i></div>`, 'left:60px;top:200px', `left@${at} out@${end}`, '', '');

  // =========================== hook: the house, the five, the pot ===========================
  {
    const sc = scene(world, 'hook', 'cut'), svg = sc.svg, W = G(svg);
    svg.defs.insertAdjacentHTML('beforeend', `<linearGradient id="night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1d5a"/><stop offset=".6" stop-color="#b8527a"/><stop offset="1" stop-color="#ffb35c"/></linearGradient>`);
    W.insertAdjacentHTML('beforeend', `<rect x="-300" y="-300" width="1680" height="2500" fill="url(#night)"/>`);
    FX.stars(W, 60, 1080, 700, 3, .8);
    const beams = G(W);
    // the house: a wicker basket with a banana-leaf roof
    let h = `<g transform="translate(540 1150)"><rect x="-400" y="-560" width="800" height="560" rx="40" fill="#c8893f" stroke="#2b1810" stroke-width="12"/>`;
    for (let i = 0; i < 9; i++) h += `<path d="M-400,${-500 + i * 60} Q0,${-520 + i * 60} 400,${-500 + i * 60}" stroke="#8f5a22" stroke-width="10" fill="none"/>`;
    for (let i = 0; i < 13; i++) h += `<path d="M${-380 + i * 63},-560 V0" stroke="#a86d2e" stroke-width="7" opacity=".6"/>`;
    h += `<path d="M-500,-540 L0,-860 L500,-540Z" fill="#3f9a3a" stroke="#2b1810" stroke-width="12" stroke-linejoin="round"/>`;
    for (let i = 0; i < 7; i++) h += `<path d="M0,-850 L${-450 + i * 150},-548" stroke="#2f7a2a" stroke-width="8"/>`;
    h += `<rect x="-100" y="-300" width="200" height="300" rx="90" fill="#5a3415" stroke="#2b1810" stroke-width="10"/><circle cx="60" cy="-150" r="12" fill="#ffc83d"/>`;
    h += `<rect x="-330" y="-430" width="170" height="150" rx="20" fill="#ffe9a6" stroke="#2b1810" stroke-width="10"/><rect x="160" y="-430" width="170" height="150" rx="20" fill="#ffe9a6" stroke="#2b1810" stroke-width="10"/></g>`;
    W.insertAdjacentHTML('beforeend', h);
    W.insertAdjacentHTML('beforeend', `<rect x="-300" y="1150" width="1680" height="800" fill="#6e4a2a"/><rect x="-300" y="1150" width="1680" height="14" fill="#9a6a3a"/>`);
    const kinds = [['pavakkai', 130, .5], ['thakkali', 320, .62], ['murungai', 520, .5], ['vengayam', 720, .6], ['urulai', 900, .58]];
    const cast = kinds.map(([k]) => new Veg(G(W), k));
    const pot = G(W);
    ups.push((t) => {
      if (!live(sc)(t)) return;
      const k = prog(t, 'L0%45', 'L0%60');
      html(beams, [0, 1].map((i) => `<path d="M${200 + i * 680},1150 L${-100 + i * 880 + Math.sin(t * 1.3 + i * 2) * 260},-200 L${120 + i * 880 + Math.sin(t * 1.3 + i * 2) * 260},-200Z" fill="#fff6c8" opacity=".14"/>`).join(''));
      cast.forEach((v, i) => {
        const [kind, x, s] = kinds[i];
        v.set({x, y: 1340, s, t, phase: i, face: k > .5 ? 'shock' : (kind === 'vengayam' ? 'smug' : kind === 'urulai' ? 'sleepy' : kind === 'pavakkai' ? 'stern' : 'smile'),
          look: [k > .5 ? 1 : 0, k > .5 ? .4 : 0], blink: blink(t, i), arms: k > .5 ? 'up' : 'down', squash: 1 + .06 * Math.sin(t * 9) * k, tilt: k * 6 * Math.sin(t * 20 + i)});
      });
      html(pot, potSVG(860 + 0, 1720, 0.9, t, 1));
    });
    FX.cam(W, [['hook', 540, 960, 1.0], ['L0%40', 540, 940, 1.04], ['L0%60', 640, 1100, 1.22, 0, 'out'], ['hooke', 660, 1120, 1.26]], 540, 960);
    ov(sc, `காய்கறி வீடு<small>சீசன் 1 · எபிசோட் 1</small>`, 'top:170px', 'slam@0.05', '', 'logo');
  }

  // =========================== intro scenes in the living room ===========================
  function introScene(id, tr) {
    const sc = scene(world, id, tr), svg = sc.svg, W = G(svg);
    room(svg, W);
    return { sc, svg, W };
  }

  // thakkali: the heroine walks in
  {
    const { sc, W } = introScene('thakkali', 'whip');
    const rays = G(W); FX.rays(rays, 540, 820, 18, '#ff7fb5', .22, 6, 1600);
    const pot = G(W), th = new Veg(G(W), 'thakkali'), spark = G(W);
    ups.push((t) => {
      if (!live(sc)(t)) return;
      const k = eout(prog(t, 'thakkali', 'thakkali+.7'));
      rays.style.opacity = prog(t, 'L1%30', 'L1%45');
      html(pot, potSVG(930, 1215, .55, t, .7));
      th.set({x: lerp(-220, 520, k), y: FLOOR, s: 1.55, t, walk: k < 1, face: within(t, 'L1%40', 'L1e+1') ? 'grin' : 'smile', talk: talk('thakkali', t),
        blink: blink(t, 1), arms: within(t, 'L1%45', 'thakkalie') ? 'hips' : k < 1 ? 'down' : 'wave', tilt: within(t, 'L1%45', 'thakkalie') ? -6 : 0});
      let sp = ''; if (t > T('L1%45')) for (let i = 0; i < 8; i++) { const ph = (t * .8 + i / 8) % 1, a = i * .8; sp += `<path transform="translate(${520 + Math.cos(a) * (230 + ph * 120)} ${880 + Math.sin(a) * (230 + ph * 120)}) scale(${1 - ph})" d="M0,-30 L8,-8 L30,0 L8,8 L0,30 L-8,8 L-30,0 L-8,-8Z" fill="#fff36b" stroke="#2b1810" stroke-width="4"/>`; }
      html(spark, sp);
    });
    FX.cam(W, [['thakkali', 540, 960, 1.0], ['L1%45', 520, 940, 1.08, 0, 'out'], ['thakkalie', 520, 930, 1.1]], 540, 960);
    card(sc, 'தக்காளி', 'வீட்டோட ஹீரோயின்', '#e8392f', 'thakkali+.35', 'thakkalie-.2');
  }

  // vengayam: the onion walks in, peels a layer, the tomato cries
  {
    const { sc, W } = introScene('vengayam', 'cut');
    const pot = G(W), th = new Veg(G(W), 'thakkali'), ve = new Veg(G(W), 'vengayam');
    ups.push((t) => {
      if (!live(sc)(t)) return;
      const k = eout(prog(t, 'vengayam', 'vengayam+.6')), peel = prog(t, 'L2%40', 'L2%55'), cry = prog(t, 'L2%70', 'L3');
      html(pot, potSVG(560, 1215, .45, t, .6));
      th.set({x: 270, y: FLOOR, s: 1.2, t, dir: 1, face: cry > 0 ? 'cry' : t > T('L2%45') ? 'shock' : 'angry', talk: talk('thakkali', t), blink: blink(t, 2),
        tears: cry, arms: cry > 0 ? 'up' : 'hips', look: [1, 0], tilt: cry > 0 ? Math.sin(t * 25) * 3 : 0});
      ve.set({x: lerp(1250, 790, k), y: FLOOR, s: 1.2, t, dir: -1, walk: k < 1, face: t > T('L2%55') ? 'grin' : 'smug', talk: talk('vengayam', t), blink: blink(t, 3),
        arms: within(t, 'L2%35', 'L2%60') ? 'point' : 'hips', peel, fume: peel * (1 - prog(t, 'L3e', 'vengayame')), look: [-1, 0]});
    });
    FX.cam(W, [['vengayam', 540, 960, 1.0], ['L2%40', 640, 940, 1.1, 0, 'out'], ['L3-.1', 640, 940, 1.1], ['L3', 340, 920, 1.25, 0, 'snap'], ['vengayame', 330, 920, 1.28]], 540, 960);
    card(sc, 'வெங்காயம்', 'கண்ணீர் ஸ்பெஷலிஸ்ட்', '#9a3f6c', 'vengayam+.3', 'L3-.1');
  }

  // murungai: the drumstick lands and flexes
  {
    const { sc, W } = introScene('murungai', 'zoom');
    const pot = G(W), th = new Veg(G(W), 'thakkali'), ve = new Veg(G(W), 'vengayam'), mu = new Veg(G(W), 'murungai'), word = G(W);
    ups.push((t) => {
      if (!live(sc)(t)) return;
      const k = prog(t, 'murungai', 'murungai+.45'), land = Math.max(0, 1 - prog(t, 'murungai+.45', 'murungai+.8'));
      html(pot, potSVG(940, 1200, .45, t, .6));
      th.set({x: 170, y: FLOOR - 10, s: .85, t, face: t < T('L4%40') ? 'shock' : 'smile', blink: blink(t, 4), look: [1, -.5], arms: 'down', tears: Math.max(0, 1 - prog(t, 'murungai', 'L4%40'))});
      ve.set({x: 880, y: FLOOR - 10, s: .85, t, dir: -1, face: 'stern', blink: blink(t, 5), look: [-1, -.5], arms: 'cross'});
      mu.set({x: 540, y: lerp(-900, FLOOR, k * k), s: 1.12, t, face: t > T('L4%40') ? 'grin' : 'smile', talk: talk('murungai', t), blink: blink(t, 6),
        squash: 1 - .18 * Math.sin(Math.PI * land) * (k >= 1 ? 1 : 0), arms: t > T('L4%40') ? 'flex' : k < 1 ? 'up' : 'wave'});
      const w = prog(t, 'L4%55', 'L4%62');
      html(word, w > 0 ? `<g transform="translate(560 420) scale(${.4 + .6 * eout(w)}) rotate(-6)">${''}<text x="0" y="0" text-anchor="middle" font-family="Bangers" font-size="150" fill="#ffc83d" stroke="#2b1810" stroke-width="14" paint-order="stroke">STRONG!</text></g>` : '');
    });
    FX.cam(W, [['murungai', 540, 960, 1.0], ['L4%40', 540, 900, 1.05, 0, 'out'], ['murungaie', 540, 890, 1.08]], 540, 960);
    card(sc, 'முருங்கைக்காய்', 'ஜிம் பாய்', '#5a8f2a', 'murungai+.5', 'murungaie-.2');
    S.shake('murungai+.45', .35, 22);
  }

  // urulai: the potato rolls in and wants to sleep
  {
    const { sc, W } = introScene('urulai', 'whip');
    const pot = G(W), ur = new Veg(G(W), 'urulai');
    ups.push((t) => {
      if (!live(sc)(t)) return;
      const k = eout(prog(t, 'urulai', 'urulai+.8'));
      html(pot, potSVG(920, 1210, .5, t, .6));
      const yawn = within(t, 'L5%60', 'urulaie');
      ur.set({x: lerp(-260, 520, k), y: FLOOR, s: 1.55, t, tilt: (1 - k) * -360, face: yawn ? 'sleepy' : 'smile', talk: yawn ? Math.max(talk('urulai', t), .35) : talk('urulai', t),
        blink: blink(t, 7), arms: yawn ? 'yawn' : k < 1 ? 'down' : 'shrug', zz: t > T('L5%70'), bob: .5});
    });
    FX.cam(W, [['urulai', 540, 960, 1.0], ['L5%60', 520, 960, 1.1, 0, 'out'], ['urulaie', 520, 960, 1.12]], 540, 960);
    card(sc, 'உருளைக்கிழங்கு', 'எல்லாருக்கும் ஃப்ரெண்ட்', '#b07a3a', 'urulai+.5', 'urulaie-.2');
  }

  // pavakkai: the bitter gourd tells the bitter truth; the others are shocked
  {
    const { sc, W } = introScene('pavakkai', 'zoom');
    const back = G(W), pa = new Veg(G(W), 'pavakkai');
    const others = [['thakkali', 140, .7], ['urulai', 330, .6], ['murungai', 760, .55], ['vengayam', 930, .7]].map(([k, x, s]) => [new Veg(G(back), k), x, s, k]);
    ups.push((t) => {
      if (!live(sc)(t)) return;
      const shocked = t > T('L6%55'), pk = eout(prog(t, 'pavakkai', 'pavakkai+.5'));
      others.forEach(([v, x, s, k], i) => v.set({x, y: FLOOR - 40, s, t, phase: i, dir: x < 540 ? 1 : -1, face: shocked ? 'shock' : 'smile', look: [x < 540 ? 1 : -1, 0], arms: shocked ? 'up' : 'down', blink: blink(t, 8 + i), hidden: t < T('L6%45')}));
      pa.set({x: 540, y: FLOOR + lerp(400, 0, pk), s: 1.35, t, face: 'stern', talk: talk('pavakkai', t), blink: blink(t, 9), arms: shocked ? 'point' : 'cross', look: [shocked ? -1 : 0, 0]});
    });
    FX.cam(W, [['pavakkai', 540, 960, 1.15], ['L6%45', 540, 940, 1.0, 0, 'out'], ['pavakkaie', 540, 930, 1.0]], 540, 960);
    card(sc, 'பாவக்காய்', 'கசப்பான உண்மை', '#2f6e1f', 'pavakkai+.4', 'L6%45');
  }

  // =========================== nominate: the host comes down ===========================
  {
    const sc = scene(world, 'nominate', 'flash'), svg = sc.svg, W = G(svg);
    room(svg, W, .62);
    const spots = G(W);
    const row = [['pavakkai', 140, .62], ['thakkali', 340, .8], ['murungai', 540, .6], ['vengayam', 745, .8], ['urulai', 920, .66]];
    const cast = row.map(([k]) => new Veg(G(W), k));
    const host = G(W), stamps = G(W);
    ups.push((t) => {
      if (!live(sc)(t)) return;
      const nT = t > T('L7%55'), nV = t > T('L7%85');
      let sp = '';
      if (nT) sp += `<path d="M340,-200 L120,1300 L560,1300Z" fill="#ff3b3b" opacity=".28"/><ellipse cx="340" cy="${FLOOR}" rx="190" ry="34" fill="#ff6b6b" opacity=".45"/>`;
      if (nV) sp += `<path d="M745,-200 L525,1300 L965,1300Z" fill="#ff3b3b" opacity=".28"/><ellipse cx="745" cy="${FLOOR}" rx="190" ry="34" fill="#ff6b6b" opacity=".45"/>`;
      html(spots, sp);
      cast.forEach((v, i) => {
        const [k, x, s] = row[i], hot = (k === 'thakkali' && nT) || (k === 'vengayam' && nV);
        let face = hot ? (k === 'vengayam' ? 'smug' : 'shock') : (nT ? 'shock' : 'smile');
        if (k === 'thakkali' && t > T('L8')) face = talk('thakkali', t) > .05 ? 'shock' : 'angry';
        if (k === 'vengayam' && t > T('L9')) face = 'smug';
        v.set({x, y: FLOOR, s, t, phase: i, dir: x > 540 ? -1 : 1, face, talk: talk(k, t), blink: blink(t, 11 + i), look: [0, -.8],
          arms: k === 'thakkali' && t > T('L8') ? 'up' : k === 'vengayam' && t > T('L9') ? 'hips' : hot ? 'down' : 'down', tears: 0});
      });
      const d = eout(prog(t, 'nominate', 'nominate+.9'));
      html(host, ladleSVG(540, lerp(-300, 360, d), Math.sin(t * 1.2) * 6, t, talk('host', t), 'stern'));
      html(stamps, '');
    });
    ov(sc, `<div class="stamp" style="font-size:58px;border-width:8px;padding:12px 18px 2px">நாமினேட்</div>`, 'left:185px;top:700px', 'stamp@L7%55', 'L7%55..L8-.05', '');
    ov(sc, `<div class="stamp" style="font-size:58px;border-width:8px;padding:12px 18px 2px">நாமினேட்</div>`, 'left:590px;top:700px', 'stamp@L7%85', 'L7%85..L8-.05', '');
    FX.cam(W, [['nominate', 540, 960, 1.0], ['L7%50', 540, 960, 1.0], ['L8-.05', 540, 960, 1.0], ['L8', 360, 1020, 1.45, 0, 'snap'], ['L9-.05', 360, 1020, 1.48], ['L9', 740, 1020, 1.45, 0, 'snap'], ['nominatee', 740, 1010, 1.55]], 540, 960);
  }

  // =========================== vote: who goes in the sambar? ===========================
  {
    const sc = scene(world, 'vote', 'zoom'), svg = sc.svg, W = G(svg);
    svg.defs.insertAdjacentHTML('beforeend', `<radialGradient id="vglow" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#ffb35c"/><stop offset="1" stop-color="#3a1b4a"/></radialGradient>`);
    W.insertAdjacentHTML('beforeend', `<rect x="-300" y="-300" width="1680" height="2500" fill="url(#vglow)"/>`);
    const rays = G(W); FX.rays(rays, 540, 1100, 20, '#fff2b0', .16, 10, 1800);
    const pot = G(W), th = new Veg(G(W), 'thakkali'), ve = new Veg(G(W), 'vengayam'), host = G(W);
    ups.push((t) => {
      if (!live(sc)(t)) return;
      html(pot, potSVG(540, 1300, .95, t, 1.2));
      const sway = Math.sin(t * 2.2);
      th.set({x: 250, y: 860, s: .78, t, face: 'sad', blink: blink(t, 20), look: [1, .6], arms: 'up', tilt: sway * 5, tears: .4});
      ve.set({x: 830, y: 860, s: .78, t, dir: -1, face: 'shock', blink: blink(t, 21), look: [-1, .6], arms: 'up', tilt: -sway * 5});
      html(host, ladleSVG(540 + Math.sin(t * 2.4) * 30, 600 + Math.cos(t * 2.4) * 14, Math.sin(t * 2.4) * 7, t, talk('host', t), 'smile'));
    });
    ov(sc, 'இன்னைக்கு சாம்பார்ல யாரு?', 'top:190px', 'down@vote+.1', '', 'ask');
    ov(sc, `<div class="vote" style="background:#ffe1dc">தக்காளி</div>`, 'left:90px;top:900px', 'pop@L10%55', '', '');
    ov(sc, `<div class="vote" style="background:#f1dcf0">வெங்காயம்</div>`, 'left:610px;top:900px', 'pop@L10%65', '', '');
    ov(sc, 'நாளைக்கு: எபிசோட் 2', 'top:1660px;font-size:58px', 'up@L10e+.2', '', 'ask');
    FX.cam(W, [['vote', 540, 1000, 1.12], ['L10%50', 540, 960, 1.0, 0, 'out'], ['votee', 540, 950, .98]], 540, 960);
  }
};
