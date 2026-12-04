// The Kallanai set, built in code (no downloaded models): the Kaveri with its sand bars, both banks, coconut and
// palmyra palms, a small Tamil village (thatched and tiled low houses, round huts, a stone shrine, haystacks, pots,
// coracles), the paddy plain with its channel (era "now"), the unhewn foundation rocks, the wall stones of the dam,
// and the cut-away block of line 5. Everything static is merged per material (build.ts Batch); what moves (rocks,
// wall stones, water) is posed by world.ts.
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Batch, V, lam, boxGeo, quad, tri, addVeg } from "./build";
import { rng, rep, groundHD, thatchHD, wallTN, graniteHD, palmBark, paddyHD, sandFace, wovenHD, roofHD } from "./paint";
import { NOINK } from "./ink";
import { groundY, shoreN, shoreF, damX, PAD, DAM_Z0, DAM_Z1, COURSES, COURSE_H, DAM_Y0, NOTCH_Z, NOTCH_W, smooth, hh } from "./story";

const M4 = (x: number, y: number, z: number, yaw = 0, sx = 1, sy = sx, sz = sx, tilt = 0) =>
  new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, 0, "YXZ")), V(sx, sy, sz));

// ---------------- terrain ----------------
const axis = (lim: number, fine: number, step: number) => {
  const out = [0]; let x = 0, s = step;
  while (x < lim) { if (x > fine) s *= 1.2; x = Math.min(lim, x + s); out.push(x); }
  return [...out.slice(1).reverse().map((v) => -v), ...out];
};
const C = (h: string) => new THREE.Color(h);
const SAND = C("#f0deae"), WET = C("#c4a878"), EARTH = C("#d2a970"), GRASS = C("#9fbf58"), GRASS2 = C("#7fa846"), BEDC = C("#f3e3b6");
const inVillage = (x: number, z: number) => x > -78 && x < -7 && z < -36 && z > -84;
const groundCol = (x: number, z: number, y: number, out: THREE.Color) => {
  const dn = shoreN(x) - z, df = z - shoreF(x), d = Math.max(dn, df);
  if (d < -1) out.copy(BEDC);
  else {
    const n = 0.5 + 0.5 * Math.sin(x / 5.3 + 1) * Math.sin(z / 4.1) + 0.25 * Math.sin(x / 2.2 + z / 3.1);
    const k = smooth((d - 3) / 7);
    const inland = out.copy(GRASS).lerp(GRASS2, smooth(n * 1.4 - 0.2)).clone();
    if (dn > 0 && inVillage(x, z)) inland.lerp(EARTH, 0.55 + 0.35 * smooth(1.2 - n * 1.5));
    else inland.lerp(EARTH, 0.35 * smooth(0.9 - n * 1.6));
    out.copy(SAND).lerp(inland, k);
  }
  const wet = Math.exp(-(((y - 0.05) / 0.1) ** 2));
  out.lerp(WET, 0.75 * wet);
  return out;
};
const terrain = () => {
  const xs = axis(900, 135, 1.35), zs = axis(700, 96, 1.15), nx = xs.length, nz = zs.length;
  const pos = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), c = new THREE.Color();
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const o = j * nx + i, x = xs[i], z = zs[j], y = groundY(x, z);
    pos.set([x, y, z], o * 3); groundCol(x, z, y, c); col.set([c.r, c.g, c.b], o * 3); uv.set([x / 6, z / 6], o * 2);
  }
  const idx: number[] = [];
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, d = a + nx, e = d + 1; idx.push(a, d, e, a, e, b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, lam("ground", () => ({ map: groundHD(), vertexColors: true })));
  m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false;
  return m;
};

// ---------------- rocks and wall stones ----------------
/** unhewn boulder, radius ~1: a sphere cut by random planes (flat facets with real edges for the ink) + lumps */
export const rockGeo = (seed: number) => {
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 4);
  g.deleteAttribute("uv"); g.deleteAttribute("normal");
  g = mergeVertices(g, 1e-4);
  const r = rng(seed * 31 + 5), p = g.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3();
  const dir = () => new THREE.Vector3(r() * 2 - 1, (r() * 2 - 1) * 0.8, r() * 2 - 1).normalize();
  const cuts = Array.from({ length: 13 }, () => ({ n: dir(), c: 0.58 + 0.26 * r() }));
  const lumps = Array.from({ length: 5 }, () => ({ n: dir(), a: 0.1 + 0.12 * r() }));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let k = 1;
    for (const l of lumps) k += l.a * Math.max(0, v.dot(l.n)) ** 2;
    v.multiplyScalar(k);
    for (const c of cuts) { const d = v.dot(c.n) - c.c; if (d > 0) v.addScaledVector(c.n, -d * 0.97); }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) * 0.45 + p.getY(i) * 0.25; uv[i * 2 + 1] = p.getZ(i) * 0.45 + p.getY(i) * 0.25; }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
};
/** rough dressed-by-nature block, unit size: chamfered corners, wobbly faces */
export const blockGeo = (seed: number) => {
  let g: THREE.BufferGeometry = new THREE.BoxGeometry(1, 1, 1, 5, 3, 5);
  g.deleteAttribute("uv"); g.deleteAttribute("normal");
  g = mergeVertices(g, 1e-4);
  const r = rng(seed * 17 + 3), p = g.attributes.position as THREE.BufferAttribute, R = [0.07, 0.16, 0.07], q = [0, 0, 0], e = new THREE.Vector3(), v = new THREE.Vector3();
  const ph = [r() * 6, r() * 6, r() * 6];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    for (let a = 0; a < 3; a++) { const c = v.getComponent(a), lim = 0.5 - R[a]; q[a] = Math.max(-lim, Math.min(lim, c)); e.setComponent(a, (c - q[a]) / R[a]); }
    const L = e.length();
    if (L > 1e-6) { e.divideScalar(L); v.set(q[0] + e.x * R[0], q[1] + e.y * R[1], q[2] + e.z * R[2]); }
    const w = 0.03 * Math.sin(v.x * 7 + ph[0]) * Math.sin(v.z * 6 + ph[1]) + 0.02 * Math.sin(v.y * 9 + ph[2]);
    v.multiplyScalar(1 + w);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) + p.getY(i) * 0.4 + 0.5; uv[i * 2 + 1] = p.getZ(i) + p.getY(i) * 0.4 + 0.5; }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
};
export const graniteMat = () => lam("granite", () => ({ map: graniteHD() }));
/** grey-brown granite tones (multiplied onto the speckle map); the aged set is darker and a little mossy */
export const STONE_COLS = ["#a89a8a", "#96887a", "#b3a595", "#8c7f73", "#a39080", "#9d958c"];
export const STONE_OLD = ["#8d8676", "#7f7a68", "#96907c", "#77735f", "#8a7f6c", "#838170"];

export type Stone = { pos: THREE.Vector3; quat: THREE.Quaternion; scl: THREE.Vector3; tz: number; k: number; j: number; v: number; notch: boolean; ci: number };
/** every wall stone of the dam: three stepped courses along the curved dam line */
export const damStones = (): Stone[] => {
  const out: Stone[] = [], r = rng(4242), WID = [4.5, 3.6, 2.7], NAC = [3, 3, 2];
  for (let k = 0; k < COURSES; k++) {
    let z = DAM_Z0 + (k % 2) * 0.6;
    while (z < DAM_Z1) {
      const len = 1.15 + 0.75 * r(), zc = z + len / 2, tz = (zc - DAM_Z0) / (DAM_Z1 - DAM_Z0);
      const dx = (damX(zc + 0.5) - damX(zc - 0.5)), yaw = Math.atan2(dx, 1); // tangent of the dam line
      const cuts = [0]; for (let a = 1; a < NAC[k]; a++) cuts.push(a / NAC[k] + (r() - 0.5) * 0.12); cuts.push(1);
      for (let a = 0; a < NAC[k]; a++) {
        const w = (cuts[a + 1] - cuts[a]) * WID[k], off = ((cuts[a] + cuts[a + 1]) / 2 - 0.5) * WID[k];
        const notch = k >= 1 && NOTCH_Z.some((nz) => Math.abs(zc - nz) < NOTCH_W);
        out.push({
          pos: V(damX(zc) + off * Math.cos(yaw), DAM_Y0 + COURSE_H * (k + 0.5) + (r() - 0.5) * 0.04, zc - off * Math.sin(yaw)),
          quat: new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 0.07, yaw + (r() - 0.5) * 0.09, (r() - 0.5) * 0.07, "YXZ")),
          scl: V(w * 0.985, COURSE_H * (0.98 + 0.1 * r()), len * 0.985), tz, k, j: r(), v: Math.floor(r() * 3), notch, ci: Math.floor(r() * 6),
        });
      }
      z += len;
    }
  }
  return out;
};
/** the row of sunk foundation rocks under the dam line: [x, z, radius, variant] (tops just show) */
export const rowRocks = () => {
  const out: [number, number, number, number][] = [], r = rng(99);
  for (let z = DAM_Z0 + 1.5; z < DAM_Z1 - 1; z += 1.25 + r() * 0.3) for (const s of [-1.55, 0, 1.55])
    out.push([damX(z) + s + (r() - 0.5) * 0.5, z + (r() - 0.5) * 0.5, 0.82 + 0.25 * r(), Math.floor(r() * 4)]);
  return out;
};

// ---------------- palms ----------------
/** one palm leaf in its own frame: base at the origin, growing along +x and drooping; zig = saw-tooth leaflet edge,
 *  fold = how far the two halves hang below the midrib (0.3 gives an inked midrib, 0.12 none) */
const frondGeo = (L: number, W: number, a0: number, droop: number, zig: boolean, fold: number) => {
  const N = zig ? 14 : 8, P: number[] = [];
  const st: { s: THREE.Vector3; l: THREE.Vector3; r: THREE.Vector3 }[] = [];
  let x = 0, y = 0;
  for (let i = 0; i <= N; i++) {
    const t = i / N, a = a0 - droop * t * (0.4 + 0.6 * t);
    if (i) { x += (L / N) * Math.cos(a); y += (L / N) * Math.sin(a); }
    let w = W * (0.18 + 0.82 * Math.sin(Math.PI * Math.min(1, t * 1.35 + 0.05)) ** 0.7) * (1 - t ** 4);
    if (zig && i % 2) w *= 0.5;
    const dn = V(Math.sin(a), -Math.cos(a), 0).multiplyScalar(w * fold);
    st.push({ s: V(x, y, 0), l: V(x, y, -w / 2).add(dn), r: V(x, y, w / 2).add(dn) });
  }
  const push = (...vs: THREE.Vector3[]) => { for (const v of vs) P.push(v.x, v.y, v.z); };
  for (let i = 0; i < N; i++) {
    const a = st[i], b = st[i + 1];
    push(a.l, a.s, b.s, a.l, b.s, b.l); // left half
    push(a.s, a.r, b.r, a.s, b.r, b.s); // right half
  }
  // smooth within each half, a crease along the midrib: weld per half
  const half = (k: number) => {
    let g: THREE.BufferGeometry = new THREE.BufferGeometry();
    const sel: number[] = [];
    for (let i = 0; i < N; i++) for (let v = 0; v < 6; v++) { const o = (i * 12 + k * 6 + v) * 3; sel.push(P[o], P[o + 1], P[o + 2]); }
    g.setAttribute("position", new THREE.Float32BufferAttribute(sel, 3));
    g = mergeVertices(g, 1e-4); g.computeVertexNormals();
    return g.toNonIndexed();
  };
  const A = half(0), B = half(1), g = new THREE.BufferGeometry();
  const cat = (n: string) => new THREE.Float32BufferAttribute([...(A.attributes[n].array as Float32Array), ...(B.attributes[n].array as Float32Array)], 3);
  g.setAttribute("position", cat("position")); g.setAttribute("normal", cat("normal"));
  return g;
};
/** palmyra fan leaf: a short stalk along +x and a pleated fan with a saw-tooth rim */
const fanGeo = (R: number) => {
  const P: number[] = [], n = 16, c = V(0.75, 0, 0), rim: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    const a = -2.0 + (4.0 * i) / n, rr = R * (i % 2 ? 0.74 : 1);
    rim.push(V(c.x + rr * Math.cos(a), (i % 2 ? -0.07 : 0.07) * R + 0.18 * R * Math.cos(a), rr * Math.sin(a)));
  }
  for (let i = 0; i < n; i++) P.push(c.x, c.y, c.z, rim[i].x, rim[i].y, rim[i].z, rim[i + 1].x, rim[i + 1].y, rim[i + 1].z);
  P.push(0, -0.03, -0.05, 0.8, 0, -0.05, 0.8, 0, 0.05, 0, -0.03, -0.05, 0.8, 0, 0.05, 0, -0.03, 0.05); // stalk
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
  return g;
};
const trunkGeo = (pts: THREE.Vector3[], r0: number, r1: number, sides = 8) => {
  const n = pts.length, P: number[] = [], Nn: number[] = [], U: number[] = [], idx: number[] = [], T = new THREE.Vector3(), S = new THREE.Vector3(), B = new THREE.Vector3();
  let len = 0;
  for (let i = 0; i < n; i++) {
    T.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
    S.crossVectors(T, V(0, 0, 1)).normalize(); B.crossVectors(S, T).normalize();
    if (i) len += pts[i].distanceTo(pts[i - 1]);
    const t = i / (n - 1), rad = (r0 + (r1 - r0) * t) * (1 + 0.5 * Math.exp(-t * 14)); // swollen foot
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * Math.PI * 2, cx = Math.cos(a), sx = Math.sin(a);
      const nx = S.x * cx + B.x * sx, ny = S.y * cx + B.y * sx, nz = S.z * cx + B.z * sx;
      P.push(pts[i].x + nx * rad, pts[i].y + ny * rad, pts[i].z + nz * rad); Nn.push(nx, ny, nz); U.push(k / sides, len / 2);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < sides; k++) { const a = i * (sides + 1) + k, b = a + 1, c = a + sides + 1, d = c + 1; idx.push(a, b, d, a, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(Nn, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(idx);
  return g;
};
const LEAVES = ["#5fa83e", "#4f9838", "#6db546", "#58a040"], PALMYRA = ["#4f8f4c", "#467f48", "#5a9a52"];
const leafM = (c: string) => lam("leaf" + c, () => ({ color: c, side: THREE.DoubleSide }));
const geoCache = new Map<string, THREE.BufferGeometry>();
const cached = (k: string, mk: () => THREE.BufferGeometry) => { let g = geoCache.get(k); if (!g) { g = mk(); geoCache.set(k, g); } return g; };
/** coconut palm: curved ringed trunk, a crown of drooping feather leaves, a few nuts */
export const coconut = (b: Batch, x: number, z: number, h: number, seed: number, near = true, y = groundY(x, z)) => {
  const r = rng(seed * 13 + 1), lean = 0.1 + 0.2 * r(), la = r() * 6.28, bend = (0.6 + 0.9 * r()) * (h / 10);
  const top = V(x + Math.cos(la) * h * lean, y + h, z + Math.sin(la) * h * lean), pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 9; i++) {
    const t = i / 9, s = Math.sin(Math.PI * t) * bend;
    pts.push(V(x + (top.x - x) * t * t - Math.cos(la) * s * 0.5, y - 0.2 + (h + 0.2) * t, z + (top.z - z) * t * t - Math.sin(la) * s * 0.5));
  }
  b.add(trunkGeo(pts, 0.3 + h * 0.006, 0.2), lam("barkCoco", () => ({ map: palmBark("barkCoco", "#c4b294", "#8a7860") })));
  const tp = pts[9], tag = near ? "n" : "f", fold = near ? 0.3 : 0.12;
  const G = [cached("frU" + tag, () => frondGeo(3.6, 1.15, 1.0, 1.5, false, fold)), cached("frM" + tag, () => frondGeo(4.0, 1.25, 0.45, 1.7, false, fold)), cached("frD" + tag, () => frondGeo(3.8, 1.15, -0.1, 1.5, false, fold))];
  const n = 12, y0 = r() * 6.28, mat = leafM(LEAVES[Math.floor(r() * 4)]), sc = h / 10;
  for (let i = 0; i < n; i++) {
    const kind = i % 3, yaw = y0 + (i / n) * 6.28 + (r() - 0.5) * 0.4, s = (0.85 + 0.3 * r()) * (0.75 + 0.25 * sc);
    b.add(G[kind], mat, M4(tp.x, tp.y - 0.05, tp.z, yaw, s, s, s, (r() - 0.5) * 0.3));
  }
  const nut = cached("nut", () => new THREE.SphereGeometry(0.19, 8, 6));
  for (let i = 0; i < 4; i++) { const a = r() * 6.28; b.add(nut, lam("nut", () => ({ color: "#7d8a34" })), M4(tp.x + Math.cos(a) * 0.28, tp.y - 0.32 - 0.1 * r(), tp.z + Math.sin(a) * 0.28)); }
};
/** palmyra palm: a straight dark trunk and a round head of stiff fan leaves over a skirt of dry ones */
export const palmyra = (b: Batch, x: number, z: number, h: number, seed: number, y = groundY(x, z)) => {
  const r = rng(seed * 7 + 3), pts = [0, 0.33, 0.66, 1].map((t) => V(x + 0.15 * Math.sin(t * 3 + seed), y - 0.2 + (h + 0.2) * t, z));
  b.add(trunkGeo(pts, 0.38, 0.3), lam("barkPalmyra", () => ({ map: palmBark("barkPalmyra", "#85705a", "#54453a") })));
  const fan = cached("fan", () => fanGeo(1.25)), tp = pts[3], mat = leafM(PALMYRA[Math.floor(r() * 3)]), dry = leafM("#b99a58");
  const q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 20; i++) {
    const yaw = i * 2.4 + r() * 0.5, el = i < 5 ? -0.9 - 0.3 * r() : -0.2 + 1.5 * ((i - 5) / 15) + (r() - 0.5) * 0.25, s = i < 5 ? 0.8 : 0.9 + 0.3 * r();
    e.set(r() * 0.5 - 0.25, yaw, el, "YXZ"); q.setFromEuler(e);
    b.add(fan, i < 5 ? dry : mat, new THREE.Matrix4().compose(V(tp.x, tp.y + (i < 5 ? -0.35 : 0.1), tp.z), q, V(s, s, s)));
  }
};
const banana = (b: Batch, x: number, z: number, seed: number) => {
  const r = rng(seed + 11), y = groundY(x, z), leaf = cached("banana", () => frondGeo(2.3, 0.8, 1.15, 1.9, false, 0.1));
  b.add(cached("bstem", () => new THREE.CylinderGeometry(0.1, 0.16, 1.5, 7).translate(0, 0.75, 0)), lam("bstem", () => ({ color: "#9fb85c" })), M4(x, y - 0.1, z));
  for (let i = 0; i < 6; i++) { const s = 0.8 + 0.35 * r(); b.add(leaf, leafM(i % 2 ? "#86c84e" : "#74b844"), M4(x, y + 1.25 + 0.1 * r(), z, i * 1.05 + r() * 0.4, s)); }
};

// ---------------- houses and props ----------------
const WALLS = ["#f1e7d0", "#ead9b8", "#f4ecd9", "#e3cfa6"], DADO = "#a6452e";
const thatchM = (i: number) => lam("thatch" + i, () => ({ map: thatchHD("thatchHD" + i, ["#cfa85c", "#c29a50", "#d6b46a"][i]), side: THREE.DoubleSide }));
/** low rectangular house: mud plinth with a sitting ledge, lime-washed walls with a red-ochre dado, and either a deep
 *  hipped thatch or a low tiled roof over a veranda on wooden posts. Local +z is the front. */
const house = (b: Batch, x: number, z: number, yaw: number, w: number, d: number, tile: boolean, seed: number) => {
  const r = rng(seed * 5 + 2), y0 = Math.min(groundY(x, z), groundY(x + 2, z + 2), groundY(x - 2, z - 2)) - 0.25, m = M4(x, y0, z, yaw);
  const hw = w / 2, hd = d / 2, P = 0.6, H = 1.95 + 0.25 * r(), wall = WALLS[Math.floor(r() * 4)];
  const mud = lam("mudPlinth", () => ({ map: groundHD(), color: "#c2905e" }));
  b.add(boxGeo(V(-hw - 0.45, 0, -hd - 0.3), V(hw + 0.45, P, hd + (tile ? 1.9 : 1.0)), 4), mud, m);
  const face = (key: string, a: THREE.Vector3, bb: THREE.Vector3, wm: number, door = false, win = false) =>
    b.add(quad(a, bb, bb.clone().setY(P + H), a.clone().setY(P + H)), lam(key, () => ({ map: wallTN(key, wm, H, { wall, dado: DADO, door, win }) })), m);
  const k = `w${wall}${w.toFixed(1)}`, k2 = `w${wall}${d.toFixed(1)}`;
  face(k + "F", V(-hw, P, hd), V(hw, P, hd), w, true, w > 4.4); face(k + "B", V(hw, P, -hd), V(-hw, P, -hd), w);
  face(k2 + "L", V(-hw, P, -hd), V(-hw, P, hd), d, false, true); face(k2 + "R", V(hw, P, hd), V(hw, P, -hd), d);
  const e = P + H - 0.12, j = () => (r() - 0.5) * 0.16;
  if (!tile) {
    const o = 0.8, rh = 1.55 + 0.5 * r(), rl = Math.max(0.5, w - d * 0.85) / 2, tm = thatchM(Math.floor(r() * 3));
    const A = V(-hw - o, e + j(), -hd - o), B = V(hw + o, e + j(), -hd - o), Cc = V(hw + o, e + j(), hd + o), D = V(-hw - o, e + j(), hd + o);
    const R1 = V(-rl, e + rh + j(), j()), R2 = V(rl, e + rh + j() - 0.08, j());
    const sl = Math.hypot(hd + o, rh) / 3, ew = (w + 2 * o) / 3;
    b.add(quad(D, Cc, R2, R1, ew, sl), tm, m); b.add(quad(B, A, R1, R2, ew, sl), tm, m);
    b.add(quad(A, D, R1, R1, (d + 2 * o) / 3, sl), tm, m); b.add(quad(Cc, B, R2, R2, (d + 2 * o) / 3, sl), tm, m);
    const dk = lam("thatchEdge", () => ({ color: "#9a7436", side: THREE.DoubleSide })), dn = (p: THREE.Vector3) => p.clone().add(V(0, -0.24, 0));
    for (const [p, q2] of [[D, Cc], [Cc, B], [B, A], [A, D]] as const) b.add(quad(dn(p), dn(q2), q2, p), dk, m); // thick eave edge
    b.add(quad(dn(A), dn(B), dn(Cc), dn(D)), lam("underEave", () => ({ color: "#6b5236", side: THREE.DoubleSide })), m);
  } else {
    const o = 0.55, of = 2.0, rh = 1.25, tm = lam("roofTN", () => ({ map: roofHD("#b9603c"), side: THREE.DoubleSide }));
    const yb = e - (o * rh) / hd, yf = e - (of * rh) / hd; // eaves continue the slope past the walls
    const A = V(-hw - o, yb, -hd - o), B = V(hw + o, yb, -hd - o), Cc = V(hw + o, yf, hd + of), D = V(-hw - o, yf, hd + of);
    const R1 = V(-hw - o, e + rh, 0), R2 = V(hw + o, e + rh, 0);
    b.add(quad(D, Cc, R2, R1, (w + 2 * o) / 4, Math.hypot(hd + of, rh) / 4), tm, m); b.add(quad(B, A, R1, R2, (w + 2 * o) / 4, Math.hypot(hd + o, rh) / 4), tm, m);
    const gm = lam("gable" + wall, () => ({ color: wall }));
    b.add(tri(V(-hw, P + H, -hd), V(-hw, P + H, hd), V(-hw, e + rh - 0.1, 0)), gm, m); b.add(tri(V(hw, P + H, hd), V(hw, P + H, -hd), V(hw, e + rh - 0.1, 0)), gm, m);
    const post = lam("post", () => ({ color: "#7a5230" }));
    for (const px of [-hw + 0.1, 0, hw - 0.1]) b.add(boxGeo(V(px - 0.09, P, hd + 1.55), V(px + 0.09, yf + 0.25, hd + 1.73)), post, m);
    b.add(boxGeo(V(-hw - 0.2, yf + 0.16, hd + 1.52), V(hw + 0.2, yf + 0.3, hd + 1.76)), post, m);
  }
};
/** round mud hut under a conical thatch */
const roundHut = (b: Batch, x: number, z: number, rad: number, seed: number) => {
  const y0 = groundY(x, z) - 0.2, r = rng(seed + 31);
  const wallG = new THREE.CylinderGeometry(rad, rad * 1.04, 2.1, 18, 1, true).translate(0, 1.05, 0);
  b.add(wallG, lam("mudWall", () => ({ map: rep(groundHD(), 3, 1), color: "#cf9c66" })), M4(x, y0, z, r() * 6));
  b.add(new THREE.ConeGeometry(rad + 0.85, 2.5 + 0.4 * r(), 20, 1, true).translate(0, 1.25, 0), thatchM(Math.floor(r() * 3)), M4(x + 0.05, y0 + 1.85, z, r() * 6, 1, 1, 1, (r() - 0.5) * 0.06));
  const a = r() * 6.28; // dark doorway
  b.add(quad(V(-0.38, 0, 0), V(0.38, 0, 0), V(0.38, 1.5, 0), V(-0.38, 1.5, 0)), lam("doorway", () => ({ color: "#3a2618" })), M4(x + Math.sin(a) * (rad + 0.03), y0 + 0.1, z + Math.cos(a) * (rad + 0.03), a));
};
const potGeo = () => cached("pot", () => new THREE.LatheGeometry([[0.001, 0], [0.16, 0.01], [0.3, 0.14], [0.34, 0.3], [0.28, 0.46], [0.15, 0.55], [0.14, 0.6], [0.19, 0.64]].map(([a, c]) => new THREE.Vector2(a, c)), 14));
export const potMat = (i = 0) => lam("pot" + i, () => ({ color: ["#b8603a", "#c8703f", "#a3522f", "#caa13c"][i], side: THREE.DoubleSide }));
const pots = (b: Batch, x: number, z: number, n: number, seed: number) => {
  const r = rng(seed + 3);
  for (let i = 0; i < n; i++) { const px = x + (r() - 0.5) * 1.3, pz = z + (r() - 0.5) * 1.3, s = 0.8 + 0.5 * r(); b.add(potGeo(), potMat(i % 3), M4(px, groundY(px, pz) - 0.02, pz, r() * 6, s)); }
};
const haystack = (b: Batch, x: number, z: number, s: number) => {
  const y = groundY(x, z) - 0.1;
  b.add(new THREE.SphereGeometry(1, 16, 10, 0, 6.2832, 0, 1.75).scale(1.5 * s, 2.3 * s, 1.5 * s).translate(0, 0.5 * s, 0), thatchM(2), M4(x, y, z));
  b.add(boxGeo(V(-0.05, 0, -0.05), V(0.05, 3.3 * s, 0.05)), lam("post", () => ({ color: "#7a5230" })), M4(x, y, z));
};
/** parisal: the round basket boat of the Kaveri, lying on the sand, with its paddle */
const coracle = (b: Batch, x: number, z: number, yaw: number, tilt: number) => {
  const y = Math.max(groundY(x, z), 0) + 0.28;
  b.add(new THREE.SphereGeometry(1, 20, 8, 0, 6.2832, Math.PI / 2, Math.PI / 2).scale(1.05, 0.5, 1.05), lam("woven", () => ({ map: rep(wovenHD(), 5, 2), side: THREE.DoubleSide })), M4(x, y + 0.2, z, yaw, 1, 1, 1, tilt));
  b.add(new THREE.TorusGeometry(1.05, 0.05, 6, 24).rotateX(Math.PI / 2), lam("post", () => ({ color: "#7a5230" })), M4(x, y + 0.2, z, yaw, 1, 1, 1, tilt));
  b.add(boxGeo(V(-0.04, 0, -0.9), V(0.04, 0.05, 0.9)), lam("post", () => ({ color: "#7a5230" })), M4(x + 1.4, y - 0.2, z + 0.3, yaw + 0.7));
};
/** small stone shrine with a stepped tower (Chola country), seen as a far landmark */
const shrine = (b: Batch, x: number, z: number, s: number) => {
  const y = groundY(x, z) - 0.2, g = lam("shrine", () => ({ map: rep(graniteHD(), 2, 2), color: "#c9bba4" })), m = M4(x, y, z, 0.3, s);
  b.add(boxGeo(V(-2.3, 0, -2.3), V(2.3, 0.5, 2.3), 1.5), g, m); b.add(boxGeo(V(-1.9, 0.5, -1.9), V(1.9, 2.9, 1.9), 1.5), g, m);
  b.add(boxGeo(V(-2.15, 2.9, -2.15), V(2.15, 3.2, 2.15), 1.5), g, m);
  for (let i = 0; i < 3; i++) { const a = 1.7 - i * 0.42, y1 = 3.2 + i * 0.95; b.add(boxGeo(V(-a, y1, -a), V(a, y1 + 0.7, a), 1.5), g, m); b.add(boxGeo(V(-a - 0.16, y1 + 0.7, -a - 0.16), V(a + 0.16, y1 + 0.95, a + 0.16), 1.5), g, m); }
  b.add(new THREE.SphereGeometry(0.85, 12, 8).scale(1, 0.85, 1), g, new THREE.Matrix4().multiplyMatrices(m, M4(0, 6.6, 0)));
  b.add(new THREE.ConeGeometry(0.16, 0.7, 8), lam("finial", () => ({ color: "#d9b44a" })), new THREE.Matrix4().multiplyMatrices(m, M4(0, 7.6, 0)));
};

// ---------------- the river set ----------------
export type RiverSet = { root: THREE.Group; old: THREE.Group; now: THREE.Group; far: THREE.Group };
export const buildRiver = (): RiverSet => {
  const root = new THREE.Group(), old = new THREE.Group(), now = new THREE.Group(), far = new THREE.Group();
  root.add(terrain(), old, now, far);
  const b = new Batch(), r = rng(2024);
  // --- village on the near bank, upstream of the dam line: houses face the river (+z) more or less ---
  const HOUSES: [number, number, number, number, number, boolean][] = [
    [-17, -43.5, 0.25, 5.2, 3.6, false], [-27, -42, -0.15, 4.4, 3.4, true], [-37.5, -44.5, 0.1, 5.6, 3.8, false], [-49, -43, -0.3, 4.2, 3.2, false],
    [-22, -53, 0.5, 4.8, 3.4, false], [-33, -55.5, -0.1, 5.4, 3.6, true], [-45, -55, 0.2, 4.4, 3.4, false], [-58, -49, 0.35, 5.0, 3.6, false],
    [-13, -57, -0.4, 4.2, 3.2, false], [-64, -60, 0, 5.2, 3.6, true], [-27, -66, 0.2, 4.6, 3.4, false], [-48, -68, -0.2, 5.0, 3.5, false],
  ];
  const VZ = -4.5; // the whole village sits this much further back from the shore (room for the lens on the beach)
  for (const h of HOUSES) h[1] += VZ;
  HOUSES.forEach(([x, z, yaw, w, d, tile], i) => house(b, x, z, yaw, w, d, tile, i + 1));
  for (const [x, z, rad] of [[-11.5, -46.5, 1.7], [-42, -49.5, 1.9], [-54, -57, 1.6], [-19, -61.5, 1.8]]) roundHut(b, x, z + VZ, rad, x);
  shrine(b, -70, -45, 1.0);
  for (const [x, z, s] of [[-31, -48.5, 0.9], [-52, -51, 1.1], [-15.5, -51, 0.8], [-39, -61, 1.0]]) haystack(b, x, z + VZ, s);
  for (const [x, z, n] of [[-19.5, -40.3, 4], [-29, -39.4, 3], [-40.5, -41.5, 4], [-12.5, -43.6, 3], [-24.5, -49.5, 3], [-46.5, -40.6, 3]]) pots(b, x, z + VZ, n, x * 3);
  coracle(b, -33, shoreN(-33) - 2.2, 0.4, 0.12); coracle(b, -44, shoreN(-44) - 2.6, 1.9, -0.1); coracle(b, -57, shoreN(-57) - 2.4, 0.2, 0.1);
  // --- palms and trees, near bank (inked, leaflet detail) ---
  const clear = (x: number, z: number) => HOUSES.every(([hx, hz]) => Math.hypot(x - hx, z - hz) > 4.3);
  let n = 0;
  for (let i = 0; i < 400 && n < 58; i++) {
    const x = -112 + 124 * r(), z = shoreN(x) - 5.5 - 60 * r() ** 1.4;
    if (!clear(x, z) || (x > -31 && z > -43.5) || Math.hypot(x - 9, z + 55) < 17) continue; // keep the beach stage (king, onlookers, the dam landing) and its lenses open, and the air round the high lens of line 6
    n++;
    if (n % 4 === 0) palmyra(b, x, z, 9 + 5 * r(), i); else coconut(b, x, z, 8.5 + 5 * r(), i);
  }
  for (const [x, dz, h] of [[-33.5, 4.6, 10.5], [-7.5, 8.4, 11.5], [-46, 4.8, 9.5], [-58, 5.2, 12], [-38.5, 5.6, 10]]) coconut(b, x, shoreN(x) - dz, h, x * 7 + 3); // leaning over the beach
  for (let i = 0; i < 16; i++) { const x = -70 + 60 * r(), z = -40 - 34 * r(); if (clear(x, z)) banana(b, x, z, i); }
  for (let i = 0; i < 22; i++) { const x = -120 + 115 * r(), z = -62 - 55 * r(); if (clear(x, z)) addVeg(b, i % 3 ? "round" : "fat", x, groundY(x, z), z, 7 + 5 * r(), i * 17, 1); }
  for (let i = 0; i < 26; i++) { const x = -90 + 80 * r(), z = shoreN(x) - 7 - 40 * r(); if (clear(x, z)) addVeg(b, "bush", x, groundY(x, z), z, 0.7 + 0.8 * r(), i * 5, 1); }
  // upstream and downstream near bank, away from the village
  for (let i = 0; i < 60; i++) {
    const x = (i % 2 ? -125 - 260 * r() : 84 + 300 * r()), z = shoreN(x) - 6 - 70 * r();
    if (i % 5 === 0) palmyra(b, x, z, 9 + 5 * r(), i + 500); else if (i % 5 === 1) addVeg(b, "round", x, groundY(x, z), z, 8 + 5 * r(), i * 3, 2); else coconut(b, x, z, 9 + 5 * r(), i + 500, false);
  }
  b.build(root);
  // --- the far bank and the distance: no world ink, haze does the work (the hazy third layer) ---
  const fb = new Batch();
  for (let i = 0; i < 150; i++) {
    const x = -330 + 660 * r(), z = shoreF(x) + 5 + 85 * r() ** 1.6;
    if (i % 4 === 0) palmyra(fb, x, z, 10 + 5 * r(), i + 900); else if (i % 7 === 3) addVeg(fb, "round", x, groundY(x, z), z, 8 + 6 * r(), i * 3, 2); else coconut(fb, x, z, 9.5 + 6 * r(), i + 900, false);
  }
  for (const [x, z, yaw, w, d] of [[-14, 47, 3.1, 5, 3.6], [8, 50, 2.9, 4.4, 3.4], [-36, 49, 3.3, 5, 3.5], [30, 46, 3.0, 4.6, 3.4]]) house(fb, x, z, yaw, w, d, false, x + 77);
  roundHut(fb, -2, 46.5, 1.8, 5); shrine(fb, 52, 52, 1.25);
  fb.build(far);
  far.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.layers.set(NOINK); });
  // --- era "old": the plain is scrub and palms ---
  const ob = new Batch();
  for (let i = 0; i < 42; i++) {
    const x = PAD.x0 - 16 + (PAD.x1 - PAD.x0 + 22) * r(), z = PAD.z1 + 4 - 50 * r();
    if ((x < 20 && z > -50) || Math.hypot(x - 9, z + 55) < 17) continue; // open ground where the dam lands, and air for the high lens of line 6
    if (i % 3 === 0) coconut(ob, x, z, 9 + 5 * r(), i + 300); else if (i % 3 === 1) addVeg(ob, "bush", x, groundY(x, z), z, 0.8 + 1.2 * r(), i * 9, 1); else palmyra(ob, x, z, 9 + 4 * r(), i + 300);
  }
  ob.build(old);
  // --- era "now": paddy plots between low bunds, the channel from above the dam, haystacks, palms on the bunds ---
  const nb = new Batch(), bund = lam("bund", () => ({ map: groundHD(), color: "#b98d58" }));
  const xs: number[] = [PAD.x0], zs: number[] = [PAD.z1];
  while (xs[xs.length - 1] < PAD.x1) xs.push(xs[xs.length - 1] + 7.5 + 4 * r());
  while (zs[zs.length - 1] > PAD.z0) zs.push(zs[zs.length - 1] - 6 - 3.5 * r());
  const padM = [0, 1, 2].map((k) => lam("paddy" + k, () => ({ map: paddyHD(k) })));
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
    const x0 = xs[i] + 0.35, x1 = xs[i + 1] - 0.35, z1 = zs[j] - 0.35, z0 = zs[j + 1] + 0.35, kk = r(), kind = kk < 0.66 ? 0 : kk < 0.88 ? 1 : 2, y = PAD.y + 0.04;
    nb.add(quad(V(x0, y, z1), V(x1, y, z1), V(x1, y, z0), V(x0, y, z0), (x1 - x0) / 4, (z1 - z0) / 4), padM[kind]);
  }
  const ridge = (x0: number, z0: number, x1: number, z1: number, w = 0.34, h = 0.26) => {
    const len = Math.hypot(x1 - x0, z1 - z0), g = new THREE.CylinderGeometry(1, 1, 1, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2);
    nb.add(g, bund, M4((x0 + x1) / 2, PAD.y, (z0 + z1) / 2, Math.atan2(-(z1 - z0), x1 - x0), len, h, w));
  };
  for (const x of xs) ridge(x, PAD.z1 + 0.3, x, zs[zs.length - 1] - 0.3);
  for (const z of zs) ridge(xs[0] - 0.3, z, xs[xs.length - 1] + 0.3, z);
  for (let i = 0; i < 9; i++) { const x = xs[1 + Math.floor(r() * (xs.length - 2))], z = PAD.z1 - 4 - 38 * r(); if (Math.hypot(x - 45, z + 64) < 16 || (-0.8 * (x - 45) + 0.6 * (z + 64) > 0 && Math.abs(-0.6 * (x - 45) - 0.8 * (z + 64)) < 5.5)) continue; /* none over the field lens or on its axis behind the farmer */ if (i % 3) coconut(nb, x, z, 9 + 4 * r(), i + 40, true, PAD.y); else palmyra(nb, x, z, 10 + 3 * r(), i + 40, PAD.y); }
  haystack(nb, PAD.x0 - 3.5, PAD.z1 - 9, 0.9); haystack(nb, 57, PAD.z1 + 3.4, 0.8);
  nb.build(now);
  now.add(channel(CHANNEL), channel(CHANNEL2), farPaddy());
  return { root, old, now, far };
};
/** era "now": paddy fields on the far bank too, draped on the ground: plots in slightly different greens, a few flooded */
const farPaddy = () => {
  const P: number[] = [], Cc: number[] = [], U: number[] = [], idx: number[] = [], nx = 62, nz = 15, T = [[1, 1, 1], [0.84, 1, 0.8], [1.12, 1.06, 0.78], [0.72, 0.96, 1.12]];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = -96 + i * 3, d = 7 + j * 3, z = shoreF(x) + d, c = T[Math.floor(hh(Math.floor((x + 300) / 9) * 13 + Math.floor(d / 9), 4) * 3.99)];
    P.push(x, groundY(x, z) + 0.14, z); Cc.push(c[0], c[1], c[2]); U.push(x / 4, z / 4);
    if (i < nx - 1 && j < nz - 1) { const a = j * nx + i, b2 = a + 1, e = a + nx, g = e + 1; idx.push(a, e, g, a, g, b2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(Cc, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, lam("farPaddy", () => ({ map: paddyHD(0), vertexColors: true })));
  m.receiveShadow = true; m.layers.set(NOINK);
  return m;
};
/** the irrigation channel: leaves the river above the dam, runs behind the bank and along the head of the fields */
export const CHANNEL: [number, number][] = [[-9.5, -33.2], [-9, -37], [-5, -40], [3, -40.6], [12, -40.4], [30, -40.2], [52, -40.3], [80, -40.6]];
/** a branch that runs down between the plots, past the farmer */
export const CHANNEL2: [number, number][] = [[38.3, -40.3], [38.4, -52], [38.3, -64], [38.5, -84]];
const channel = (path: [number, number][]) => {
  const grp = new THREE.Group(), b = new Batch(), pts: THREE.Vector3[] = [], cv = new THREE.CatmullRomCurve3(path.map(([x, z]) => V(x, 0, z)));
  for (let i = 0; i <= 60; i++) { const p = cv.getPoint(i / 60); pts.push(V(p.x, Math.max(1.02, groundY(p.x, p.z) + 0.09), p.z)); }
  const P: number[] = [], U: number[] = [], idx: number[] = [], bund = lam("bund", () => ({ map: groundHD(), color: "#b98d58" }));
  pts.forEach((p, i) => {
    const t = pts[Math.min(60, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).setY(0).normalize(), s = V(-t.z, 0, t.x);
    P.push(p.x - s.x * 0.8, p.y, p.z - s.z * 0.8, p.x + s.x * 0.8, p.y, p.z + s.z * 0.8); U.push(0, -i / 4, 1, -i / 4);
    if (i < 60) { const a = i * 2; idx.push(a, a + 2, a + 3, a, a + 3, a + 1); }
    if (i % 2 === 0 && i < 60) for (const sd of [-1, 1]) { // low earth banks either side
      const q = pts[i + 2], c = p.clone().add(q).multiplyScalar(0.5).addScaledVector(s, sd * 1.05), len = p.distanceTo(q) * 1.1;
      b.add(new THREE.CylinderGeometry(1, 1, 1, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), bund, M4(c.x, c.y - 0.1, c.z, Math.atan2(-t.z, t.x), len, 0.3, 0.3));
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(idx); g.computeVertexNormals();
  const water = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffffff })); water.name = "channelWater";
  b.build(grp); grp.add(water);
  return grp;
};

// ---------------- the cut-away block (line 5) ----------------
export const SEC_BED = -0.9;
/** the base seen in section, wholly inside the sand: rocks sunk side by side and on top of each other:
 *  [x, y, half sizes, variant] */
export const SEC_ROCKS: [number, number, number, number, number][] = [
  [-1.62, -3.78, 0.94, 0.76, 2], [-0.2, -3.9, 0.96, 0.8, 0], [1.2, -3.76, 0.92, 0.76, 3],
  [-0.92, -2.74, 0.94, 0.74, 1], [0.5, -2.78, 0.96, 0.76, 2], [-2.28, -2.7, 0.72, 0.66, 3], [1.84, -2.68, 0.68, 0.64, 0],
  [-1.6, -1.72, 0.92, 0.72, 3], [1.14, -1.74, 0.92, 0.72, 1], [-0.22, -1.72, 0.88, 0.74, 0], // the last one is the rock that comes down
];
export const buildSection = () => {
  const root = new THREE.Group(), b = new Batch();
  const W = 30, D = 10.5;
  b.add(quad(V(W / 2, SEC_BED - D, 0), V(-W / 2, SEC_BED - D, 0), V(-W / 2, SEC_BED, 0), V(W / 2, SEC_BED, 0), 1, 1), lam("sandFace", () => ({ map: sandFace(W, D) })));
  b.add(quad(V(-400, SEC_BED, 0), V(400, SEC_BED, 0), V(400, SEC_BED, 420), V(-400, SEC_BED, 420), 130, 70), lam("secBed", () => ({ map: groundHD(), color: "#f0deae" })));
  b.add(quad(V(-400, 1.4, 84), V(400, 1.4, 84), V(400, 1.4, 700), V(-400, 1.4, 700), 60, 40), lam("secBank", () => ({ map: groundHD(), color: "#9fbf58" })));
  b.add(quad(V(-400, -0.6, 70), V(400, -0.6, 70), V(400, 1.4, 84), V(-400, 1.4, 84), 60, 2), lam("secBank2", () => ({ map: groundHD(), color: "#f0deae" })));
  // the cut line of the bed: a dark lip of wet sand along the top of the section, and a damp socket round every rock
  b.add(boxGeo(V(-W / 2, SEC_BED - 0.09, -0.03), V(W / 2, SEC_BED + 0.02, 0.4)), lam("secLip", () => ({ color: "#b08a50" })));
  const socket = lam("secSocket", () => ({ color: "#9a8158" }));
  for (const [x, y, rx, ry] of SEC_ROCKS.slice(0, -1)) b.add(new THREE.CircleGeometry(1, 28).rotateY(Math.PI), socket, new THREE.Matrix4().compose(V(x, y, -0.006), new THREE.Quaternion(), V(rx * 0.98, ry * 0.98, 1)));
  b.build(root);
  const fb = new Batch(), r = rng(77), far = new THREE.Group();
  for (let i = 0; i < 46; i++) { const x = -110 + 220 * r(), z = 88 + 46 * r(); if (i % 4 === 0) palmyra(fb, x, z, 10 + 5 * r(), i + 60, 1.4); else coconut(fb, x, z, 10 + 6 * r(), i + 60, false, 1.4); }
  fb.build(far); far.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.layers.set(NOINK); });
  root.add(far);
  return root;
};
