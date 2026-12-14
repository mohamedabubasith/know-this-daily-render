// "The Well Behind Paati's House": one scene, three looks. Night, Paati's village house, the old well, the rope over
// the pulley, a full bucket rising out of the well with nobody pulling, Selvi seen from behind holding a lantern.
// style: 'paint' (illustrated story picture), 'shadow' (black shapes on a moonlit sky), 'mist' (fog, Tamil text on screen)
function wellScene(style) {
  const P = style === 'paint', SH = style === 'shadow', MI = style === 'mist';
  const ink = '#05040a';
  const c = (paint, shadow, mist) => P ? paint : SH ? shadow : mist;
  let d = `<defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">${c(
      '<stop offset="0" stop-color="#03040c"/><stop offset=".55" stop-color="#0f1a33"/><stop offset="1" stop-color="#2a3550"/>',
      '<stop offset="0" stop-color="#0b1230"/><stop offset=".45" stop-color="#3a4f86"/><stop offset=".8" stop-color="#9fb4d8"/><stop offset="1" stop-color="#c9d6ea"/>',
      '<stop offset="0" stop-color="#06080d"/><stop offset=".6" stop-color="#18222b"/><stop offset="1" stop-color="#2c3a40"/>')}</linearGradient>
    <radialGradient id="moonGlow"><stop offset="0" stop-color="#e9efff" stop-opacity="${c(.5, .9, .35)}"/><stop offset="1" stop-color="#e9efff" stop-opacity="0"/></radialGradient>
    <radialGradient id="lamp"><stop offset="0" stop-color="#ffd27a" stop-opacity="${c(.85, 0, .7)}"/><stop offset=".35" stop-color="#ff9a3a" stop-opacity="${c(.35, 0, .3)}"/><stop offset="1" stop-color="#ff7a20" stop-opacity="0"/></radialGradient>
    <radialGradient id="lampSh"><stop offset="0" stop-color="#ffe2a0"/><stop offset=".2" stop-color="#ffb347" stop-opacity=".9"/><stop offset="1" stop-color="#ff8a20" stop-opacity="0"/></radialGradient>
    <linearGradient id="ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c('#1a1a22', ink, '#1a2228')}"/><stop offset="1" stop-color="${c('#07070b', ink, '#0a0f12')}"/></linearGradient>
    <linearGradient id="stone" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a2a30"/><stop offset=".45" stop-color="#55525a"/><stop offset=".7" stop-color="#6e6052"/><stop offset="1" stop-color="#2a2628"/></linearGradient>
    <linearGradient id="saree" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5a1424"/><stop offset=".6" stop-color="#8a2236"/><stop offset="1" stop-color="#3a0c18"/></linearGradient>
    <radialGradient id="vig" cx=".5" cy=".55" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${c(.8, .55, .85)}"/></radialGradient>
    <filter id="rough" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="3" seed="4"/><feDisplacementMap in="SourceGraphic" scale="${P ? 7 : 3}"/></filter>
    <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="9"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .35 0"/></filter>
    <filter id="soft"><feGaussianBlur stdDeviation="${MI ? 3 : 2}"/></filter>
    <filter id="fog" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".004 .012" numOctaves="4" seed="21"/><feColorMatrix values="0 0 0 0 .78  0 0 0 0 .84  0 0 0 0 .86  0 0 0 1.4 -.55"/></filter>
    <filter id="blur8"><feGaussianBlur stdDeviation="8"/></filter>
  </defs>`;
  d += `<rect width="1080" height="1920" fill="url(#sky)"/>`;
  // stars and moon
  if (!MI) { let s = ''; for (let i = 0; i < 70; i++) { const x = (i * 397) % 1080, y = (i * 211) % 760; s += `<circle cx="${x}" cy="${y}" r="${(i % 3) * .7 + .8}" fill="#dfe7ff" opacity="${SH ? .5 : .7}"/>`; } d += s; }
  const mx = SH ? 600 : 800, my = SH ? 1020 : 300, mr = SH ? 360 : 78;
  d += `<circle cx="${mx}" cy="${my}" r="${mr * 2.6}" fill="url(#moonGlow)"/><circle cx="${mx}" cy="${my}" r="${mr}" fill="${c('#ece6cc', '#f4efdc', '#b9c2c4')}" opacity="${MI ? .55 : 1}"/>`;
  if (P) d += `<circle cx="${mx + 18}" cy="${my - 12}" r="16" fill="#cfc7a8" opacity=".5"/><circle cx="${mx - 22}" cy="${my + 18}" r="10" fill="#cfc7a8" opacity=".45"/>`;
  // thin clouds over the moon
  if (!SH) d += `<path d="M${mx - 260},${my + 40} q90,-40 190,-10 q70,-30 150,0 q80,-20 160,20 q-200,30 -500,-10z" fill="#0b1020" opacity=".7"/>`;
  // coconut palms
  const palm = (x, base, h, lean) => {
    let s = `<path d="M${x},${base} Q${x + lean * .4},${base - h * .5} ${x + lean},${base - h}" stroke="${c('#0a0a10', ink, '#121a1e')}" stroke-width="22" fill="none" stroke-linecap="round"/>`;
    const tx = x + lean, ty = base - h;
    for (let k = 0; k < 9; k++) { const a = -Math.PI + k * Math.PI / 8 + .1, L = 190 + (k % 3) * 30;
      const ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * .55 + 70;
      s += `<path d="M${tx},${ty} Q${(tx + ex) / 2},${ty - 60} ${ex.toFixed(0)},${ey.toFixed(0)}" stroke="${c('#0a0a10', ink, '#121a1e')}" stroke-width="16" fill="none" stroke-linecap="round"/>`; }
    return s;
  };
  d += `<g ${MI ? 'filter="url(#soft)" opacity=".7"' : ''}>${SH ? palm(60, 1480, 700, 40) + palm(1020, 1480, 760, -60) : palm(120, 1060, 640, 60) + palm(990, 1040, 560, -70) + palm(880, 1020, 420, 40)}</g>`;
  // Paati's house: tiled roof, thinnai pillars, dark doorway, the back room's small window
  const wall = c('#2b2730', ink, '#1c2428'), roof = c('#3a1e18', ink, '#1a2024');
  let house = `<path d="M60,1080 L60,860 L1020,860 L1020,1080 Z" fill="${wall}"/>
    <path d="M10,880 L200,690 L880,690 L1070,880 Z" fill="${roof}"/>`;
  if (P) { for (let y = 710; y < 880; y += 22) house += `<path d="M${200 - (y - 690) * 1.0},${y} L${880 + (y - 690) * 1.0},${y}" stroke="#2a130e" stroke-width="5"/>`;
    for (let x = 160; x < 960; x += 150) house += `<rect x="${x}" y="880" width="22" height="200" fill="#3c342c"/>`;
    house += `<rect x="455" y="905" width="110" height="175" fill="#050407"/><rect x="455" y="905" width="110" height="175" fill="none" stroke="#4a3a2c" stroke-width="8"/>
      <rect x="760" y="930" width="70" height="60" fill="#0a0806" stroke="#4a3a2c" stroke-width="6"/><rect x="772" y="942" width="46" height="36" fill="#6a2a14" opacity=".35"/>`; }
  if (SH) house += `<rect x="455" y="905" width="110" height="175" fill="#ffb347" opacity=".0"/><rect x="772" y="942" width="46" height="36" fill="#ff9a3a" opacity=".55"/>`;
  if (MI) house += `<rect x="455" y="905" width="110" height="175" fill="#030405"/>`;
  d += `<g ${P ? 'filter="url(#rough)"' : MI ? 'filter="url(#soft)" opacity=".75"' : 'transform="translate(-330 876) scale(.55)"'}>${house}</g>`;
  // ground
  d += SH ? `<path d="M0,1475 Q540,1455 1080,1475 L1080,1920 L0,1920 Z" fill="${ink}"/>` : `<path d="M0,1060 Q540,1030 1080,1060 L1080,1920 L0,1920 Z" fill="url(#ground)"/>`;
  if (P) d += `<path d="M0,1200 Q300,1180 600,1215 T1080,1200" stroke="#26252e" stroke-width="3" fill="none" opacity=".6"/>`;
  // the well: stone ring, two wooden posts, crossbar, pulley
  const WX = 650, RIM = 1250, RX = 200, RY = 52, BOT = 1470;
  let w = '';
  w += `<rect x="${WX - 175}" y="880" width="34" height="${RIM - 880}" fill="${c('#3a2a1e', ink, '#141a1c')}"/><rect x="${WX + 141}" y="880" width="34" height="${RIM - 880}" fill="${c('#3a2a1e', ink, '#141a1c')}"/>
    <rect x="${WX - 200}" y="870" width="400" height="30" rx="6" fill="${c('#4a3424', ink, '#161d20')}"/>
    <circle cx="${WX}" cy="925" r="34" fill="${c('#2a1e16', ink, '#151b1d')}" stroke="${c('#6b5038', ink, '#1e2629')}" stroke-width="8"/><path d="M${WX},900 V915" stroke="${c('#6b5038', ink, '#1e2629')}" stroke-width="10"/>`;
  // stone ring body
  w += `<path d="M${WX - RX},${RIM} L${WX - RX},${BOT} Q${WX},${BOT + RY * 1.2} ${WX + RX},${BOT} L${WX + RX},${RIM} Z" fill="${c('url(#stone)', ink, '#1c2326')}"/>`;
  if (P) { for (let r = 0; r < 5; r++) { const y = RIM + 22 + r * 42; w += `<path d="M${WX - RX},${y} Q${WX},${y + RY * 1.1} ${WX + RX},${y}" stroke="#1c1a1f" stroke-width="4" fill="none"/>`;
      for (let k = 0; k < 6; k++) { const x = WX - RX + 30 + k * 66 + (r % 2) * 33; w += `<path d="M${x},${y + 6} v34" stroke="#1c1a1f" stroke-width="4"/>`; } }
    w += `<path d="M${WX - 150},${BOT - 40} q20,30 50,20 M${WX + 90},${RIM + 70} q30,10 40,40" stroke="#2f4a2a" stroke-width="10" fill="none" opacity=".7"/>`; }
  // rim top: dark mouth of the well
  w += `<ellipse cx="${WX}" cy="${RIM}" rx="${RX}" ry="${RY}" fill="${c('#6a6168', ink, '#26302f')}"/><ellipse cx="${WX}" cy="${RIM + 4}" rx="${RX - 26}" ry="${RY - 14}" fill="#020203"/>`;
  // rope: pulley down to the rising bucket; the free end hangs down the right post to a loose coil on the ground (nobody holds it)
  const BY = 1060; // bucket top
  const rope = c('#b59a6a', ink, '#8a8a80');
  w += `<path d="M${WX - 30},930 L${WX - 30},${BY + 6}" stroke="${rope}" stroke-width="7"/>
    <path d="M${WX + 32},930 Q${WX + 52},1100 ${WX + 120},1240 Q${WX + 170},1330 ${WX + 260},1380" stroke="${rope}" stroke-width="7" fill="none"/>
    <ellipse cx="${WX + 290}" cy="1392" rx="56" ry="16" fill="none" stroke="${rope}" stroke-width="7"/><ellipse cx="${WX + 285}" cy="1386" rx="38" ry="11" fill="none" stroke="${rope}" stroke-width="6"/>`;
  // the bucket (brass), full, water spilling over and dripping back into the well
  const bx = WX - 30;
  w += `<path d="M${bx - 70},${BY + 24} Q${bx},${BY - 60} ${bx + 70},${BY + 24}" stroke="${rope}" stroke-width="6" fill="none"/>
    <path d="M${bx - 66},${BY + 22} L${bx - 50},${BY + 120} Q${bx},${BY + 134} ${bx + 50},${BY + 120} L${bx + 66},${BY + 22} Z" fill="${c('#8a6a2a', ink, '#5a5a50')}"/>
    <ellipse cx="${bx}" cy="${BY + 22}" rx="66" ry="14" fill="${c('#a88a3a', ink, '#6a6a60')}"/><ellipse cx="${bx}" cy="${BY + 23}" rx="56" ry="10" fill="${c('#2a3a48', ink, '#3a4446')}"/>`;
  if (P) w += `<path d="M${bx - 40},${BY + 34} l8,80" stroke="#d8b060" stroke-width="6" opacity=".5"/>`;
  for (let k = 0; k < 6; k++) { const x = bx - 52 + k * 21, y = BY + 132 + (k * 37) % 90; w += `<path d="M${x},${y} q7,13 0,20 q-7,-7 0,-20z" fill="${c('#9fd0ff', '#c9d6ea', '#b0c4c8')}" opacity="${SH ? .8 : .75}"/>`; }
  w += `<path d="M${bx - 54},${BY + 128} q-6,40 4,${RIM - BY - 150} M${bx + 48},${BY + 128} q8,46 -2,${RIM - BY - 152}" stroke="${c('#9fd0ff', '#c9d6ea', '#b0c4c8')}" stroke-width="3" opacity=".5" fill="none"/>`;
  d += `<g ${P ? 'filter="url(#rough)"' : MI ? 'filter="url(#soft)"' : ''}>${w}</g>`;
  // Selvi from behind, lower left: saree, long braid with jasmine, right arm raised holding the lantern toward the well,
  // left hand pulled in to her chest (elbow out), weight on the back foot: frightened, hesitating
  const sx = SH ? 250 : 300, feet = SH ? 1600 : 1800;
  const skin = c('#8a5a40', ink, '#2a2a2c'), hair = c('#0a0708', ink, '#0c0d0e');
  let s = '';
  // lantern light on the ground first
  if (!SH) s += `<ellipse cx="${sx + 160}" cy="${feet - 20}" rx="460" ry="150" fill="url(#lamp)" opacity="${MI ? .6 : .8}"/>`;
  // body
  s += `<path d="M${sx - 105},${feet} Q${sx - 120},${feet - 260} ${sx - 80},${feet - 430} L${sx + 80},${feet - 430} Q${sx + 125},${feet - 250} ${sx + 112},${feet} Z" fill="${c('url(#saree)', ink, '#181c1e')}"/>`;
  if (P) s += `<path d="M${sx - 90},${feet - 30} Q${sx},${feet - 10} ${sx + 104},${feet - 30}" stroke="#c9a227" stroke-width="14" fill="none"/><path d="M${sx - 40},${feet - 420} Q${sx - 10},${feet - 250} ${sx + 30},${feet - 40}" stroke="#4a0e1c" stroke-width="8" fill="none" opacity=".7"/>`;
  // torso and pallu over the left shoulder
  s += `<path d="M${sx - 82},${feet - 430} Q${sx - 92},${feet - 560} ${sx - 70},${feet - 600} L${sx + 70},${feet - 600} Q${sx + 92},${feet - 540} ${sx + 82},${feet - 430} Z" fill="${c('#6e1a2c', ink, '#1a1e20')}"/>`;
  if (P) s += `<path d="M${sx - 72},${feet - 598} Q${sx - 120},${feet - 470} ${sx - 96},${feet - 330}" stroke="#8a2236" stroke-width="40" fill="none"/><path d="M${sx - 96},${feet - 590} Q${sx - 140},${feet - 470} ${sx - 116},${feet - 330}" stroke="#c9a227" stroke-width="8" fill="none"/>`;
  // left arm bent in front of her (only the elbow shows from behind)
  // right arm raised forward to the right, lantern in hand
  const hx = sx + 210, hy = feet - 640;
  s += `<path d="M${sx + 62},${feet - 585} Q${sx + 150},${feet - 610} ${hx},${hy + 8}" stroke="${skin}" stroke-width="30" fill="none" stroke-linecap="round"/>`;
  if (P) s += `<path d="M${sx + 62},${feet - 590} Q${sx + 100},${feet - 600} ${sx + 120},${feet - 600}" stroke="#6e1a2c" stroke-width="36" stroke-linecap="round"/>`;
  // neck and head (back of the head), bun-less long braid with jasmine
  s += `<rect x="${sx - 18}" y="${feet - 640}" width="36" height="50" fill="${skin}"/>
    <ellipse cx="${sx}" cy="${feet - 690}" rx="${SH ? 48 : 58}" ry="${SH ? 58 : 66}" fill="${hair}"/>`;
  s += `<path d="M${sx + 4},${feet - 660} Q${sx - 16},${feet - 520} ${sx + 6},${feet - 400}" stroke="${hair}" stroke-width="30" fill="none" stroke-linecap="round"/>`;
  // in silhouette the braid and the loose end of the pallu must break the outline, or she reads as a block
  if (SH) s += `<path d="M${sx - 40},${feet - 700} Q${sx - 110},${feet - 560} ${sx - 92},${feet - 400}" stroke="${ink}" stroke-width="26" fill="none" stroke-linecap="round"/><circle cx="${sx - 92}" cy="${feet - 392}" r="16" fill="${ink}"/>
    <path d="M${sx - 70},${feet - 600} Q${sx - 170},${feet - 520} ${sx - 190},${feet - 380} L${sx - 150},${feet - 370} Q${sx - 130},${feet - 500} ${sx - 80},${feet - 560} Z" fill="${ink}"/>`;
  if (!SH) for (let k = 0; k < 7; k++) s += `<circle cx="${sx - 30 + k * 10}" cy="${feet - 650 + Math.sin(k) * 4 + k * 3}" r="8" fill="#f6f3e6" opacity="${MI ? .6 : 1}"/>`;
  if (P) for (let k = 1; k < 8; k++) { const y = feet - 650 + k * 32; s += `<path d="M${sx - 10},${y} q12,8 24,0" stroke="#2a1e20" stroke-width="3" fill="none"/>`; }
  // hurricane lantern
  s += `<g transform="translate(${hx} ${hy})">
    <path d="M-6,0 Q0,-26 6,0" stroke="${c('#2a2a2a', ink, '#2a2a2a')}" stroke-width="5" fill="none"/>
    <rect x="-24" y="8" width="48" height="12" rx="4" fill="${c('#3a2e22', ink, '#2a2622')}"/>
    <path d="M-20,20 Q-30,52 -20,82 L20,82 Q30,52 20,20 Z" fill="${c('#ffcf6a', ink, '#ffc860')}" opacity="${SH ? 1 : .95}"/>
    <path d="M0,40 q-8,16 0,30 q8,-14 0,-30z" fill="#fff6d8"/>
    <rect x="-26" y="82" width="52" height="16" rx="5" fill="${c('#3a2e22', ink, '#2a2622')}"/></g>`;
  // lantern glow
  s += `<circle cx="${hx}" cy="${hy + 52}" r="${SH ? 70 : 230}" fill="url(#${SH ? 'lampSh' : 'lamp'})"/>`;
  // rim light from the lantern on her right side
  if (P) s += `<path d="M${sx + 82},${feet - 430} Q${sx + 125},${feet - 250} ${sx + 112},${feet - 40}" stroke="#ffb35a" stroke-width="8" fill="none" opacity=".45"/><path d="M${sx + 52},${feet - 730} Q${sx + 62},${feet - 690} ${sx + 54},${feet - 650}" stroke="#ffb35a" stroke-width="6" fill="none" opacity=".5"/>`;
  d += `<g ${P ? 'filter="url(#rough)"' : MI ? 'filter="url(#soft)"' : ''}>${s}</g>`;
  // her long shadow toward the camera (paint)
  if (P) d += `<path d="M${sx - 100},${feet + 6} L${sx - 300},1920 L${sx + 60},1920 L${sx + 110},${feet + 6} Z" fill="#000" opacity=".35"/>`;
  // fog layers
  if (MI) d += `<rect width="1080" height="1920" filter="url(#fog)" opacity=".5"/><rect y="1100" width="1080" height="820" fill="#9fb0b4" opacity=".12"/><rect width="1080" height="1920" filter="url(#fog)" opacity=".22" transform="translate(0 300)"/>`;
  if (P) d += `<rect width="1080" height="1920" filter="url(#fog)" opacity=".18"/>`;
  d += `<rect width="1080" height="1920" fill="url(#vig)"/>`;
  if (!SH) d += `<rect width="1080" height="1920" filter="url(#grain)" opacity="${P ? .25 : .3}" style="mix-blend-mode:overlay"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">${d}</svg>`;
}
