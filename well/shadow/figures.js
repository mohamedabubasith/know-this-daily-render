// The other people of "The Well Behind Paati's House", as shadow figures. Each is drawn with feet at (0,0),
// facing right unless noted, about the same scale as Selvi (720 tall). Every shape must read by outline alone.
(function () {
const INK = '#03040a';
const f1 = n => n.toFixed(1);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
function spline(pts, close) {
  const n = pts.length, P = i => close ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)];
  let d = `M${f1(pts[0][0])},${f1(pts[0][1])}`;
  for (let i = 0; i < (close ? n : n - 1); i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    d += `C${f1(p1[0] + (p2[0] - p0[0]) / 6)},${f1(p1[1] + (p2[1] - p0[1]) / 6)} ${f1(p2[0] - (p3[0] - p1[0]) / 6)},${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])},${f1(p2[1])}`;
  }
  return d + (close ? 'Z' : '');
}
const path = (pts, c = INK) => `<path d="${spline(pts, true)}" fill="${c}"/>`;

// the old neighbour: stooped, pallu pulled over her head like a hood, walking stick in her front hand
function neighbour(c = INK) {
  const body = [
    [8, -612], [44, -604], [66, -584], [72, -568],            // hood over the head, its front edge
    [64, -566], [70, -552], [80, -544], [70, -538], [72, -530], [62, -522], [60, -510], // face peeping out: nose, lips, chin
    [48, -500], [44, -470], [52, -430], [56, -380], [52, -300], [50, -200], [56, -100], [62, -8], // chest, belly, saree front
    [70, 0], [40, -4], [10, 0], [-20, -4], [-52, 0],          // hem and feet
    [-58, -90], [-62, -200], [-70, -300], [-84, -380],        // saree back
    [-94, -440], [-88, -500], [-66, -556], [-34, -600],       // the hump of her back under the hood
  ];
  // the hood's loose edge hangs down past her shoulder blades
  const hood = [[-30, -598], [-74, -560], [-104, -470], [-112, -400], [-96, -392], [-90, -440], [-70, -500]];
  // arm reaching forward to the stick; knobbly knuckles on the handle
  const arm = `<path d="M10,-500 Q34,-430 66,-404 Q84,-396 100,-404 L104,-388 Q80,-378 60,-386 Q20,-410 -6,-480 Z" fill="${c}"/>`;
  const stick = `<path d="M90,-412 Q100,-430 118,-418 L122,0" stroke="${c}" stroke-width="9" fill="none" stroke-linecap="round"/>`;
  return path(body, c) + path(hood, c) + arm + stick;
}

// Paati as she sits in the old photo: hair in a bun, nine-yard (madisar) saree, upright on a wooden chair, hands on her knees
function paati(c = INK) {
  // the chair: high back with a knob on top, seat, front leg and a cross bar
  const chair = `<path d="M-132,0 L-130,-600 L-114,-600 L-112,-250 L-112,0 Z" fill="${c}"/><circle cx="-122" cy="-612" r="14" fill="${c}"/>
    <path d="M-114,-540 L-76,-530 M-114,-440 L-70,-430" stroke="${c}" stroke-width="10"/>
    <rect x="-136" y="-262" width="280" height="18" rx="4" fill="${c}"/>
    <rect x="124" y="-250" width="14" height="250" fill="${c}"/><rect x="-120" y="-96" width="250" height="9" fill="${c}"/>`;
  // an old woman, a little heavy and a little hunched: profile, chest, lap, then the nine-yard saree falling from her lap to the floor
  const body = [
    [8, -650], [36, -640], [46, -618], [48, -606], [58, -596], [50, -588], [52, -582], [47, -576], [50, -570], [44, -562], [42, -552],
    [28, -544], [28, -530], [50, -500], [64, -450], [70, -400], [66, -330], [70, -276],
    [160, -276], [184, -262], [188, -240],                              // lap and knee
    [186, -170], [190, -90], [198, -30], [212, -12], [208, 0],          // saree front falling over her shins
    [192, -8], [182, 0], [166, -8], [150, 0], [134, -8], [120, 0],      // pleated hem at her feet
    [118, -60], [120, -170], [112, -240], [40, -258], [-40, -262],      // the inner fold, down to the seat
    [-60, -300], [-60, -380], [-56, -460], [-44, -520], [-28, -548], [-36, -590], [-40, -628], [-22, -648],
  ];
  const bun = `<circle cx="-52" cy="-608" r="30" fill="${c}"/><circle cx="-58" cy="-620" r="8" fill="${c}"/>`;
  // her arm resting along her thigh, hand on the knee
  const arm = `<path d="M-14,-530 Q-24,-440 10,-380 Q60,-300 170,-292 L172,-276 Q50,-272 -4,-350 Q-40,-420 -32,-530 Z" fill="${c}"/>`;
  return chair + path(body, c) + bun + arm;
}

// the girl in the photo, about ten: seen from the front, pavadai skirt and blouse with puffed sleeves, two plaits with ribbons
function girl(c = INK) {
  const H = 560 / 420; // drawn at 420 tall, scaled to 560
  const body = [
    [0, -414], [22, -408], [34, -390], [36, -366], [30, -346], [16, -334], [14, -320],     // head and neck (right half)
    [34, -316], [56, -306], [66, -286], [60, -268], [48, -270],                              // shoulder and puffed sleeve
    [52, -220], [58, -178], [50, -172], [42, -210], [38, -240],                              // arm down by her side and hand
    [36, -228], [56, -160], [80, -90], [100, -30], [92, -18], [96, -6], [80, -10], [70, -2], [58, -10], // flared pavadai with a frill
    [20, -12], [20, 0], [6, 0], [6, -12],                                                     // feet
  ];
  const full = body.concat(body.slice().reverse().map(([x, y]) => [-x, y]));
  // two plaits falling over the front of her shoulders, ribbons tied at the ends
  const plait = s => {
    let p = '';
    for (let k = 0; k < 9; k++) { const u = k / 8, x = s * (30 + u * 20), y = -378 + u * 120;
      p += `<ellipse cx="${f1(x + (k % 2 ? 2 : -2) * s)}" cy="${f1(y)}" rx="9" ry="11" transform="rotate(${k % 2 ? 20 : -20} ${f1(x)} ${f1(y)})" fill="${c}"/>`; }
    const ex = s * 52, ey = -250;
    return p + `<path d="M${ex},${ey} l${-16 * s},10 l0,-20 z M${ex},${ey} l${16 * s},10 l0,-20 z" fill="${c}"/><path d="M${ex},${ey} l${-6 * s},26 M${ex},${ey} l${8 * s},24" stroke="${c}" stroke-width="5"/>`;
  };
  return `<g transform="scale(${H})">${path(full, c)}${plait(1)}${plait(-1)}</g>`;
}

// the presence in the back room: too tall, thin, long hair hanging down over its face, arms too long; edges soft
function presence(c = '#0a0d1e') {
  const body = [
    [0, -860], [24, -852], [34, -826], [36, -790],                    // head under the hair
    [52, -770], [62, -700], [66, -600], [60, -520],                   // hair hanging down in front of the shoulders
    [70, -530], [78, -440], [82, -340], [84, -250], [76, -200], [86, -150], [70, -170], [74, -120], [62, -180], // long arm, long fingers
    [60, -300], [54, -400], [50, -300], [56, -160], [70, -40], [58, -30], [64, 0], [40, -16], [30, 0], [14, -20], // narrow body, ragged hem
  ];
  const full = body.concat(body.slice().reverse().map(([x, y]) => [-x, y]));
  return `<g filter="url(#ghostBlur)" opacity=".82">${path(full, c)}</g>`;
}

window.wellFigures = { neighbour, paati, girl, presence, spline, INK };
})();
