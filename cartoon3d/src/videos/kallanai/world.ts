// The Kallanai world as one three.js scene: sky, haze, the river (two water sheets that meet under the dam line, so
// the dam can hold the upstream one high), the static set (set.ts), the things that move (hero rocks, the carrying
// poles, the wall stones dropping into place, the water through the sluice notches, the cut-away of line 5) and the
// cast (cast.ts). update(id, f, camera) poses everything for shot `id` at frame f: a pure function of id + f.
// Engine (sky shader, camera-relative sun frozen per shot, two-tone uniforms, card pool) is the skill's bridge world.
import * as THREE from "three";
import { getInputProps } from "remotion";
import { V, lam } from "./build";
import { ctex, waterNear, waterFar, cloudHD, graniteHD } from "./paint";
import { Pen } from "./toon";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, LFB, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage } from "./cast";
import { buildRiver, buildSection, RiverSet, rockGeo, blockGeo, graniteMat, damStones, rowRocks, Stone, STONE_COLS, STONE_OLD, SEC_ROCKS, SEC_BED } from "./set";
import {
  FPS, SHOTS, ShotDef, V3, camAt, smooth, damX, DAM_Z0, DAM_Z1, spot, rockAt, restY, SINK, ROCK_R, T3, T5, T6, stoneAt, upLevel, NOTCH_Z, NOTCH_W, COURSE_H, DAM_Y0, hh,
} from "./story";

/** nothing to load: the whole set is built in code (kept async so the composition can delay the render like the template) */
export const loadKit = () => Promise.resolve({});

const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const smokeTex = () => ctex("smoke", 256, 256, (g) => {
  const p = new Pen(g);
  for (const [x, y, r, c] of [[90, 150, 60, "#b9b4b0"], [150, 120, 70, "#cbc7c2"], [170, 165, 55, "#b9b4b0"], [120, 100, 50, "#d8d5d0"]] as const) p.ell(x, y, r, r * 0.85, c, 0);
});
/** falling water for the sluice notches: streaks, scrolled along v */
const fallTex = () => ctex("fallHD", 256, 512, (g, r) => {
  g.fillStyle = "#a9d6ee"; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 90; i++) {
    const x = r() * 256, w = 3 + r() * 12, y = r() * 512, h = 60 + r() * 220;
    g.fillStyle = r() < 0.7 ? "rgba(255,255,255,0.75)" : "rgba(120,190,220,0.6)";
    for (const oy of [0, -512]) g.fillRect(x, y + oy, w, h);
  }
});
/** per-shot sun (camera-relative degrees: az 0 = straight ahead, 90 = screen right, 180 = behind the lens) */
const SUN_SHOT: Record<number, { az?: number; el?: number; world?: [number, number] }> = {
  1: { az: 118, el: 42 }, 2: { az: 105, el: 44 }, 3: { az: 112, el: 46 }, 4: { az: 130, el: 30 }, 5: { az: 142, el: 40 },
  // lines 6 and 7 use two or three setups each: a fixed world direction TOWARD the sun (x, z) keeps the downstream face of the wall lit in all of them
  6: { world: [0.85, 0.2], el: 42 }, 7: { world: [0.9, -0.35], el: 16 }, 8: { az: 62, el: 30 },
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private WU: Record<string, THREE.IUniform>;
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private hills: THREE.Mesh[] = []; private hillMat: THREE.MeshBasicMaterial;
  private smoke: { m: THREE.Mesh; mat: THREE.MeshLambertMaterial; top: V3; k: number }[] = [];
  private river: RiverSet; private riverGrp = new THREE.Group(); private section = new THREE.Group();
  private waterUp: THREE.Mesh; private waterDn: THREE.Mesh;
  private rocks: THREE.Mesh[] = []; private row: THREE.InstancedMesh; private rowAll: [number, number, number, number][];
  private stones: Stone[]; private stoneIM: THREE.InstancedMesh[] = []; private stoneEra = "";
  private falls: THREE.Mesh[] = []; private fallT: THREE.Texture; private fallMat: THREE.MeshBasicMaterial;
  private chanMat: THREE.MeshBasicMaterial | null = null;
  private poles: THREE.Mesh[] = []; private ropes: THREE.Mesh[] = [];
  private secRocks: THREE.Mesh[] = []; private secStones: THREE.Mesh[] = []; private secFace: THREE.Mesh; private secLine: THREE.Mesh;
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();
  private q = new THREE.Quaternion(); private e = new THREE.Euler(); private s3 = new THREE.Vector3();

  constructor() {
    const R = this.root;
    // ---- sky + light (as the template) ----
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    R.add(this.hemi, this.sun, this.sun.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + 0.3, d = 600 + (i % 3) * 70;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 150 + (i % 4) * 36;
      m.position.set(Math.cos(a) * d, 105 + (i % 4) * 42, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }
    // low blue hills on the horizon (unlit, hazed by colour)
    this.hillMat = new THREE.MeshBasicMaterial({ color: "#9db4d8", fog: false });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.2, d = 820 + (i % 3) * 60, m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), this.hillMat);
      m.position.set(Math.cos(a) * d, -2, Math.sin(a) * d); m.scale.set(190 + 90 * hh(i, 1), 26 + 34 * hh(i, 2), 120);
      m.layers.set(NOINK); this.hills.push(m); R.add(m);
    }

    // ---- the river set ----
    this.river = buildRiver();
    this.riverGrp.add(this.river.root);
    R.add(this.riverGrp, this.section);
    // water: translucent over the sand near the lens, a painted sheet toward the horizon; two sheets meeting under the dam
    const wNear = waterNear(), wFar = waterFar();
    for (const t of [wNear, wFar]) { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 16; t.needsUpdate = true; }
    this.WU = {
      wNearC: { value: new THREE.Color() }, wMidC: { value: new THREE.Color() }, wFarC: { value: new THREE.Color() },
      wCrest: { value: new THREE.Color() }, wTrough: { value: new THREE.Color() }, wGlint: { value: new THREE.Color() },
      wShade: { value: new THREE.Vector3(0.5, 0.56, 0.72) }, wNearTex: { value: wNear }, wFarTex: { value: wFar }, wTime: { value: 0 }, wAlpha: { value: 0.5 },
    };
    const waterM = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true });
    waterM.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.WU);
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWP;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", WATER_DECL)
        .replace("#include <map_fragment>", WATER_COL)
        .replace("#include <lights_fragment_begin>", "float sunVis = 1.0;\n" + LFB)
        .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n  reflectedLight.directDiffuse = diffuseColor.rgb * mix(wShade, vec3(1.0), sunVis);\n  reflectedLight.indirectDiffuse = vec3(0.0);");
    };
    waterM.customProgramCacheKey = () => "kaveri2";
    const sheet = (up: boolean) => {
      const zs: number[] = [-700, -200, -90];
      for (let z = -60; z <= 60; z += 1.5) zs.push(z);
      zs.push(90, 200, 700);
      const P: number[] = [], idx: number[] = [];
      zs.forEach((z, j) => {
        const xd = damX(Math.max(DAM_Z0, Math.min(DAM_Z1, z)));
        P.push(up ? -900 : xd, 0, z, up ? xd : 900, 0, z);
        if (j < zs.length - 1) { const a = j * 2, b = a + 1, c = a + 3, d = a + 2; idx.push(d, c, b, d, b, a); }
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(zs.flatMap(() => [0, 1, 0, 0, 1, 0]), 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(zs.flatMap(() => [0, 0, 1, 0]), 2)); g.setIndex(idx);
      const m = new THREE.Mesh(g, waterM); m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = 0.2;
      this.riverGrp.add(m);
      return m;
    };
    this.waterUp = sheet(true); this.waterDn = sheet(false);
    // hero rocks (the three that are carried, dropped and sink) and the row of sunk rocks under the dam line
    const gm = graniteMat();
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(rockGeo(11 + i * 7), new THREE.MeshLambertMaterial().copy(gm as THREE.MeshLambertMaterial));
      (m.material as THREE.MeshLambertMaterial).onBeforeCompile = gm.onBeforeCompile; (m.material as THREE.MeshLambertMaterial).customProgramCacheKey = gm.customProgramCacheKey;
      (m.material as THREE.MeshLambertMaterial).color.set(["#a59684", "#b0a08c", "#9a8d7e"][i]);
      m.scale.set(...ROCK_R[i]); m.castShadow = true; m.receiveShadow = true; m.visible = false;
      this.rocks.push(m); this.riverGrp.add(m);
    }
    this.rowAll = rowRocks();
    this.row = new THREE.InstancedMesh(rockGeo(5), gm, this.rowAll.length);
    this.row.castShadow = true; this.row.receiveShadow = true; this.row.frustumCulled = false;
    const col = new THREE.Color();
    this.rowAll.forEach(([x, z, r, v], i) => {
      this.e.set(v * 0.4, v * 1.7 + i, v * 0.3); this.q.setFromEuler(this.e);
      this.row.setMatrixAt(i, this.m4.compose(this.v.set(x, 0.13 - r * 0.55, z), this.q, this.s3.set(r, r * 0.55, r * 0.85)));
      this.row.setColorAt(i, col.set(STONE_COLS[i % 6]));
    });
    this.riverGrp.add(this.row);
    // wall stones: three block shapes, instanced
    this.stones = damStones();
    for (let v = 0; v < 3; v++) {
      const im = new THREE.InstancedMesh(blockGeo(v + 1), gm, this.stones.filter((s) => s.v === v).length);
      im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.count = 0;
      this.stoneIM.push(im); this.riverGrp.add(im);
    }
    // water through the notches (era "now")
    this.fallT = fallTex(); this.fallT.wrapS = this.fallT.wrapT = THREE.RepeatWrapping;
    this.fallMat = new THREE.MeshBasicMaterial({ map: this.fallT, side: THREE.DoubleSide });
    for (const _z of NOTCH_Z) {
      const g = new THREE.BufferGeometry(), n = 9;
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(Array.from({ length: n }, (_, i) => [0, i / 3, 1, i / 3]).flat(), 2));
      const idx: number[] = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
      g.setIndex(idx);
      const m = new THREE.Mesh(g, this.fallMat); m.frustumCulled = false; m.visible = false;
      this.falls.push(m); this.riverGrp.add(m);
    }
    this.chanMat = new THREE.MeshBasicMaterial({ map: this.fallT });
    this.river.now.traverse((o) => { if (o.name === "channelWater") (o as THREE.Mesh).material = this.chanMat!; });
    // carrying poles and ropes
    const wood = lam("pole", () => ({ color: "#9a6a3c" })), rope = lam("rope", () => ({ color: "#cdb98a" }));
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 1, 8), wood); m.castShadow = true; m.visible = false; this.poles.push(m); this.riverGrp.add(m); }
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1, 5), rope); m.visible = false; this.ropes.push(m); this.riverGrp.add(m); }
    // cooking smoke over the village
    const smokeT = smokeTex();
    for (const [top, n] of [[[-33, 6.6, -59.5], 6], [[-47.5, 6.2, -58.5], 5]] as const)
      for (let k = 0; k < n; k++) {
        const mat = new THREE.MeshLambertMaterial({ map: smokeT, transparent: true, depthWrite: false });
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
        m.layers.set(NOINK);
        this.smoke.push({ m, mat, top: top as unknown as V3, k: k / n }); this.riverGrp.add(m);
      }

    // ---- the cut-away (line 5) ----
    this.section.add(buildSection());
    const top = new THREE.Mesh(new THREE.PlaneGeometry(1600, 600).rotateX(-Math.PI / 2).translate(0, 0, 300), waterM);
    top.receiveShadow = true; top.renderOrder = 0.2; this.section.add(top);
    this.secFace = new THREE.Mesh(new THREE.PlaneGeometry(60, -SEC_BED).translate(0, SEC_BED / 2, 0).rotateY(Math.PI),
      new THREE.MeshBasicMaterial({ color: "#2f9fd0", transparent: true, opacity: 0.66, depthWrite: false }));
    this.secFace.renderOrder = 0.3; this.section.add(this.secFace);
    this.secLine = new THREE.Mesh(new THREE.BoxGeometry(60, 0.07, 0.04), new THREE.MeshBasicMaterial({ color: "#f4fdff" }));
    this.secLine.position.set(0, 0, -0.02); this.secLine.layers.set(NOINK); this.section.add(this.secLine);
    SEC_ROCKS.forEach(([x, y, rx, ry, v], i) => {
      const m = new THREE.Mesh(rockGeo(40 + v + i * 3), new THREE.MeshLambertMaterial().copy(gm as THREE.MeshLambertMaterial));
      const mm = m.material as THREE.MeshLambertMaterial; mm.onBeforeCompile = gm.onBeforeCompile; mm.customProgramCacheKey = gm.customProgramCacheKey;
      mm.color.set(STONE_COLS[(i * 5 + 1) % 6]);
      // flattened into the cut face: a low relief standing 12 cm proud of the sand, throwing no shadow on it
      m.position.set(x, y, 0.12); m.scale.set(rx, ry, 0.3); m.rotation.set(0, 0, 0.15 * v - 0.2 + i * 1.3); m.castShadow = false; m.receiveShadow = false;
      this.secRocks.push(m); this.section.add(m);
    });
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(blockGeo(i + 1), new THREE.MeshLambertMaterial().copy(gm as THREE.MeshLambertMaterial));
      const mm = m.material as THREE.MeshLambertMaterial; mm.onBeforeCompile = gm.onBeforeCompile; mm.customProgramCacheKey = gm.customProgramCacheKey;
      mm.color.set(STONE_COLS[i * 2]); m.scale.set(1.3, 1.05, 0.5); m.castShadow = false; m.receiveShadow = false;
      this.secStones.push(m); this.section.add(m);
    }
  }

  /** camera-relative sun, frozen per shot: the shot's mean view direction turned by az toward screen right, lifted by el */
  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    let hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az); // screen right = (-fz, fx)
    const w = SUN_SHOT[id]?.world;
    if (w) { const l = Math.hypot(w[0], w[1]); hx = w[0] / l; hz = w[1] / l; }
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }

  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }
  private between(m: THREE.Mesh, a: V3, b: V3) {
    const A = this.v.set(...a), B = this.s3.set(...b), len = A.distanceTo(B);
    m.position.copy(A).add(B).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(UP, B.sub(this.v.set(...a)).normalize());
    m.scale.set(1, len, 1); m.visible = true;
  }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light];
    // ---- camera (test stills may override it: inputProps { cam: { pos, look, fov } }) ----
    const dbg = (getInputProps() as { cam?: { pos: V3; look: V3; fov?: number } }).cam;
    const c = dbg ? { roll: 0, fov: 40, ...dbg } : camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    // ---- light rig: camera-relative sun frozen per shot, two-tone uniforms, shadow fit ----
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // ---- sky, fog, sun disc + halo, clouds, hills ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
    }
    untone(s.light === "golden" ? "#c9909a" : "#9bb4dc", this.hillMat.color);
    // ---- river colours (on-screen targets, tone-map-inverted) ----
    const W = this.WU, wc = WATER[s.light];
    untone(wc.near, W.wNearC.value); untone(wc.mid, W.wMidC.value); untone(wc.far, W.wFarC.value);
    untone(wc.crest, W.wCrest.value); untone(wc.trough, W.wTrough.value); untone(wc.glint, W.wGlint.value);
    W.wShade.value.set(...wc.shade); W.wTime.value = t; W.wAlpha.value = wc.alpha;

    // ---- which set ----
    const river = s.set === "river";
    this.riverGrp.visible = river; this.section.visible = !river;
    this.river.old.visible = s.era === "old"; this.river.now.visible = s.era === "now";
    // ---- cast + effects (also tells us where the carried rocks and poles are) ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, f, { pos: cam.position, right });

    if (river) this.poseRiver(id, f, s, st, cam, t);
    else this.poseSection(f);

    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2 * (p.sy ?? 1), sc2);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(Math.abs(p.w), p.h)))) continue;
      const fxc = this.fx(fi++);
      fxc.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      fxc.use(!!p.soft);
      fxc.mesh.visible = true;
      fxc.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) fxc.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { fxc.mesh.quaternion.copy(cam.quaternion); fxc.mesh.rotateZ(p.rot ?? 0); }
      fxc.mesh.scale.set(p.w, p.h, 1);
      fused.push(fxc);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const fxc of fused) fxc.bind();
    return focus;
  }

  private poseRiver(id: number, f: number, s: ShotDef, st: ReturnType<typeof stage>, cam: THREE.PerspectiveCamera, t: number) {
    const up = upLevel(id, f);
    this.waterUp.position.y = up; this.waterDn.position.y = 0;
    // hero rocks
    for (let i = 0; i < 3; i++) {
      const m = this.rocks[i], [x, z] = spot(i);
      m.rotation.set(0.1 * i, 1.1 * i + 0.4, 0);
      if (id < 3) { m.visible = false; continue; }
      if (id > 3) { m.visible = id < 6; m.position.set(x, restY(i) - SINK[i], z); continue; }
      const r = rockAt(i, f), held = st.rocks[i];
      if (r.held) { m.visible = !!held; if (held) m.position.set(...held); }
      else { m.visible = true; m.position.set(...r.pos); m.rotation.z = -r.spin; }
    }
    // sunk rocks of the row: in line 3 only the ones already dropped near the bank; later the whole line
    this.row.visible = id >= 6;
    // poles and ropes
    this.poles.forEach((m, i) => { const p = st.poles[i]; if (p) this.between(m, p.a, p.b); else m.visible = false; });
    this.ropes.forEach((m, i) => { const p = st.ropes[i]; if (p) this.between(m, p.a, p.b); else m.visible = false; });
    // wall stones
    const era = `${s.era}${id >= 6 ? 1 : 0}`, cnt = [0, 0, 0], col = new THREE.Color();
    for (const sn of this.stones) {
      const im = this.stoneIM[sn.v], i = cnt[sn.v]++;
      let y = 0, k = 1;
      if (id < 6 || (s.era === "now" && sn.notch)) k = 0;
      else if (id === 6) {
        const n = f - (stoneAt(sn.tz, sn.k, sn.j) - 9); // 9 f of free fall from 2.6 m, growing in as it comes
        if (n < 0) k = 0; else if (n < 9) { const u = n / 9; y = 2.6 * (1 - u * u); k = smooth(u * 2.4); }
        else y = 0.05 * Math.exp(-(n - 9) / 3) * Math.abs(Math.sin((n - 9) * 0.9)); // settle
      }
      this.s3.copy(sn.scl).multiplyScalar(Math.max(k, 1e-4));
      im.setMatrixAt(i, this.m4.compose(this.v.copy(sn.pos).setY(sn.pos.y + y), sn.quat, this.s3));
      if (era !== this.stoneEra) im.setColorAt(i, col.set((s.era === "now" ? STONE_OLD : STONE_COLS)[sn.ci]).multiplyScalar(sn.k === 0 && s.era === "now" ? 0.9 : 1));
    }
    this.stoneIM.forEach((im, v) => { im.count = id < 6 ? 0 : cnt[v]; im.instanceMatrix.needsUpdate = true; if (era !== this.stoneEra && im.instanceColor) im.instanceColor.needsUpdate = true; });
    this.stoneEra = era;
    // water through the notches
    const now = s.era === "now";
    this.fallT.offset.y = (t * 1.1) % 1;
    untone(s.light === "golden" ? "#ffe6c8" : "#eef8ff", this.fallMat.color);
    if (this.chanMat) untone(s.light === "golden" ? "#c9dcf2" : "#bfe6f6", this.chanMat.color);
    this.falls.forEach((m, i) => {
      m.visible = now;
      if (!now) return;
      const z = NOTCH_Z[i], x0 = damX(z), sill = DAM_Y0 + COURSE_H + 0.03, p = m.geometry.attributes.position as THREE.BufferAttribute, w = NOTCH_W - 0.35;
      // profile: from the held water, over the sill of the notch, down the stepped face into the river
      const prof: [number, number][] = [[-2.5, up], [-1.6, Math.max(up, sill + 0.06)], [0.4, Math.max(sill + 0.05, up - 0.12)], [1.75, sill + 0.03], [2.05, sill - 0.2], [2.3, 0.45], [2.55, 0.12], [3.0, 0.03], [3.9, 0.02]];
      prof.forEach(([dx, y], j) => { p.setXYZ(j * 2, x0 + dx, y, z - w); p.setXYZ(j * 2 + 1, x0 + dx, y, z + w); });
      p.needsUpdate = true;
    });
    // smoke
    for (const sm of this.smoke) {
      const u = (t * 0.1 + sm.k) % 1, sz = 1.2 + u * 5;
      sm.m.position.set(sm.top[0] + u * 7, sm.top[1] + u * 9 + u * u * 3, sm.top[2] + u * 2);
      sm.m.scale.set(sz, sz, 1); sm.m.quaternion.copy(cam.quaternion);
      sm.mat.opacity = 0.6 * (1 - u) ** 1.2;
    }
  }

  private poseSection(f: number) {
    // the last rock comes down through the water and sits in its gap; the whole base takes the knock and holds
    const last = this.secRocks.length - 1, n = f - T5.seat, knock = n >= 0 ? 0.05 * Math.exp(-n / 4) * Math.cos(n * 1.3) : 0;
    this.secRocks.forEach((m, i) => {
      const [, y] = SEC_ROCKS[i];
      m.position.y = y - (i === last ? 0 : knock * (1 - (i < 3 ? 0.6 : 0)));
    });
    // it drops through the water onto the bed (12 f), then goes down through the sand into its place (26 f)
    const lr = this.secRocks[last], y1 = SEC_ROCKS[last][1], yb = SEC_BED + 0.5, fall = 12, sinkF = 26, m2 = n + sinkF;
    if (m2 < -fall) { lr.position.y = yb + 4.2; lr.visible = false; }
    else { lr.visible = true; lr.position.y = m2 < 0 ? yb + 4.2 * (1 - ((m2 + fall) / fall) ** 2) : n < 0 ? yb + (y1 - yb) * smooth(m2 / sinkF) : y1 + Math.abs(knock) * 0.6; }
    // first course of the wall lands on the base
    this.secStones.forEach((m, i) => {
      const k = f - (T5.course + i * 3), x = [-1.55, -0.2, 1.15][i], y0 = SEC_BED + 0.525 - 0.07;
      m.visible = k > -11;
      const u = Math.min(1, (k + 11) / 11);
      m.position.set(x, y0 + (k < 0 ? 3.4 * (1 - u * u) : 0.04 * Math.exp(-k / 3) * Math.abs(Math.sin(k * 0.9))), 0.1);
      m.rotation.set(0, 0.04 * (i - 1), 0.02 * (1 - i));
    });
  }
}

const UP = new THREE.Vector3(0, 1, 0);
/** the Kaveri over sand: clear and pale at our feet, green-blue further out, sky toward the horizon */
const WATER: Record<"day" | "golden", { near: string; mid: string; far: string; crest: string; trough: string; glint: string; shade: [number, number, number]; alpha: number }> = {
  day: { near: "#59c3bd", mid: "#2f9fc0", far: "#3a7fc0", crest: "#c9f3f0", trough: "#1c6c9c", glint: "#ffffff", shade: [0.5, 0.56, 0.72], alpha: 0.42 },
  golden: { near: "#62a0b6", mid: "#7ea8c6", far: "#f0b68a", crest: "#ffe2b8", trough: "#4c7298", glint: "#fff0c8", shade: [0.5, 0.52, 0.74], alpha: 0.5 },
};
const WATER_DECL = `#include <common>
varying vec3 vWP;
uniform vec3 wNearC, wMidC, wFarC, wCrest, wTrough, wGlint, wShade;
uniform sampler2D wNearTex, wFarTex;
uniform float wTime, wAlpha;`;
const WATER_COL = `
  vec3 wV = vWP - cameraPosition;
  float wd = length(wV);
  float wDep = asin(clamp(-wV.y / wd, 0.0, 1.0));       // depression angle of the view ray
  float wf = 1.0 - smoothstep(0.0, 0.42, wDep);         // 1 at the horizon .. 0 at 24 deg down
  vec3 wc = mix(mix(wNearC, wMidC, smoothstep(0.0, 0.55, wf)), wFarC, smoothstep(0.55, 1.0, wf));
  vec2 wp = vWP.xz - vec2(0.55 * wTime, 0.0);           // the river runs toward +x
  vec4 mk = mix(texture2D(wNearTex, wp / 8.0), texture2D(wFarTex, wp / 40.0 + 0.37), smoothstep(25.0, 90.0, wd));
  wc = mix(wc, wTrough, mk.g * 0.6);
  wc = mix(wc, wCrest, mk.r * 0.7);
  wc = mix(wc, wGlint, mk.b * (0.3 + 0.5 * wf));
  diffuseColor.rgb = wc;
  diffuseColor.a = max(mix(wAlpha, 1.0, smoothstep(0.25, 0.9, wf)), max(mk.r, mk.b) * 0.9);`;
