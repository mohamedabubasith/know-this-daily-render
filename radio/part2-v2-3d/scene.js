// ██████████████████████████████████████████████████████████████████████████████████████████████████████████████████
// ██  மூணு மணி ரேடியோ (The 3 AM Radio Station), part 2, story-3d. Same lodge, radio and Arun as part 1;          ██
// ██  new: the upstairs corridor to room 7 (a separate set at x -80), the old ledger, the 1985 register page.       ██
// ██  The lodge lobby is at the origin: back wall z -3 (reception counter, key board, clock, window), east wall      ██
// ██  x 3.5 (the valve radio on a side table, the empty wall socket). The lodge outside is a separate set at x 80.  ██
// ██████████████████████████████████████████████████████████████████████████████████████████████████████████████████
$('hud').style.display = 'none'; $('lines').style.display = 'none';
await Promise.all([document.fonts.load('700 60px "Noto Sans Tamil"'), document.fonts.load('500 40px "Newsreader"'), document.fonts.load('400 40px "Archivo Black"')]);
const stage = new Stage($('c'), { w: 720, samples: 4, look: { ghost: .05, glow: .20, sat: 1.0, exposure: 1.1 } }), scene = stage.scene, aim = CAM(stage);

// looks: the lobby at night (a warm desk lamp, cold moon at the window) and the hill outside in fog
LOOKS.lobby = { mood: { sky: [.095, .1, .14], ground: [.06, .05, .045], key: [.10, .12, .2], keyDir: [-.5, .55, .66], fog: [.025, .025, .035], fogRange: [9, 30], fill: [.15, .13, .12] }, sky: LOOKS.night.sky, exposure: 1.3 };
LOOKS.dark = { mood: { sky: [.06, .065, .1], ground: [.04, .034, .03], key: [.07, .085, .15], keyDir: [-.5, .55, .66], fog: [.015, .015, .025], fogRange: [9, 30], fill: [.09, .08, .075] }, sky: LOOKS.night.sky, exposure: 1.22 };
LOOKS.hill = { mood: { sky: [.13, .155, .23], ground: [.05, .06, .075], key: [.24, .30, .46], keyDir: [-.45, .5, .74], fog: [.13, .15, .21], fogRange: [6, 40], fill: [.15, .14, .16] }, sky: { top: [.012, .018, .05], mid: [.05, .065, .12], low: [.12, .14, .2], moon: [-.45, .5, .74] }, exposure: 1.08 };
mood(LOOKS.lobby.mood);
SKY = nightSky(scene, LOOKS.hill.sky); SKY.children[1].visible = false;

const TL0 = (id) => SC(id).start, Lt = (i, f = 0) => LN(i).t + LN(i).d * f, Le = (i) => LN(i).t + LN(i).d;
const SENT = TL.sent || [];
const S2 = (i) => (SENT[i] && SENT[i][1] !== undefined) ? LN(i).t + SENT[i][1] : Lt(i, .5);
// what the radio says gets its own caption: an amber radio box with the station's name, so it never reads as Arun or the narrator
const RADIO_LINES = new Set([3, 10]);
const rcap = document.createElement('div');
rcap.style.cssText = 'position:absolute;left:80px;width:920px;top:1390px;box-sizing:border-box;text-align:center;opacity:0;padding:20px 28px 30px;border-radius:28px;background:rgba(38,20,6,.86);border:6px solid #f0b040;box-shadow:0 0 46px rgba(255,160,50,.5)';
rcap.innerHTML = '<div style="font:700 42px/1.2 \'Noto Sans Tamil\';color:#f7b545">ரேடியோவில்: குறிஞ்சி வானொலி</div><div style="font:700 62px/1.3 \'Noto Sans Tamil\';color:#fff1d2;margin-top:8px"></div>';
document.body.appendChild(rcap); const rcapT = rcap.children[1];
captions = (t) => {
  let txt = '', a = 0, rad = false; for (const L of TL.lines) { const k = Math.min(smooth(L.t - .15, L.t + .1, t), 1 - smooth(L.t + L.d + .25, L.t + L.d + .5, t)); if (k > a && L.cap) { a = k; txt = L.cap; rad = RADIO_LINES.has(L.i); } }
  const ce = document.getElementById('cap');
  if (rad) { if (rcapT.textContent !== txt) rcapT.textContent = txt; rcap.style.opacity = a.toFixed(3); ce.style.opacity = '0'; }
  else { if (ce.textContent !== txt) ce.textContent = txt; ce.style.opacity = a.toFixed(3); rcap.style.opacity = '0'; }
};    // when line i's second sentence starts

// ------------------------------------------------------------ painted textures (new for this story)
const TX = {};
const txt = (g, s, x, y, font, c, o = {}) => { g.save(); g.font = font; g.textAlign = o.align || 'center'; g.textBaseline = 'middle'; g.fillStyle = c; g.translate(x, y); if (o.max) { const w = g.measureText(s).width; if (w > o.max) g.scale(o.max / w, 1); } if (o.stroke) { g.strokeStyle = o.stroke; g.lineWidth = o.sw || 4; g.strokeText(s, 0, 0); } g.fillText(s, 0, 0); g.restore(); };
TX.plank = tex(256, 256, (g) => { for (let i = 0; i < 8; i++) { const b = .78 + rnd() * .35; rect(g, i * 32, 0, 32, 256, css('#4c2e1a', b)); for (let k = 0; k < 9; k++) { const x = i * 32 + 3 + rnd() * 26; g.strokeStyle = `rgba(20,8,4,${.12 + rnd() * .14})`; g.lineWidth = 1 + rnd(); g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + rr(-5, 5), 80, x + rr(-5, 5), 170, x + rr(-3, 3), 256); g.stroke(); } rect(g, i * 32, 0, 2, 256, 'rgba(10,4,2,.7)'); const j = rnd() * 256; rect(g, i * 32, j, 32, 2, 'rgba(10,4,2,.65)'); } speckle(g, 0, 0, 256, 256, 900, .18, .05, 2); });
TX.teak = tex(256, 256, (g) => { rect(g, 0, 0, 256, 256, '#5e381e'); for (let k = 0; k < 40; k++) { const y = rnd() * 256; g.strokeStyle = `rgba(30,12,4,${.1 + rnd() * .12})`; g.lineWidth = 1 + rnd() * 2; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y + rr(-6, 6), 170, y + rr(-6, 6), 256, y + rr(-4, 4)); g.stroke(); }
  for (const [x, w] of [[14, 100], [142, 100]]) { rect(g, x - 4, 20, w + 8, 216, 'rgba(255,220,170,.10)'); rect(g, x, 24, w, 208, '#4e2c16'); rect(g, x + 8, 32, w - 16, 192, '#643c20'); rect(g, x, 24, w, 3, 'rgba(255,210,160,.18)'); rect(g, x, 229, w, 3, 'rgba(0,0,0,.45)'); rect(g, x + 8, 32, w - 16, 3, 'rgba(0,0,0,.35)'); rect(g, x + 8, 221, w - 16, 3, 'rgba(255,210,160,.12)'); } speckle(g, 0, 0, 256, 256, 500, .2, .05, 2); });
TX.plaster = tex(256, 256, (g) => { rect(g, 0, 0, 256, 256, '#b3b89c'); speckle(g, 0, 0, 256, 256, 2600, .1, .1, 2); for (let i = 0; i < 9; i++) blot(g, rnd() * 256, rnd() * 256, 20 + rnd() * 40, pick([0x8a8a6a, 0x9a9474, 0xc8c8ae]), .28); grime(g, 0, 0, 256, 256, 40, .14); });
TX.ceil = tex(256, 256, (g) => { for (let i = 0; i < 8; i++) { rect(g, 0, i * 32, 256, 32, css('#3a2416', .8 + rnd() * .3)); rect(g, 0, i * 32, 256, 2, 'rgba(0,0,0,.6)'); } speckle(g, 0, 0, 256, 256, 600, .2, .04, 2); });
TX.rug = tex(512, 256, (g) => { rect(g, 0, 0, 512, 256, '#5e1418'); rect(g, 10, 10, 492, 236, '#c09048'); rect(g, 18, 18, 476, 220, '#1e2a48'); rect(g, 30, 30, 452, 196, '#6e1a1e');
  for (let x = 40; x < 480; x += 28) { g.fillStyle = '#c09048'; g.beginPath(); g.moveTo(x, 24); g.lineTo(x + 7, 18); g.lineTo(x + 14, 24); g.lineTo(x + 7, 30); g.fill(); g.beginPath(); g.moveTo(x, 232); g.lineTo(x + 7, 226); g.lineTo(x + 14, 232); g.lineTo(x + 7, 238); g.fill(); }
  for (const cx of [140, 256, 372]) { g.fillStyle = '#c09048'; g.beginPath(); g.ellipse(cx, 128, 46, 70, 0, 0, 6.3); g.fill(); g.fillStyle = '#1e2a48'; g.beginPath(); g.ellipse(cx, 128, 36, 58, 0, 0, 6.3); g.fill(); g.fillStyle = '#8a2a26'; g.beginPath(); g.ellipse(cx, 128, 18, 30, 0, 0, 6.3); g.fill(); }
  speckle(g, 0, 0, 512, 256, 4000, .22, .08, 2); for (let i = 0; i < 6; i++) blot(g, rnd() * 512, rnd() * 256, 40, 0x2a1010, .25); });
TX.walnut = tex(256, 128, (g) => { rect(g, 0, 0, 256, 128, '#5c3216'); for (let k = 0; k < 60; k++) { const y = rnd() * 128; g.strokeStyle = `rgba(${rnd() < .5 ? '25,10,4' : '150,90,50'},${.1 + rnd() * .15})`; g.lineWidth = .8 + rnd() * 1.6; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(70, y + rr(-8, 8), 180, y + rr(-8, 8), 256, y + rr(-4, 4)); g.stroke(); } shade(g, 0, 0, 256, 128, 'rgba(255,230,190,.08)', 'rgba(0,0,0,.12)'); });
TX.grille = tex(256, 256, (g) => { rect(g, 0, 0, 256, 256, '#a88a5a'); for (let y = 0; y < 256; y += 3) rect(g, 0, y, 256, 1, 'rgba(60,40,20,.28)'); for (let x = 0; x < 256; x += 3) rect(g, x, 0, 1, 256, 'rgba(255,240,200,.10)'); for (let i = 0; i < 8; i++) rect(g, 10 + i * 32, 0, 12, 256, 'rgba(80,52,24,.22)'); speckle(g, 0, 0, 256, 256, 1600, .15, .06, 1); });
TX.dial = tex(512, 256, (g) => { shade(g, 0, 0, 512, 256, '#e6d6a8', '#cdb880'); rect(g, 0, 0, 512, 6, '#3a2810'); rect(g, 0, 250, 512, 6, '#3a2810');
  const ink = '#2a1a0c'; txt(g, 'MW', 30, 52, '500 26px Newsreader', ink); txt(g, 'SW', 30, 156, '500 26px Newsreader', ink);
  for (let i = 0; i <= 40; i++) { const x = 64 + i * 10.6; rect(g, x, 66, 2, i % 5 ? 10 : 20, ink); rect(g, x, 170, 2, i % 5 ? 10 : 20, ink); }
  [550, 700, 900, 1100, 1300, 1500].forEach((n, i) => txt(g, String(n), 70 + i * 82, 44, '500 24px Newsreader', ink)); [6, 7, 9, 11, 15, 17].forEach((n, i) => txt(g, String(n), 70 + i * 82, 148, '500 24px Newsreader', ink));
  ['MADRAS', 'TRICHY', 'KODAI', 'MADURAI', 'KOVAI'].forEach((s, i) => txt(g, s, 92 + i * 84, 112, '400 17px "Archivo Black"', '#6a1a12', { max: 78 }));
  ['சென்னை', 'திருச்சி', 'கொடை', 'மதுரை', 'கோவை'].forEach((s, i) => txt(g, s, 92 + i * 84, 216, '700 19px "Noto Sans Tamil"', '#6a1a12', { max: 78 })); speckle(g, 0, 0, 512, 256, 500, .12, .1, 2); });
TX.socket = tex(128, 160, (g) => { rect(g, 0, 0, 128, 160, '#5a3a20'); rect(g, 8, 8, 112, 144, '#e8e0cc'); speckle(g, 8, 8, 112, 144, 300, .12, .05, 2); g.fillStyle = '#d8cfb8'; g.beginPath(); g.arc(64, 100, 34, 0, 6.3); g.fill(); g.strokeStyle = '#9a9078'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#100c08'; for (const x of [50, 78]) { g.beginPath(); g.arc(x, 100, 6, 0, 6.3); g.fill(); } g.beginPath(); g.arc(64, 78, 7, 0, 6.3); g.fill(); rect(g, 52, 22, 24, 34, '#2a2420'); rect(g, 58, 26, 12, 16, '#8a847a'); });
TX.clock = tex(256, 256, (g) => { rect(g, 0, 0, 256, 256, '#2a180c'); g.fillStyle = '#ece2c8'; g.beginPath(); g.arc(128, 128, 118, 0, 6.3); g.fill(); blot(g, 160, 170, 90, 0xb8a47a, .35); g.strokeStyle = '#8a7a52'; g.lineWidth = 4; g.beginPath(); g.arc(128, 128, 116, 0, 6.3); g.stroke();
  for (let i = 0; i < 60; i++) { const a = i / 60 * 6.283, r0 = i % 5 ? 104 : 96; g.strokeStyle = '#1c140c'; g.lineWidth = i % 5 ? 1.6 : 4; g.beginPath(); g.moveTo(128 + Math.sin(a) * r0, 128 - Math.cos(a) * r0); g.lineTo(128 + Math.sin(a) * 110, 128 - Math.cos(a) * 110); g.stroke(); }
  for (let h = 1; h <= 12; h++) { const a = h / 12 * 6.283; txt(g, String(h), 128 + Math.sin(a) * 78, 130 - Math.cos(a) * 78, '500 34px Newsreader', '#1c140c'); } speckle(g, 20, 20, 216, 216, 400, .1, .05, 2); });
TX.keytag = tex(128, 192, (g) => { g.clearRect(0, 0, 128, 192); g.fillStyle = '#b08a3a'; g.beginPath(); g.ellipse(64, 104, 58, 84, 0, 0, 6.3); g.fill(); g.fillStyle = '#d4ac52'; g.beginPath(); g.ellipse(64, 100, 52, 78, 0, 0, 6.3); g.fill(); blot(g, 44, 70, 40, 0xfff0c0, .35); g.fillStyle = '#5a3e12'; g.beginPath(); g.arc(64, 34, 9, 0, 6.3); g.fill();
  txt(g, 'HILL VIEW', 64, 62, '400 13px "Archivo Black"', '#4a2e0a', { max: 86 }); txt(g, '3', 64, 116, '400 78px "Archivo Black"', '#2a1804'); txt(g, 'LODGE', 64, 164, '400 13px "Archivo Black"', '#4a2e0a'); speckle(g, 10, 20, 108, 170, 200, .15, .1, 1); });
TX.board = tex(256, 128, (g) => { rect(g, 0, 0, 256, 128, '#3a2412'); rect(g, 6, 6, 244, 116, '#4a2e18'); speckle(g, 0, 0, 256, 128, 500, .2, .06, 2); txt(g, 'KEYS', 128, 18, '400 12px "Archivo Black"', '#c8a860');
  for (let i = 0; i < 8; i++) { const x = 34 + (i % 4) * 62, y = i < 4 ? 40 : 88; txt(g, String(i + 1), x, y, '500 20px Newsreader', '#f0e2c0'); } });
TX.page = tex(256, 128, (g) => { rect(g, 0, 0, 256, 128, '#efe6d0'); rect(g, 126, 0, 4, 128, 'rgba(90,70,40,.35)'); for (let y = 16; y < 128; y += 9) { rect(g, 8, y, 114, 1, 'rgba(70,90,140,.4)'); rect(g, 134, y, 114, 1, 'rgba(70,90,140,.4)'); } rect(g, 36, 6, 1, 122, 'rgba(160,50,50,.4)'); rect(g, 164, 6, 1, 122, 'rgba(160,50,50,.4)');
  g.strokeStyle = 'rgba(30,40,110,.75)'; g.lineWidth = 1.3; for (let r = 0; r < 9; r++) for (const x0 of [40, 168]) { if (x0 === 168 && r > 3) continue; let x = x0; g.beginPath(); g.moveTo(x, 14 + r * 9); while (x < x0 + 70 + rnd() * 10) { x += 3 + rnd() * 4; g.lineTo(x, 14 + r * 9 - rnd() * 4); } g.stroke(); } });
TX.painting = tex(256, 192, (g) => { shade(g, 0, 0, 256, 110, '#7a8aa0', '#c8b890'); g.fillStyle = '#3a4a3c'; g.beginPath(); g.moveTo(0, 110); for (let x = 0; x <= 256; x += 16) g.lineTo(x, 70 + 18 * Math.sin(x * .03) + rnd() * 10); g.lineTo(256, 192); g.lineTo(0, 192); g.fill(); g.fillStyle = '#2a3a2e'; g.beginPath(); g.moveTo(0, 130); for (let x = 0; x <= 256; x += 12) g.lineTo(x, 108 + 10 * Math.sin(x * .05 + 1) + rnd() * 6); g.lineTo(256, 192); g.lineTo(0, 192); g.fill(); shade(g, 0, 132, 256, 60, '#6a7a8a', '#3a4a5a'); for (let i = 0; i < 14; i++) rect(g, rnd() * 256, 140 + rnd() * 40, 20 + rnd() * 30, 1.5, 'rgba(230,230,240,.35)'); speckle(g, 0, 0, 256, 192, 1500, .15, .1, 3); });
TX.fog = tex(256, 256, (g) => { shade(g, 0, 0, 256, 256, '#26324a', '#4a5468'); for (let i = 0; i < 9; i++) { const x = rnd() * 256, h = 120 + rnd() * 110, w = 26 + rnd() * 24; g.fillStyle = `rgba(14,20,30,${.35 + rnd() * .4})`; g.beginPath(); g.moveTo(x, 256 - h); g.lineTo(x + w / 2, 256); g.lineTo(x - w / 2, 256); g.fill(); } for (let i = 0; i < 30; i++) blot(g, rnd() * 256, 120 + rnd() * 136, 30 + rnd() * 30, 0x8a96aa, .22); });
TX.stone = tex(256, 256, (g) => { rect(g, 0, 0, 256, 256, '#3a3834'); for (let y = 0; y < 256; y += 32) for (let x = (y / 32 % 2) * 24; x < 280; x += 48) { const c = css('#77746c', .75 + rnd() * .4); g.fillStyle = c; g.beginPath(); g.roundRect(x - 22, y + 2, 44, 28, 6); g.fill(); blot(g, x, y + 10, 14, 0xa8a49a, .2); } speckle(g, 0, 0, 256, 256, 2500, .25, .08, 2); grime(g, 0, 0, 256, 256, 60, .2); });
TX.white = tex(256, 256, (g) => { rect(g, 0, 0, 256, 256, '#d6d2c4'); speckle(g, 0, 0, 256, 256, 1800, .1, .05, 2); grime(g, 0, 0, 256, 256, 70, .2); });
TX.tin = tex(256, 256, (g) => { for (let x = 0; x < 256; x += 16) { shade(g, x, 0, 8, 256, '#8a2a20', '#7a221a'); shade(g, x + 8, 0, 8, 256, '#5a1a14', '#6a2018'); } for (let i = 0; i < 18; i++) blot(g, rnd() * 256, rnd() * 256, 18 + rnd() * 30, 0x4a2a1a, .4); speckle(g, 0, 0, 256, 256, 1200, .2, .06, 2); });
TX.grass = tex(256, 256, (g) => { rect(g, 0, 0, 256, 256, '#26301e'); for (let i = 0; i < 3000; i++) rect(g, rnd() * 256, rnd() * 256, 1, 3 + rnd() * 4, css(pick(['#3a4628', '#1c2414', '#4a5432']), 1, .8)); });
TX.sign = tex(512, 192, (g) => { rect(g, 0, 0, 512, 192, '#1e2a22'); rect(g, 8, 8, 496, 176, '#26362a'); g.strokeStyle = '#c8a860'; g.lineWidth = 4; g.strokeRect(16, 16, 480, 160); txt(g, 'HILL VIEW LODGE', 256, 66, '400 52px "Archivo Black"', '#ead8a8', { max: 440 }); txt(g, 'ஹில் வியூ லாட்ஜ்', 256, 132, '700 46px "Noto Sans Tamil"', '#ead8a8', { max: 420 }); speckle(g, 0, 0, 512, 192, 900, .2, .06, 2); });
TX.pine = tex(128, 256, (g) => { g.clearRect(0, 0, 128, 256); for (let i = 0; i < 26; i++) { const y = 20 + i * 9, w = 8 + i * 2.2; g.fillStyle = css(pick(['#1a2a1e', '#22342a', '#16241a']), 1); g.beginPath(); g.moveTo(64, y - 18); g.lineTo(64 + w, y + 6); g.lineTo(64 - w, y + 6); g.fill(); } rect(g, 60, 246, 8, 10, '#2a1e14'); });
// part 2: the ledger's room list, the 1985 register page, door panels, door numbers, the spill of light under a door, cobweb, runner
const INK = 'rgba(26,36,104,.85)', RED = '#a8201a';
const scrib = (g, x0, y, w, c = INK, lw = 2.4) => { g.strokeStyle = c; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); let x = x0; g.moveTo(x, y); while (x < x0 + w) { x += 5 + rnd() * 7; g.lineTo(x, y - rnd() * 7 + 2); } g.stroke(); };
TX.rooms = tex(512, 680, (g) => { rect(g, 0, 0, 512, 680, '#e9dfc4'); shade(g, 0, 0, 40, 680, 'rgba(90,70,40,.30)', 'rgba(90,70,40,0)'); speckle(g, 0, 0, 512, 680, 1600, .1, .06, 2); for (let i = 0; i < 7; i++) blot(g, rnd() * 512, rnd() * 680, 40 + rnd() * 60, 0xc8b48a, .25);
  txt(g, 'HILL VIEW LODGE', 256, 40, '400 24px "Archivo Black"', '#5a3a1a'); txt(g, 'அறைகள்', 256, 92, '700 46px "Noto Sans Tamil"', '#3a2410'); rect(g, 30, 128, 452, 3, 'rgba(60,40,20,.6)');
  for (let r = 0; r < 8; r++) { const y = 170 + r * 64; rect(g, 30, y + 30, 452, 1.5, 'rgba(70,90,140,.45)'); txt(g, String(r + 1), 62, y, '500 46px Newsreader', '#1c140c');
    if (r === 6) { g.save(); g.translate(300, y + 2); g.rotate(-.06); g.strokeStyle = RED; g.lineWidth = 5; g.strokeRect(-150, -27, 300, 54); txt(g, 'பூட்டியது · 1985', 0, 2, '700 34px "Noto Sans Tamil"', RED, { max: 280 }); g.restore(); }
    else if (r === 2) txt(g, 'அருண் (ஊழியர்)', 250, y, '700 32px "Noto Sans Tamil"', INK, { max: 300 });
    else if (r === 3 || r === 7) scrib(g, 120, y + 8, 200); else txt(g, '—', 250, y, '500 36px Newsreader', 'rgba(60,40,20,.5)'); } });
TX.oldpage = tex(512, 720, (g) => { rect(g, 0, 0, 512, 720, '#d9c79c'); speckle(g, 0, 0, 512, 720, 3000, .14, .1, 2); for (let i = 0; i < 14; i++) blot(g, rnd() * 512, rnd() * 720, 30 + rnd() * 70, pick([0xa88a5a, 0xb89a68, 0x8a6a42]), .3); grime(g, 0, 0, 512, 720, 90, .25);
  g.strokeStyle = 'rgba(80,50,20,.5)'; g.lineWidth = 3; g.strokeRect(14, 14, 484, 692);
  txt(g, 'HILL VIEW LODGE', 256, 56, '400 30px "Archivo Black"', '#4a2e12'); txt(g, 'விருந்தினர் பதிவேடு', 256, 104, '700 34px "Noto Sans Tamil"', '#3a2410'); txt(g, '1985', 256, 166, '400 64px "Archivo Black"', '#2a1a0c');
  rect(g, 30, 206, 452, 3, 'rgba(60,40,20,.6)'); txt(g, 'தேதி', 96, 236, '700 26px "Noto Sans Tamil"', '#3a2410'); txt(g, 'அறை', 210, 236, '700 26px "Noto Sans Tamil"', '#3a2410'); txt(g, 'பெயர்', 370, 236, '700 26px "Noto Sans Tamil"', '#3a2410'); rect(g, 30, 258, 452, 2, 'rgba(60,40,20,.5)');
  const rows = [['12.11', '4', 'ராமசாமி'], ['13.11', '2', 'ஜோசப்'], ['13.11', '5', 'முத்து']];
  rows.forEach((w, k) => { const y = 300 + k * 66; txt(g, w[0], 96, y, '500 34px Newsreader', INK); txt(g, w[1], 210, y, '500 38px Newsreader', INK); txt(g, w[2], 370, y, '700 32px "Noto Sans Tamil"', INK, { max: 200 }); rect(g, 30, y + 30, 452, 1.5, 'rgba(70,90,140,.4)'); });
  const y = 520; rect(g, 30, y - 44, 452, 92, 'rgba(160,30,20,.10)'); txt(g, '14.11', 96, y, '500 38px Newsreader', '#6a140e'); txt(g, '7', 210, y, '400 60px "Archivo Black"', '#6a140e'); txt(g, 'அருண்', 370, y + 2, '700 58px "Noto Sans Tamil"', '#6a140e', { max: 210 });
  g.strokeStyle = 'rgba(120,20,14,.85)'; g.lineWidth = 4; g.beginPath(); g.ellipse(370, y + 2, 112, 46, -.04, 0, 6.3); g.stroke();
  txt(g, 'இரவு 3 மணி', 256, 640, '700 30px "Noto Sans Tamil"', 'rgba(90,20,14,.8)'); });
TX.door = tex(256, 512, (g) => { rect(g, 0, 0, 256, 512, '#4a2a16'); for (let k = 0; k < 50; k++) { const x = rnd() * 256; g.strokeStyle = `rgba(25,10,4,${.1 + rnd() * .12})`; g.lineWidth = 1 + rnd() * 2; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + rr(-6, 6), 170, x + rr(-6, 6), 340, x + rr(-4, 4), 512); g.stroke(); }
  for (const [x, y, w, h] of [[26, 26, 90, 200], [140, 26, 90, 200], [26, 260, 90, 226], [140, 260, 90, 226]]) { rect(g, x - 4, y - 4, w + 8, h + 8, 'rgba(255,220,170,.10)'); rect(g, x, y, w, h, '#3c2010'); rect(g, x + 8, y + 8, w - 16, h - 16, '#52301a'); rect(g, x, y, w, 3, 'rgba(0,0,0,.45)'); rect(g, x, y + h - 3, w, 3, 'rgba(255,210,160,.15)'); } speckle(g, 0, 0, 256, 512, 900, .2, .06, 2); grime(g, 0, 380, 256, 132, 40, .25); });
TX.num = (n) => tex(96, 128, (g) => { rect(g, 0, 0, 96, 128, '#b08a3a'); rect(g, 4, 4, 88, 120, '#d4ac52'); blot(g, 30, 30, 30, 0xfff0c0, .3); txt(g, String(n), 48, 58, '400 64px "Archivo Black"', '#2a1804'); txt(g, 'அறை', 48, 108, '700 20px "Noto Sans Tamil"', '#4a2e0a'); speckle(g, 0, 0, 96, 128, 200, .15, .1, 1); });
TX.spill = tex(256, 128, (g) => { g.clearRect(0, 0, 256, 128); const q = g.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, 'rgba(255,190,110,0)'); q.addColorStop(.75, 'rgba(255,170,90,.45)'); q.addColorStop(1, 'rgba(255,200,130,.95)'); g.fillStyle = q; g.fillRect(0, 0, 256, 128); const e = g.createLinearGradient(0, 0, 256, 0); e.addColorStop(0, 'rgba(0,0,0,1)'); e.addColorStop(.12, 'rgba(0,0,0,0)'); e.addColorStop(.88, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = e; g.fillRect(0, 0, 256, 128); }, { mip: false });
TX.web = tex(256, 256, (g) => { g.clearRect(0, 0, 256, 256); g.strokeStyle = 'rgba(225,225,215,.30)'; g.lineWidth = .9; for (let i = 0; i < 9; i++) { const a = i / 8 * Math.PI / 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 250, Math.sin(a) * 250); g.stroke(); } for (let r = 30; r < 250; r += 26 + rnd() * 10) { g.beginPath(); for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2, q = r * (.92 + .1 * Math.sin(i * 2.3)); i ? g.lineTo(Math.cos(a) * q, Math.sin(a) * q) : g.moveTo(Math.cos(a) * q, Math.sin(a) * q); } g.stroke(); } }, { mip: false });
TX.runner = tex(128, 512, (g) => { rect(g, 0, 0, 128, 512, '#5a1418'); rect(g, 8, 0, 6, 512, '#b08a40'); rect(g, 114, 0, 6, 512, '#b08a40'); rect(g, 20, 0, 3, 512, '#1e2a48'); rect(g, 105, 0, 3, 512, '#1e2a48'); for (let y = 30; y < 512; y += 64) { g.fillStyle = '#b08a40'; g.beginPath(); g.moveTo(64, y - 18); g.lineTo(84, y); g.lineTo(64, y + 18); g.lineTo(44, y); g.fill(); g.fillStyle = '#1e2a48'; g.beginPath(); g.moveTo(64, y - 9); g.lineTo(74, y); g.lineTo(64, y + 9); g.lineTo(54, y); g.fill(); } speckle(g, 0, 0, 128, 512, 1800, .22, .08, 2); grime(g, 0, 0, 128, 512, 40, .2); });
TX.tag7 = tex(96, 128, (g) => { g.clearRect(0, 0, 96, 128); g.fillStyle = '#7a1a14'; g.beginPath(); g.roundRect(8, 10, 80, 112, 10); g.fill(); g.fillStyle = '#9a2a20'; g.beginPath(); g.roundRect(12, 14, 72, 104, 8); g.fill(); g.fillStyle = '#2a1008'; g.beginPath(); g.arc(48, 26, 6, 0, 6.3); g.fill(); for (let i = 0; i < 5; i++) blot(g, 14 + rnd() * 68, 20 + rnd() * 96, 12, 0x9a9488, .18); txt(g, '7', 48, 66, '400 54px "Archivo Black"', '#f4e8cc'); txt(g, 'பூட்டு', 48, 104, '700 19px "Noto Sans Tamil"', '#f4e8cc'); });

// ------------------------------------------------------------ the lobby
const X0 = -3.5, X1 = 3.5, Z0 = -3.0, Z1 = 3.5, HH = 3.2, DADO = 1.05;
const WX0 = -3.05, WX1 = -2.05, WY0 = .95, WY1 = 2.45;                 // the window in the back wall, left of the counter
const L_IN = [{ p: [.22, 1.42, -2.0], r: 5.2, c: [.50, .36, .17] }, { p: [3.3, 2.0, 1.05], r: 4.2, c: [.42, .29, .13] }, { p: [-2.55, 1.8, -2.5], r: 3.0, c: [.08, .10, .18] }, { p: [0, 2.9, 1.2], r: 4.0, c: [.05, .045, .04] }];
const lobby = setGroup(scene);
const BK = (map, tint) => mat({ map, tint, baked: true }), bake = { lamps: L_IN };
{ // floor, rug, ceiling, walls (teak below the dado rail, sage lime plaster above)
  new Build().quad([X0, 0, Z1], [X1, 0, Z1], [X1, 0, Z0], [X0, 0, Z0], 10, 9, [0, 0, (X1 - X0) / 1.1, (Z1 - Z0) / 1.1]).mesh(BK(TX.plank), lobby, bake);
  new Build().quad([-1.1, .006, 3.2], [.3, .006, 3.2], [.3, .006, -1.5], [-1.1, .006, -1.5], 3, 8, [0, 0, 1, 2]).mesh(BK(TX.rug), lobby, bake);
  new Build().quad([X0, HH, Z0], [X1, HH, Z0], [X1, HH, Z1], [X0, HH, Z1], 8, 8, [0, 0, 3, 3]).mesh(BK(TX.ceil), lobby, bake);
  const lw = new Build(), up = new Build();
  const wall = (b, a, c, y0, y1, k) => { const L = Math.hypot(c[0] - a[0], c[1] - a[1]); b.quad([a[0], y0, a[1]], [c[0], y0, c[1]], [c[0], y1, c[1]], [a[0], y1, a[1]], Math.max(1, Math.ceil(L / .7)), 2, [0, 0, L / k, (y1 - y0) / k]); };
  const both = (a, c, y0 = 0, y1 = HH) => { if (y0 < DADO) wall(lw, a, c, y0, Math.min(y1, DADO), 1.05); if (y1 > DADO) wall(up, a, c, Math.max(y0, DADO), y1, 1.6); };
  both([X0, Z0], [WX0, Z0]); both([WX0, Z0], [WX1, Z0], 0, WY0); both([WX0, Z0], [WX1, Z0], WY1, HH); both([WX1, Z0], [X1, Z0]);   // back wall with the window hole
  both([X1, Z0], [X1, Z1]); both([X1, Z1], [X0, Z1]); both([X0, Z1], [X0, Z0]);
  lw.mesh(BK(TX.teak), lobby, bake); up.mesh(BK(TX.plaster), lobby, bake);
  const tr = new Build().ink('#3e2414');                               // dado rail, skirting and cornice all round
  for (const [a, c] of [[[X0, Z0], [X1, Z0]], [[X1, Z0], [X1, Z1]], [[X1, Z1], [X0, Z1]], [[X0, Z1], [X0, Z0]]]) { const n = [c[1] - a[1], -(c[0] - a[0])].map((v) => v / Math.hypot(c[0] - a[0], c[1] - a[1])); const o = (p, d) => [p[0] - n[0] * d, p[1] - n[1] * d];
    for (const [y, h, d] of [[DADO, .05, .045], [.07, .14, .03], [HH - .09, .18, .08]]) { const A = o(a, d / 2), C = o(c, d / 2); tr.beam([A[0], y - h / 2, A[1]], [C[0], y - h / 2, C[1]], h, d); } }
  tr.mesh(BK(TX.walnut), lobby, bake);
  const bm = new Build().ink('#2e1c10'); for (const z of [-1.4, .4, 2.2]) bm.box(X1 - X0, .2, .16, 0, HH - .1, z); bm.mesh(BK(TX.walnut), lobby, bake);
  // the window: deep reveal, a wooden frame with four panes, the foggy night outside
  const rv = new Build().ink('#9a9e84'); rv.box(WX1 - WX0, .02, .3, (WX0 + WX1) / 2, WY0, Z0 - .15).box(WX1 - WX0, .02, .3, (WX0 + WX1) / 2, WY1, Z0 - .15).box(.02, WY1 - WY0, .3, WX0, (WY0 + WY1) / 2, Z0 - .15).box(.02, WY1 - WY0, .3, WX1, (WY0 + WY1) / 2, Z0 - .15); rv.mesh(BK(TX.plaster), lobby, bake);
  const wf = new Build().ink('#3a2616'), cx = (WX0 + WX1) / 2, cy = (WY0 + WY1) / 2; wf.box(WX1 - WX0, .07, .07, cx, WY0 + .035, Z0 - .2).box(WX1 - WX0, .07, .07, cx, WY1 - .035, Z0 - .2).box(.07, WY1 - WY0, .07, WX0 + .035, cy, Z0 - .2).box(.07, WY1 - WY0, .07, WX1 - .035, cy, Z0 - .2).box(.04, WY1 - WY0, .04, cx, cy, Z0 - .2).box(WX1 - WX0, .04, .04, cx, cy + .15, Z0 - .2).box(WX1 - WX0 + .14, .05, .14, cx, WY0 - .02, Z0 + .02); wf.mesh(BK(TX.walnut), lobby, bake);
  const gl = new Build().quad([WX0, WY0, Z0 - .21], [WX1, WY0, Z0 - .21], [WX1, WY1, Z0 - .21], [WX0, WY1, Z0 - .21]).mesh(mat({ tint: '#9ab0cc', alpha: 'blend', opacity: .10, env: .35 }), lobby); gl.renderOrder = 5; gl.userData.qaSkip = true;
  new Build().quad([WX0 - 1.6, -.5, Z0 - 1.6], [WX1 + 1.6, -.5, Z0 - 1.6], [WX1 + 1.6, 4.2, Z0 - 1.6], [WX0 - 1.6, 4.2, Z0 - 1.6]).mesh(mat({ map: TX.fog, unlit: true, glow: .55 }), lobby);
  // curtains: two heavy maroon drapes tied back
  const cu = new Build().ink('#5a161a'); for (const s of [-1, 1]) { const x = s < 0 ? WX0 - .12 : WX1 + .12; for (let i = 0; i < 4; i++) cu.beam([x + s * i * .035, .9, Z0 + .07], [x + s * i * .02, 2.62, Z0 + .07], .05, .06); } cu.beam([WX0 - .3, 2.66, Z0 + .07], [WX1 + .3, 2.66, Z0 + .07], .03, .03); cu.mesh(BK(TX.grille, '#7a2a2a'), lobby, bake);
  // a painting of the hills and the lake, in a gilt frame, on the back wall
  const pf = new Build().ink('#8a6a2a'); pf.box(.86, .66, .04, -1.15, 2.25, Z0 + .03); pf.mesh(mat({ tint: '#b08a3a', env: .5, baked: true }), lobby, bake);
  new Build().quad([-1.53, 1.97, Z0 + .055], [-.77, 1.97, Z0 + .055], [-.77, 2.53, Z0 + .055], [-1.53, 2.53, Z0 + .055]).mesh(mat({ map: TX.painting, baked: true }), lobby, bake);
}
// the reception counter: panelled front, polished top, a brass bell, the open guest register, a green banker's lamp
const DESK = { x0: -1.65, x1: .62, z0: -2.12, z1: -1.62, h: 1.06 };
{ const d = DESK, cx = (d.x0 + d.x1) / 2, w = d.x1 - d.x0;
  new Build().quad([d.x0, 0, d.z1], [d.x1, 0, d.z1], [d.x1, d.h - .05, d.z1], [d.x0, d.h - .05, d.z1], 4, 2, [0, 0, w / 1.05, 1]).quad([d.x1, 0, d.z1], [d.x1, 0, d.z0], [d.x1, d.h - .05, d.z0], [d.x1, d.h - .05, d.z1], 1, 2, [0, 0, .65, 1]).quad([d.x0, 0, d.z0], [d.x0, 0, d.z1], [d.x0, d.h - .05, d.z1], [d.x0, d.h - .05, d.z0], 1, 2, [0, 0, .65, 1]).mesh(BK(TX.teak), lobby, bake);
  new Build().ink('#6a3c1c').box(w + .1, .05, d.z1 - d.z0 + .1, cx, d.h - .025, (d.z0 + d.z1) / 2).ink('#2a160a').box(w + .02, .08, .04, cx, .04, d.z1 + .02).mesh(mat({ map: TX.walnut, env: .22, baked: true }), lobby, bake);
}
const bell = group(lobby, -1.3, DESK.h, -1.78);
{ const br = mat({ tint: '#c89a3e', env: .9 }); new Build().ink('#ffffff').at(0, .012, 0).tube(.045, .045, .014, 16).at(0, .026, 0).ball(.038, .036, .038, 16, 8).mesh(br, bell, { crease: 50 }); new Build().ink('#2a2420').at(0, .065, 0).ball(.008, .008, .008, 8, 4).mesh(mat({ env: .6 }), bell); }
const register = group(lobby, -.46, DESK.h + .004, -1.9);
{ new Build().ink('#5a1a18').box(.5, .014, .34, 0, .007, 0).mesh(mat({ map: CLOTH }), register);
  new Build().quad([-.23, .02, .15], [0, .016, .15], [0, .016, -.15], [-.23, .02, -.15], 1, 1, [0, 0, .5, 1]).mesh(mat({ map: TX.page }), register);
  new Build().quad([0, .016, .15], [.23, .02, .15], [.23, .02, -.15], [0, .016, -.15]).mesh(mat({ map: TX.rooms }), register); }
const flipPg = [0, 1].map((k) => { const pv = group(register, 0, .024 + k * .002, 0), pm = mat({ map: TX.page });
  new Build().quad([0, .0006, .15], [.23, .0006, .15], [.23, .0006, -.15], [0, .0006, -.15], 1, 1, [.5, 0, 1, 1]).mesh(pm, pv); new Build().quad([0, -.0006, -.15], [.23, -.0006, -.15], [.23, -.0006, .15], [0, -.0006, .15], 1, 1, [.5, 1, 0, 0]).mesh(pm, pv); return pv; });
const penDesk = new Build().ink('#101014').at(-.1, .03, .05, 0, 0, Math.PI / 2 - .3).tube(.0055, .0045, .13, 8).mesh(mat({ env: .6 }), register); penDesk.visible = false;
const lamp = group(lobby, .24, DESK.h, -2.02);
{ const br = mat({ tint: '#c49640', env: .9 }); new Build().ink('#ffffff').at(0, .01, 0).tube(.075, .07, .02, 16).at(0, .02, 0).tube(.012, .012, .30, 8).at(0, .31, .02, Math.PI / 2, 0, 0).tube(.008, .008, .05, 6).mesh(br, lamp, { crease: 50 });
  const sh = new Build().ink('#ffffff'); { const n = 10; for (let i = 0; i < n; i++) { const a = Math.PI * i / n, b = Math.PI * (i + 1) / n, P = (q, x) => [x, .31 + Math.sin(q) * .075, .05 - Math.cos(q) * .075]; sh.quad(P(a, -.17), P(b, -.17), P(b, .17), P(a, .17)); } }
  sh.mesh(mat({ tint: '#1e5a3a', env: .6, glow: .08 }), lamp, { crease: 40 }); new Build().ink('#fff4d8').at(0, .3, .05, 0, 0, Math.PI / 2).tube(.022, .022, .28, 8, -.14).mesh(mat({ glow: 1.6, unlit: true }), lamp); }
// the key board on the back wall: hooks 1-8, hook 3 empty (Arun has key 3)
const keyboard = group(lobby, -1.42, 1.68, Z0 + .02);
{ new Build().quad([-.42, -.22, .0], [.42, -.22, .0], [.42, .22, .0], [-.42, .22, .0]).mesh(mat({ map: TX.board, baked: true }), keyboard, { lamps: L_IN.map((l) => ({ ...l, p: [l.p[0] + 1.42, l.p[1] - 1.68, l.p[2] - Z0] })) });
  const hk = new Build().ink('#c8a050'), tags = new Build(); for (let i = 0; i < 8; i++) { const x = (i % 4 - 1.5) * .2, y = i < 4 ? .06 : -.13; hk.at(x, y, .02, Math.PI / 2, 0, 0).tube(.005, .005, .03, 6); if (i === 2 || i === 6) continue; tags.ink('#d0a648').at(x, y - .055, .03, 0, 0, rr(-.08, .08)).box(.032, .05, .006); tags.ink('#9a8a6a').at(x, y - .02, .03).box(.006, .03, .004); }
  hk.mesh(mat({ env: .8 }), keyboard); tags.mesh(mat({ env: .7, tint: '#ffffff' }), keyboard); }
const key7 = group(keyboard, .1, -.13, .02);
{ new Build().ink('#8a8270').at(0, -.012, .006).tube(.011, .011, .004, 12).at(0, -.05, .006).box(.006, .06, .004).box(.016, .006, .004, .006, -.07, .006).box(.012, .006, .004, .005, -.058, .006).mesh(mat({ env: .3 }), key7);
  new Build().quad([-.032, -.235, .002], [.032, -.235, .002], [.032, -.15, .002], [-.032, -.15, .002]).mesh(mat({ map: TX.tag7, alpha: 'cut' }), key7); new Build().ink('#5a4a30').beam([0, -.016, .004], [0, -.15, .003], .003, .002).mesh(mat({}), key7);
  const wb = new Build().quad([0, 0, .03], [.11, 0, .03], [.11, .11, .03], [0, .11, .03]).mesh(mat({ map: TX.web, alpha: 'blend' }), key7); wb.position.set(-.075, -.13, 0); wb.rotation.z = -.05; wb.userData.qaSkip = true; }
// the pendulum wall clock, right of the counter: walnut case, cream dial, a brass pendulum behind glass
const clock = group(lobby, 1.05, 1.5, Z0 + .02);
const hourH = group(clock, 0, .78, .11), minH = group(clock, 0, .78, .112), pend = group(clock, 0, .62, .045);
{ const c = new Build().ink('#ffffff'); c.box(.44, .98, .02, 0, .49, .01).box(.03, .98, .1, -.205, .49, .05).box(.03, .98, .1, .205, .49, .05).box(.44, .42, .02, 0, .78, .095).box(.07, .5, .02, -.185, .32, .095).box(.07, .5, .02, .185, .32, .095).box(.44, .08, .02, 0, .04, .095).at(0, .98, .05).box(.5, .06, .12).at(0, 1.03, .05).box(.36, .05, .1).at(0, 0, .05).box(.5, .06, .12); c.mesh(mat({ map: TX.walnut, env: .25 }), clock, { crease: 40 });
  new Build().quad([-.16, .62, .107], [.16, .62, .107], [.16, .94, .107], [-.16, .94, .107]).mesh(mat({ map: TX.clock }), clock);
  const win = new Build().quad([-.15, .08, .02], [.15, .08, .02], [.15, .56, .02], [-.15, .56, .02]); win.mesh(mat({ tint: '#2a1a10' }), clock); const gls = new Build().quad([-.15, .08, .104], [.15, .08, .104], [.15, .56, .104], [-.15, .56, .104]).mesh(mat({ tint: '#c0d0e0', alpha: 'blend', opacity: .08, env: .5 }), clock); gls.userData.qaSkip = true;
  const brass = mat({ tint: '#c89a40', env: 1 }); new Build().ink('#ffffff').beam([0, 0, 0], [0, -.42, 0], .008, .004).at(0, -.43, 0, Math.PI / 2, 0, 0).tube(.05, .05, .012, 18, -.006).mesh(brass, pend, { crease: 40 });
  const hd = new Build().ink('#140e08'); hd.tri([-.012, 0, 0], [.012, 0, 0], [0, .085, 0]).tri([-.006, -.015, 0], [.006, -.015, 0], [0, 0, 0]); hd.mesh(mat({}), hourH); const md = new Build().ink('#140e08'); md.tri([-.008, 0, 0], [.008, 0, 0], [0, .13, 0]).tri([-.005, -.02, 0], [.005, -.02, 0], [0, 0, 0]); md.mesh(mat({}), minH);
  new Build().ink('#c89a40').at(0, .78, .114).ball(.01, .01, .006, 8, 4).mesh(brass, clock); }
// a potted fern in the corner by the window, and a coat stand by the door
{ const pot = group(lobby, -3.05, 0, -2.45); new Build().ink('#ffffff').tube(.17, .2, .32, 14).mesh(mat({ tint: '#a87a36', env: .6, baked: true }), pot, { lamps: L_IN.map((l) => ({ ...l, p: [l.p[0] + 3.05, l.p[1], l.p[2] + 2.45] })) });
  const fr = tex(64, 128, (g) => { g.clearRect(0, 0, 64, 128); g.strokeStyle = '#2a4a24'; g.lineWidth = 2; g.beginPath(); g.moveTo(32, 128); g.quadraticCurveTo(30, 60, 36, 4); g.stroke(); for (let y = 10; y < 124; y += 5) { const w = 4 + (y / 128) * 22; g.fillStyle = css(pick(['#2e5a28', '#3a6a30', '#24481e']), 1); g.beginPath(); g.ellipse(32 - w / 2, y, w / 2, 2.2, -.4, 0, 6.3); g.ellipse(32 + w / 2, y, w / 2, 2.2, .4, 0, 6.3); g.fill(); } });
  const f = new Build(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, L = rr(.5, .75); f.at(0, .3, 0, 0, a, 0).quad([-.1, 0, 0], [.1, 0, 0], [.1, L * .8, L * .55], [-.1, L * .8, L * .55]); } f.mesh(mat({ map: fr, alpha: 'cut' }), pot); }

// ------------------------------------------------------------ the valve radio, its side table, the wall socket and the loose cord
const RX = 3.05, RZ = .55, TH = .72;
{ const t = new Build().ink('#ffffff'); t.box(.52, .04, .62, RX, TH - .02, RZ).box(.46, .06, .56, RX, TH - .07, RZ); for (const [dx, dz] of [[-.21, -.26], [.21, -.26], [-.21, .26], [.21, .26]]) t.at(RX + dx, 0, RZ + dz).tube(.022, .03, TH - .1, 8); t.at().box(.42, .02, .5, RX, .2, RZ); t.mesh(mat({ map: TX.walnut, env: .15, baked: true }), lobby, bake);
  const doily = tex(128, 128, (g) => { g.clearRect(0, 0, 128, 128); g.fillStyle = '#ece4d2'; g.beginPath(); for (let i = 0; i <= 96; i++) { const a = i / 96 * 6.283, r = 58 + 4 * Math.cos(a * 16); g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } g.fill(); for (let r = 50; r > 8; r -= 9) { g.strokeStyle = 'rgba(150,130,100,.35)'; g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i <= 64; i++) { const a = i / 64 * 6.283, q = r + 2 * Math.sin(a * 12); g.lineTo(64 + Math.cos(a) * q, 64 + Math.sin(a) * q); } g.stroke(); } }, { mip: false });
  new Build().quad([RX - .25, TH + .003, RZ + .32], [RX + .25, TH + .003, RZ + .32], [RX + .25, TH + .003, RZ - .32], [RX - .25, TH + .003, RZ - .32]).mesh(mat({ map: doily, alpha: 'cut', baked: true }), lobby, bake); }
const radio = group(lobby, RX + .02, TH + .006, RZ); radio.rotation.y = -Math.PI / 2;           // front faces -x, into the room
const RW = .58, RH = .36, RD = .26;
const dialM = mat({ map: TX.dial, tint: '#6a6050', glow: 0 }), needle = group(radio, 0, 0, 0);
{ const rrect = (w, h, rt, rb, z, n = 6) => { const P = [], c = (cx, cy, r, a0) => { for (let i = 0; i <= n; i++) { const a = a0 + i / n * Math.PI / 2; P.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, z]); } }; c(w / 2 - rb, rb, rb, -Math.PI / 2); c(w / 2 - rt, h - rt, rt, 0); c(-w / 2 + rt, h - rt, rt, Math.PI / 2); c(-w / 2 + rb, rb, rb, Math.PI); return P; };
  new Build().ink('#ffffff').loft([rrect(RW, RH, .07, .015, -RD / 2), rrect(RW, RH, .07, .015, RD / 2 - .015), rrect(RW - .02, RH - .02, .062, .01, RD / 2)].map((r, i) => i === 2 ? r.map((p) => [p[0], p[1] + .01, p[2]]) : r)).mesh(mat({ map: TX.walnut, env: .3 }), radio, { crease: 50 });
  const F = RD / 2 + .002;
  new Build().quad([-.26, .07, F], [.05, .07, F], [.05, .31, F], [-.26, .31, F]).mesh(mat({ map: TX.grille }), radio);                     // speaker cloth
  const fret = new Build().ink('#4a2a12'); for (let i = 0; i < 6; i++) { const x = -.24 + i * .054; fret.box(.012, .24, .012, x, .19, F + .006); } fret.box(.32, .014, .014, -.105, .072, F + .006).box(.32, .014, .014, -.105, .308, F + .006); fret.mesh(mat({ map: TX.walnut, env: .3 }), radio);
  const badge = tex(128, 32, (g) => { rect(g, 0, 0, 128, 32, '#c8a050'); rect(g, 3, 3, 122, 26, '#2a1a0a'); txt(g, 'NILGIRI', 64, 17, '400 18px "Archivo Black"', '#e6c87a'); }); new Build().quad([-.155, .325, F + .004], [-.055, .325, F + .004], [-.055, .345, F + .004], [-.155, .345, F + .004]).mesh(mat({ map: badge, env: .4 }), radio);
  new Build().quad([.075, .13, F + .001], [.265, .13, F + .001], [.265, .31, F + .001], [.075, .31, F + .001]).mesh(dialM, radio);                                          // the dial glass
  const bz = new Build().ink('#c8a050'); bz.box(.2, .01, .01, .17, .127, F + .005).box(.2, .01, .01, .17, .313, F + .005).box(.01, .19, .01, .072, .22, F + .005).box(.01, .19, .01, .268, .22, F + .005); bz.mesh(mat({ env: .9 }), radio);
  new Build().ink('#b8141a').box(.004, .17, .003, 0, .22, F + .007).mesh(mat({ glow: .2 }), needle);
  const kn = new Build(); for (const x of [-.19, -.045, .17]) { kn.ink('#3a2210').at(x, .042, F, Math.PI / 2, 0, 0).tube(.026, .023, .024, 16).ink('#e8dcc0').at(x, .042, F + .024, Math.PI / 2, 0, 0).tube(.008, .008, .002, 8); } kn.mesh(mat({ env: .5 }), radio, { crease: 50 });
  new Build().ink('#1a120a').box(.05, .015, .05, -.22, -.002, .08).box(.05, .015, .05, .22, -.002, .08).box(.05, .015, .05, -.22, -.002, -.08).box(.05, .015, .05, .22, -.002, -.08).mesh(mat({}), radio); }
const NEEDLE0 = .17; needle.position.x = NEEDLE0;
// a small brass wall lamp above the radio corner, a frosted tulip shade, dim
{ const sc = group(lobby, X1 - .01, 2.05, 1.05); new Build().ink('#c49640').box(.02, .1, .08, -.01, 0, 0).beam([-.01, 0, 0], [-.16, .02, 0], .015).mesh(mat({ env: .9 }), sc); new Build().ink('#f4e6c8').at(-.17, -.07, 0).tube(.035, .06, .09, 12).mesh(mat({ glow: .9 }), sc); }
// the wall socket board on the east wall, its holes empty
const SOCK = [X1 - .012, .42, 1.42];
const socket = group(lobby, ...SOCK); socket.rotation.y = -Math.PI / 2;
new Build().quad([-.065, -.08, .007], [.065, -.08, .007], [.065, .08, .007], [-.065, .08, .007]).mesh(mat({ map: TX.socket }), socket); new Build().ink('#5a3a20').box(.14, .17, .02, 0, 0, -.006).mesh(mat({ map: TX.walnut }), socket);
// the plug: black bakelite, two brass pins
const plug = group(lobby);
{ new Build().ink('#4a2c1a').at(0, 0, 0, Math.PI / 2, 0, 0).tube(.02, .017, .05, 12).at(0, 0, -.004, Math.PI / 2, 0, 0).ball(.02, .006, .02, 12, 3).mesh(mat({ env: .45 }), plug, { crease: 50 }); new Build().ink('#d4ac52').at(-.009, 0, .05, Math.PI / 2, 0, 0).tube(.0035, .0035, .025, 6).at(.009, 0, .05, Math.PI / 2, 0, 0).tube(.0035, .0035, .025, 6).mesh(mat({ env: 1 }), plug); }
const CORD_N = 30, cordM = mat({ tint: '#2a2622', env: .25 }), cordSeg = [...Array(CORD_N)].map(() => new Build().ink('#ffffff').tube(.0055, .0055, 1, 6).mesh(cordM, lobby));
const radioBack = () => { radio.updateMatrixWorld(true); return radio.localToWorld(new V3(.2, .045, -RD / 2 - .005)); };
function cordAlong(P) { // P: list of points; spread the segments over the polyline by length
  const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + P[i].distanceTo(P[i - 1])); const tot = L[L.length - 1], at = (s) => { let i = 1; while (i < P.length - 1 && L[i] < s) i++; const k = (s - L[i - 1]) / Math.max(1e-5, L[i] - L[i - 1]); return P[i - 1].clone().lerp(P[i], clamp(k)); };
  for (let j = 0; j < CORD_N; j++) span(cordSeg[j], at(tot * j / CORD_N).toArray(), at(tot * (j + 1) / CORD_N).toArray()); }
const sag = (a, b, d, n = 8) => { const out = []; for (let i = 0; i <= n; i++) { const k = i / n; out.push(a.clone().lerp(b, k).add(new V3(0, -d * 4 * k * (1 - k), 0))); } return out; };


// a finer painted face for Arun (the kit's face, redrawn: almond eyes with lids, thin brows, a neat moustache, warm brown shading)
const _kitFace = faceTex;
faceTex = (o) => o.face !== 'arun' ? _kitFace(o) : tex(512, 256, (g) => {
  const F = o.mood || 'calm', TALK = /[Oo]$/.test(F), HALF = F.endsWith('o'), f = TALK ? F.slice(0, -1) : F, M = 256, EX = 30, EY = 122, skin = o.skin, hair = o.hair;
  rect(g, 0, 0, 512, 256, skin);
  shade(g, 0, 0, 512, 70, 'rgba(40,20,10,.30)', 'rgba(40,20,10,0)'); shade(g, 0, 170, 512, 86, 'rgba(50,25,15,0)', 'rgba(50,25,15,.30)');
  for (const s of [-1, 1]) { const q = g.createLinearGradient(M + s * 60, 0, M + s * 128, 0); q.addColorStop(0, 'rgba(45,22,12,0)'); q.addColorStop(1, 'rgba(45,22,12,.45)'); g.fillStyle = q; g.fillRect(s > 0 ? M + 60 : 0, 0, 196, 256); }
  for (const s of [-1, 1]) { blot(g, M + s * EX, EY - 3, 24, 0x4a2418, .30); blot(g, M + s * 44, 160, 22, 0xb8604a, .16); blot(g, M + s * 40, 142, 14, 0xfff0dc, .14); }
  blot(g, M, 78, 30, 0xfff0dc, .16); blot(g, M, 150, 13, 0xfff0dc, .16); blot(g, M, 236, 22, 0xfff0dc, .10); speckle(g, 150, 40, 212, 216, 120, .08, .05);
  const line = (c, w, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(p[0], p[1]); if (p.length === 4) g.lineTo(p[2], p[3]); else if (p.length === 6) g.quadraticCurveTo(...p.slice(2)); else g.bezierCurveTo(...p.slice(2)); g.stroke(); };
  // nose: soft side shadow, nostrils
  line('rgba(60,28,16,.35)', 5, M - 9, 128, M - 12, 150, M - 14, 168); blot(g, M - 9, 172, 8, 0x3a1a10, .35); blot(g, M + 9, 172, 8, 0x3a1a10, .35); line('rgba(50,22,12,.5)', 2.5, M - 15, 170, M - 8, 176, M, 175); line('rgba(50,22,12,.5)', 2.5, M + 15, 170, M + 8, 176, M, 175);
  const up = { calm: 0, focus: 3, shock: -14, fear: -13 }[f] ?? 0, open = { calm: 7.5, focus: 6.5, shock: 13, fear: 12 }[f] ?? 7.5, wide = f === 'shock' || f === 'fear';
  for (const s of [-1, 1]) { const x = M + s * EX;
    g.fillStyle = '#f2ebe0'; g.beginPath(); g.moveTo(x - 15, EY); g.quadraticCurveTo(x - 2, EY - open * 1.7, x + 15, EY - 1); g.quadraticCurveTo(x, EY + open * 1.1, x - 15, EY); g.fill();
    g.save(); g.clip(); g.fillStyle = '#3a2214'; g.beginPath(); g.arc(x, EY - 1, wide ? 6.2 : 7, 0, 6.3); g.fill(); g.fillStyle = '#0c0806'; g.beginPath(); g.arc(x, EY - 1, wide ? 2.6 : 3.4, 0, 6.3); g.fill(); rect(g, x - 3.5, EY - 5, 2.6, 2.6, 'rgba(255,255,255,.9)'); g.restore();
    line('#1a0e08', 3.2, x - 16, EY + .5, x - 2, EY - open * 1.75, x + 16, EY - 1.5); line('rgba(40,20,12,.45)', 1.6, x - 13, EY + 2, x, EY + open * 1.15, x + 13, EY + 1);
    line('rgba(40,20,12,.25)', 1.6, x - 12, EY - open * 1.75 - 5 + up * .3, x + 1, EY - open * 2.2 - 5 + up * .3, x + 14, EY - open * 1.5 - 4);
    const tilt = { calm: 0, focus: -6, shock: 4, fear: 15 }[f] ?? 0; line(hair, 5.5, x - s * 16, 101 + up - tilt * .6, x + s * 2, 96 + up - (f === 'fear' ? 2 : 0), x + s * 19, 101 + up + tilt * .5); }
  if (wide) { line('rgba(60,30,20,.35)', 1.8, M - 14, 80 + up, M, 77 + up, M + 14, 80 + up); line('rgba(60,30,20,.28)', 1.6, M - 10, 88 + up, M, 86 + up, M + 10, 88 + up); }
  const lip = '#7a3c34', my = 204, ms = 'rgba(14,10,8,.9)';
  if (TALK || wide) { const k = TALK ? (HALF ? .7 : 1.25) : .62, w = f === 'fear' ? 14 : 15; g.fillStyle = '#2a0c0e'; g.beginPath(); g.ellipse(M, my + 3 * k, w, (f === 'shock' ? 16 : 13) * k, 0, 0, 6.3); g.fill(); if (k > .65) rect(g, M - 10, my - 6, 20, 4, '#eee4d6'); line(lip, 4, M - w - 2, my + 1, M, my - 9 * k, M + w + 2, my + 1); line(lip, 4.5, M - w - 1, my + 4 * k, M, my + 5 + 13 * k, M + w + 1, my + 4 * k); }
  else { line(lip, 7, M - 15, my + 1, M, my - 2, M + 15, my + 1); line('rgba(40,16,12,.8)', 2, M - 16, my + 1, M, my - 1, M + 16, my + 1); line('rgba(120,60,50,.35)', 2, M - 9, my + 9, M, my + 8, M + 9, my + 9); }
  g.fillStyle = ms; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(M, 187); g.quadraticCurveTo(M + s * 12, 184, M + s * 25, 193); g.quadraticCurveTo(M + s * 12, 190, M, 192.5); g.fill(); }
}, { aniso: 8 });

// ------------------------------------------------------------ Arun: the new night clerk. Navy sweater over a pale blue shirt, grey trousers, a thin moustache
const arun = person({ skin: '#9c684a', hair: '#0e0b0a', style: 'short', top: '#2a3552', topTex: KNIT, pants: '#3c3c44', shoes: '#1a1210', head: 1.0, build: .95, moods: ['calm', 'focus', 'shock', 'shockO', 'fear', 'fearO'], face: 'arun' }, scene);
arun.kind = 'person'; arun.name = 'arun';
{ const nz = arun.head.children[1].geometry, H = arun.H; nz.translate(0, -.47 * H, -.40 * H); nz.scale(.82, .85, .62); nz.translate(0, .465 * H, .40 * H); }
{ const H = arun.H, hairM = mat({ map: CLOTH, tint: '#0e0b0a' }), h = new Build().ink('#ffffff');                              // a side-parted fringe and short sideburns
  h.at(-.12 * H, .96 * H, .2 * H, -.35, 0, .25).ball(.30 * H, .13 * H, .26 * H, 12, 6).at(.18 * H, .98 * H, .12 * H, -.2, 0, -.2).ball(.26 * H, .12 * H, .28 * H, 12, 6);
  for (const s of [-1, 1]) h.at(s * .45 * H, .52 * H, .05 * H).ball(.045 * H, .14 * H, .09 * H, 8, 4); h.mesh(hairM, arun.head, { crease: 70 });
  const shirtM = mat({ map: CLOTH, tint: '#7f94aa' }), sh = new Build().ink('#ffffff');                                                  // shirt collar points over the sweater's V neck
  sh.tri([-.062, .505, .088], [0, .43, .122], [.062, .505, .088]); for (const s of [-1, 1]) sh.beam([s * .066, .512, .09], [s * .03, .455, .121], .016, .006); sh.mesh(shirtM, arun.torso);
  new Build().ink('#2a3552').beam([-.075, .51, .075], [0, .415, .126], .02, .012).beam([.075, .51, .075], [0, .415, .126], .02, .012).mesh(mat({ map: KNIT, tint: '#202a44' }), arun.torso);            // the V rib
  new Build().ink('#1c1a1e').loft([Build.ring(.158, .118, -.07, 12), Build.ring(.16, .12, -.03, 12)]).mesh(mat({ env: .2 }), arun.hips);                               // belt
  new Build().ink('#c8b07a').at(0, -.2, .006).tube(.032, .032, .022, 12).ink('#1a1814').at(0, -.21, .006).tube(.034, .034, .012, 12).mesh(mat({ env: .7 }), arun.arm.L.el); }   // a wristwatch
const pen = new Build().ink('#101014').at(0, -.07, .03, .5, 0, 0).tube(.0055, .0045, .13, 8, -.06).mesh(mat({ env: .6 }), arun.arm.R.hand);
const key = group(scene); key.visible = false;                                                                                                                   // his room key on a brass tag
{ new Build().ink('#c8a048').at(0, 0, 0).tube(.012, .012, .004, 12).at(0, -.012, 0).box(.004, .03, .004).mesh(mat({ env: .9 }), key);
  new Build().quad([-.035, -.115, 0], [.035, -.115, 0], [.035, -.01, 0], [-.035, -.01, 0]).mesh(mat({ map: TX.keytag, alpha: 'cut', env: .35 }), key);
  new Build().ink('#b89840').at(.01, -.03, -.003).beam([0, 0, 0], [0, .06, 0], .007, .003).box(.016, .006, .003, .006, .045, 0).box(.012, .006, .003, .005, .028, 0).mesh(mat({ env: .9 }), key); }

// ------------------------------------------------------------ the lodge outside, on the hill, in fog (a separate set far from the lobby)
const EX = 80, EZ = 0;
const L_EX = [{ p: [EX, 2.6, EZ + 3.4], r: 6.5, c: [.55, .38, .16] }, { p: [EX - 2.6, 1.6, EZ + 2.2], r: 3.0, c: [.38, .26, .10] }, { p: [EX + 4.2, 2.6, EZ + 7.5], r: 5, c: [.38, .27, .12] }];
const hill = setGroup(scene, true), bakeX = { lamps: L_EX };
{ new Build().quad([EX - 30, 0, EZ + 30], [EX + 30, 0, EZ + 30], [EX + 30, 0, EZ - 30], [EX - 30, 0, EZ - 30], 20, 20, [0, 0, 16, 16]).mesh(BK(TX.grass), hill, bakeX);
  new Build().ink('#8a8478').quad([EX - .6, .01, EZ + 12], [EX + .6, .01, EZ + 12], [EX + .6, .01, EZ + 2.6], [EX - .6, .01, EZ + 2.6], 1, 8, [0, 0, 1, 6]).mesh(BK(TX.stone), hill, bakeX);
  const W0 = EX - 4.5, W1 = EX + 4.5, F = EZ + 2.0, B = EZ - 4, G1 = 3.0, G2 = 5.6;
  const st = new Build(), wh = new Build(), wq = (b, a, c, y0, y1, k) => { const L = Math.hypot(c[0] - a[0], c[1] - a[1]); b.quad([a[0], y0, a[1]], [c[0], y0, c[1]], [c[0], y1, c[1]], [a[0], y1, a[1]], Math.max(1, Math.ceil(L / 1.5)), 2, [0, 0, L / k, (y1 - y0) / k]); };
  for (const [a, c] of [[[W0, F], [W1, F]], [[W1, F], [W1, B]], [[W1, B], [W0, B]], [[W0, B], [W0, F]]]) { wq(st, a, c, 0, G1, 1.6); wq(wh, a, c, G1, G2, 2); }
  for (const x of [W0, W1]) wh.tri([x, G2, B], [x, G2, F], [x, G2 + 2.3, (F + B) / 2], [0, 0], [1, 0], [.5, 1]);
  st.mesh(BK(TX.stone), hill, bakeX); wh.mesh(BK(TX.white), hill, bakeX);
  const tm = new Build().ink('#2a1a10'); for (const x of [W0 + .1, EX - 1.5, EX + 1.5, W1 - .1]) tm.box(.14, G2 - G1, .1, x, (G1 + G2) / 2, F + .05); tm.box(W1 - W0, .16, .12, EX, G1 + .05, F + .06).box(W1 - W0, .16, .12, EX, G2 - .05, F + .06); tm.mesh(BK(TX.walnut), hill, bakeX);
  const rf = new Build(); rf.quad([W0 - .5, G2 - .1, F + .7], [W1 + .5, G2 - .1, F + .7], [W1 + .5, G2 + 2.35, (F + B) / 2], [W0 - .5, G2 + 2.35, (F + B) / 2], 8, 4, [0, 0, 6, 3]).quad([W1 + .5, G2 - .1, B - .7], [W0 - .5, G2 - .1, B - .7], [W0 - .5, G2 + 2.35, (F + B) / 2], [W1 + .5, G2 + 2.35, (F + B) / 2], 8, 4, [0, 0, 6, 3]); rf.mesh(BK(TX.tin), hill, bakeX);
  new Build().ink('#5a5650').box(.7, 2.4, .7, W1 - 1.4, G2 + 2.0, (F + B) / 2 - .6).mesh(BK(TX.stone), hill, bakeX);
  // the porch: two posts, a small tin roof, steps, the door with warm glass, the sign board
  const po = new Build().ink('#3a2616'); for (const x of [EX - 1.3, EX + 1.3]) po.box(.16, 2.7, .16, x, 1.35, F + 1.6); po.box(.12, .1, 1.8, EX - 1.3, 2.7, F + .8).box(.12, .1, 1.8, EX + 1.3, 2.7, F + .8); po.mesh(BK(TX.walnut), hill, bakeX);
  new Build().quad([EX - 1.7, 2.75, F + 1.9], [EX + 1.7, 2.75, F + 1.9], [EX + 1.7, 3.2, F], [EX - 1.7, 3.2, F], 3, 2, [0, 0, 2, 1]).mesh(BK(TX.tin), hill, bakeX);
  new Build().ink('#7a766c').box(2.4, .16, .5, EX, .08, F + 1.9).box(2.4, .16, .4, EX, .24, F + 1.55).box(2.6, .3, 1.4, EX, .15, F + .7).mesh(BK(TX.stone), hill, bakeX);
  new Build().ink('#ffffff').quad([EX - .5, .3, F + .02], [EX + .5, .3, F + .02], [EX + .5, 2.4, F + .02], [EX - .5, 2.4, F + .02]).mesh(mat({ map: TX.teak, baked: true }), hill, bakeX);
  new Build().ink('#ffc874').quad([EX - .3, 1.5, F + .03], [EX + .3, 1.5, F + .03], [EX + .3, 2.2, F + .03], [EX - .3, 2.2, F + .03]).mesh(mat({ glow: 1.1, unlit: true }), hill);
  const win = (x, y, lit) => { const b = new Build().ink(lit ? '#ffbe66' : '#1a2234'); b.quad([x - .5, y, F + .03], [x + .5, y, F + .03], [x + .5, y + 1.2, F + .03], [x - .5, y + 1.2, F + .03]); b.mesh(lit ? mat({ glow: 1.0, unlit: true }) : mat({ env: .4, baked: true }), hill, lit ? {} : bakeX); new Build().ink('#2a1a10').box(1.12, .08, .1, x, y - .02, F + .05).box(1.12, .08, .1, x, y + 1.22, F + .05).box(.08, 1.3, .1, x - .54, y + .6, F + .05).box(.08, 1.3, .1, x + .54, y + .6, F + .05).box(.05, 1.25, .06, x, y + .6, F + .06).mesh(BK(TX.walnut), hill, bakeX); };
  win(EX - 2.9, .9, true); win(EX + 2.9, .9, false); win(EX - 2.9, 3.7, false); win(EX, 3.7, false); win(EX + 2.9, 3.7, false);
  new Build().ink('#ffffff').quad([EX - 1.1, 2.9, F + 1.75], [EX + 1.1, 2.9, F + 1.75], [EX + 1.1, 3.72, F + 1.75], [EX - 1.1, 3.72, F + 1.75]).mesh(mat({ map: TX.sign, baked: true }), hill, bakeX);
  new Build().ink('#fff0c8').at(EX, 2.62, F + 1.7).ball(.06, .08, .06, 8, 5).mesh(mat({ glow: 2, unlit: true }), hill);
  // pines all round, a gate lamp
  const pm = mat({ map: TX.pine, alpha: 'cut', baked: true }), pb = new Build(); for (const [x, z, h] of [[-8, -3, 12], [-9.5, 3, 10], [-6.5, 8, 9], [7.5, -2.5, 13], [9, 4, 10.5], [6.2, 9, 8.5], [-3, -9, 14], [3.5, -10, 13], [-12, -8, 12], [12, -7, 12], [-14, 6, 11], [14, 8, 11], [0, -14, 15]]) { for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; pb.quad([EX + x - Math.cos(a) * h * .22, 0, EZ + z + Math.sin(a) * h * .22], [EX + x + Math.cos(a) * h * .22, 0, EZ + z - Math.sin(a) * h * .22], [EX + x + Math.cos(a) * h * .22, h, EZ + z - Math.sin(a) * h * .22], [EX + x - Math.cos(a) * h * .22, h, EZ + z + Math.sin(a) * h * .22], 1, 3); } } pb.mesh(pm, hill, bakeX);
  new Build().ink('#1a1a1a').box(.09, 2.6, .09, EX + 4.2, 1.3, EZ + 7.5).box(.5, .05, .05, EX + 4.0, 2.6, EZ + 7.5).mesh(mat({ env: .3 }), hill); new Build().ink('#fff0c8').at(EX + 3.8, 2.5, EZ + 7.5).ball(.07, .09, .07, 8, 5).mesh(mat({ glow: 2, unlit: true }), hill);
}

QA.person('arun', arun); QA.floor.arun = 0;
QA.prop('radio', radio); QA.prop('plug', plug); QA.prop('socket', socket); QA.prop('clock', clock); QA.prop('key', key); QA.prop('register', register); QA.prop('keyboard', keyboard); QA.prop('lamp', lamp);
const lodgeMark = group(hill, EX, 3.2, EZ + 3.75); new Build().box(2.2, .8, .02).mesh(mat({}), lodgeMark).visible = false; QA.prop('sign', lodgeMark);
const lodgeBody = group(hill, EX, 2.9, EZ - 1); new Build().box(9, 5.6, 6).mesh(mat({}), lodgeBody).visible = false; QA.prop('lodge', lodgeBody);
// ------------------------------------------------------------ upstairs: the corridor to room 7 (a separate set at x -80)
const CX = -80, CZ = 0, CRW = .9, CRH = 2.8, CZN = -6.0, CZF = 2.6, XD = CX + CRW - .03;   // XD: the plane of the doors on the right wall
const DOORS = [[5, CZ + .4], [6, CZ - 2.1], [7, CZ - 4.5]], D7 = CZ - 4.5;
const L_CO = [{ p: [CX, 2.3, CZ - 1.3], r: 4.4, c: [.62, .46, .24] }, { p: [CX + .7, .12, D7], r: 2.0, c: [.75, .42, .14] }, { p: [CX - .2, 1.7, CZN + .5], r: 2.8, c: [.10, .13, .24] }, { p: [CX, 2.3, CZ - 3.9], r: 3.0, c: [.30, .22, .12] }];
const corr = setGroup(scene, true), bakeC = { lamps: L_CO };
let spill7, slit7;
{ new Build().quad([CX - CRW, 0, CZF], [CX + CRW, 0, CZF], [CX + CRW, 0, CZN], [CX - CRW, 0, CZN], 3, 12, [0, 0, 1.6, 7.6]).mesh(BK(TX.plank), corr, bakeC);
  new Build().quad([CX - .42, .005, CZF], [CX + .42, .005, CZF], [CX + .42, .005, CZN + .3], [CX - .42, .005, CZN + .3], 1, 10, [0, 0, 1, 6]).mesh(BK(TX.runner), corr, bakeC);
  new Build().quad([CX - CRW, CRH, CZN], [CX + CRW, CRH, CZN], [CX + CRW, CRH, CZF], [CX - CRW, CRH, CZF], 2, 10, [0, 0, 1.2, 6]).mesh(BK(TX.ceil), corr, bakeC);
  const lw = new Build(), up = new Build(), wall = (b, a, c, y0, y1, k) => { const L = Math.hypot(c[0] - a[0], c[1] - a[1]); b.quad([a[0], y0, a[1]], [c[0], y0, c[1]], [c[0], y1, c[1]], [a[0], y1, a[1]], Math.max(1, Math.ceil(L / .7)), 2, [0, 0, L / k, (y1 - y0) / k]); };
  const both = (a, c, y0 = 0, y1 = CRH) => { if (y0 < DADO) wall(lw, a, c, y0, Math.min(y1, DADO), 1.05); if (y1 > DADO) wall(up, a, c, Math.max(y0, DADO), y1, 1.6); };
  const EW0 = CX - .35, EW1 = CX + .35, EY0 = 1.1, EY1 = 2.1;                                        // a small window in the far end wall
  both([CX + CRW, CZN], [EW1, CZN]); both([EW1, CZN], [EW0, CZN], 0, EY0); both([EW1, CZN], [EW0, CZN], EY1, CRH); both([EW0, CZN], [CX - CRW, CZN]);
  both([CX - CRW, CZN], [CX - CRW, CZF]); both([CX + CRW, CZF], [CX + CRW, CZN]); both([CX - CRW, CZF], [CX + CRW, CZF]);
  lw.mesh(BK(TX.teak), corr, bakeC); up.mesh(BK(TX.plaster), corr, bakeC);
  const tr = new Build().ink('#3e2414'); for (const x of [CX - CRW + .02, CX + CRW - .02]) for (const [y, h] of [[DADO, .05], [.07, .14], [CRH - .09, .18]]) tr.beam([x, y - h / 2, CZF], [x, y - h / 2, CZN], h, .04);
  tr.mesh(BK(TX.walnut), corr, bakeC);
  const bm = new Build().ink('#2e1c10'); for (const z of [CZ + 1.2, CZ - 1.3, CZ - 3.8]) bm.box(CRW * 2, .16, .14, CX, CRH - .08, z); bm.mesh(BK(TX.walnut), corr, bakeC);
  // the far window: fog outside, a frame
  new Build().quad([EW0, EY0, CZN + .01], [EW1, EY0, CZN + .01], [EW1, EY1, CZN + .01], [EW0, EY1, CZN + .01]).mesh(mat({ map: TX.fog, unlit: true, glow: .35 }), corr);
  new Build().ink('#3a2616').box(EW1 - EW0 + .1, .06, .06, CX, EY0, CZN + .03).box(EW1 - EW0 + .1, .06, .06, CX, EY1, CZN + .03).box(.06, EY1 - EY0, .06, EW0, (EY0 + EY1) / 2, CZN + .03).box(.06, EY1 - EY0, .06, EW1, (EY0 + EY1) / 2, CZN + .03).box(.04, EY1 - EY0, .04, CX, (EY0 + EY1) / 2, CZN + .03).mesh(BK(TX.walnut), corr, bakeC);
  // a bare bulb on a flex, a small framed picture and a bench on the left wall
  new Build().ink('#1a1612').beam([CX, CRH, CZ - 1.3], [CX, CRH - .45, CZ - 1.3], .008, .008).mesh(mat({}), corr); new Build().ink('#fff0c8').at(CX, CRH - .5, CZ - 1.3).ball(.04, .05, .04, 10, 6).mesh(mat({ glow: 1.2, unlit: true }), corr); new Build().ink('#1a1612').beam([CX, CRH, CZ - 3.9], [CX, CRH - .45, CZ - 3.9], .008, .008).mesh(mat({}), corr); new Build().ink('#ffe8b8').at(CX, CRH - .5, CZ - 3.9).ball(.035, .045, .035, 10, 6).mesh(mat({ glow: .7, unlit: true }), corr);
  new Build().ink('#8a6a2a').box(.04, .5, .66, CX - CRW + .02, 1.75, CZ - 1.0).mesh(mat({ tint: '#b08a3a', env: .5, baked: true }), corr, bakeC);
  new Build().quad([CX - CRW + .045, 1.53, CZ - .72], [CX - CRW + .045, 1.53, CZ - 1.28], [CX - CRW + .045, 1.97, CZ - 1.28], [CX - CRW + .045, 1.97, CZ - .72]).mesh(mat({ map: TX.painting, baked: true }), corr, bakeC);
  const bn = new Build().ink('#ffffff'); bn.box(.36, .05, 1.1, CX - CRW + .2, .45, CZ - 3.2); for (const z of [-.48, .48]) bn.box(.32, .45, .05, CX - CRW + .2, .225, CZ - 3.2 + z); bn.mesh(mat({ map: TX.walnut, baked: true }), corr, bakeC);
  // the doors on the right wall: panelled teak, a frame, a brass knob, the number plate; room 7 has a padlocked hasp and light under it
  for (const [n, z] of DOORS) {
    new Build().quad([XD, .015, z - .45], [XD, .015, z + .45], [XD, 2.1, z + .45], [XD, 2.1, z - .45]).mesh(mat({ map: TX.door, baked: true }), corr, bakeC);
    new Build().ink('#2e1a0c').box(.07, 2.18, .08, XD - .01, 1.09, z - .49).box(.07, 2.18, .08, XD - .01, 1.09, z + .49).box(.07, .09, 1.06, XD - .01, 2.15, z).mesh(BK(TX.walnut), corr, bakeC);
    new Build().ink('#c89a3e').at(XD - .03, .98, z + .34).ball(.026, .026, .026, 12, 8).at(XD - .008, .98, z + .34).box(.016, .1, .05).mesh(mat({ env: .9 }), corr);
    new Build().quad([XD - .006, 1.5, z - .06], [XD - .006, 1.5, z + .06], [XD - .006, 1.66, z + .06], [XD - .006, 1.66, z - .06]).mesh(mat({ map: TX.num(n), env: .5, baked: true }), corr, bakeC);
    if (n !== 7) new Build().ink('#0a0806').quad([XD + .002, 0, z - .44], [XD + .002, 0, z + .44], [XD + .002, .016, z + .44], [XD + .002, .016, z - .44]).mesh(mat({}), corr); }
  const lk = group(corr, XD - .02, 1.12, D7 + .38);                                                        // the hasp and an old padlock
  new Build().ink('#5a5048').box(.012, .05, .16, 0, 0, -.02).mesh(mat({ env: .5 }), lk);
  new Build().ink('#6a5a3a').box(.03, .075, .06, -.02, -.07, -.01).mesh(mat({ env: .6, tint: '#ffffff' }), lk);
  new Build().ink('#8a8070').beam([-.02, -.035, -.032], [-.02, .0, -.032], .007, .007).beam([-.02, -.035, .012], [-.02, .0, .012], .007, .007).beam([-.02, .0, -.032], [-.02, .0, .012], .007, .007).mesh(mat({ env: .7 }), lk);
  QA.prop('padlock', lk);
  slit7 = new Build().ink('#ffc070').quad([XD + .003, 0, D7 - .44], [XD + .003, 0, D7 + .44], [XD + .003, .015, D7 + .44], [XD + .003, .015, D7 - .44]).mesh(mat({ glow: 2.2, unlit: true }), corr);
  spill7 = new Build().quad([XD - .55, .0015, D7 - .5], [XD - .55, .0015, D7 + .5], [XD, .0015, D7 + .5], [XD, .0015, D7 - .5]).mesh(mat({ map: TX.spill, alpha: 'blend', unlit: true, glow: .9 }), corr); spill7.renderOrder = 3; spill7.userData.qaSkip = true;
}
const door7 = group(corr, XD, 1.05, D7); new Build().box(.02, 2.1, .9).mesh(mat({}), door7).visible = false; QA.prop('door7', door7);
// the 1985 register page that comes out under the door
const paper = group(scene);
{ const pm = mat({ map: TX.oldpage }); new Build().quad([-.1, -.28, 0], [.1, -.28, 0], [.1, 0, 0], [-.1, 0, 0]).mesh(pm, paper); new Build().ink('#c8b48a').quad([.1, -.28, -.001], [-.1, -.28, -.001], [-.1, 0, -.001], [.1, 0, -.001]).mesh(mat({ tint: '#c8b48a' }), paper); }
QA.prop('paper', paper); QA.prop('flip', flipPg[0]); QA.prop('key7', key7);

// ------------------------------------------------------------ times (story marks written by radio/sound2.py)
const MK = TL.marks;
const T_HOOK_ON = MK.hook_on, T_TICK = MK.tick, T_ON = MK.on, T_LOOK = MK.look, T_FLIP1 = MK.flip1, T_FLIP2 = MK.flip2, T_SONG = MK.song0;
const T_UP0 = MK.up0, T_AT = MK.at, T_KNOCK = MK.knock, T_SLIDE = MK.slide, T_OFF = MK.off;
const SN = (i, k) => (SENT[i] && SENT[i][k] !== undefined) ? LN(i).t + SENT[i][k] : Lt(i, k / 3);
const T_HOLD = SN(8, 1) - .1, T_NAME = SN(8, 2);
const END = TL.total;

const _w = new V3();
function reachWorld(p, side, w, pole) { p.g.updateMatrixWorld(true); const l = p.torso.worldToLocal(_w.copy(w).add(new V3(0, .07, 0))); p.reach(side, l.x, l.y, l.z, pole); }
const headWorld = (p) => { p.g.updateMatrixWorld(true); return p.head.localToWorld(new V3(0, .65 * p.H, .3 * p.H)); };
function lookAtW(p, target, k = 1, max = 1.2) { p.g.updateMatrixWorld(true); const n = p.neck.worldToLocal(target.clone()); const yaw = clamp(Math.atan2(n.x, n.z), -max, max), pit = clamp(-.75 * Math.atan2(n.y - .12, Math.hypot(n.x, n.z)), -.45, .55); p.head.rotation.set(pit * k, yaw * k, 0); }
const RADIO_FACE = new V3(RX - .15, TH + .3, RZ), CEIL = new V3(-.42, 3.6, -2.0), PLATE7 = new V3(XD, 1.58, D7), FLOOR7 = new V3(XD - .3, 0, D7);
function legs(p, k = 0) { for (const s of ['L', 'R']) { p.leg[s].hp.rotation.set(-.12 * k, 0, p.leg[s].s * .05); p.leg[s].kn.rotation.set(.24 * k, 0, 0); p.leg[s].ft.rotation.set(-.12 * k, 0, 0); } p.hips.position.set(0, .92 - .02 * k, 0); }
// the walk upstairs, along the corridor to the door of room 7
const PATH = [[CX - .1, CZ - .9], [CX + .1, CZ - 3.3], [CX + .3, D7 + .05]];
const PL = [0]; for (let i = 1; i < PATH.length; i++) PL.push(PL[i - 1] + Math.hypot(PATH[i][0] - PATH[i - 1][0], PATH[i][1] - PATH[i - 1][1]));
function pathAt(s) { s = clamp(s, 0, PL[PL.length - 1]); let i = 1; while (i < PATH.length - 1 && PL[i] < s) i++; const k = (s - PL[i - 1]) / (PL[i] - PL[i - 1]); return { x: lerp(PATH[i - 1][0], PATH[i][0], k), z: lerp(PATH[i - 1][1], PATH[i][1], k), yaw: Math.atan2(PATH[i][0] - PATH[i - 1][0], PATH[i][1] - PATH[i - 1][1]) }; }
const flipA = (t, t0) => Math.PI * smooth(t0, t0 + .8, t);
const pageEdge = (k) => { flipPg[k].updateMatrixWorld(true); return flipPg[k].localToWorld(new V3(.2, .004, .06)); };

function poseArun(t) {
  const p = arun, br = .012 * Math.sin(t * 1.7);
  p.g.rotation.set(0, 0, 0); pen.visible = false;
  if (t < T_UP0) {                                              // behind the counter, the second night
    p.g.position.set(-.45, 0, -2.42); legs(p, 0);
    const flipping = t >= T_FLIP1 - .5 && t < T_SONG + .4, down = smooth(Le(4) - .1, Le(4) + .3, t) * (1 - smooth(T_SONG + .2, T_SONG + .9, t));
    p.torso.rotation.set(.1 + .2 * down + br, lerp(.25, 0, down), 0);
    let hR = new V3(-.62, DESK.h + .03, -1.98);
    if (flipping) { const k = t < T_FLIP2 - .1 ? 0 : 1, t0 = k ? T_FLIP2 : T_FLIP1, e = pageEdge(k), grab = smooth(t0 - .5, t0, t); hR = new V3(-.62, DESK.h + .05, -1.98).lerp(e, grab); if (t > T_FLIP2 + .8) hR = e.clone().lerp(new V3(-.66, DESK.h + .04, -1.97), smooth(T_FLIP2 + .8, T_FLIP2 + 1.4, t)); }
    reachWorld(p, 'R', hR, [-.7, -1, -.3]); reachWorld(p, 'L', new V3(-.28, DESK.h + .03, -1.98), [.7, -1, -.3]);
    if (t < T_ON) lookAtW(p, RADIO_FACE, .45 + .15 * smooth(LN(1).t, Le(1), t));
    else if (t < Le(4) - .05) lookAtW(p, RADIO_FACE, 1);
    else if (t < T_SONG + .3) lookAtW(p, new V3(-.36, DESK.h, -1.9), 1);
    else { const k = smooth(T_SONG + .3, T_SONG + 1.3, t); p.head.rotation.set(-.55 * k, .15 * k, .05 * k); p.torso.rotation.x -= .08 * k; }
    p.setMood(t < T_ON ? 'focus' : t < TL0('register') ? 'shock' : t < Le(4) ? talkMood('arun', t, 'shock') : t < SN(5, 1) ? 'shock' : 'fear');
    return;
  }
  // the corridor: walking slowly to room 7
  const walkT = clamp((t - T_UP0) / (T_AT - T_UP0)), s = PL[PL.length - 1] * smooth(0, 1, walkT), q = pathAt(s);
  p.g.position.set(q.x, 0, q.z);
  const faceD = Math.PI / 2; p.g.rotation.y = walkT < .9 ? q.yaw : lerp(q.yaw, faceD, smooth(.9, 1, walkT));
  if (walkT < 1) { POSE.walk(p, (t - T_UP0) * .8, 0, .75); lookAtW(p, PLATE7, .6); p.setMood('fear'); return; }
  legs(p, 0); p.torso.rotation.set(br, 0, 0);
  if (t >= T_HOLD) { p.g.position.set(CX + .2, 0, D7 + .1); p.g.rotation.y = lerp(Math.PI, Math.PI / 2 + .25, smooth(TL0('end') + .5, TL0('end') + 1.6, t)); p.g.updateMatrixWorld(true); }
  const rest = p.torso.localToWorld(new V3(-.2, -.12, .12)).sub(new V3(0, .07, 0)), restL = p.torso.localToWorld(new V3(.2, -.12, .12)).sub(new V3(0, .07, 0));
  let hR = rest, hL = restL;
  // knock three times, then the hand comes back
  if (t < T_KNOCK + 1.4) { const up = smooth(T_KNOCK - .32, T_KNOCK - .08, t) * (1 - smooth(T_KNOCK + .85, T_KNOCK + 1.3, t)), tap = [0, 1, 2].reduce((a, k) => a + Math.max(0, 1 - Math.abs(t - (T_KNOCK + k * .3)) / .09), 0);
    hR = rest.clone().lerp(new V3(XD - .07 + .045 * tap, 1.3, D7 + .1), up); }
  // the paper slides out: he bends a little to look; after the cut he holds it up in both hands
  const bend = smooth(T_SLIDE, T_SLIDE + .5, t) * (t < T_HOLD ? 1 : 0);
  if (t < T_HOLD) { p.torso.rotation.set(.22 * bend + br, 0, 0); legs(p, bend * .6); }
  if (t >= T_HOLD) { const lower = smooth(TL0('end') + .2, TL0('end') + 1.2, t); hR = p.torso.localToWorld(new V3(-.1, lerp(.30, .12, lower), lerp(.36, .3, lower))).sub(new V3(0, .07, 0)); hL = p.torso.localToWorld(new V3(.1, lerp(.30, .12, lower), lerp(.36, .3, lower))).sub(new V3(0, .07, 0)); hR.y += .003 * Math.sin(t * 21); hL.y += .003 * Math.sin(t * 19 + 1); }
  reachWorld(p, 'R', hR, [-.7, -1, -.3]); reachWorld(p, 'L', hL, [.7, -1, -.3]);
  if (t < T_SLIDE) lookAtW(p, PLATE7, 1);
  else if (t < T_HOLD) lookAtW(p, FLOOR7, 1);
  else if (t < TL0('end') + .4) lookAtW(p, paperCentre(), 1);
  else lookAtW(p, PLATE7, smooth(TL0('end') + .4, TL0('end') + 1.4, t));
  p.setMood(t < TL0('door') ? 'fear' : talkMood('arun', t, 'fear'));
}
const paperCentre = () => { paper.updateMatrixWorld(true); return paper.localToWorld(new V3(0, -.14, 0)); };

// ------------------------------------------------------------ the radio, the ledger pages, the paper, the light under the door
function radioOn(t) { return t >= T_ON && t < T_OFF ? 1 : 0; }
function flick(t) { const a = t - T_ON; const f = a < .6 ? lerp(.45, 1, smooth(0, .6, a)) * (hash(Math.floor(a * 6)) > .4 ? 1 : .7) : 1; return f * (.93 + .07 * Math.sin(t * 13) * Math.sin(t * 7.7)); }
function doorOn(t) { if (t < 2.4) { if (t < T_HOOK_ON) return 0; const a = t - T_HOOK_ON; return a < .5 ? (hash(Math.floor(a * 6), 2) > .35 ? .9 : .35) : 1; } if (t < T_UP0 - .5 || t >= T_OFF) return 0; if (t >= T_OFF - .45) return hash(Math.floor(t * 6), 5) > .5 ? .8 : .3; return .92 + .08 * Math.sin(t * 9.1) * Math.sin(t * 5.3); }
function poseProps(t) {
  const on = radioOn(t), rv = Math.max(0, ...[...RADIO_LINES].map((i) => voiceAt(i, t))), f = on ? flick(t) * (1 + .7 * rv) : 0;
  dialM.uniforms.uGlow.value = .02 + .75 * f; dialM.uniforms.uTint.value.set(...(f > 0 ? [lerp(.42, 1.0, f), lerp(.38, .72, f), lerp(.32, .38, f)] : [.42, .38, .32]));
  const seven = t > LN(3).t + LN(3).d * .45 && t < Le(3) + .2; needle.position.x = NEEDLE0 + (seven ? .004 * Math.sin(t * 31) : 0) + (on ? .002 * Math.sin(t * 2.1) : 0);
  const tick = t < T_TICK ? 0 : 1; minH.rotation.z = -(59 + tick) / 60 * 6.2832; hourH.rotation.z = -((2 + (59 + tick) / 60) / 12) * 6.2832; pend.rotation.z = .12 * Math.sin(t * Math.PI / 1.0);
  // the cord and plug lie on the floor where Arun dropped them last night
  const rb = radioBack(), backOut = rb.clone().add(new V3(.08, -.01, 0)), corner = new V3(RX - .27, TH + .012, RZ + .3), foot = new V3(RX - .3, .006, RZ + .38), pp = new V3(2.52, .019, 1.08);
  plug.position.copy(pp); plug.rotation.set(0, 1.7, 0); cordAlong([rb, backOut, new V3(backOut.x, TH + .01, corner.z - .02), corner, ...sag(corner, foot, -.03, 4).slice(1), new V3(foot.x - .1, .006, foot.z + .25), pp.clone().add(new V3(.04, -.013, -.03))]);
  flipPg[0].rotation.z = flipA(t, T_FLIP1); flipPg[1].rotation.z = flipA(t, T_FLIP2);
  // the light under the door of room 7
  const d = doorOn(t); spill7.visible = slit7.visible = d > 0; if (d > 0) spill7.material.uniforms.uTint.value.setScalar(d);
  // the paper: hidden under the door, sliding out across the boards, then held up in his hands
  if (t < T_SLIDE) { paper.visible = false; }
  else if (t < T_HOLD) { paper.visible = true; const k = smooth(T_SLIDE, T_SLIDE + 1.25, t), x = lerp(XD + .3, XD - .16, 1 - (1 - k) * (1 - k)); paper.position.set(x, .003, D7 - .08 + .03 * k); paper.quaternion.setFromEuler(new THREE.Euler(-Math.PI / 2, -Math.PI / 2 + .12 * k, 0, 'YXZ')); }
  else { paper.visible = true; const r = gripPoint(arun, 'R'), l = gripPoint(arun, 'L'); paper.position.copy(r).lerp(l, .5).add(new V3(0, .01, 0)); arun.g.updateMatrixWorld(true); paper.quaternion.copy(arun.g.quaternion); paper.rotateX(-.12); paper.rotateZ(.03 * Math.sin(t * 1.3)); }
}

// ------------------------------------------------------------ dust, fog, glows
const air = new Sprites(900, scene);
const dust = [...Array(140)].map(() => ({ x: rr(-1.6, 3.2), y: rr(.6, 2.6), z: rr(-2.6, 1.6), s: rr(.004, .009), p: rnd() * 6.28 }));
const dustC = [...Array(110)].map(() => ({ x: CX + rr(-.8, .8), y: rr(.3, 2.6), z: rr(CZN + .3, CZF - .3), s: rr(.004, .008), p: rnd() * 6.28 }));
const fogX = [...Array(220)].map(() => ({ x: EX + rr(-24, 24), z: EZ + rr(-22, 20), y: rr(.2, 3.5), s: rr(2.5, 5.5), v: rr(.08, .22), a: rr(.05, .11), r: rnd() * 6.28 }));
const fogW = [...Array(30)].map(() => ({ x: rr(WX0 - .8, WX1 + .8), z: rr(Z0 - 1.5, Z0 - .45), y: rr(.6, 2.8), s: rr(.5, 1.1), v: rr(.03, .08), a: rr(.06, .14), r: rnd() * 6.28 }));

function pose(t, s) {
  poseArun(t); poseProps(t);
  const ap = arun.g.position; lampsNear(s.ext ? L_EX : s.co ? L_CO : L_IN, s.ext ? EX : s.co ? ap.x : ap.x, s.ext ? EZ : ap.z);
  for (let i = 0; i < 6; i++) flashLight(i, 0, -99, 0, 1, 0, 0, 0);
  const on = radioOn(t), f = on ? flick(t) : 0, d = doorOn(t);
  if (!s.co && f > 0) { radio.updateMatrixWorld(true); const df = radio.localToWorld(new V3(.17, .22, .45)); flashLight(0, df.x, df.y, df.z, 2.4, .55 * f, .36 * f, .14 * f); }
  if (s.co && d > 0) flashLight(3, XD - .12, .06, D7, 1.5, 1.0 * d, .6 * d, .24 * d);
  if (s.id === 'song-arun') flashLight(1, -.2, 1.4, -1.6, 2.2, .35, .26, .12);
  if (s.id === 'reg-flip') flashLight(2, -.3, 1.6, -1.7, 1.6, .5, .42, .3);
  if (s.id === 'paper-read' || s.id === 'name-face') { const q = PA(0, -.1, .4); flashLight(4, q.x, q.y, q.z, 1.2, .55, .45, .3); }
  if (s.id === 'knock' || s.id === 'name-face' || s.id === 'end-wide') { const hd = headWorld(arun); flashLight(5, hd.x - .4, hd.y + .3, hd.z - .5, 1.6, .25, .2, .14); }
  air.begin();
  if (s.ext) { for (const m of fogX) { const x = EX - 24 + mod(m.x - EX + 24 + m.v * t, 48); air.put(0, x, m.y + .15 * Math.sin(t * .3 + m.r), m.z, m.s, .62, .68, .8, m.a, { rot: m.r + t * .04 }); }
    for (const q of [[EX, 2.62, EZ + 3.7, 1.4], [EX + 3.8, 2.5, EZ + 7.5, 1.2], [EX - 2.9, 1.5, EZ + 2.1, 1.0]]) air.put(1, q[0], q[1], q[2], q[3], 1, .78, .45, .5, { add: 1 }); }
  else if (s.co) {
    for (const m of dustC) { const y = m.y + .05 * Math.sin(t * .3 + m.p), x = m.x + .03 * Math.sin(t * .23 + m.p * 2); const near = Math.max(0, 1 - Math.hypot(x - CX, y - 2.3, m.z - CZ + 1.3) / 1.8) + d * Math.max(0, 1 - Math.hypot(x - XD, y, m.z - D7) / .8); air.put(3, x, y, m.z, m.s, 1, .86, .62, .5 * near); }
    air.put(1, CX, CRH - .5, CZ - 1.3, .3, 1, .85, .55, .35, { add: 1 }); air.put(1, CX, CRH - .5, CZ - 3.9, .22, 1, .82, .5, .25, { add: 1 });
    if (d > 0) { air.put(1, XD - .02, .02, D7, .5 * d, 1, .7, .35, .35 * d, { add: 1 }); air.put(1, XD - .02, .02, D7, 1.2 * d, 1, .6, .3, .1 * d, { add: 1 }); }
  } else {
    for (const m of fogW) { const x = WX0 - .8 + mod(m.x - WX0 + .8 + m.v * t, WX1 - WX0 + 1.6); air.put(0, x, m.y + .1 * Math.sin(t * .4 + m.r), m.z, m.s, .5, .56, .68, m.a, { rot: m.r + t * .05 }); }
    for (const q of dust) { const y = q.y + .05 * Math.sin(t * .3 + q.p), x = q.x + .04 * Math.sin(t * .23 + q.p * 2); const near = Math.max(0, 1 - Math.hypot(x - .22, y - 1.4, q.z + 2.0) / 2.2) + (f > 0 ? f * Math.max(0, 1 - Math.hypot(x - (RX - .3), y - .95, q.z - RZ) / 1.2) : 0); air.put(3, x, y, q.z, q.s, 1, .86, .62, .55 * near); }
    lamp.updateMatrixWorld(true); const lb = lamp.localToWorld(new V3(0, .27, .07)); air.put(1, lb.x, lb.y, lb.z, .38, 1, .82, .5, .32, { add: 1 });
    if (f > 0) { radio.updateMatrixWorld(true); const dp = radio.localToWorld(new V3(.17, .22, .16)); air.put(1, dp.x, dp.y, dp.z, .32 * f, 1, .72, .36, .45 * f, { add: 1 }); air.put(1, dp.x, dp.y, dp.z, .9 * f, 1, .6, .3, .12 * f, { add: 1 }); }
  }
  air.end();
  const ce = document.getElementById('card'); if (ce.style.whiteSpace !== 'pre-line') { ce.style.whiteSpace = 'pre-line'; }
  ce.style.fontSize = t < 2.4 ? '68px' : '76px'; ce.style.top = t < 7 ? '300px' : '1180px';
  if (t < 2.4) titleCard(t, '40 வருஷமா பூட்டின ரூம்...\nஉள்ள இருந்து பாட்டு!', .25, 2.25);
  else if (t < 7.5) titleCard(t, 'மூணு மணி ரேடியோ\nபாகம் 2', 2.55, 6.9);
  else titleCard(t, 'நாளைக்கு 3 மணிக்கு\nஅந்த கதவு திறக்குமா?\nComment பண்ணுங்க', T_OFF + 1.2, END + 6);
}

// ------------------------------------------------------------ shots
const hh = (t) => .006 * wob(t, 1.3, 2.1, 3.7), hv = (t) => .005 * wob(t + 4, 1.1, 1.9, 3.1);
const IN = { look: 'lobby', hide: [hill, corr] }, EXT = { look: 'hill', show: [hill], hide: [lobby, corr], ext: true }, CO = { look: 'corr', show: [corr], hide: [lobby, hill], co: true };
LOOKS.corr = { mood: { sky: [.10, .10, .14], ground: [.07, .06, .05], key: [.10, .11, .18], keyDir: [-.4, .6, .6], fog: [.02, .02, .03], fogRange: [7, 24], fill: [.16, .14, .13] }, sky: LOOKS.night.sky, exposure: 1.38 };
const RF = (dx, dy, dz) => { radio.updateMatrixWorld(true); return radio.localToWorld(new V3(dx, dy, dz)); };
const RG = (dx, dy, dz) => { register.updateMatrixWorld(true); return register.localToWorld(new V3(dx, dy, dz)); };
const PA = (dx, dy, dz) => { paper.updateMatrixWorld(true); return paper.localToWorld(new V3(dx, dy, dz)); };
const T_EXT = SN(0, 1) - .15, T_DESK = Le(0) - .55, T_CR = Lt(6, .45);

SHOT({ id: 'hook', a: 0, b: LN(0).t - .1, ...CO, note: 'Hook: a dark upstairs corridor of the old lodge; at the far end, warm light suddenly flickers on in the gap under the padlocked door of room 7. Text: a room locked for 40 years... a song from inside!',
  expect: { see: ['door7'] },
  cam: (t, u) => aim(XD - lerp(1.35, 1.25, u) + hh(t), .9 + hv(t), D7 - lerp(1.3, 1.15, u), XD, .8, D7 + .05, 58) });
SHOT({ id: 'recap-radio', a: LN(0).t - .1, b: T_EXT, ...IN, look: 'dark', note: 'The old valve radio, dark and silent in the lobby corner, its loose plug lying on the floor: last night it said Arun\'s room number.',
  expect: { see: ['radio'], minPx: { radio: 300 } },
  cam: (t, u) => aim(lerp(1.5, 1.7, u) + hh(t), .95 + hv(t), lerp(1.75, 1.6, u), 2.85, .6, .75, 54) });
SHOT({ id: 'ext', a: T_EXT, b: T_DESK, ...EXT, note: 'The lodge on the hill in fog: the second night.',
  expect: { see: ['sign'] },
  cam: (t, u) => aim(EX + .6 + hh(t), lerp(2.0, 2.1, u) + hv(t), EZ + lerp(16.5, 14.0, u), EX + .2, 3.2, EZ + .5, 46) });
SHOT({ id: 'desk', a: T_DESK, b: TL0('clock'), ...IN, note: 'Arun behind the reception counter, not writing tonight: hands flat on the counter, glancing warily across the lobby at the radio.',
  expect: { see: ['arun', 'register'], face: ['arun'], facePx: 70 },
  cam: (t, u) => aim(lerp(-.25, -.15, u) + hh(t), 1.6 + hv(t), lerp(1.2, .9, u), -.4, 1.5, -2.4, 50) });
SHOT({ id: 'clock', a: TL0('clock'), b: TL0('click'), ...IN, note: 'The pendulum clock: the minute hand steps onto 12. Three o\'clock again; it chimes.',
  expect: { see: ['clock'], minPx: { clock: 700 } },
  cam: (t, u) => aim(1.05 + hh(t) * .5, lerp(2.15, 2.22, u) + hv(t) * .5, Z0 + lerp(1.4, 1.2, u), 1.05, 2.12, Z0, 44) });
SHOT({ id: 'click-radio', a: TL0('click'), b: T_ON + 1.0, ...IN, note: 'Close on the unplugged radio: click, the dial lights up warm amber by itself again.',
  expect: { see: ['radio'], minPx: { radio: 500 } },
  cam: (t, u) => { const c = RF(.12, .2, lerp(.8, .72, u)), l = RF(.12, .2, 0); aim(c.x + hh(t), c.y + hv(t), c.z, l.x, l.y, l.z, 46); } });
SHOT({ id: 'click-arun', a: T_ON + 1.0, b: TL0('request'), ...IN, note: 'Arun at the counter freezes, staring across the lobby at the glowing radio.',
  expect: { see: ['arun'], face: ['arun'], mood: { arun: 'shock' } },
  cam: (t, u) => aim(lerp(.95, .88, u) + hh(t), 1.55 + hv(t), lerp(-.6, -.75, u), -.45, 1.5, -2.5, 40) });
SHOT({ id: 'request-dial', a: TL0('request'), b: TL0('register'), ...IN, note: 'Pushing in on the glowing dial, the needle trembling, as the announcer dedicates a song: "This song... for our listener staying in room number seven."',
  expect: { see: ['radio'] },
  cam: (t, u) => { const c = RF(lerp(-.05, .12, u), .24, lerp(.95, .5, u)), l = RF(.14, .2, 0); aim(c.x + hh(t) * .5, c.y + hv(t) * .5, c.z, l.x, l.y, l.z, 42); } });
SHOT({ id: 'reg-arun', a: TL0('register'), b: Le(4) + .2, ...IN, note: 'Arun at the counter, shocked: "Seven? There is nobody in seven tonight!"',
  expect: { see: ['arun'], face: ['arun'], facePx: 110, mood: { arun: 'shock' } },
  cam: (t, u) => { const h = headWorld(arun); aim(lerp(.05, .0, u) + hh(t), 1.55 + hv(t), lerp(-.85, -1.0, u), h.x, h.y - .12, h.z, 42); } });
SHOT({ id: 'reg-flip', a: Le(4) + .2, b: SN(5, 1) + .9, ...IN, note: 'From above, the old guest ledger on the counter: Arun\'s hand flips two pages back to the room list. Room 7 has a red stamp: LOCKED, 1985.',
  expect: {},
  cam: (t, u) => { const k = smooth(SN(5, 1) - .4, SN(5, 1) + .5, t), c = RG(lerp(.07, .155, k), lerp(.48, .36, k), lerp(.16, .2, k)), l = RG(lerp(.06, .155, k), 0, lerp(-.01, .094, k)); aim(c.x, c.y, c.z, l.x, l.y, l.z, 40); } });
SHOT({ id: 'key7', a: SN(5, 1) + .9, b: Le(5) + .45, ...IN, note: 'The key board behind the counter: on hook 7 an old key with a red tag, grey with dust, a cobweb over it. Nobody has touched it in forty years.',
  expect: { see: ['key7'] },
  cam: (t, u) => { keyboard.updateMatrixWorld(true); const c = keyboard.localToWorld(new V3(lerp(.05, .1, u), -.27, lerp(.44, .36, u))), l = keyboard.localToWorld(new V3(.1, -.29, 0)); aim(c.x, c.y, c.z, l.x, l.y, l.z, 40); } });
SHOT({ id: 'song-arun', a: Le(5) + .45, b: TL0('corridor'), ...IN, note: 'Low in front of the counter: the radio plays an old song; Arun slowly looks up at the ceiling. It seems to be coming from upstairs too.',
  expect: { see: ['arun'], face: ['arun'], mood: { arun: 'fear' } },
  cam: (t, u) => aim(lerp(-.15, -.25, u) + hh(t), 1.2 + hv(t), lerp(-.9, -1.05, u), -.45, 1.7, -2.42, 46) });
SHOT({ id: 'corr-walk', a: TL0('corridor'), b: T_CR, ...CO, note: 'Upstairs: Arun walks slowly down the dim corridor, away from us, towards the door of room 7 at the end, where warm light shows under the door.',
  expect: { see: ['arun', 'door7'], back: ['arun'], ground: ['arun'] },
  cam: (t, u) => { const a = arun.g.position; aim(CX - .55 + hh(t), 1.75 + hv(t), a.z + 1.8, XD - .35, .7, D7, 50); } });
SHOT({ id: 'door-glow', a: T_CR, b: T_AT - 1.25, ...CO, note: 'Low, from the far end of the corridor: the door of room 7 with warm light leaking out of the gap under it; beyond it Arun comes slowly towards the door. The song plays inside.',
  expect: { see: ['door7'] },
  cam: (t, u) => aim(CX - .25 + hh(t) * .5, lerp(.62, .72, u) + hv(t) * .5, CZN + .35, XD - .15, lerp(.6, .85, u), D7 + .35, 48) });
SHOT({ id: 'knock', a: T_AT - 1.25, b: Le(7) + .3, ...CO, note: 'Arun at the door of room 7, side on: he knocks three times, then whispers, "Anyone... in there?"',
  expect: { see: ['arun'], face: ['arun'], mood: { arun: 'fear' } },
  cam: (t, u) => { const h = headWorld(arun); aim(XD - lerp(.12, .16, u) + hh(t), 1.55 + hv(t), D7 - lerp(1.0, .95, u), h.x - .05, h.y - .25, h.z, 48); } });
SHOT({ id: 'paper-slide', a: TL0('paper'), b: T_HOLD, ...CO, note: 'Floor level: an old yellowed paper slides out from under the door and stops at Arun\'s shoes.',
  expect: { see: ['paper'], minPx: { paper: 200 } },
  cam: (t, u) => aim(XD - .55 + hh(t) * .3, .24, D7 - .72, XD - .3, .0, D7 - .06, 40) });
SHOT({ id: 'paper-read', a: T_HOLD, b: Le(8) + .3, ...CO, note: 'Close on the paper in his trembling hands: a 1985 Hill View Lodge register page. Tilting down to the circled last line: 14.11, room 7, name: Arun.',
  expect: { see: ['paper'], minPx: { paper: 6000 } },
  cam: (t, u) => { const k = smooth(T_NAME - .6, T_NAME + .3, t), c = PA(lerp(0, .018, k), lerp(-.14, -.2, k), lerp(.56, .47, k)), l = PA(lerp(0, .018, k), lerp(-.14, -.2, k), 0); aim(c.x, c.y, c.z, l.x, l.y, l.z, 40); } });
SHOT({ id: 'name-face', a: Le(8) + .3, b: TL0('end'), ...CO, note: 'Arun\'s terrified face over the paper: "Arun... that\'s my name!"',
  expect: { see: ['paper'], face: ['arun'], facePx: 180, mood: { arun: 'fear' } },
  cam: (t, u) => { const h = headWorld(arun); aim(h.x + .06 + hh(t), 1.45 + hv(t), h.z - lerp(.85, .8, u), h.x, h.y - .12, h.z, 46); } });
SHOT({ id: 'end-door', a: TL0('end'), b: T_OFF + .4, ...CO, note: 'The door of room 7, the padlock, the light under the door; the announcer\'s voice now comes from behind the door: "Tomorrow night at three... the door of room seven will open." The light under the door dies.',
  expect: { see: ['door7', 'padlock'] },
  cam: (t, u) => aim(XD - lerp(.42, .38, u) + hh(t), 1.0 + hv(t), D7 - lerp(1.25, 1.15, u), XD, .62, D7 - .05, 52) });
SHOT({ id: 'end-wide', a: T_OFF + .4, b: END + 6, ...CO, note: 'The dark corridor: Arun stands frozen before the locked door of room 7 holding the paper, his back to us. The question card.',
  expect: { see: ['arun', 'door7'], back: ['arun'] },
  cam: (t, u) => aim(CX - .4 + hh(t), 1.6 + hv(t), lerp(D7 + 2.3, D7 + 2.1, u), XD - .2, 1.2, D7, 48) });

runStory(stage, pose);
