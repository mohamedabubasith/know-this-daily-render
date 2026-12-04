// Timeline of the Kallanai short. EVERY frame number here is derived from voice/timing.json (per narration line:
// a = first frame, b = last frame), as a fraction inside a line plus a small frame offset. Nothing is hard-coded, so
// when the real narration overwrites timing.json a re-render re-times shots, camera keys and actions by itself.
// Also: the geography of the set (river, banks, dam line) as pure functions shared by set.ts, cast.ts and world.ts,
// and the camera grammar of the skill (glides, creeping holds, cuts on big reframes, 7-frame impact kicks).
import timing from "../../../voice/timing.json";

export const FPS = 30;
type Line = { a: number; b: number };
const LINES = (timing as { lines: Line[] }).lines;
export const TOTAL: number = (timing as { total_frames: number }).total_frames;
/** frame at fraction u (0..1) of narration line n (1-based), plus d frames */
export const at = (n: number, u = 0, d = 0) => Math.round(LINES[n - 1].a + (LINES[n - 1].b - LINES[n - 1].a) * u + d);
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 3;
export const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

// ---------------- geography (metres; water surface y = 0, river flows toward +x, near bank z < 0) ----------------
export const shoreN = (x: number) => -30 + 2.6 * Math.sin(x / 23 + 0.5) + 1.2 * Math.sin(x / 7.3 + 1);
export const shoreF = (x: number) => 31 + 3 * Math.sin(x / 27 + 2) + 1.3 * Math.sin(x / 8.1);
/** centre line of the dam across the river: a long, slightly curved line bulging upstream */
export const damX = (z: number) => -4.5 * (1 - (z / 37) ** 2) + 0.7 * Math.sin(z / 8);
export const DAM_Z0 = -37.5, DAM_Z1 = 38.5;
/** sand bars: [x, z, rx, rz, height above the bed]. The first is the work bar the dam line crosses (just awash). */
const BARS: [number, number, number, number, number][] = [
  [-2, -12, 34, 11, 0.5], [9, -8.5, 11, 3.2, 0.26], [-16, -16.5, 9, 2.4, 0.24], [44, 9, 30, 6, 0.74], [-58, 15, 36, 7, 0.76], [84, -13, 34, 5.5, 0.72], [-100, -7, 30, 6, 0.7],
  [20, 22, 20, 4.5, 0.72], [-30, 5, 16, 4, 0.7], [130, 12, 40, 7, 0.75], [-150, 8, 40, 8, 0.74], [64, -22, 14, 3, 0.68],
];
const BED = -0.55;
export const bedY = (x: number, z: number) => {
  let h = BED;
  for (const [bx, bz, rx, rz, bh] of BARS) {
    const r2 = ((x - bx) / rx) ** 2 + ((z - bz) / rz) ** 2;
    if (r2 < 1) h += bh * (1 - r2 ** 1.6);
  }
  return h + 0.02 * Math.sin(x * 1.7 + z * 0.6) * Math.sin(z * 1.3);
};
/** the paddy plain on the near bank, downstream of the dam (flat) */
export const PAD = { x0: 12, x1: 78, z0: -86, z1: -42, y: 1.25 };
const roll = (x: number, z: number) => 0.22 * Math.sin(x / 9 + 1.3) * Math.sin(z / 7) + 0.14 * Math.sin(x / 4.1 + z / 5.3);
/** terrain height: river bed with bars, beaches, the village bank (2.2 m), the low plain (1.25 m), the far bank */
export const groundY = (x: number, z: number) => {
  const dn = shoreN(x) - z, df = z - shoreF(x), d = Math.max(dn, df), bed = bedY(x, z);
  if (d <= -6) return bed;
  const top = df > dn ? 2.0 : 2.2 + (PAD.y - 2.2) * smooth((x + 16) / 12);
  const flat = df > dn ? 0 : smooth((x + 10) / 14); // the plain is flat, the village bank rolls
  const land = d < 0 ? d * 0.09 : top * smooth(d / 12) + (0.5 * smooth((d - 12) / 30) + roll(x, z) * smooth(d / 14)) * (1 - flat)
    + (df > dn ? 3.5 * smooth((d - 60) / 160) : 0);
  const k = smooth((d + 6) / 6);
  return bed * (1 - k) + land * k;
};

// ---------------- shots (one per narration line; the cut lands 2 f before the line's first word) ----------------
export type Light = "day" | "golden";
export type SetName = "river" | "section";
export type Era = "old" | "now";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: SetName; era: Era };
const cut = (n: number) => (n === 1 ? 0 : at(n, 0, -2));
const DEFS: [Light, SetName, Era][] = [
  ["day", "river", "old"], ["day", "river", "old"], ["day", "river", "old"], ["day", "river", "old"],
  ["day", "section", "old"], ["day", "river", "old"], ["golden", "river", "now"], ["day", "river", "now"],
];
export const SHOTS: ShotDef[] = DEFS.map(([light, set, era], i) => ({ id: i + 1, a: cut(i + 1), b: i < 7 ? cut(i + 2) : TOTAL, light, set, era }));
/** crossfades (frames) at place / time changes: into the cut-away, the time jump to today, back to the 19th century */
export const XFADE: Record<number, number> = { 5: 8, 7: 12, 8: 10 };
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
/** layers to draw at frame f: base shot, plus the next shot fading in during a crossfade */
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- line 3: three rocks go in and sink ----------------
/** drop spots on the dam line, near to far; a pole pair, a single thrower, a pole pair */
export const SPOT_Z = [-17, -10.5, -4];
export const SPOT_KIND: ("pair" | "solo")[] = ["pair", "solo", "pair"];
export const spot = (i: number): [number, number] => [damX(SPOT_Z[i]), SPOT_Z[i]];
/** hero rock half sizes (x, y, z) */
export const ROCK_R: V3[] = [[0.68, 0.42, 0.56], [0.44, 0.33, 0.4], [0.62, 0.4, 0.52]];
export const T3 = {
  carryEnd: at(3, 0.25, -2),             // cut from the carry (3a) to the drop line (3b), before "dropped them in the river"
  release: [at(3, 0.415), at(3, 0.33), at(3, 0.3)], // far pair first, the near pair last (the biggest splash, on "dropped")
  closeCut: at(3, 0.536, -2),            // cut to the close view of the sinking (3c), on "but ..." (after the comma)
  sunk: [at(3, 0.95), at(3, 0.88), at(3, 0.8)],
};
/** height the rock centre hangs at / is held at before the release, and where it rests on the sand */
const HOLD_Y = [0.66, 1.92, 0.64];
export const restY = (i: number) => bedY(...spot(i)) + ROCK_R[i][1] - 0.08;
const FALL = (i: number) => Math.max(5, Math.round(Math.sqrt((2 * (HOLD_Y[i] - restY(i))) / 9.8) * FPS));
/** contact frame of rock i */
export const landAt = (i: number) => T3.release[i] + FALL(i);
/** how far rock i has sunk (m): only its top stays above the sand */
export const SINK = [0.6, 0.46, 0.57];
export const sinkOf = (i: number, f: number) => SINK[i] * smooth((f - landAt(i) - 8) / Math.max(1, T3.sunk[i] - landAt(i) - 8));
/** rock i: "held" (cast.ts puts it at the carriers' rope / hands), else its world position */
export const rockAt = (i: number, f: number): { held: boolean; pos: V3; spin: number } => {
  const [x, z] = spot(i), n = f - T3.release[i], F = FALL(i);
  if (n < 0) return { held: true, pos: [x, HOLD_Y[i], z], spin: 0 };
  if (n < F) {
    const u = n / F, thrown = SPOT_KIND[i] === "solo";
    // the thrower stands 1 m to the side: his rock arcs over to the spot; pole rocks drop straight
    return { held: false, pos: [x - (thrown ? 1.0 * (1 - u) : 0), HOLD_Y[i] + (restY(i) - HOLD_Y[i]) * u * u, z], spin: thrown ? 0.9 * u : 0 };
  }
  // a short settle wobble, then the slow sink
  const w = Math.exp(-(n - F) / 5) * Math.sin((n - F) * 1.1) * 0.035;
  return { held: false, pos: [x, restY(i) - sinkOf(i, f) + Math.abs(w), z], spin: thrown3(i) + w };
};
const thrown3 = (i: number) => (SPOT_KIND[i] === "solo" ? 0.9 : 0);

/** line 2: the arm lands on "in the middle of the Kaveri"; the king's mouth closes at the end of the line */
export const T2 = { point: at(2, 0.57, -2), calm: at(2, 0.97) };

// ---------------- line 5: the cut-away ----------------
export const T5 = {
  dive: at(5, 0.1),        // the lens sinks below the water line (glide centred on "the secret")
  seat: at(5, 0.5),        // the last rock comes down and sits
  course: at(5, 0.78),     // first wall stones land on the base, on "foundation"
};

// ---------------- line 6: the wall rises ----------------
export const COURSES = 3, COURSE_H = 0.6, DAM_Y0 = 0.1;
export const T6 = { wide: at(6, 0.478, -2), done: at(6, 0.9) };
/** frame a wall stone lands: tz = 0..1 along the dam from the near bank, k = course, j = jitter 0..1.
 *  First the near end goes up course on course in the close view, then the front runs across the river. */
const NEAR = 0.2;
export const stoneAt = (tz: number, k: number, j: number) =>
  tz < NEAR ? at(6, 0.05 + 0.3 * (tz / NEAR) + 0.035 * k + 0.012 * j) // out from the bank, each course a beat behind the one below
    : at(6, 0.5 + 0.37 * ((tz - NEAR) / (1 - NEAR)) ** 0.9 + 0.014 * k + 0.008 * j);
/** water level upstream of the dam (m): equal before the dam, held high today, with a flood pulse early in line 7 */
export const upLevel = (id: number, f: number) => {
  if (id < 7) return 0;
  if (id === 8) return 1.0;
  const u = (f - at(7, 0)) / Math.max(1, at(7, 0.34) - at(7, 0));
  return 1.0 + 0.72 * Math.sin(Math.PI * clamp01(u)) ** 1.5;
};
/** sluice notches in the top two courses (era "now"): z centres, half width */
export const NOTCH_Z = [-12, -1, 10, 20, 29], NOTCH_W = 1.25;

// ---------------- places of the cast ----------------
const onBank = (x: number, inland: number): V3 => { const z = shoreN(x) - inland; return [x, groundY(x, z), z]; };
export const KING: V3 = onBank(-19, 3.0);
/** line 2 is staged along this view direction (river on screen right): [forward, right] offsets -> world */
const KD = [0.8, 0.6];
export const kingRel = (fwd: number, rt: number, up = 0): V3 => { const x = KING[0] + fwd * KD[0] - rt * KD[1], z = KING[2] + fwd * KD[1] + rt * KD[0]; return [x, up < 0 ? groundY(x, z) : KING[1] + up, z]; };
export const LOOKERS: V3 = onBank(-13, 5.2);
export const ENGINEER: V3 = onBank(9.5, 7.5);
export const FARM: V3 = [40, PAD.y, -60];

// ---------------- camera ----------------
// Grammar (references/motion-camera.md): every move is a symmetric smootherstep glide of 18-40 f; a reframe bigger than
// about half a frame width or 40 % zoom is a hard cut on its key frame; holds creep in (0.15-0.35 %/f on one subject,
// <= 0.1 %/f on groups, ~0.6 %/f for ~35 f on punch words); impacts are 7-frame kicks that flip sign every frame.
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
/** push-in factor since f0: the subject grows ~rate per frame; `punch` raises it (8 f soft edges) for the first n frames */
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
/** dolly push: camera slides toward the look point by factor k */
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
/** zoom push (camera stays put): tan(fov/2) shrinks by k */
const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** slow travel of the lens (metres per frame since f0) on top of a framing: the look point stays, so the view arcs
 *  round the subject and near and far layers slide against each other (no hold is ever flat) */
const drift = (sh: Shot, f: number, f0: number, v: V3): Shot => { const n = f - f0; return { ...sh, pos: [sh.pos[0] + v[0] * n, sh.pos[1] + v[1] * n, sh.pos[2] + v[2] * n] }; };

// ---- line 3a: the lead pair walks out along the dam line (profile tracking shot) ----
export const WALK_V = 1.25; // m/s
export const walkZ = (f: number) => -24.5 + (WALK_V * (f - SHOTS[2].a)) / FPS;

const [K, O, E] = [KING, LOOKERS, ENGINEER];
const s1 = SHOTS[0].a, s2 = SHOTS[1].a, s3 = SHOTS[2].a, s4 = SHOTS[3].a, s5 = SHOTS[4].a, s6 = SHOTS[5].a, s7 = SHOTS[6].a, s8 = SHOTS[7].a;
const k1 = at(1, 0.352, -2), k2 = at(2, 0.34), k4 = at(4, 0.5), k7a = at(7, 0.345, -2), k7 = at(7, 0.6, -2), k8 = at(8, 0.57);

// 1 hook: wide, low over the shallows toward the village bank; a gentle push in
const S1a = (f: number) => drift(dolly([12.4, 0.62, -4.4], [9, 0.55, -8.5], pushK(f, s1, 0.002), { fov: 40 }), f, s1, [-0.012, 0.002, 0.004]);
const S1 = (f: number) => drift(dolly([21, 2.1, -4.5], [-17, 4.2, -46], pushK(f, k1, 0.0011), { fov: 44 }), f, k1, [0.012, 0.011, 0]);
// 2 setting: the king with his men on the shore (river on screen right), then closer on the pointing arm
const S2a = (f: number) => drift(dolly(kingRel(-8.2, -0.65, 1.55), kingRel(0.6, -0.6, 1.02), pushK(f, s2, 0.001), { fov: 40 }), f, s2, [-0.006, 0, 0.008]);
const S2b = (f: number) => drift(dolly(kingRel(-6.8, -0.12, 1.45), kingRel(0, -0.12, 1.18), pushK(f, k2, 0.001), { fov: 38, roll: -0.03 }), f, k2, [-0.004, 0, 0.005]);
// 3a carry: side-on tracking, the lens rides with the pair
const S3a = (f: number) => { const z = walkZ(f) + 0.25; return { pos: [damX(z) - 9.2, 1.3, z + 0.9] as V3, look: [damX(z), 0.92, z + 0.2] as V3, fov: 40 }; };
// 3b the drop line, seen along the dam line from the bank end: three drop spots stacked in depth
const S3b = (f: number) => drift(dolly([damX(-17) + 1.3, 3.3, -27.6], [damX(-10) - 0.1, 0.5, -10], pushK(f, T3.carryEnd, 0.0012), { fov: 42 }), f, T3.carryEnd, [0.012, -0.004, 0.006]);
// 3c close and low on the near rock going down; the others sink behind it
const S3c = (f: number) => drift(dolly([damX(-17) + 0.9, 0.95, -22.4], [damX(-17) - 0.05, 0.62, -17], pushK(f, T3.closeCut, 0.0018), { fov: 38, roll: 0.03 }), f, T3.closeCut, [-0.011, 0.002, 0.002]);
// 4 doubt: three onlookers on the bank (depth triangle), then a punch push on the head shake
const S4a = (f: number) => drift(dolly(add(O, [0.3, 1.2, 8.3]), add(O, [0, 0.92, -0.5]), pushK(f, s4, 0.001), { fov: 38 }), f, s4, [-0.008, 0, 0]);
const S4b = (f: number) => drift(dolly(add(O, [0, 1.25, 7.9]), add(O, [0, 0.98, -0.5]), pushK(f, k4, 0.001), { fov: 38, roll: 0.03 }), f, k4, [-0.008, 0, 0]);
// 5 secret: the cut-away set (its own origin); from the water line down to the base
export const SEC: V3 = [0, 0, 0];
const S5a = (f: number) => drift(dolly([0.3, 0.4, -16], [-0.2, -1.1, 0], pushK(f, s5, 0.001), { fov: 42 }), f, s5, [0.006, 0, 0]);
const S5b = (f: number) => drift(dolly([0.1, -2.2, -16], [-0.2, -2.75, 0], pushK(f, T5.dive, 0.0012, 0.004, 34), { fov: 42 }), f, T5.dive, [0.006, 0, 0]);
const S5c = (f: number) => drift(dolly([0, -1.5, -13.6], [-0.2, -1.75, 0], pushK(f, T5.course - 16, 0.0015, 0.004, 30), { fov: 42, roll: -0.025 }), f, T5.course - 16, [-0.006, 0, 0]);
// 6 rise: low at the near end while the courses stack, then high and wide while the wall runs to the far bank
const S6a = (f: number) => drift(dolly([damX(-25) + 17, 3.6, -6.5], [damX(-27) + 1.2, 0.9, -27], pushK(f, s6, 0.0012), { fov: 40, roll: 0.02 }), f, s6, [-0.012, 0.004, -0.006]);
const S6b = (f: number) => { const u = glide((f - T6.wide) / Math.max(1, SHOTS[5].b - T6.wide)); return dolly([10 - 2 * u, 12.5 + 4.5 * u, -57 + 4 * u], [-0.6 - 0.8 * u, 0.4, -11 + 2 * u], pushK(f, T6.wide, 0.0005), { fov: 43 }); };
// 7 today: the old dam holding the river, then the channel and the paddy fields
const S7a = (f: number) => drift(dolly([damX(-20) + 8.5, 7.2, -31], [damX(4) - 1.5, 0.3, 8], pushK(f, s7, 0.0011), { fov: 42 }), f, s7, [0.01, -0.006, 0.02]);
const S7c = (f: number) => drift(dolly([damX(-9) + 9.5, 2.5, -15.5], [damX(-9) + 0.6, 0.85, -8.6], pushK(f, k7a, 0.002), { fov: 40, roll: 0.025 }), f, k7a, [-0.012, 0.004, 0.004]);
const S7b = (f: number) => drift(dolly(add(FARM, [5.2, 1.5, -3.9]), add(FARM, [-0.25, 1.0, 0.15]), pushK(f, k7, 0.0014), { fov: 42 }), f, k7, [0.008, 0.003, 0.006]);
// 8 payoff: the engineer sketching (profile, the dam running away on the right), then back and up to the whole dam
const S8a = (f: number) => drift(dolly(add(E, [0.3, 1.42, -4.7]), add(E, [-0.3, 1.2, 0]), pushK(f, s8, 0.002), { fov: 38 }), f, s8, [0.007, 0.001, 0.002]);
const S8b = (f: number) => drift(dolly(add(E, [3.2, 2.7, -7.6]), add(E, [-2.3, 1.15, 3.4]), pushK(f, k8, 0.0012), { fov: 44 }), f, k8, [0.008, 0.012, -0.012]);

// second framings inside the longer holds (glides of 22-40 f; about five moves per ten seconds in all)
const S1a0 = (f: number) => drift(dolly([13.8, 0.42, -3.0], [9.6, 0.36, -8.0], 1, { fov: 40 }), f, s1, [-0.012, 0.002, 0.004]);
const S1c = (f: number) => drift(dolly([17, 3.3, -9], [-17, 4.4, -46], pushK(f, at(1, 0.55), 0.001), { fov: 44 }), f, at(1, 0.55), [0.008, 0.006, 0]);
const S1d = (f: number) => drift(dolly([14.5, 3.0, -13], [-18.5, 4.7, -47], pushK(f, at(1, 0.82), 0.001), { fov: 43 }), f, at(1, 0.82), [0.006, 0.004, 0]);
const S2c = (f: number) => drift(dolly(kingRel(-6.3, -0.1, 1.52), kingRel(0, -0.1, 1.22), pushK(f, T2.point, 0.001), { fov: 38, roll: 0.025 }), f, T2.point, [-0.004, 0, 0.005]);
const S3b2 = (f: number) => drift(dolly([damX(-17) + 1.0, 2.6, -25.4], [damX(-13) - 0.2, 0.55, -13], pushK(f, T3.release[0], 0.0012), { fov: 42, roll: -0.02 }), f, T3.release[0], [0.01, -0.003, 0.005]);
const S3c2 = (f: number) => drift(dolly([damX(-17) - 0.5, 0.78, -21.6], [damX(-17) - 0.05, 0.6, -17], pushK(f, at(3, 0.76), 0.0016), { fov: 38, roll: -0.02 }), f, at(3, 0.76), [-0.008, 0.001, 0.002]);
const S5b2 = (f: number) => drift(dolly([0.1, -1.8, -15], [-0.2, -2.2, 0], pushK(f, T5.seat, 0.0012), { fov: 42 }), f, T5.seat, [0.006, 0, 0]);
const S6a2 = (f: number) => drift(dolly([damX(-25) + 15.2, 4.8, -5.2], [damX(-26) + 1.0, 1.1, -26], pushK(f, at(6, 0.24), 0.0012), { fov: 40, roll: -0.02 }), f, at(6, 0.24), [-0.01, 0.004, -0.004]);
const S7a2 = (f: number) => drift(dolly([damX(-18) + 7.8, 6.3, -28], [damX(4) - 1.5, 0.3, 8], pushK(f, at(7, 0.17), 0.0011), { fov: 42 }), f, at(7, 0.17), [0.008, -0.004, 0.014]);
const S7b2 = (f: number) => drift(dolly(add(FARM, [4.4, 1.45, -4.7]), add(FARM, [-0.7, 0.95, 0.6]), pushK(f, at(7, 0.82), 0.0014), { fov: 42 }), f, at(7, 0.82), [0.006, 0.002, 0.004]);
const S8a2 = (f: number) => drift(dolly(add(E, [0.95, 1.5, -4.3]), add(E, [-0.5, 1.25, 0.3]), pushK(f, at(8, 0.3), 0.0018), { fov: 38, roll: 0.02 }), f, at(8, 0.3), [0.006, 0.001, 0.002]);

const CAMS: Record<number, Key[]> = {
  1: [{ f: s1, s: S1a0 }, { f: at(1, 0.06), dur: 34, s: S1a }, { f: k1, cut: true, s: S1 }, { f: at(1, 0.55) - 18, dur: 36, s: S1c }, { f: at(1, 0.82) - 15, dur: 30, s: S1d }],
  2: [{ f: s2, s: S2a }, { f: k2, dur: 30, s: S2b }, { f: T2.point - 6, dur: 24, s: S2c }],
  3: [{ f: s3, s: S3a }, { f: T3.carryEnd, cut: true, s: S3b }, { f: T3.release[0] - 20, dur: 26, s: S3b2 }, { f: T3.closeCut, cut: true, s: S3c }, { f: at(3, 0.76) - 17, dur: 34, s: S3c2 }],
  4: [{ f: s4, s: S4a }, { f: k4, dur: 22, s: S4b }],
  5: [{ f: s5, s: S5a }, { f: T5.dive - 20, dur: 40, s: S5b }, { f: T5.seat - 16, dur: 24, s: S5b2 }, { f: T5.course - 16, dur: 28, s: S5c }],
  6: [{ f: s6, s: S6a }, { f: at(6, 0.24) - 18, dur: 36, s: S6a2 }, { f: T6.wide, cut: true, s: S6b }],
  7: [{ f: s7, s: S7a }, { f: at(7, 0.17) - 20, dur: 40, s: S7a2 }, { f: k7a, cut: true, s: S7c }, { f: k7, cut: true, s: S7b }, { f: at(7, 0.82) - 15, dur: 30, s: S7b2 }],
  8: [{ f: s8, s: S8a }, { f: at(8, 0.3) - 12, dur: 24, s: S8a2 }, { f: k8 - 20, dur: 40, s: S8b }],
};

// impact kicks: [frame, strength]
const KICKS: [number, number][] = [[landAt(2), 0.7], [landAt(1), 0.8], [landAt(0), 1.5], [T5.seat, 0.8], [T5.course, 1.2]];
export const kickAt = (f: number) => {
  let a = 0;
  for (const [f0, g] of KICKS) { const n = f - f0; if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5; }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(f);
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a; // metres at the look distance for 3 px x a
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};

// ---------------- lens: depth of field ----------------
/** cInf = blur-disc radius in px at 1080x1920 for things at infinity; 0 = all sharp. Entries switch on cuts (no dur)
 *  or ramp with the camera glide they share f/dur with. focus = world point (else the camera look point). */
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: s1, cInf: 13, focus: () => [9, 0.6, -8.5] },                          // hook: low over the shallows, the egret sharp
  { f: k1, cInf: 0 },                                                        // wide: sharp
  { f: s2, cInf: 7, focus: () => add(K, [0, 1.3, 0]) },                      // the king and his men
  { f: k2, dur: 30, cInf: 11, focus: () => add(K, [0, 1.3, 0]) },            // closer on the king
  { f: s3, cInf: 8, focus: (f) => [damX(walkZ(f)), 1.0, walkZ(f)] },          // carry
  { f: T3.carryEnd, cInf: 0 },                                               // drop line: sharp
  { f: T3.closeCut, cInf: 9, focus: () => [damX(-17), 0.3, -17.4] },        // close on the sinking rock
  { f: s4, cInf: 10, focus: () => add(O, [0, 1.0, 0]) },                     // onlookers
  { f: s5, cInf: 0 },                                                        // cut-away: sharp
  { f: s6, cInf: 0 },                                                        // stones stacking: sharp
  { f: T6.wide, cInf: 0 },                                                   // wide
  { f: k7a, cInf: 2, focus: () => [damX(-9) + 1.5, 0.8, -9] },               // the water through a notch
  { f: k7, cInf: 3, focus: () => add(FARM, [0, 1.1, 0]) },                   // the fields: nearly sharp
  { f: s8, cInf: 13, focus: () => add(E, [0, 1.3, 0]) },                     // the engineer
  { f: k8 - 20, dur: 40, cInf: 4, focus: () => add(E, [0, 1.3, 0]) },        // back to the whole dam
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
