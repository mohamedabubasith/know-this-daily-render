// The Kallanai cast as lit flat sprites in the 3D world (engine from the skill's bridge template: canvas pool, lit
// cards, contact shadows, blinks). Each frame every character asks for a drawing (a key + a draw call); the pool keeps
// one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, worker, farmer, KARIKALA, WOMAN, OLDMAN, CHILD, ENGINEER, fxSplash, fxRing, fxShadow, fxContact, fxPuff, fxEgret, fxBird, fxBubble, fxFoam, fxFish, fxBurst,
  Outfit, Expr, FrontOpts, SideOpts, SideAnchors, ArmSpec,
} from "./toon";
import {
  FPS, SHOTS, V3, at, smooth, clamp01, hh as hs, groundY, damX, shoreN, PAD, KING, kingRel, LOOKERS, ENGINEER as ENG_AT, FARM, T3, T5, T6, SPOT_KIND, spot, rockAt, landAt, sinkOf, ROCK_R,
  walkZ, WALK_V, upLevel, T2, NOTCH_Z, DAM_Z0, DAM_Z1, stoneAt, COURSE_H, DAM_Y0,
} from "./story";
import { LIGHTS } from "./lights";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";
import { damStones } from "./set";

// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
export const SU_SWING = 2.3 / 1830; // swing canvas: rope of 1830 units = 2.3 m
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);
/** world roots that hold actors (to find the scene's sun when world.ts does not pass it) */
const ROOTS = new Set<THREE.Object3D>();

/** lit flat character: cardShade() material, receives shadows (dims to the bright floor only), casts its silhouette
 *  when world.ts says so (golden). Drawn after the contact blobs (renderOrder 1). */
export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    // rim width is in output pixels: tell the card shader the render height (1920 = 1080 x 1920 frame)
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
    ROOTS.add(parent);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
/** unlit effect card: hard cut-out (ink drawings), soft see-through (dust, mist) or a multiply ground blob */
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      // no mipmaps: at grazing views the mip chain averages the blob with its white surround and it fades out
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    }
    else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- placements ----------------
export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
  /** breathing: vertical scale on top of `scale` */
  sy?: number;
  scale?: number; mirror?: boolean; yaw?: number; geo?: "body" | "swing"; roll?: number; size?: [number, number, number];
};
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
/** sun = world direction TOWARD the sun (optional: when absent the scene's shadow-casting light is used) */
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun?: THREE.Vector3 };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
/** head-shape seed: 7 shapes, so marching soldiers in step still share canvases */
const seedOf = (i: number) => ((i * 5 + 3) % 7) + 1;
/** drawing resolution by distance: [canvas w, h, scale from the 600 x 1000 design]; sized for the 1440 x 2560 final */
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];

// ---------------- light ----------------
const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
const tmp = new THREE.Vector3();
let LNAME: "day" | "golden" = "day";
const sunOf = (root: THREE.Object3D) => {
  let s: THREE.DirectionalLight | null = null;
  root.traverse((o) => { if (!s && o instanceof THREE.DirectionalLight && o.castShadow) s = o; });
  return s as THREE.DirectionalLight | null;
};
/** the sun of the world that is calling: the attached root whose sun target sits on this camera's view axis */
const findSun = (cam: CamInfo, out: THREE.Vector3) => {
  if (cam.sun) return out.copy(cam.sun).normalize();
  let best: THREE.DirectionalLight | null = null, err = Infinity;
  for (const r of ROOTS) {
    if (!r.parent) continue;
    const s = sunOf(r);
    if (!s) continue;
    const d = tmp.copy(s.target.position).sub(cam.pos), e = Math.abs(d.dot(cam.right)) / (d.length() || 1);
    if (e < err) { err = e; best = s; }
  }
  return best ? out.copy(best.position).sub(best.target.position).normalize() : out;
};
/** canvas angle the sun comes FROM on an upright card facing the camera, in 45-degree steps (small texture cache) */
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};

/** front / side view and mirroring for someone at (x, z) walking along (dx, dz); fs = foreshortening of the walk */
const viewOf = (cam: CamInfo, x: number, z: number, dx: number, dz: number) => {
  const tx = cam.pos.x - x, tz = cam.pos.z - z, tl = Math.hypot(tx, tz) || 1;
  const c = (tx * dx + tz * dz) / tl;
  return { side: c < 0.57, mirror: dx * cam.right.x + dz * cam.right.z < 0, fs: Math.round(Math.sqrt(Math.max(0, 1 - c * c)) * 20) / 20 };
};

// ---------------- life: blinks and reaction timing ----------------
/** reference expression and action changes land 0-3 f before the word onset */
const LEAD = 2 / FPS;
/** eyelid 0 open .. 1 shut. Reference: gaps 0.5-2.3 s, 4-frame blink half / shut / shut / half, plus a blink across
 *  every expression swap (the shut frames hide the swap) */
const LID = [0.5, 1, 1, 0.5];
const lidAt = (t: number, i: number, swaps: number[] = []) => {
  const f = Math.round(t * FPS);
  for (const ts of swaps) { const k = f - Math.round((ts - LEAD) * FPS) + 1; if (k >= 0 && k < 4) return LID[k]; }
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13)); // next blink 0.5-2.3 s later
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

type Who = { i: number; o: Outfit; okey: string };
/** one character drawing in the 600 x 1000 design space, sized by distance, lit from the scene's sun */
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, view: { side: boolean; mirror: boolean }, fo: FrontOpts, so: SideOpts, scale = 1): Place & { tierKey: string } => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const mirror = view.side && view.mirror, light = light2D(cam, mirror), seed = seedOf(who.i);
  const f2: FrontOpts = { ...fo, light, seed }, s2: SideOpts = { ...so, light, seed };
  const key = view.side ? `S|${who.okey}|${fkey(s2)}` : `F|${who.okey}|${fkey(f2)}`;
  return {
    key, x, y, z, scale, mirror, tierKey: `${w}`,
    draw: (p) => (view.side ? bodySide(p, who.o, s2) : bodyFront(p, who.o, f2)),
    size: [w, h, k],
  };
};

/** ground shadow under a standing / sitting card (review rounds 2-4), multiply, blue-violet: a TIGHT contact pool right under
 *  the feet (~.5 on screen at the core) so nobody floats, plus by day (cards cast no real shadow) a lighter soft tail
 *  stretched AWAY from the sun, length ~1.6 m / tan(sun elevation), capped. Golden: world.ts casts real card shadows. */
const CONTACT: Record<"day" | "golden", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h; // feet at v = .2 of the card
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c,
      w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc,
    w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};

// ---------------- acting curves (bible/characters.md: never smooth(); fast out, overshoot, hold) ----------------
/** 0 -> 1 from frame n = 0: a 3 f, 7 % anticipation, out in d frames with `os` overshoot, settled s frames later */
export const hit = (n: number, d = 4, os = 0.28, s = 8) =>
  n < -3 ? 0 : n < 0 ? -0.07 * Math.sin((Math.PI * (n + 3)) / 3) : n < d ? (1 + os) * (1 - (1 - n / d) ** 3) : 1 + os * (1 - smooth((n - d) / s));
/** chained hit() keys: [[frame, value], ...]; the first entry is the starting value */
export const keys = (f: number, ks: [number, number][], d = 4, os = 0.28) => {
  let v = ks[0][1];
  for (let i = 1; i < ks.length; i++) v += (ks[i][1] - ks[i - 1][1]) * hit(f - ks[i][0], d, os);
  return v;
};
/** blink across expression swaps given in frames */
const lid = (f: number, i: number, swaps: number[] = []) => lidAt(f / FPS, i, swaps.map((s) => s / FPS + LEAD));
/** nobody is ever frozen: slow weight sway, a new head angle every ~2.5 s, breath */
const idle = (f: number, i: number) => {
  const tip = (k: number) => (hs(i * 7 + k, 3) - 0.5) * 7, n = Math.floor((f + i * 23) / 76), u = ((f + i * 23) % 76) / 76;
  const head = tip(n) + (tip(n + 1) - tip(n)) * smooth((u - 0.78) / 0.22);
  return { tilt: q(0.8 * Math.sin(f * 0.05 + i * 1.7), 8), headTilt: q(head + 1.2 * Math.sin(f * 0.037 + i), 8), sy: 1 + 0.008 * Math.sin(f * 0.105 + i * 2.1) };
};

// ---------------- stage helpers ----------------
export type Pole = { a: V3; b: V3 };
export type Stage = { places: Place[]; fx: FxPlace[]; rocks: (V3 | null)[]; poles: Pole[]; ropes: Pole[] };
const G = (x: number, z: number): V3 => [x, groundY(x, z), z];
let NP: Pen | null = null;
const nullPen = () => (NP ??= new Pen(document.createElement("canvas").getContext("2d")!));
/** world point of a design-space point (600 x 1000, soles at y 975) on a placed card */
const cardPt = (pl: Place, cam: CamInfo, ux: number, uy: number): V3 => {
  const yaw = Math.atan2(cam.pos.x - pl.x, cam.pos.z - pl.z), sc = pl.scale ?? 1, d = (ux - 300) * SU * sc * (pl.mirror ? -1 : 1);
  return [pl.x + Math.cos(yaw) * d, pl.y + (975 - uy) * SU * sc * (pl.sy ?? 1), pl.z - Math.sin(yaw) * d];
};
/** wading: rings round the ankles when the feet are under water */
const wade = (out: Stage, f: number, i: number, p: V3) => {
  if (p[1] > -0.005) return;
  const u = q((((f + i * 17) % 70) / 70), 30);
  out.fx.push({ key: `ring${u}`, cw: 600, ch: 600, draw: (pp) => fxRing(pp, u), x: p[0], y: 0.02, z: p[2], w: 1.3, h: 1.3, flat: true });
};
const frontP = (out: Stage, cam: CamInfo, f: number, i: number, o: Outfit, okey: string, pos: V3, fo: FrontOpts, sc = 1) => {
  const id = idle(f, i);
  const pl: Place = person(cam, { i, o, okey }, pos[0], pos[1], pos[2], { side: false, mirror: false },
    { mode: "stand", blink: lid(f, i), ...fo, tilt: (fo.tilt ?? 0) + id.tilt, headTilt: (fo.headTilt ?? 0) + id.headTilt }, {}, sc);
  pl.sy = id.sy; out.places.push(pl); blob(out, pos[0], Math.max(pos[1], 0), pos[2], sc); wade(out, f, i, pos);
  return pl;
};
const sideP = (out: Stage, cam: CamInfo, f: number, i: number, o: Outfit, okey: string, pos: V3, dir: [number, number], so: SideOpts, sc = 1) => {
  const v = viewOf(cam, pos[0], pos[2], dir[0], dir[1]), s2: SideOpts = { mode: "stand", blink: lid(f, i), ...so };
  if (s2.mode === "stand") s2.headTilt = q((s2.headTilt ?? 0) + 1.6 * Math.sin(f * 0.06 + i * 1.9), 8); // idle: the head is never still
  const pl: Place = person(cam, { i, o, okey }, pos[0], pos[1], pos[2], { side: true, mirror: v.mirror }, {}, s2, sc);
  pl.sy = s2.mode === "stand" ? 1 + 0.008 * Math.sin(f * 0.105 + i * 2.1) : 1;
  out.places.push(pl); blob(out, pos[0], Math.max(pos[1], 0), pos[2], sc); wade(out, f, i, pos);
  const A: SideAnchors = bodySide(nullPen(), o, { ...s2, seed: seedOf(i) });
  return { pl, pt: (k: keyof SideAnchors): V3 => cardPt(pl, cam, A[k][0], A[k][1]) };
};
const WK = [0, 1, 2, 3, 4, 5].map((v) => worker(v)), FM = [0, 1].map((v) => farmer(v));
const wk = (i: number) => WK[i % 6], wkey = (i: number) => `wk${i % 6}`;
const egret = (out: Stage, f: number, i: number, x: number, z: number, s = 0.85, flip = false) => {
  const c = ((f + i * 41) % 120) / 120, k = q(c < 0.25 ? Math.sin((c / 0.25) * Math.PI) : 0, 16), y = Math.max(0, groundY(x, z));
  out.fx.push({ key: `egret${k}`, cw: 300, ch: 400, draw: (p) => fxEgret(p, k), x, y: y + 0.5 * s * 1.33 - 0.04, z, w: (flip ? -1 : 1) * s, h: s * 1.33 });
};
/** a loose flock crossing the sky */
const birds = (out: Stage, f: number, x0: number, y0: number, z0: number, vx: number, vz: number, n = 5, s = 1.3) => {
  for (let i = 0; i < n; i++) {
    const k = q(Math.sin(f * 0.42 + i * 1.9), 8), t = f / FPS;
    out.fx.push({ key: `bird${k}`, cw: 200, ch: 100, draw: (p) => fxBird(p, k), x: x0 + vx * t + (i % 3) * 3.2 - i * 1.1, y: y0 + ((i * 7) % 4) * 0.9 + 0.3 * Math.sin(t * 2 + i), z: z0 + vz * t + i * 2.3, w: s, h: s / 2 });
  }
};
const puff = (out: Stage, u: number, x: number, y: number, z: number, s: number) => {
  if (u < 0 || u >= 1) return;
  const k = q(u, 24);
  out.fx.push({ key: `puff${k}`, cw: 300, ch: 300, draw: (p) => fxPuff(p, k), x, y, z, w: s, h: s, soft: true });
};
const splash = (out: Stage, u: number, x: number, z: number, s: number, y = 0) => {
  if (u < 0 || u >= 1) return;
  const k = q(u, 30);
  out.fx.push({ key: `splash${k}`, cw: 800, ch: 800, draw: (p) => fxSplash(p, k), x, y: y + 0.37 * s, z, w: s, h: s });
};
const ring = (out: Stage, u: number, x: number, z: number, s: number, y = 0.02) => {
  if (u <= 0 || u >= 1) return;
  const k = q(u, 30);
  out.fx.push({ key: `ring${k}`, cw: 600, ch: 600, draw: (p) => fxRing(p, k), x, y, z, w: s, h: s, flat: true });
};

// ---------------- 1 hook: the river before anything is built ----------------
const hook = (cam: CamInfo, f: number, out: Stage) => {
  frontP(out, cam, f, 40, WOMAN, "woman", G(-19.5, shoreN(-19.5) - 1.4), { prop: "pot", expr: "smile", facing: 0.4 });
  for (let k = 0; k < 2; k++) { // two men walking the beach
    const x = -34 + k * 2.6 + (0.95 * f) / FPS, z = shoreN(x) - 2.6 - k * 0.9, ph = q(((f / FPS) * 0.75 + k * 0.37) % 1, 60);
    sideP(out, cam, f, 41 + k, wk(k + 2), wkey(k + 2), G(x, z), [1, 0], { mode: "march", phase: ph, stomp: 0.75, stride: 0.8, expr: "smile" });
  }
  frontP(out, cam, f, 44, CHILD, "child", G(-26.5, shoreN(-26.5) - 3.6), { expr: "grin", wave: q(Math.sin(f * 0.3), 30) }, 0.74);
  egret(out, f, 1, 9, -8.5, 0.9, true); egret(out, f, 2, 5.4, -10.2, 0.8); egret(out, f, 3, -6, -15.5, 0.8);
  birds(out, f, -52, 17, -46, 5.5, 1.2);
};

// ---------------- 2 setting: Karikala points at the middle of the river ----------------
const setting = (cam: CamInfo, f: number, out: Stage) => {
  const tP = T2.point, pk = keys(f, [[0, 0], [tP, 1]], 5, 0.24);
  const expr: Expr = f < tP - 3 ? "stern" : f < T2.calm ? "order" : "stern";
  frontP(out, cam, f, 10, KARIKALA, "king", KING, { expr, facing: q(keys(f, [[0, 0.25], [tP - 5, 1]], 6, 0.1), 40), look: f < tP - 8 ? 0 : 1,
    armR: ["point", q(pk, 60), 9], armL: ["hip", 1], blink: lid(f, 10, [tP - 3, T2.calm]) }, 1.1);
  const OFF: [number, number][] = [[0.9, -0.75], [5.0, -2.75], [2.4, -1.45]];
  OFF.forEach(([dx, dz], i) => {
    const t = tP + 5 + 4 * i, [x, , z] = kingRel(dx, dz, -1);
    const ex: Expr = f < t - 2 ? (i === 1 ? "smile" : "neutral") : f < t + 24 ? "aha" : i === 2 ? "worried" : "puzzled";
    const fo: FrontOpts = { expr: ex, facing: q(keys(f, [[0, 0.5], [t, 1]], 5, 0.15), 40), look: f < t - 3 ? 0 : 1, blink: lid(f, 11 + i, [t - 2, t + 24]) };
    if (i === 0) fo.armL = ["hip", 1];
    if (i === 1) fo.armR = ["head", q(keys(f, [[0, 0], [t + 28, 1]], 5, 0.2), 60)];
    if (i === 2) fo.armR = ["chin", q(keys(f, [[0, 0], [t + 20, 1]], 5, 0.2), 60)];
    frontP(out, cam, f, 11 + i, wk(i), wkey(i), G(x, z), fo);
  });
  egret(out, f, 5, 6, -19, 0.8); birds(out, f, 60, 15, 10, -4, -0.6, 4);
};

// ---------------- 3 action: carry, drop, sink ----------------
/** hang point of a carried rock under the middle of a pole (short ropes) */
const slung = (a: V3, b: V3, ry: number, f: number): V3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.2 - ry + 0.012 * Math.sin(f * 0.5), (a[2] + b[2]) / 2];
const extend = (a: V3, b: V3, e: number): Pole => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]) || 1, k = e / l;
  return { a: [a[0] - d[0] * k, a[1] - d[1] * k, a[2] - d[2] * k], b: [b[0] + d[0] * k, b[1] + d[1] * k, b[2] + d[2] * k] };
};
const sling = (out: Stage, a: V3, b: V3, rock: V3, i: number) => {
  out.poles.push(extend(a, b, 0.32));
  const m: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], dx = (b[0] - a[0]) * 0.13, dz = (b[2] - a[2]) * 0.13, top = rock[1] + ROCK_R[i][1] * 0.55;
  out.ropes.push({ a: [m[0] - dx, m[1], m[2] - dz], b: [rock[0] - dx * 1.6, top, rock[2] - dz * 1.6] }, { a: [m[0] + dx, m[1], m[2] + dz], b: [rock[0] + dx * 1.6, top, rock[2] + dz * 1.6] });
};
const carry = (cam: CamInfo, f: number, out: Stage) => {
  const zc = walkZ(f), rate = WALK_V / (1.6 * 0.8), t = (f - SHOTS[2].a) / FPS, men: V3[] = [];
  for (const [k, dz] of [[0, 1.2], [1, -1.2]] as const) {
    const z = zc + dz, ph = q((t * rate + k * 0.5) % 1, 90);
    const m = sideP(out, cam, f, 20 + k, wk(k), wkey(k), G(damX(z), z), [0, 1], { mode: "march", phase: ph, stomp: 0.8, stride: 0.8, expr: k ? "effort" : "pained", arms: "pole" });
    men.push(m.pt("shoulder"));
  }
  const rock = slung(men[0], men[1], ROCK_R[0][1], f);
  out.rocks[0] = rock; sling(out, men[1], men[0], rock, 0);
  // the next pair, far behind on the same line, and a man with a rock on his head coming down the beach
  const z2 = zc - 9.5, men2: V3[] = [];
  for (const [k, dz] of [[0, 1.2], [1, -1.2]] as const) {
    const z = z2 + dz, ph = q((t * rate + k * 0.5 + 0.3) % 1, 90);
    men2.push(sideP(out, cam, f, 22 + k, wk(k + 2), wkey(k + 2), G(damX(z) + 0.2, z), [0, 1], { mode: "march", phase: ph, stomp: 0.8, stride: 0.8, expr: "effort", arms: "pole" }).pt("shoulder"));
  }
  const rock2 = slung(men2[0], men2[1], ROCK_R[2][1], f + 9);
  out.rocks[2] = rock2; sling(out, men2[1], men2[0], rock2, 2);
  egret(out, f, 7, 16, -14, 0.8, true);
};
const dropLine = (cam: CamInfo, f: number, out: Stage) => {
  const close = f >= T3.closeCut;
  for (let i = 0; i < 3; i++) {
    const [sx, sz] = spot(i), r = T3.release[i], n = f - r, land = landAt(i), s = SPOT_KIND[i] === "pair" ? 1 : 0.72;
    // ---- water and sand answering the rock ----
    splash(out, (f - land) / 20, sx, sz - 0.25, 2.7 * s);
    if (f >= land && f < T3.sunk[i] + 30) for (const k of [0, 0.5]) ring(out, (((f - land) / 44 + k) % 1), sx, sz, 3.4 * s);
    for (let j = 0; j < 4; j++) { const t0 = land + j * 3, u = (f - t0) / 18; puff(out, u, sx + (j % 2 ? 0.95 : -0.95) * s * (1 + 0.4 * u), 0.1 + 0.25 * u, sz - 0.2 + 0.25 * (j >> 1), 0.7 * s); } // sand thrown up by the landing
    if (close) continue;
    const ex = (k: number): Expr => (f < land - 1 ? "effort" : f < land + 26 + 4 * k ? "shock" : k ? "worried" : "puzzled");
    const sw = (k: number) => [land - 1, land + 26 + 4 * k];
    const nod = q(12 * hit(f - land - 3, 5, 0.2), 8);
    if (SPOT_KIND[i] === "pair") {
      const sink = q(Math.max(0, 24 * (hit(f - (r - 10), 5, 0.1) - hit(n, 3, 0.1))), 4), men: V3[] = [];
      for (const [k, dx] of [[0, 1.22], [1, -1.22]] as const) {
        const turned = k === 1 && f >= r + 7; // the front man turns round to look
        const m = sideP(out, cam, f, 20 + i * 2 + k, wk(i + k), wkey(i + k), G(sx + dx, sz), [turned ? 1 : -1, 0],
          { sink, expr: ex(k), arms: "pole", headTilt: nod, blink: lid(f, 20 + i * 2 + k, [...sw(k), r + 7]) });
        men.push(m.pt("shoulder"));
      }
      out.poles.push(extend(men[0], men[1], 0.32));
      if (n < 0) { const rock = slung(men[0], men[1], ROCK_R[i][1], f + i * 9); out.rocks[i] = rock; sling(out, men[0], men[1], rock, i); out.poles.pop(); }
    } else {
      const pose = q(n < 0 ? -0.14 * hit(f - (r - 8), 5, 0.1) : hit(n, 4, 0.12), 60);
      const m = sideP(out, cam, f, 26, wk(4), wkey(4), G(sx - 1.0, sz), [1, 0], { expr: ex(0), arms: "over", pose, headTilt: nod, blink: lid(f, 26, sw(0)) });
      if (n < 0) { const h = m.pt("over"); out.rocks[i] = [h[0], h[1] + ROCK_R[i][1] + 0.04, h[2]]; }
    }
  }
  if (close) { // the men have stepped back and watch the rocks go down
    const t1 = at(3, 0.72);
    const SP: [number, number][] = [[-7.0, -8.5], [-6.2, -7.1], [-5.55, -8.9], [-3.7, -7.5], [-3.1, -9.0]];
    SP.forEach(([x, z], i) => {
      const ex: Expr = f < t1 + 3 * i ? "shock" : i % 2 ? "worried" : "puzzled";
      const fo: FrontOpts = { expr: ex, headTilt: 5, facing: i < 3 ? 0.35 : -0.35, blink: lid(f, 30 + i, [t1 + 3 * i]) };
      if (i === 1) fo.armR = ["head", q(keys(f, [[0, 0], [t1 + 8, 1]], 5, 0.2), 60)];
      if (i === 3) fo.armL = ["chin", q(keys(f, [[0, 0], [t1 + 2, 1]], 5, 0.2), 60)];
      if (i === 4) fo.armL = ["point", q(keys(f, [[0, 0], [T3.closeCut + 14, 1]], 5, 0.2), 60), -32];
      frontP(out, cam, f, 30 + i, wk(i), wkey(i), G(x, z), fo);
    });
  }
};

// ---------------- 4 doubt: the onlookers ----------------
const T4 = { shake: at(4, 0.5, -2), tilt: at(4, 0.08), up: at(4, 0.66) };
const doubt = (cam: CamInfo, f: number, out: Stage) => {
  const O = LOOKERS, n = f - T4.shake;
  // old man: leans on his staff and shakes his head (three swings, dying out)
  const shake = n < 0 ? 0 : Math.sin((n * Math.PI * 2) / 11) * Math.exp(-n / 26) * 0.85;
  frontP(out, cam, f, 50, OLDMAN, "old", G(O[0] + 0.72, O[2] - 0.85), { expr: f < T4.shake - 4 ? "puzzled" : "doubt", armL: ["stick", 1], tilt: -3,
    facing: q(shake || 0.004, 60), headTilt: 3, blink: lid(f, 50, [T4.shake - 4]) });
  // woman with the water pot: head on one side, hand to her cheek
  frontP(out, cam, f, 51, WOMAN, "woman", G(O[0] - 1.05, O[2] - 0.95), { prop: "pot", expr: "puzzled", headTilt: q(10 * hit(f - T4.tilt, 5, 0.25), 8),
    armR: ["chin", q(hit(f - T4.tilt - 6, 5, 0.2), 60)], facing: 0.15 });
  // child in front: stares at the river, then looks up at the old man and scratches his head
  const up = hit(f - T4.up, 5, 0.2);
  frontP(out, cam, f, 52, CHILD, "child", G(O[0] - 0.17, O[2]), { expr: f < T4.up - 2 ? "aha" : "puzzled", facing: q(0.004 + 0.75 * up, 60), headTilt: q(-9 * up, 8), look: f < T4.up - 5 ? 0 : 1,
    armL: ["head", q(hit(f - T4.up - 8, 5, 0.2), 60)], blink: lid(f, 52, [T4.up - 2]) }, 0.76);
};

// ---------------- 5 secret: the cut-away ----------------
const secret = (_cam: CamInfo, f: number, out: Stage) => {
  // the last rock goes in: a crown of water at the surface, sand shaken loose where it sits
  splash(out, (f - (T5.seat - 30)) / 20, -0.22, 0.4, 2.3);
  // first wall stones land on the base
  for (const [k, x] of [[0, -1.55], [1, -0.2], [2, 1.15]] as const) {
    splash(out, (f - (T5.course + k * 3)) / 18, x, -0.9, 1.5);
  }
  // a fish idles through the shallow water over the base
  const u = (f - SHOTS[4].a) / (SHOTS[4].b - SHOTS[4].a), k = q(Math.sin(f * 0.6), 8);
  out.fx.push({ key: `fish${k}`, cw: 200, ch: 100, draw: (p) => fxFish(p, k), x: -3.6 + 5.6 * u, y: -0.48 + 0.05 * Math.sin(f * 0.13), z: 0.5, w: 0.5, h: 0.25 });
  birds(out, f, -30, 9, 60, 4, 0, 4, 1.6);
};

// ---------------- 6 rise: the wall goes up ----------------

const STONES = damStones();
const rise = (cam: CamInfo, f: number, out: Stage) => {
  const wide = f >= T6.wide;
  // dust where stones land (near the lens only: a few dozen at most)
  for (const s of STONES) {
    const L = stoneAt(s.tz, s.k, s.j), n = f - L;
    if (n < 0 || n > 20) continue;
    if (wide ? (s.k !== 0 || s.v !== 0) : false) continue;
    puff(out, n / 20, s.pos.x + (s.j - 0.5), s.pos.y + 0.1 + 0.3 * (n / 20), s.pos.z - 0.2, wide ? 1.6 : 0.8);
    if (s.k === 0) ring(out, n / 20, s.pos.x, s.pos.z, wide ? 4 : 2.2);
  }
  if (!wide) { // two men at the foot of the wall: one calls the stones in, one points
    const A = G(1.0, -24.7), B = G(0.6, -26.4);
    frontP(out, cam, f, 60, wk(0), wkey(0), A, { expr: "grin", facing: -0.5, look: -1, wave: q(Math.sin(f * 0.33), 30), armL: ["hip", 1] });
    frontP(out, cam, f, 61, wk(3), wkey(3), B, { expr: "smile", facing: -0.6, look: -1, armL: ["point", 1, 24] });
  } else { // the builders on the bank: arms go up when the wall reaches the far side
    const done = T6.done;
    const top = DAM_Y0 + 3 * COURSE_H; // they stand on the first stretch of the finished wall
    [[0.45, -27.6], [-0.4, -26.0], [0.4, -24.4], [-0.35, -22.9]].forEach(([dx, z], i) => {
      const t = done + 2 + i * 3, on = f >= t, hop = on ? 0.16 * Math.abs(Math.sin((f - t) * 0.33 + i)) : 0;
      const p: V3 = [damX(z) + dx, top + hop, z];
      frontP(out, cam, f, 62 + i, wk(i), wkey(i), p, { expr: on ? (i % 2 ? "laugh" : "grin") : "smile", facing: -0.45, wave: on ? q(Math.sin(f * 0.5 + i * 1.3), 30) : undefined,
        armL: on ? ["up", q(hit(f - t, 4, 0.25), 60)] : undefined, blink: lid(f, 62 + i, [t]) });
    });
  }
  birds(out, f, -40, 20, 30, 5, -0.5, 5, 1.5);
};

// ---------------- 7 today, 8 payoff ----------------
const falls = (id: number, f: number, out: Stage, warm: boolean) => {
  const up = upLevel(id, f), col = warm ? "#fff0d6" : "#ffffff", under = warm ? "#e7c9a4" : "#cfe6f6";
  NOTCH_Z.forEach((z, i) => {
    const k = q((((f + i * 7) % 24) / 24), 12), s = 1 + 0.5 * (up - 1);
    out.fx.push({ key: `foam${k}${warm ? "w" : ""}`, cw: 400, ch: 200, draw: (p) => fxFoam(p, k, col, under), x: damX(z) + 3.05, y: 0.42 * s, z, w: 3.3 * s, h: 1.65 * s });
    for (const j of [0, 0.5]) ring(out, (((f + i * 11) / 50 + j) % 1), damX(z) + 4.6, z, 5 * s);
  });
};
const today = (cam: CamInfo, f: number, out: Stage) => {
  falls(7, f, out, true);
  const t = at(7, 0.6), turn = hit(f - at(7, 0.8), 6, 0.15);
  // farmer on the bund, hoe on his shoulder, looks round at the water coming down the channel
  frontP(out, cam, f, 70, FM[0], "fm0", [FARM[0], PAD.y + 0.2, FARM[2]], { expr: f < at(7, 0.8) - 2 ? "smile" : "grin", prop: "hoe", armR: ["shoulder", 1], armL: ["hip", 1],
    facing: q(-0.3 - 0.5 * turn, 40), look: -1, blink: lid(f, 70, [at(7, 0.8) - 2]) });
  // a second one walks the next bund
  const x = FARM[0] - 10 + (0.9 * (f - t)) / FPS, ph = q((((f - t) / FPS) * 0.7) % 1 + 1, 60) % 1;
  sideP(out, cam, f, 71, FM[1], "fm1", [x, PAD.y + 0.2, FARM[2] + 9.5], [1, 0], { mode: "march", phase: ph, stomp: 0.75, stride: 0.8, expr: "smile" });
  egret(out, f, 9, FARM[0] - 4.2, FARM[2] + 3.4, 0.8); egret(out, f, 10, FARM[0] + 3.4, FARM[2] + 6.4, 0.75, true); egret(out, f, 11, FARM[0] - 7, FARM[2] - 1.5, 0.8, true);
  birds(out, f, -20, 16, -10, 4.5, -1.5, 6, 1.5);
};
const payoff = (cam: CamInfo, f: number, out: Stage) => {
  falls(8, f, out, false);
  const s8 = SHOTS[7].a, t1 = at(8, 0.3), t2 = at(8, 0.62);
  // looks up at the dam, writes, looks up again: three head keys; the pencil keeps moving while he looks down
  const head = q(keys(f, [[0, -7], [s8 + 14, 11], [t1, -8], [t1 + 26, 11], [t2, -6], [t2 + 30, 10]], 5, 0.2), 8);
  const writing = head > 4 ? 1 : 0, pose = q(0.5 + 0.5 * Math.sin(f * 0.9) * writing, 30);
  const ex: Expr = f < t1 - 2 ? "neutral" : f < t1 + 24 ? "aha" : "smile";
  sideP(out, cam, f, 80, ENGINEER, "eng", ENG_AT, [-1, 0.2], { expr: ex, arms: "write", pose, headTilt: head, blink: lid(f, 80, [t1 - 2, t1 + 24]) }, 1.04);
  egret(out, f, 12, 15.5, -24, 0.8); birds(out, f, -40, 14, 20, 4.5, 0.4, 5, 1.5);
};

/** everything with a face (and every effect card) in shot `id` at frame f */
export const stage = (id: number, f: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], rocks: [null, null, null], poles: [], ropes: [] };
  LNAME = SHOTS[id - 1].light;
  findSun(cam, SUN);
  if (id === 1) hook(cam, f, out);
  if (id === 2) setting(cam, f, out);
  if (id === 3) { if (f < T3.carryEnd) carry(cam, f, out); else dropLine(cam, f, out); }
  if (id === 4) doubt(cam, f, out);
  if (id === 5) secret(cam, f, out);
  if (id === 6) rise(cam, f, out);
  if (id === 7) today(cam, f, out);
  if (id === 8) payoff(cam, f, out);
  return out;
};
export { FPS };
