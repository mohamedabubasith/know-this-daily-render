// "The Well Behind Paati's House": shadow-style shot, drawn as code only (no outside image tools).
// Midnight. A big moon behind the old stone well. Selvi (side view, facing the well) holds a hurricane lantern.
// The full bucket rises out of the well in slow tugs; the free end of the rope slides down by itself; nobody pulls.
// shadowShot(t) returns one 1080x1920 SVG frame at time t (0..10 s). Every part is a function of t alone.
(function () {
const INK = '#03040a';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const f1 = n => n.toFixed(1);
// a smooth closed/open path through points (Catmull-Rom to cubic Bezier)
function spline(pts, close) {
  const n = pts.length, P = i => close ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)];
  let d = `M${f1(pts[0][0])},${f1(pts[0][1])}`;
  for (let i = 0; i < (close ? n : n - 1); i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    d += `C${f1(p1[0] + (p2[0] - p0[0]) / 6)},${f1(p1[1] + (p2[1] - p0[1]) / 6)} ${f1(p2[0] - (p3[0] - p1[0]) / 6)},${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])},${f1(p2[1])}`;
  }
  return d + (close ? 'Z' : '');
}

// ---------- coconut palm: curved trunk with ring bumps, fronds with drooping leaflets ----------
function palm(x, base, h, lean, t, col, seed) {
  let s = '';
  const top = [x + lean, base - h];
  const pts = [];
  for (let i = 0; i <= 12; i++) { const k = i / 12; pts.push([x + lean * k * k, base - h * k]); }
  // trunk as a tapered polygon with small ring bumps on both edges
  const L = [], R = [];
  for (let i = 0; i <= 12; i++) {
    const [px, py] = pts[i], wdt = 20 - i * .8 + (i % 2 ? 2 : 0);
    L.push([px - wdt / 2, py]); R.push([px + wdt / 2, py]);
  }
  s += `<path d="${spline(L.concat(R.reverse()), true)}" fill="${col}"/>`;
  const sway = Math.sin(t * .7 + seed) * 2.5;
  for (let k = 0; k < 11; k++) {
    const a = (-170 + k * 34 + sway + (seed * 7 % 9)) * Math.PI / 180;
    const len = (210 + ((k * 37 + seed * 13) % 60)) * Math.min(1, h / 800 + .15);
    const droop = 0.45 + ((k + seed) % 3) * .12;
    const sp = [];
    for (let j = 0; j <= 10; j++) {
      const u = j / 10;
      sp.push([top[0] + Math.cos(a) * len * u, top[1] + Math.sin(a) * len * u * .6 + droop * len * u * u]);
    }
    s += `<path d="${spline(sp)}" stroke="${col}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
    // leaflets hang down from the spine on both sides
    let lf = '';
    const sc = len / 240;
    for (let j = 1; j < 20; j++) {
      const u = j / 20, i0 = Math.floor(u * 10), fr = u * 10 - i0, a0 = sp[i0], a1 = sp[Math.min(10, i0 + 1)];
      const px = a0[0] + (a1[0] - a0[0]) * fr, py = a0[1] + (a1[1] - a0[1]) * fr;
      const ll = 78 * sc * Math.sin(Math.PI * Math.min(1, u * 1.1)) + 6, dir = Math.cos(a) >= 0 ? 1 : -1;
      // each leaflet arches out and droops, like a real coconut frond
      lf += `M${f1(px)},${f1(py)}q${f1(dir * ll * .45)},${f1(ll * .05)} ${f1(dir * ll * .3)},${f1(ll)}`;
      lf += `M${f1(px)},${f1(py)}q${f1(-dir * ll * .2)},${f1(ll * .2)} ${f1(-dir * ll * .1)},${f1(ll * .9)}`;
    }
    s += `<path d="${lf}" stroke="${col}" stroke-width="${f1(3.2 * Math.max(.6, sc))}" fill="none" stroke-linecap="round"/>`;
  }
  s += `<circle cx="${top[0]}" cy="${top[1] + 8}" r="22" fill="${col}"/>`;
  // a few coconuts under the crown
  s += `<circle cx="${top[0] - 14}" cy="${top[1] + 30}" r="12" fill="${col}"/><circle cx="${top[0] + 10}" cy="${top[1] + 34}" r="12" fill="${col}"/>`;
  return s;
}

// ---------- Paati's house: tiled roof, low back room with one faint window, tulasi maadam in front ----------
function house(t, o = {}) {
  const c = '#060915';
  let s = `<g transform="${o.hs || 'translate(367 602) scale(.6)'}">`;
  // the old neighbour, peeking round the back-room corner toward the well, the window light catching her face
  const nb = window.wellFigures.neighbour();
  if (o.peek !== false) s += `<g transform="translate(737 1505) scale(-.24 .24)"><g transform="translate(0 -7)" opacity=".75">${window.wellFigures.neighbour('#9db0e6')}</g>${nb}</g>`;
  // main block (runs off the right edge)
  s += `<rect x="820" y="1330" width="300" height="175" fill="${c}"/>`;
  // main roof: sloped Mangalore tiles, saw-tooth eave, ridge tiles on top
  // eave edge runs right to left so the roof stays one clean shape
  let eave = '';
  for (let x = 1120; x > 790; x -= 16) eave += `L${x - 8},1352L${x - 16},1342`;
  s += `<path d="M880,1238 L1110,1238 L1120,1342 ${eave} L790,1342 Z" fill="${c}"/>`;
  let ridge = '';
  for (let x = 884; x < 1104; x += 22) ridge += `<ellipse cx="${x}" cy="1236" rx="12" ry="7" fill="${c}"/>`;
  s += ridge;
  // a little chimney for the wood stove
  s += `<rect x="1005" y="1196" width="24" height="44" fill="${c}"/><rect x="999" y="1192" width="36" height="8" fill="${c}"/>`;
  // the low back room on the left side of the house, lean-to roof
  s += `<path d="M736,1505 L736,1392 L722,1392 L800,1340 L830,1340 L830,1505 Z" fill="${c}"/>`;
  // one faint warm window in the back room, with wooden bars; it glows very slowly, as if a lamp inside breathes
  const g = (.34 + .1 * Math.sin(t * 1.3) + .05 * Math.sin(t * 4.1)) * (o.win ?? 1);
  s += `<rect x="760" y="1408" width="40" height="34" fill="#ff9a3c" opacity="${g.toFixed(3)}"/>
        <circle cx="780" cy="1425" r="60" fill="url(#winGlow)" opacity="${(g * 1.2).toFixed(3)}"/>
        <path d="M770,1408V1442M780,1408V1442M790,1408V1442" stroke="${c}" stroke-width="3"/>
        <rect x="757" y="1405" width="46" height="40" fill="none" stroke="${c}" stroke-width="5"/>`;
  // front door (darker gap with a step) and two thinnai pillars on the verandah
  s += `<rect x="880" y="1355" width="8" height="150" fill="#02030a"/><rect x="962" y="1355" width="8" height="150" fill="#02030a"/>`;
  // tulasi maadam: stepped pedestal with the basil plant on top
  s += `<path d="M862,1512 h60 v-8 h-6 v-34 h6 v-8 h-60 v8 h6 v34 h-6 Z" fill="${c}"/>
        <path d="M892,1462 q-4,-20 -18,-30 M892,1462 q2,-24 0,-40 M892,1462 q6,-18 18,-28 M892,1450 q-10,-6 -16,-4 M892,1446 q10,-8 16,-6" stroke="${c}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  return s + '</g>';
}

// ---------- the well ----------
const WX = 600, RIM = 1440, RX = 168, RY = 34, BOT = 1606, PY = 935, PR = 30;
function wellBack() {
  // back half of the parapet top (the far stones, seen against the mist)
  let s = `<path d="M${WX - RX},${RIM} A${RX},${RY} 0 0 1 ${WX + RX},${RIM} Z" fill="${INK}"/>`;
  // uneven stone blocks along the far edge
  for (let k = 0; k < 11; k++) {
    const a = Math.PI + (k + .5) * Math.PI / 11, x = WX + Math.cos(a) * RX, y = RIM + Math.sin(a) * RY;
    s += `<ellipse cx="${f1(x)}" cy="${f1(y - 1)}" rx="${15 + (k * 5) % 7}" ry="${4 + (k % 3)}" fill="${INK}"/>`;
  }
  return s;
}
function wellFront(lamp) {
  let s = '';
  // parapet body, with the stone courses cut as faint moonlit seams on its upper edge
  s += `<path d="M${WX - RX},${RIM} L${WX - RX - 6},${BOT - 20} Q${WX},${BOT + RY} ${WX + RX + 6},${BOT - 20} L${WX + RX},${RIM} A${RX},${RY} 0 0 1 ${WX - RX},${RIM} Z" fill="${INK}"/>`;
  // dark mouth (slightly lighter than the stone so the ring reads), then the near rim edge
  s += `<ellipse cx="${WX}" cy="${RIM}" rx="${RX - 18}" ry="${RY - 9}" fill="#0b0f1c"/>`;
  s += `<path d="M${WX - RX},${RIM} A${RX},${RY} 0 0 0 ${WX + RX},${RIM}" stroke="#7d8db8" stroke-width="2.5" fill="none" opacity=".45"/>`;
  // stone joints, picked out faintly by the lantern on the left side
  let j = '';
  for (let r = 0; r < 4; r++) { const y = RIM + 30 + r * 36;
    j += `M${WX - RX - 2},${y} Q${WX},${y + RY * 1.05} ${WX + RX + 2},${y}`;
    for (let k = 0; k < 7; k++) { const x = WX - RX + 22 + k * 48 + (r % 2) * 24; j += `M${x},${y + RY * .55 * (1 - Math.pow((x - WX) / RX, 2)) + 2}v30`; } }
  s += `<path d="${j}" stroke="#ff9a48" stroke-width="2" fill="none" opacity="${(.22 * lamp).toFixed(3)}" mask="url(#lampMaskWell)"/>`;
  return s;
}
function wellFrame(rot) {
  let s = '';
  // two rough wooden posts standing on the parapet, slightly tapered, with a knot each
  const post = (x, k) => `<path d="M${x - 15},${RIM + 6} L${x - 11},880 L${x + 11},880 L${x + 15},${RIM + 6} Z" fill="${INK}"/><ellipse cx="${x + k * 13}" cy="1120" rx="6" ry="10" fill="${INK}"/>`;
  s += post(WX - 150, -1) + post(WX + 150, 1);
  // crossbar with its ends sticking out past the posts, lashed with rope
  s += `<path d="M${WX - 196},872 L${WX + 196},868 L${WX + 198},894 L${WX - 194},897 Z" fill="${INK}"/>`;
  s += `<path d="M${WX - 162},870 l24,28 M${WX - 140},870 l-24,28 M${WX + 138},868 l24,28 M${WX + 162},868 l-24,28" stroke="${INK}" stroke-width="6"/>`;
  // pulley fork and wheel; the moon shows between the spokes; it turns as the rope runs
  s += `<path d="M${WX - 8},894 L${WX - 12},${PY} M${WX + 8},894 L${WX + 12},${PY}" stroke="${INK}" stroke-width="7"/>`;
  s += `<circle cx="${WX}" cy="${PY}" r="${PR}" stroke="${INK}" stroke-width="10" fill="none"/><circle cx="${WX}" cy="${PY}" r="8" fill="${INK}"/>`;
  let sp = '';
  for (let k = 0; k < 6; k++) { const a = rot + k * Math.PI / 3; sp += `M${WX},${PY}L${f1(WX + Math.cos(a) * PR)},${f1(PY + Math.sin(a) * PR)}`; }
  s += `<path d="${sp}" stroke="${INK}" stroke-width="4"/>`;
  return s;
}
// bucket top y and the rope travel, as the bucket comes up in four slow tugs
function bucketY(t, b0 = 1.3, bd = 8.0) {
  const s = clamp((t - b0) / bd) * 4, k = Math.min(3, Math.floor(s)), f = s - k;
  const p = s >= 4 ? 1 : (k + ease(f / .72)) / 4;
  return 1530 - p * 370; // 1530 = still inside the well, 1160 = high under the moon
}
function bucket(t, by) {
  const bx = WX - PR, sw = Math.sin(t * 2.2) * 1.6 * clamp((1530 - by) / 80);
  let s = `<g transform="rotate(${f1(sw)} ${bx} ${PY})">`;
  // rope from the wheel down to the handle
  s += `<path d="M${bx},${PY} L${bx},${by - 46}" stroke="${INK}" stroke-width="6"/>`;
  // handle, then the pail: flared top, banded body; brimming water catches the moon on its lip
  s += `<path d="M${bx - 52},${by + 8} Q${bx},${by - 70} ${bx + 52},${by + 8}" stroke="${INK}" stroke-width="6" fill="none"/>`;
  s += `<path d="M${bx - 58},${by} L${bx + 58},${by} L${bx + 54},${by + 10} L${bx + 42},${by + 92} Q${bx},${by + 102} ${bx - 42},${by + 92} L${bx - 54},${by + 10} Z" fill="${INK}"/>`;
  s += `<path d="M${bx - 56},${by + 30} L${bx + 56},${by + 30} M${bx - 50},${by + 64} L${bx + 50},${by + 64}" stroke="${INK}" stroke-width="7"/>`;
  s += `<path d="M${bx - 54},${by - 1} Q${bx},${by - 6} ${bx + 54},${by - 1}" stroke="#d6e2ff" stroke-width="3" fill="none" opacity=".75"/>`;
  // water spilling over the lip and running down the side
  s += `<path d="M${bx + 52},${by + 2} q8,30 2,${f1(70 + Math.sin(t * 6) * 4)} M${bx - 50},${by + 4} q-6,40 -2,${f1(80 + Math.sin(t * 5 + 1) * 4)}" stroke="#bcd0ff" stroke-width="2.5" fill="none" opacity=".55"/>`;
  s += `</g>`;
  // drips fall from the bottom and vanish at the well mouth
  let d = '';
  if (by < RIM - 40) for (let k = 0; k < 7; k++) {
    const ph = (t * 1.25 + k * .37) % 1, y0 = by + 100, y = y0 + ph * ph * (RIM - y0 + 10);
    if (y < RIM - 4) { const x = bx - 36 + ((k * 23) % 72); d += `<path d="M${f1(x)},${f1(y)} q5,10 0,15 q-5,-5 0,-15z" fill="#cfe0ff" opacity="${f1(.85 - ph * .3)}"/>`; }
  }
  return s + d;
}
// the free end of the rope: it hangs from the right of the wheel and slides down as the bucket rises
function freeRope(t, by) {
  const run = 1530 - by, x = WX + PR;
  const end = Math.min(RIM - 8, 1180 + run), swing = Math.sin(t * 1.6 + .5) * 6;
  let s = `<path d="M${x},${PY} Q${x + 2},${f1((PY + end) / 2)} ${f1(x + swing)},${f1(end)}" stroke="${INK}" stroke-width="6" fill="none"/>`;
  // once it reaches the rim it piles up in loose loops there
  const pile = Math.max(0, 1180 + run - (RIM - 8));
  for (let k = 0; k < Math.min(4, Math.floor(pile / 35) + (pile > 0 ? 1 : 0)); k++)
    s += `<ellipse cx="${x + 10 + k * 6}" cy="${RIM - 10 - k * 6}" rx="${30 - k * 4}" ry="${8 - k}" fill="none" stroke="${INK}" stroke-width="6"/>`;
  s += `<circle cx="${f1(x + swing)}" cy="${f1(end)}" r="5" fill="${INK}"/>`;
  return s;
}

// ---------- Selvi, side view facing right, feet at (0,0), about 720 tall ----------
function selvi(t, flinch, mode = 'lantern', step = 0) {
  const br = Math.sin(t * 2.1) * 1.5; // breathing
  // body outline from the crown, down the face profile, chest, saree pleats, hem, back up the saree and back
  const body = [
    [0, -720], [30, -706], [42, -682], [44, -668], [47, -660], [56, -648], [47, -641], [50, -636], [45, -631], [48, -626], [43, -619], [44, -611],
    [27, -600], [21, -586], [27, -571],
    [40, -548], [55 + br * .3, -515], [56 + br * .3, -496], [44, -478], [36, -446], [40, -420],
    [48, -330], [56, -220], [68, -110], [84, -24],
    [88, -6], [76, -2], [66, -12], [56, -2], [44, -12], [32, -2], [20, -10], [8, -2], [-6, -6],
    [-34, -4], [-62, -2], [-64, -60], [-58, -170], [-50, -290], [-46, -380], [-32, -440],
    [-36, -500], [-34, -560], [-24, -595], [-36, -630], [-44, -662], [-38, -700],
  ];
  // toes of the front foot peeping under the hem
  const tx = mode === 'walk' ? 10 * Math.sin(step) : 0;
  const toes = `<path d="M${74 + tx},-6 Q${96 + tx},-10 ${104 + tx},-2 L${74 + tx},0 Z" fill="${INK}"/>` + (mode === 'walk' && Math.sin(step) < -.2 ? `<path d="M${60 - tx},-5 Q${80 - tx},-9 ${88 - tx},-2 L${60 - tx},0 Z" fill="${INK}"/>` : '');
  // earring (jimikki) hanging under the ear
  const ear = `<path d="M-2,-634 v10 M-10,-618 q8,-12 16,0 z" stroke="${INK}" stroke-width="3" fill="${INK}"/>`;
  // braid: from the nape, hanging free of the back down to the hips, plaited bumps on its edge, tassel at the end
  const bs = Math.sin(t * 1.1) * 3 - flinch * 6;
  let braid = '';
  for (let k = 0; k < 17; k++) { const u = k / 16, x = -40 - u * 14 + Math.sin(u * 3) * 2 + bs * u * u, y = -650 + u * 268, r = 13 - u * 4;
    braid += `<ellipse cx="${f1(x + (k % 2 ? 2 : -2))}" cy="${f1(y)}" rx="${f1(r)}" ry="${f1(r * 1.25)}" transform="rotate(${k % 2 ? 20 : -20} ${f1(x)} ${f1(y)})" fill="${INK}"/>`; }
  const bx = -54 + bs, by = -382;
  braid += `<path d="M${bx - 6},${by} L${bx + 6},${by} L${bx + 12},${by + 34} L${bx - 12},${by + 34} Z" fill="${INK}"/><circle cx="${bx}" cy="${by + 40}" r="9" fill="${INK}"/>`;
  // jasmine string pinned along the top of the braid: the one pale thing on her, it catches the moon
  let jas = '';
  for (let k = 0; k < 14; k++) { const u = k / 13, x = -34 - u * 16 + Math.sin(k * 1.7) * 4 + bs * u * u * .5, y = -676 + u * 120;
    jas += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${k % 3 ? 5 : 6}" fill="#e9eef8" opacity=".92"/>`; }
  // pallu: its loose end flutters out behind her hip in the night wind
  const w1 = Math.sin(t * 2.6) * 10, w2 = Math.sin(t * 2.6 + 1.2) * 14;
  // pallu pulled round her shoulders against the night chill: a fold over the near shoulder,
  // and its corner, clutched in her far hand at the chest, hangs down in front with a fringed edge that stirs in the wind
  // the pallu is wrapped close round her (no loose end flapping), so her outline stays clean
  const pallu = '';
  // far hand clutching the pallu at her chest (fear)
  const hand = mode === 'lantern' ? `<path d="M50,-528 q14,-6 18,6 q-2,10 -14,10 z" fill="${INK}"/>` : '';
  // near arm: shoulder, elbow down by her side, forearm reaching forward to the lantern ring; glass bangles at the wrist
  const sw = mode === 'walk' ? Math.sin(step) * 6 : 0;
  // with the cloth bag: the near arm hangs straight, hand gripping the bag's two handles at her hip; the bag swings as she walks
  const bagArm = `<g transform="rotate(${f1(sw)} -14 -560)"><path d="M-4,-566 Q-6,-470 30,-372 L44,-338 L22,-330 L8,-364 Q-30,-470 -26,-562 Z" fill="${INK}"/>
    <path d="M34,-334 q-22,10 -28,32 M34,-334 q22,8 30,32" stroke="${INK}" stroke-width="7" fill="none"/>
    <path d="M-4,-304 L84,-304 Q100,-240 92,-178 Q44,-164 -2,-178 Q-12,-240 -4,-304 Z" fill="${INK}"/>
    <path d="M86,-300 Q98,-240 90,-182" stroke="#8f9fd0" stroke-width="3" fill="none" opacity=".55"/></g>`;
  if (mode !== 'lantern') return { body: `<path d="${spline(body, true)}" fill="${INK}"/>` + toes, extra: ear + braid + bagArm, jas };
  const arm = `<path d="M-6,-566 Q-14,-500 6,-462 Q40,-440 132,-470 L140,-458 Q50,-420 -6,-440 Q-34,-480 -22,-560 Z" fill="${INK}"/>
    <path d="M118,-472 l4,16 M124,-474 l4,16" stroke="${INK}" stroke-width="7"/>
    <path d="M134,-474 q14,-6 18,4 q-4,10 -16,8 z" fill="${INK}"/>`;
  return { body: `<path d="${spline(body, true)}" fill="${INK}"/>` + toes, extra: ear + braid + pallu + hand + arm, jas };
}
// hurricane lantern hanging from her hand, swinging a little; returns svg and the flame's position
function lantern(t, flick, flinch) {
  const sw = Math.sin(t * 1.9) * 4 + flinch * 9;
  const s = `<g transform="rotate(${f1(sw)} 0 0)">
    <path d="M-12,0 Q0,-18 12,0" stroke="${INK}" stroke-width="4" fill="none"/>
    <path d="M0,0 V12" stroke="${INK}" stroke-width="4"/>
    <path d="M-26,12 L26,12 L22,24 L-22,24 Z" fill="${INK}"/>
    <path d="M-18,24 Q-30,56 -18,88 L18,88 Q30,56 18,24 Z" fill="url(#glass)"/>
    <path d="M0,48 q-9,16 0,30 q9,-14 0,-30z" fill="#fffbe8" opacity="${f1(.8 + flick * .2)}"/>
    <path d="M-18,24 L-18,88 M18,24 L18,88 M-25,56 L25,56" stroke="${INK}" stroke-width="3.5"/>
    <path d="M-28,88 L28,88 L24,108 L-24,108 Z" fill="${INK}"/>
  </g>`;
  return { svg: s, sw };
}

window.wellSelvi = { selvi: (t, f, m, st) => selvi(t, f, m, st), lantern: (t, fl, f) => lantern(t, fl, f) };
const hx2 = h => parseInt(h.slice(1), 16), mixc = (a, b, k) => { const A = hx2(a), B = hx2(b);
  return '#' + [16, 8, 0].map(sh => Math.round(((A >> sh) & 255) * (1 - k) + ((B >> sh) & 255) * k).toString(16).padStart(2, '0')).join(''); };
window.wellKit = { INK, clamp, ease, f1, spline, palm, house, wellBack, wellFront, wellFrame, bucket, bucketY, freeRope, selvi, lantern, mixc, WX, RIM, RX, RY, BOT, PY, PR };
window.shadowShot = t => window.yardShot(t, {});
// o: dusk (0 night .. 1 sunset), cam {z0,z1,dur,cx,cy}, sel {x,y,sc,lean,mode,step,flip} or null, flinch (number),
//    bk {b0,bd} bucket timing, rot (extra pulley turn), peek, win (window glow factor), nb {x,y,sc,alpha,raise}, gate, lantern
window.yardShot = function (t, o) {
  const T = o.cam?.dur ?? 10, dk = o.dusk ?? 0, useLamp = o.lantern !== false;
  const flinch = o.flinch ?? ease((t - 1.35) / .35) * (1 - ease((t - 2.6) / 1.4)) ; // she startles at the first creak, then steadies
  const flick = .5 + .3 * Math.sin(t * 13.1) + .2 * Math.sin(t * 29.7 + 1.3);
  const lamp = useLamp ? .85 + .15 * flick : 0;
  // slow push-in toward the well; nearer layers move more (parallax)
  const z = (o.cam?.z0 ?? 1) + ((o.cam?.z1 ?? 1.085) - (o.cam?.z0 ?? 1)) * ease(t / T), CX = o.cam?.cx ?? 520, CY = o.cam?.cy ?? 1300;
  const cam = p => { const k = 1 + (z - 1) * p, dx = (1 - p) * 0; return `transform="translate(${CX} ${CY}) scale(${k.toFixed(4)}) translate(${-CX} ${-CY})"`; };
  // Selvi's place and lean; the lantern hangs from her hand
  const sel = o.sel === null ? null : Object.assign({ x: 236, y: 1790, sc: 1.16, lean: -1.5, mode: 'lantern', step: 0 }, o.sel || {});
  const SX = sel ? sel.x : 236, SY = sel ? sel.y : 1790, SC = sel ? sel.sc : 1.16, lean = (sel ? sel.lean : 0) - flinch * 3.2;
  const rad = lean * Math.PI / 180, hx = 145, hy = -468;
  const LX = SX + SC * (hx * Math.cos(rad) - hy * Math.sin(rad)), LY = SY + SC * (hx * Math.sin(rad) + hy * Math.cos(rad));
  const by = bucketY(t - (o.toff || 0), o.bk?.b0, o.bk?.bd), rot = (1530 - by) / PR + (o.rot || 0);

  let d = `<defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${mixc('#03050e', '#120d2a', dk)}"/><stop offset=".3" stop-color="${mixc('#0a1129', '#2c1f4c', dk)}"/><stop offset=".55" stop-color="${mixc('#1d2a55', '#7a3f5e', dk)}"/>
      <stop offset=".7" stop-color="${mixc('#3d5088', '#c7694c', dk)}"/><stop offset=".78" stop-color="${mixc('#6276aa', '#eb9a58', dk)}"/><stop offset="1" stop-color="${mixc('#6276aa', '#f3b46c', dk)}"/></linearGradient>
    <radialGradient id="halo"><stop offset="0" stop-color="#dfe6ff" stop-opacity=".55"/><stop offset=".35" stop-color="#9fb0e0" stop-opacity=".22"/><stop offset="1" stop-color="#9fb0e0" stop-opacity="0"/></radialGradient>
    <radialGradient id="moon" cx=".45" cy=".42"><stop offset="0" stop-color="#fbf7e9"/><stop offset=".8" stop-color="#efe8d0"/><stop offset="1" stop-color="#e2d8b8"/></radialGradient>
    <radialGradient id="warm"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".75"/><stop offset=".25" stop-color="#ff9e45" stop-opacity=".35"/><stop offset="1" stop-color="#ff7a20" stop-opacity="0"/></radialGradient>
    <radialGradient id="winGlow"><stop offset="0" stop-color="#ff9a3c" stop-opacity=".5"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd98a"/><stop offset=".6" stop-color="#ffb04a"/><stop offset="1" stop-color="#e2731e"/></linearGradient>
    <radialGradient id="lampFade" gradientUnits="userSpaceOnUse" cx="${f1(LX)}" cy="${f1(LY + 50)}" r="520"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <mask id="lampMask" maskUnits="userSpaceOnUse" x="0" y="0" width="1080" height="1920"><rect width="1080" height="1920" fill="url(#lampFade)"/></mask>
    <mask id="lampMaskWell" maskUnits="userSpaceOnUse" x="0" y="0" width="1080" height="1920"><rect width="1080" height="1920" fill="url(#lampFade)"/></mask>
    <linearGradient id="bandA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".35" stop-color="#fff"/><stop offset=".7" stop-color="#fff" stop-opacity=".8"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <linearGradient id="bandB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".45" stop-color="#fff"/><stop offset="1" stop-color="#fff"/></linearGradient>
    <mask id="mA" maskUnits="userSpaceOnUse" x="-200" y="1330" width="1500" height="330"><rect x="-200" y="1330" width="1500" height="330" fill="url(#bandA)"/></mask>
    <clipPath id="aboveRim"><rect x="0" y="0" width="1080" height="${RIM - 6}"/></clipPath>
    <mask id="mA2" maskUnits="userSpaceOnUse" x="-200" y="1560" width="1500" height="200"><rect x="-200" y="1560" width="1500" height="200" fill="url(#bandA)"/></mask>
    <mask id="mB" maskUnits="userSpaceOnUse" x="-200" y="1700" width="1500" height="240"><rect x="-200" y="1700" width="1500" height="240" fill="url(#bandB)"/></mask>
    <filter id="fogA" x="0" y="0" width="100%" height="100%" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency=".003 .012" numOctaves="3" seed="7"/>
      <feColorMatrix values="0 0 0 0 .62  0 0 0 0 .69  0 0 0 0 .86  0 0 0 1.9 -.62"/></filter>
    <filter id="fogB" x="0" y="0" width="100%" height="100%" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency=".0028 .011" numOctaves="3" seed="31"/>
      <feColorMatrix values="0 0 0 0 .5  0 0 0 0 .56  0 0 0 0 .74  0 0 0 2.0 -.66"/></filter>
    <filter id="cloud" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="9"/></filter>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
    <filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="${(Math.floor(t * 12) % 9) + 1}"/>
      <feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .5 0"/></filter>
    <radialGradient id="vig" cx=".5" cy=".55" r=".78"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".72"/></radialGradient>
  </defs>`;
  // sky, stars, moon
  d += `<g ${cam(.25)}>`;
  d += `<rect x="-200" y="-200" width="1480" height="2320" fill="url(#sky)"/>`;
  let st = '';
  for (let i = 0; i < 90; i++) { const x = (i * 397 + 41) % 1080, y = (i * 211 + 17) % 820, tw = (.45 + .35 * Math.sin(t * (1.5 + i % 5) + i)) * (1 - dk * (i % 4 ? 1 : .6));
    st += `<circle cx="${x}" cy="${y}" r="${f1((i % 3) * .6 + .9)}" fill="#e6ecff" opacity="${tw.toFixed(2)}"/>`; }
  d += st;
  const MX = 600, MY = 1060, MR = 318;
  d += `<g opacity="${f1(1 - dk * .62)}"><circle cx="${MX}" cy="${MY}" r="${MR * 2.9}" fill="url(#halo)" opacity="${f1(1 - dk * .7)}"/><circle cx="${MX}" cy="${MY}" r="${MR}" fill="url(#moon)"/>`;
  // faint maria on the moon's face
  d += `<g fill="#cfc6a8" opacity=".33"><ellipse cx="${MX - 90}" cy="${MY - 110}" rx="70" ry="48"/><ellipse cx="${MX + 60}" cy="${MY - 40}" rx="96" ry="60"/><ellipse cx="${MX - 30}" cy="${MY + 90}" rx="60" ry="40"/><ellipse cx="${MX + 140}" cy="${MY + 130}" rx="40" ry="30"/></g></g>`;
  // thin dark clouds drifting across the top of the moon
  const cx = -260 + t * 14;
  d += `<g filter="url(#cloud)" fill="#070b1c" opacity=".5"><path d="M${cx + 120},${MY - 250} q120,-36 260,-8 q90,-26 200,6 q80,-6 130,24 q-260,30 -590,-22z"/><path d="M${cx + 520},${MY - 170} q100,-20 210,0 q60,-10 110,14 q-170,24 -320,-14z"/></g>`;
  d += `</g>`;
  // far treeline at the horizon, in haze
  let tl = 'M-200,1500 L-200,1470';
  for (let x = -200; x <= 1300; x += 40) tl += ` Q${x + 20},${1452 + ((x * 7) % 23)} ${x + 40},${1466 + ((x * 13) % 11)}`;
  tl += ' L1300,1500 Z';
  d += `<g ${cam(.4)}><path d="${tl}" fill="#141d40"/>`;
  d += palm(-40, 1480, 260, 20, t, '#141d40', 2) + palm(380, 1476, 210, -16, t, '#141d40', 5) + palm(1110, 1480, 240, -30, t, '#141d40', 8);
  d += `</g>`;
  // the house and the tall palms behind everything near
  d += `<g ${cam(.62)}>${palm(1000, 1505, 900, -70, t, '#05070f', 3)}`;
  d += `<path d="M-200,1508 Q300,1494 700,1500 T1300,1504 L1300,2200 L-200,2200 Z" fill="#05070f"/></g>`;
  // mist band behind the well, drifting right
  d += `<g ${cam(.7)} mask="url(#mA)"><rect x="${f1(-600 + t * 22)}" y="1330" width="2200" height="330" filter="url(#fogA)" opacity=".55"/></g>`;
  d += `<g ${cam(.72)}>${house(t, { peek: o.peek, win: o.win, hs: o.hs })}</g>`;
  d += `<g ${cam(.75)}>${palm(96, 1540, 960, 60, t, '#04050c', 6)}</g>`;
  // the well, rope, bucket
  d += `<g ${cam(.88)}>`;
  d += wellBack() + wellFrame(rot) + freeRope(t, by) + `<g clip-path="url(#aboveRim)">${bucket(t, by)}</g>` + wellFront(lamp);
  // warm lantern light grazing the well's left side
  d += `<g mask="url(#lampMaskWell)" opacity="${(.5 * lamp).toFixed(3)}"><path d="M${WX - 150 - 15},${RIM} L${WX - 150 - 11},900" stroke="#ff9a48" stroke-width="3"/><path d="M${WX - RX - 1},${RIM + 4} L${WX - RX - 6},${BOT - 22}" stroke="#ff9a48" stroke-width="3"/></g>`;
  d += `</g>`;
  // near ground
  let ng = 'M-200,1660';
  for (let x = -200; x < 1300; x += 60) ng += ` Q${x + 30},${1630 + ((x * 13) % 29)} ${x + 60},${1650 + ((x * 7) % 17)}`;
  d += `<g ${cam(1)}><path d="${ng} L1300,2200 L-200,2200 Z" fill="${INK}"/></g>`;
  d += `<g ${cam(1)} mask="url(#mA2)"><rect x="${f1(-700 + t * 16)}" y="1560" width="2400" height="200" filter="url(#fogA)" opacity=".3"/></g>`;
  // warm pool of lantern light on the ground and mist around her
  d += `<g ${cam(1)}><ellipse cx="${f1(LX)}" cy="${f1(LY + 120)}" rx="${f1(420 * lamp)}" ry="${f1(300 * lamp)}" fill="url(#warm)" opacity="${(.55 * lamp).toFixed(3)}"/></g>`;
  // the old neighbour at the gate, facing Selvi (mirrored), raising her hand as she speaks
  if (o.nb && o.nb.alpha > .01) {
    const nb = o.nb, F = window.wellFigures, ra = -(nb.raise || 0) * 62;
    const raised = c => `<g transform="rotate(${f1(ra)} 30 -500)"><path d="M22,-506 Q30,-440 34,-400 L22,-398 Q14,-440 8,-500 Z" fill="${c}"/><path d="M20,-402 q-6,14 4,22 q10,-2 12,-20 z" fill="${c}"/></g>`;
    d += `<g ${cam(1)} opacity="${f1(nb.alpha)}"><g transform="translate(${nb.x} ${nb.y}) scale(${-nb.sc} ${nb.sc})"><g transform="translate(-6 -5)" opacity=".7">${F.neighbour('#8f9fd0')}${raised('#8f9fd0')}</g>${F.neighbour()}${raised(INK)}</g></g>`;
  }
  if (o.gate) {
    const gx = o.gate.x, gy = o.gate.y;
    d += `<g ${cam(1)}><path d="M${gx - 10},${gy} L${gx - 6},${gy - 250} L${gx + 34},${gy - 254} L${gx + 38},${gy} Z" fill="${INK}"/><path d="M${gx - 14},${gy - 252} h56 v-14 h-56 z" fill="${INK}"/>
      <path d="M${gx + 34},${gy - 40} L${gx + 160},${gy - 70} M${gx + 34},${gy - 160} L${gx + 160},${gy - 190} M${gx + 60},${gy - 30} L${gx + 64},${gy - 206} M${gx + 100},${gy - 40} L${gx + 104},${gy - 216} M${gx + 140},${gy - 52} L${gx + 144},${gy - 226}" stroke="${INK}" stroke-width="9" stroke-linecap="round"/></g>`;
  }
  // Selvi
  if (sel) {
  const sv = selvi(t, flinch, sel.mode, sel.step), ln = lantern(t, flick, flinch);
  if (useLamp) d += `<g ${cam(1)}><circle cx="${f1(LX)}" cy="${f1(LY + 62)}" r="${f1(260 + 30 * flick)}" fill="url(#warm)" opacity=".8"/></g>`;
  d += `<g ${cam(1)}><g transform="translate(${SX} ${SY}) rotate(${f1(lean)}) scale(${sel.flip ? -SC : SC} ${SC})">`;
  // lantern rim light: a warm copy nudged toward the lantern, under the black figure, so only her lit edges glow
  if (useLamp) d += `<g mask="url(#lampMask)" opacity="${(.95 * lamp).toFixed(3)}" transform="translate(3.5 1)" fill="#ffb060" style="filter:url(#glow)">${(sv.body + sv.extra).replace(/fill="#03040a"/g, 'fill="#ffa64d"').replace(/stroke="#03040a"/g, 'stroke="#ffa64d"')}</g>`;
  d += sv.body + sv.extra + sv.jas;
  if (useLamp) d += `<g transform="translate(${hx} ${hy})">${ln.svg}</g>`;
  d += `</g>`;
  if (useLamp) d += `<circle cx="${f1(LX)}" cy="${f1(LY + 62)}" r="${f1(62 + 10 * flick)}" fill="url(#warm)"/>`;
  d += `</g>`;
  }
  // foreground mist over her feet, drifting left, warmed near the lantern
  d += `<g ${cam(1.12)} mask="url(#mB)"><rect x="${f1(-400 - t * 30)}" y="1700" width="2200" height="240" filter="url(#fogB)" opacity=".5"/></g>`;
  d += `<g ${cam(1.12)}><ellipse cx="${f1(LX + 30)}" cy="1760" rx="380" ry="130" fill="url(#warm)" opacity="${(.35 * lamp).toFixed(3)}"/></g>`;
  // grass blades along the bottom edge, swaying
  let gr = '';
  for (let c = 0; c < 16; c++) { const cx0 = -30 + c * 74 + (c * 29) % 37;
    for (let k = 0; k < 7; k++) { const x = cx0 + (k - 3) * 6, h = 30 + ((c * 31 + k * 17) % 80) * (c % 3 ? .7 : 1.2), b = Math.sin(t * 1.4 + c + k * .3) * 5 + (k - 3) * 7;
      gr += `M${x},1930 Q${x + b * .3},${1930 - h * .5} ${x + b},${1930 - h}`; } }
  d += `<g ${cam(1.2)}><path d="${gr}" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/></g>`;
  d += `<rect width="1080" height="1920" fill="url(#vig)"/>`;
  d += `<rect width="1080" height="1920" filter="url(#grain)" opacity=".12" style="mix-blend-mode:overlay"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">${d}</svg>`;
};
})();
