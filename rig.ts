import * as THREE from 'three';
import { buildHero } from './pai/heroModels';
import { batchRig } from './optimize';
import { buildRobeHero, HeroModel } from './hero';

// ===================== วัสดุ / Cel Shading / Outline =====================
// ไล่เฉดเซลล์แบบนุ่ม 8 ขั้น (กรองเชิงเส้น) ให้ผิวมีมิติกว่าแถบแข็ง 4 ขั้นเดิม
const gradData = new Uint8Array([62, 64, 82, 80, 82, 104, 118, 116, 138, 168, 160, 172, 206, 198, 202, 232, 226, 222, 248, 244, 238, 255, 255, 255].reduce<number[]>((o, v, i) => { o.push(v); if (i % 3 === 2) o.push(255); return o; }, []));
export const toonGrad = new THREE.DataTexture(gradData, 8, 1, THREE.RGBAFormat);
toonGrad.minFilter = toonGrad.magFilter = THREE.LinearFilter; toonGrad.needsUpdate = true;

// Rim light ให้วัสดุ toon ทุกตัว (ผู้เล่น / NPC / ศัตรู มาตรฐานเดียวกัน)
// แก้ที่ ShaderLib โดยตรง ไม่ใช้ onBeforeCompile เพื่อให้ระบบ batch เดิมยังรวมเมชได้
THREE.ShaderLib.toon.fragmentShader = THREE.ShaderLib.toon.fragmentShader.replace('#include <opaque_fragment>', `
  float rimF = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 3.0 );
  outgoingLight += rimF * ( diffuseColor.rgb * 0.75 + vec3( 0.07, 0.06, 0.05 ) );
  #include <opaque_fragment>`);

export const toon = (c: number | string, o: any = {}) => new THREE.MeshToonMaterial({ color: c, gradientMap: toonGrad, ...o });
export const metal = (c: number | string, rough = 0.35, met = 0.85, o: any = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: met, ...o });
export const glow = (c: number | string, k = 1.6) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false }); return m; };
export const outlineMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, uniforms: { th: { value: 0.014 } },
  vertexShader: 'uniform float th; void main(){ vec3 p = position + normalize(normal)*th; gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.0);}',
  fragmentShader: 'void main(){ gl_FragColor = vec4(0.015,0.015,0.03,1.0);} ',
});
export function setOutlines(on: boolean) { outlineMat.visible = on; }

const gcache = new Map<string, THREE.BufferGeometry>();
function gc(k: string, f: () => THREE.BufferGeometry) { let g = gcache.get(k); if (!g) { g = f(); gcache.set(k, g); } return g; }
// เครื่องคอมพิวเตอร์เท่านั้นที่เพิ่มความเนียน — มือถือใช้จำนวนเหลี่ยมเดิมเพื่อคุมเฟรมเรท
const smooth = !(typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);
const hi = (s: number) => (smooth && s >= 10 ? Math.round(s * 1.3) : s);
export const cyl = (rt: number, rb: number, h: number, s = 10) => gc(`c${rt}_${rb}_${h}_${s}`, () => new THREE.CylinderGeometry(rt, rb, h, hi(s)));
export const sph = (r: number, ws = 12, hs = 8) => gc(`s${r}_${ws}_${hs}`, () => new THREE.SphereGeometry(r, hi(ws), hi(hs)));
export const box = (w: number, h: number, d: number) => gc(`b${w}_${h}_${d}`, () => new THREE.BoxGeometry(w, h, d));
export const cone = (r: number, h: number, s = 6) => gc(`n${r}_${h}_${s}`, () => new THREE.ConeGeometry(r, h, s));
export const tor = (r: number, t: number, rs = 6, ts = 16, arc = Math.PI * 2) => gc(`t${r}_${t}_${rs}_${ts}_${arc}`, () => new THREE.TorusGeometry(r, t, rs, hi(ts), arc));
export const dome = (r: number, th = Math.PI / 2, ws = 12) => gc(`d${r}_${th}_${ws}`, () => new THREE.SphereGeometry(r, hi(ws), 6, 0, Math.PI * 2, 0, th));
export const octa = (r: number, d = 0) => gc(`o${r}_${d}`, () => new THREE.OctahedronGeometry(r, d));
export const ico = (r: number, d = 0) => gc(`i${r}_${d}`, () => new THREE.IcosahedronGeometry(r, d));
export const limbG = (rt: number, rb: number, len: number, s = 8) => gc(`l${rt}_${rb}_${len}_${s}`, () => new THREE.CylinderGeometry(rt, rb, len, hi(s)).translate(0, -len / 2, 0));
export const plane = (w: number, h: number) => gc(`p${w}_${h}`, () => new THREE.PlaneGeometry(w, h));

interface MOpt { o?: boolean; s?: [number, number, number]; r?: [number, number, number]; cast?: boolean }
export function M(g: THREE.BufferGeometry, m: THREE.Material, p: THREE.Object3D | null, x = 0, y = 0, z = 0, op: MOpt = {}) {
  const me = new THREE.Mesh(g, m);
  me.position.set(x, y, z);
  if (op.s) me.scale.set(...op.s);
  if (op.r) me.rotation.set(...op.r);
  me.castShadow = op.cast !== false;
  if (op.o) { const ol = new THREE.Mesh(g, outlineMat); ol.userData.outline = true; ol.castShadow = false; ol.frustumCulled = false; me.add(ol); }
  if (p) p.add(me);
  return me;
}
export const G3 = (p: THREE.Object3D | null, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); if (p) p.add(g); return g; };

// ===================== โครงกระดูก / Pose =====================
export const JN = ['pelvis', 'spine', 'chest', 'neck', 'head', 'shL', 'shR', 'armL', 'armR', 'foreL', 'foreR', 'handL', 'handR', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR'];
export const JI: Record<string, number> = {}; JN.forEach((n, i) => (JI[n] = 6 + i * 3));
export const NP = 6 + JN.length * 3;
const D2R = Math.PI / 180;
export type Spec = Record<string, number[] | number>;
export function P(spec: Spec, out: Float32Array = new Float32Array(NP)): Float32Array {
  out.fill(0);
  for (const k in spec) {
    const v = spec[k];
    if (typeof v === 'number') { const i = ({ y: 0, x: 1, z: 2, yaw: 3, pitch: 4, roll: 5 } as any)[k]; if (i < 3) out[i] = v; else out[i] = v * D2R; }
    else { const i = JI[k]; out[i] = (v[0] || 0) * D2R; out[i + 1] = (v[1] || 0) * D2R; out[i + 2] = (v[2] || 0) * D2R; }
  }
  return out;
}
export const lerpPose = (a: Float32Array, b: Float32Array, w: number, o: Float32Array) => { for (let i = 0; i < NP; i++) o[i] = a[i] + (b[i] - a[i]) * w; };
export const ease = {
  lin: (t: number) => t, io: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t: number) => 1 - Math.pow(1 - t, 3), in: (t: number) => t * t * t, snap: (t: number) => 1 - Math.pow(1 - t, 5),
} as Record<string, (t: number) => number>;
export interface Clip { dur: number; keys: { t: number; p: Float32Array; e: string }[] }
export function mkClip(dur: number, base: Spec, keys: [number, Spec, string?][]): Clip {
  return { dur, keys: keys.map(([t, s, e]) => ({ t, p: P({ ...base, ...s }), e: e || 'io' })) };
}
export function sampleClip(c: Clip, t: number, out: Float32Array) {
  const ks = c.keys;
  if (t <= ks[0].t) { out.set(ks[0].p); return; }
  for (let i = 1; i < ks.length; i++) {
    if (t <= ks[i].t) {
      const a = ks[i - 1], b = ks[i]; const u = (t - a.t) / Math.max(1e-5, b.t - a.t);
      lerpPose(a.p, b.p, ease[b.e](u), out); return;
    }
  }
  out.set(ks[ks.length - 1].p);
}

export class Animator {
  from = new Float32Array(NP); cur = new Float32Array(NP); tgt = new Float32Array(NP);
  blend = 1; dur = 0.2; state = '';
  set(s: string, fade = 0.2) { if (s !== this.state) { this.from.set(this.cur); this.blend = 0; this.dur = Math.max(0.01, fade); this.state = s; } }
  update(dt: number) {
    this.blend = Math.min(1, this.blend + dt / this.dur);
    lerpPose(this.from, this.tgt, ease.io(this.blend), this.cur);
  }
}

// ---------- ท่าพื้นฐาน ----------
export const STANCE: Spec = {
  y: -0.07, pelvis: [0, -12, 0], spine: [4, 4, 0], chest: [2, -6, 0], neck: [-2, 6, 0], head: [0, 8, 0],
  shR: [0, 0, -4], armR: [-38, 0, -14], foreR: [-64, 0, 0], handR: [-10, 0, 0],
  shL: [0, 0, 4], armL: [-30, 0, 14], foreL: [-55, 0, 0],
  thighL: [-24, 0, 5], shinL: [26, 0, 0], thighR: [14, 0, -7], shinR: [24, 0, 0], footR: [-6, 0, 0],
};
const REST: Spec = { armR: [0, 0, -6], armL: [0, 0, 6], foreR: [-8, 0, 0], foreL: [-8, 0, 0] };

function addJ(o: Float32Array, n: string, x = 0, y = 0, z = 0) { const i = JI[n]; o[i] += x * D2R; o[i + 1] += y * D2R; o[i + 2] += z * D2R; }
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const sstep = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export interface LocoIn { t: number; phase: number; speed: number; lx: number; lz: number; armed: boolean; sprint: boolean; turn: number; breathe?: number; stance?: Spec; twoHand?: boolean }
export function locoPose(o: Float32Array, a: LocoIn) {
  const armed = a.armed;
  const base = armed ? (a.stance ?? STANCE) : REST;
  P(base, o);
  const spd = a.speed;
  const eff = Math.max(spd, Math.abs(a.turn) * 0.3);
  const w = sstep(0.05, 1.6, eff);
  const r = sstep(2.8, 5.0, spd);
  const sp = a.sprint ? sstep(5.5, 7.5, spd) : 0;
  const lzN = spd > 0.05 ? a.lz / Math.max(spd, 0.01) : 1;
  const lxN = spd > 0.05 ? a.lx / Math.max(spd, 0.01) : 0;
  const bk = lzN < -0.2 ? 1 : 0;
  const t = a.t;
  // หายใจ + มองรอบ (Idle)
  const idleW = 1 - w;
  const br = Math.sin(t * 1.9);
  if (idleW > 0) {
    addJ(o, 'chest', br * 1.6 * idleW, 0, 0); addJ(o, 'spine', br * 0.8 * idleW, 0, 0);
    addJ(o, 'shL', 0, 0, br * 1.2 * idleW); addJ(o, 'shR', 0, 0, -br * 1.2 * idleW);
    o[0] += br * 0.006 * idleW;
    const look = Math.sin(t * 0.45) * Math.max(0, Math.sin(t * 0.13 + 1.1));
    addJ(o, 'head', Math.sin(t * 0.31) * 2 * look, 24 * look * idleW, 0); addJ(o, 'neck', 0, 10 * look * idleW, 0);
    addJ(o, 'armR', 0, 0, br * 1.2 * idleW); addJ(o, 'armL', 0, 0, -br * 1.2 * idleW);
    if (!armed) { addJ(o, 'pelvis', 0, 0, br * 0.5); }
  }
  if (w > 0) {
    const q = a.phase; const A = (0.42 + 0.5 * r + 0.18 * sp) * w;
    const fz = Math.abs(lzN) * (bk ? 0.8 : 1), fx = Math.abs(lxN);
    const strafeSign = lxN >= 0 ? 1 : -1;
    for (const side of [0, 1]) {
      const qq = q + side * Math.PI; const S = side === 0 ? 'R' : 'L';
      const s = Math.sin(qq), c = Math.cos(qq);
      const thx = -s * A * (fz + fx * 0.35) / (1 + 0 * fx) * 57.3 * (bk ? -1 : 1);
      const bend = (6 + (Math.max(0, c) * (24 + 48 * r + 18 * sp))) * w;
      addJ(o, 'thigh' + S, thx * 1, 0, 0);
      addJ(o, 'thigh' + S, 0, 0, strafeSign * s * 20 * fx * w * (side === 0 ? -1 : 1) * 0.7);
      addJ(o, 'shin' + S, bend * (bk ? 0.6 : 1), 0, 0);
      addJ(o, 'foot' + S, -(thx * 0.35 + bend * 0.4), 0, 0);
    }
    // ตัวเด้ง
    o[0] += (Math.cos(q * 2) * (0.014 + 0.026 * r + 0.012 * sp) - 0.01 * r) * w;
    // ลำตัวเอน
    const lean = (bk ? -4 : (4 + 12 * r + 12 * sp)) * w * Math.abs(lzN);
    addJ(o, 'spine', lean * 0.5, 0, 0); addJ(o, 'chest', lean * 0.6, 0, 0); addJ(o, 'head', -lean * 0.4, 0, 0);
    addJ(o, 'chest', 0, 0, -strafeSign * 4 * fx * w);
    // ไหล่-สะโพกสวนกัน
    const tw = Math.sin(q) * (6 + 10 * r) * w;
    addJ(o, 'pelvis', 0, tw * (armed ? 0.5 : 1), 0); addJ(o, 'chest', 0, -tw * (armed ? 0.5 : 1.1), 0);
    if (armed) {
      o[0] -= 0.03 * w;
      addJ(o, 'armR', 0, 0, 0); addJ(o, 'armL', Math.sin(q) * 8 * w, 0, 0);
    } else {
      const aa = (22 + 42 * r + 20 * sp) * w;
      const sR = Math.sin(q), sL = Math.sin(q + Math.PI);
      addJ(o, 'armR', sR * aa, 0, 0); addJ(o, 'armL', sL * aa, 0, 0);
      addJ(o, 'foreR', -(10 + 70 * r + 20 * sp) * w - Math.max(0, -sR) * 18 * r, 0, 0);
      addJ(o, 'foreL', -(10 + 70 * r + 20 * sp) * w - Math.max(0, -sL) * 18 * r, 0, 0);
      addJ(o, 'armR', 0, 0, -6 * r * w); addJ(o, 'armL', 0, 0, 6 * r * w);
    }
  }
  // ท่าหมุนตัว (Turn): บิดลำตัวตามแรงหมุน
  addJ(o, 'spine', 0, -clamp(a.turn, -6, 6) * 2.2, 0); addJ(o, 'head', 0, clamp(a.turn, -6, 6) * 2.2, 0);
}

export function airPose(o: Float32Array, kind: 'jump' | 'air' | 'fall' | 'land', t: number, armed: boolean) {
  P(armed ? STANCE : REST, o);
  if (kind === 'jump') {
    const k = sstep(0, 0.14, t);
    P({ ...(armed ? STANCE : REST), y: -0.2 * (1 - k) + 0.02, spine: [14 * (1 - k), 0, 0], chest: [8 * (1 - k), 0, 0], thighL: [-70 * (1 - k) - 10, 0, 4], shinL: [90 * (1 - k) + 20, 0, 0], thighR: [-60 * (1 - k) + 10, 0, -4], shinR: [90 * (1 - k) + 40, 0, 0], armL: [-20 + 50 * (1 - k), 0, 18], armR: armed ? [-40, 0, -14] : [-20 + 50 * (1 - k), 0, -18], foreR: armed ? [-64, 0, 0] : [-20, 0, 0], head: [-6, 0, 0] }, o);
  } else if (kind === 'air') {
    P({ ...(armed ? STANCE : REST), y: 0.02, thighL: [-48, 0, 6], shinL: [72, 0, 0], thighR: [18, 0, -6], shinR: [52, 0, 0], footL: [10, 0, 0], armL: [-30, 0, 38], armR: armed ? [-45, 0, -20] : [-30, 0, -38], foreR: armed ? [-64, 0, 0] : [-20, 0, 0], foreL: [-18, 0, 0], chest: [4, 0, 0] }, o);
  } else if (kind === 'fall') {
    const f = Math.sin(t * 14) * 3;
    P({ ...(armed ? STANCE : REST), y: 0.04, thighL: [-24, 0, 12], shinL: [30, 0, 0], thighR: [-14, 0, -14], shinR: [40, 0, 0], armL: [-70 + f, 0, 50], armR: armed ? [-55, 0, -30] : [-70 - f, 0, -50], foreR: armed ? [-64, 0, 0] : [-12, 0, 0], foreL: [-12, 0, 0], chest: [-4, 0, 0], head: [-10, 0, 0] }, o);
  } else {
    const k = 1 - sstep(0, 0.28, t); // ย่อตัวรับแรงกระแทก
    P({ ...(armed ? STANCE : REST), y: -0.34 * k - 0.0, spine: [20 * k, 0, 0], chest: [10 * k, 0, 0], thighL: [-75 * k - 6, 0, 6], shinL: [95 * k, 0, 0], thighR: [-70 * k - 6, 0, -6], shinR: [95 * k, 0, 0], footL: [-10 * k, 0, 0], footR: [-10 * k, 0, 0], armL: [-30 * k, 0, 20], armR: armed ? [-38, 0, -14] : [-30 * k, 0, -20], head: [-10 * k, 0, 0] }, o);
  }
}

// ---------- คลิปต่อสู้ (Keyframe) ----------
const S = STANCE;
export const CLIPS: Record<string, Clip> = {
  // ท่าอุปกรณ์ใหม่
  gunshot: mkClip(0.4, S, [
    [0, { ...S, armR: [-84, 0, -4], foreR: [-8, 0, 0] }], [0.1, { ...S, chest: [0, -14, 0], armR: [-88, 0, -4], foreR: [-4, 0, 0] }, 'out'],
    [0.18, { ...S, chest: [-8, -14, 0], armR: [-108, 0, -4], foreR: [-22, 0, 0] }, 'snap'], [0.4, { ...S, armR: [-84, 0, -4], foreR: [-8, 0, 0] }],
  ]),
  cast: mkClip(0.65, S, [
    [0, { ...S }], [0.2, { ...S, chest: [-10, 10, 0], armR: [-140, 0, -18], foreR: [-30, 0, 0], armL: [-60, 0, 36], foreL: [-60, 0, 0] }, 'out'],
    [0.34, { ...S, chest: [14, -16, 0], armR: [-72, 0, -6], foreR: [-8, 0, 0], armL: [-20, 0, 30], thighL: [-40, 0, 6], shinL: [34, 0, 0] }, 'snap'], [0.65, { ...S }],
  ]),
  thrust: mkClip(0.62, S, [
    [0, { ...S }], [0.16, { ...S, chest: [4, -28, 0], armR: [10, 0, -20], foreR: [-95, 0, 0], armL: [-60, 0, 10], foreL: [-30, 0, 0] }, 'out'],
    [0.28, { ...S, z: 0.28, chest: [10, 22, 0], head: [0, -16, 0], armR: [-82, 0, -4], foreR: [-6, 0, 0], armL: [-20, 0, 22], thighL: [-52, 0, 6], shinL: [44, 0, 0], thighR: [32, 0, -6] }, 'snap'], [0.62, { ...S }],
  ]),
  bowdraw: mkClip(0.5, S, [
    [0, { ...S }], [0.3, { y: -0.08, chest: [0, 34, 0], head: [0, -30, 0], armL: [-88, -30, 6], foreL: [-4, 0, 0], armR: [-82, 30, -20], foreR: [-135, 0, 0], thighL: [-22, 0, 6], shinL: [22, 0, 0], thighR: [16, 0, -8], shinR: [22, 0, 0] }, 'out'],
    [0.5, { y: -0.1, chest: [0, 40, 0], head: [0, -34, 0], armL: [-90, -36, 6], foreL: [-2, 0, 0], armR: [-84, 34, -22], foreR: [-142, 0, 0], thighL: [-22, 0, 6], shinL: [22, 0, 0], thighR: [16, 0, -8], shinR: [22, 0, 0] }],
  ]),
  bowshot: mkClip(0.45, S, [
    [0, { ...S, chest: [0, 38, 0], head: [0, -32, 0], armL: [-90, -34, 6], foreL: [-2, 0, 0], armR: [-84, 32, -20], foreR: [-138, 0, 0] }],
    [0.12, { ...S, chest: [-4, 40, 0], head: [0, -32, 0], armL: [-92, -36, 6], foreL: [-2, 0, 0], armR: [-60, 20, -50], foreR: [-90, 0, 0] }, 'snap'], [0.45, { ...S }],
  ]),
  punchR: mkClip(0.55, S, [
    [0, { ...S, armR: [-42, 0, -12], foreR: [-112, 0, 0], armL: [-55, 0, 12], foreL: [-100, 0, 0] }], [0.14, { ...S, z: 0.18, chest: [8, 30, 0], head: [0, -22, 0], armR: [-92, 0, -4], foreR: [-6, 0, 0], armL: [-40, 0, 16], foreL: [-115, 0, 0], thighL: [-46, 0, 7], shinL: [40, 0, 0] }, 'snap'], [0.55, { ...S, armR: [-42, 0, -12], foreR: [-112, 0, 0], armL: [-55, 0, 12], foreL: [-100, 0, 0] }],
  ]),
  punchL: mkClip(0.55, S, [
    [0, { ...S, armR: [-42, 0, -12], foreR: [-112, 0, 0], armL: [-55, 0, 12], foreL: [-100, 0, 0] }], [0.14, { ...S, z: 0.18, chest: [8, -34, 0], head: [0, 24, 0], armL: [-92, 0, 4], foreL: [-6, 0, 0], armR: [-36, 0, -18], foreR: [-118, 0, 0], thighR: [-20, 0, -8], shinR: [34, 0, 0] }, 'snap'], [0.55, { ...S, armR: [-42, 0, -12], foreR: [-112, 0, 0], armL: [-55, 0, 12], foreL: [-100, 0, 0] }],
  ]),
  flurry: mkClip(0.28, S, [
    [0, { ...S, chest: [8, -34, 0], head: [0, 24, 0], armL: [-92, 0, 4], foreL: [-6, 0, 0], armR: [-36, 0, -18], foreR: [-118, 0, 0], thighR: [-20, 0, -8], shinR: [34, 0, 0] }], [0.14, { ...S, chest: [8, 30, 0], head: [0, -22, 0], armR: [-92, 0, -4], foreR: [-6, 0, 0], armL: [-40, 0, 16], foreL: [-115, 0, 0], thighL: [-46, 0, 7], shinL: [40, 0, 0] }, 'snap'], [0.28, { ...S, chest: [8, -34, 0], head: [0, 24, 0], armL: [-92, 0, 4], foreL: [-6, 0, 0], armR: [-36, 0, -18], foreR: [-118, 0, 0], thighR: [-20, 0, -8], shinR: [34, 0, 0] }, 'snap'],
  ]),
  bash: mkClip(0.62, S, [
    [0, { ...S }], [0.16, { ...S, chest: [0, 30, 0], armL: [-30, 30, 10], foreL: [-110, 0, 0] }, 'out'],
    [0.28, { ...S, z: 0.3, chest: [14, -24, 0], head: [0, 18, 0], armL: [-86, -6, 8], foreL: [-24, 0, 0], thighL: [-54, 0, 6], shinL: [46, 0, 0], thighR: [30, 0, -6] }, 'snap'], [0.62, { ...S }],
  ]),
  draw: mkClip(0.6, S, [
    [0, { ...REST, y: 0 }],
    [0.16, { y: -0.04, pelvis: [0, 8, 0], chest: [4, 14, 0], armR: [-52, 20, 30], foreR: [-80, 0, 0], handR: [0, 0, 0], armL: [-20, 0, 25], foreL: [-30, 0, 0], thighL: [-8, 0, 0] }],
    [0.28, { y: -0.05, pelvis: [0, 8, 0], chest: [5, 18, 0], armR: [-62, 20, 36], foreR: [-92, 0, 0], armL: [-22, 0, 25], foreL: [-34, 0, 0] }, 'out'],
    [0.44, { ...S, armR: [-64, -10, -22], foreR: [-50, 0, 0], handR: [-30, 0, 0], chest: [4, -16, 0], pelvis: [0, -18, 0] }, 'out'],
    [0.6, { ...S }],
  ]),
  sheathe: mkClip(0.65, S, [
    [0, { ...S }],
    [0.18, { ...S, armR: [-30, 10, -10], foreR: [-70, 0, 0], handR: [0, 0, 0], chest: [4, 10, 0] }],
    [0.36, { y: -0.04, pelvis: [0, 8, 0], chest: [4, 16, 0], armR: [-60, 20, 34], foreR: [-92, 0, 0], handR: [0, 0, 0], armL: [-22, 0, 25], foreL: [-34, 0, 0] }],
    [0.65, { ...REST, y: 0 }],
  ]),
  a1: mkClip(0.6, S, [
    [0, { ...S }],
    [0.17, { y: -0.1, pelvis: [0, -32, 0], spine: [6, -16, 0], chest: [6, -42, -3], armR: [-52, -12, -64], foreR: [-30, 0, 0], handR: [-10, 0, 0], armL: [-10, 0, 34], foreL: [-24, 0, 0], thighL: [-16, 0, 6], thighR: [24, 0, -8], shinR: [32, 0, 0], head: [0, 36, 0] }, 'out'],
    [0.31, { y: -0.14, z: 0.16, pelvis: [0, 28, 0], spine: [8, 14, 0], chest: [6, 44, 2], armR: [-62, 14, 16], foreR: [-16, 0, 0], handR: [-6, 0, 0], armL: [-34, 0, 36], foreL: [-60, 0, 0], thighL: [-44, 0, 6], shinL: [38, 0, 0], thighR: [30, 0, -6], shinR: [22, 0, 0], head: [0, -30, 0] }, 'snap'],
    [0.6, { ...S }],
  ]),
  a2: mkClip(0.6, S, [
    [0, { ...S, pelvis: [0, 18, 0], chest: [6, 36, 0], armR: [-62, 14, 16], foreR: [-16, 0, 0] }],
    [0.16, { y: -0.1, pelvis: [0, 30, 0], spine: [6, 14, 0], chest: [6, 46, 0], armR: [-60, 16, 26], foreR: [-34, 0, 0], handR: [-14, 0, 0], armL: [-20, 0, 30], thighR: [-16, 0, -6], thighL: [26, 0, 8], shinL: [34, 0, 0], head: [0, -36, 0] }, 'out'],
    [0.3, { y: -0.14, z: 0.18, pelvis: [0, -30, 0], spine: [8, -14, 0], chest: [8, -48, 0], armR: [-52, -14, -66], foreR: [-22, 0, 0], handR: [-6, 0, 0], thighR: [-48, 0, -6], shinR: [40, 0, 0], thighL: [30, 0, 8], shinL: [22, 0, 0], head: [0, 32, 0] }, 'snap'],
    [0.6, { ...S }],
  ]),
  a3: mkClip(0.65, S, [
    [0, { ...S }],
    [0.2, { y: -0.2, pelvis: [0, -26, 0], spine: [16, -10, 0], chest: [18, -30, 8], armR: [-14, -6, -20], foreR: [-26, 0, 0], handR: [10, 0, 0], thighL: [-30, 0, 8], shinL: [56, 0, 0], thighR: [20, 0, -8], shinR: [50, 0, 0] }, 'out'],
    [0.36, { y: -0.08, z: 0.2, pelvis: [0, 24, 0], spine: [-4, 14, 0], chest: [-8, 36, -6], armR: [-150, 10, -22], foreR: [-30, 0, 0], handR: [-10, 0, 0], thighL: [-40, 0, 6], shinL: [26, 0, 0], thighR: [22, 0, -6], shinR: [18, 0, 0], head: [-12, -20, 0] }, 'snap'],
    [0.65, { ...S }],
  ]),
  a4: mkClip(0.95, S, [
    [0, { ...S }],
    [0.24, { y: -0.22, pelvis: [0, -40, 0], spine: [12, -20, 0], chest: [14, -56, 0], armR: [-60, -20, -70], foreR: [-24, 0, 0], handR: [-6, 0, 0], thighL: [-30, 0, 8], shinL: [60, 0, 0], thighR: [20, 0, -8], shinR: [56, 0, 0], head: [0, 40, 0] }, 'out'],
    [0.5, { y: -0.14, z: 0.24, yaw: -360, pelvis: [0, 40, 0], spine: [8, 20, 0], chest: [10, 56, 0], armR: [-80, 10, 8], foreR: [-8, 0, 0], handR: [-6, 0, 0], thighL: [-50, 0, 8], shinL: [40, 0, 0], thighR: [34, 0, -6], shinR: [24, 0, 0], head: [0, -36, 0] }, 'snap'],
    [0.95, { ...S, yaw: -360 }],
  ]),
  heavy: mkClip(0.9, S, [
    [0, { ...S }],
    [0.3, { y: 0.0, pelvis: [0, -10, 0], spine: [-10, 0, 0], chest: [-14, -8, 0], armR: [-168, 0, -14], foreR: [-22, 0, 0], handR: [-20, 0, 0], armL: [-150, 0, 20], foreL: [-30, 0, 0], thighL: [-14, 0, 6], shinL: [20, 0, 0], thighR: [10, 0, -6], shinR: [14, 0, 0], head: [-10, 0, 0] }, 'out'],
    [0.42, { y: -0.26, z: 0.22, pelvis: [0, 6, 0], spine: [22, 0, 0], chest: [26, 4, 0], armR: [-52, 0, -8], foreR: [-14, 0, 0], handR: [-10, 0, 0], armL: [-46, 0, 14], foreL: [-30, 0, 0], thighL: [-60, 0, 6], shinL: [68, 0, 0], thighR: [30, 0, -6], shinR: [48, 0, 0], head: [10, 0, 0] }, 'snap'],
    [0.9, { ...S }],
  ]),
  charge: mkClip(1, S, [
    [0, { ...S }],
    [0.3, { y: -0.14, pelvis: [0, -24, 0], spine: [-6, -10, 0], chest: [-8, -30, 0], armR: [-120, -10, -40], foreR: [-40, 0, 0], handR: [-20, 0, 0], armL: [-40, 0, 30], thighL: [-30, 0, 6], shinL: [40, 0, 0], thighR: [20, 0, -6], shinR: [40, 0, 0] }, 'out'],
    [1, { y: -0.17, pelvis: [0, -26, 0], spine: [-8, -12, 0], chest: [-10, -32, 0], armR: [-124, -10, -42], foreR: [-42, 0, 0], handR: [-20, 0, 0], armL: [-40, 0, 30], thighL: [-30, 0, 6], shinL: [44, 0, 0], thighR: [20, 0, -6], shinR: [44, 0, 0] }],
  ]),
  dashatk: mkClip(0.65, S, [
    [0, { ...S }],
    [0.14, { y: -0.18, pelvis: [0, -30, 0], spine: [8, -12, 0], chest: [10, -30, 0], armR: [-44, 0, -22], foreR: [-120, 0, 0], handR: [-20, 0, 0], armL: [-40, 0, 40], thighL: [-30, 0, 6], shinL: [50, 0, 0], thighR: [34, 0, -8], shinR: [50, 0, 0] }, 'out'],
    [0.28, { y: -0.2, z: 0.3, pelvis: [0, 10, 0], spine: [14, 8, 0], chest: [22, 14, 0], armR: [-84, 2, -4], foreR: [-4, 0, 0], handR: [-26, 0, 0], armL: [-20, 0, 50], thighL: [-62, 0, 6], shinL: [60, 0, 0], thighR: [48, 0, -6], shinR: [20, 0, 0] }, 'snap'],
    [0.65, { ...S }],
  ]),
  jumpatk: mkClip(0.6, S, [
    [0, { ...S, y: 0.02, thighL: [-40, 0, 6], shinL: [60, 0, 0], thighR: [10, 0, -6], shinR: [60, 0, 0] }],
    [0.16, { y: 0.05, spine: [-6, 0, 0], chest: [-10, 0, 0], armR: [-160, 0, -16], foreR: [-30, 0, 0], handR: [-14, 0, 0], armL: [-130, 0, 30], thighL: [-40, 0, 6], shinL: [60, 0, 0], thighR: [10, 0, -6], shinR: [60, 0, 0] }, 'out'],
    [0.3, { y: -0.12, spine: [24, 0, 0], chest: [24, 0, 0], armR: [-50, 0, -10], foreR: [-12, 0, 0], handR: [-10, 0, 0], armL: [-40, 0, 30], thighL: [-30, 0, 6], shinL: [50, 0, 0], thighR: [-20, 0, -6], shinR: [50, 0, 0] }, 'snap'],
    [0.6, { ...S, y: -0.2, thighL: [-60, 0, 6], shinL: [80, 0, 0], thighR: [-50, 0, -6], shinR: [80, 0, 0] }],
  ]),
  counter: mkClip(0.7, S, [
    [0, { ...S }],
    [0.2, { y: -0.2, pelvis: [0, -50, 0], spine: [10, -20, 0], chest: [10, -50, 0], armR: [-40, 0, -60], foreR: [-20, 0, 0], handR: [-10, 0, 0], thighL: [-40, 0, 6], shinL: [60, 0, 0], thighR: [20, 0, -8], shinR: [60, 0, 0], head: [0, 50, 0] }, 'out'],
    [0.34, { y: -0.12, z: 0.25, yaw: -180, pelvis: [0, 40, 0], spine: [10, 20, 0], chest: [14, 56, 0], armR: [-84, 10, 8], foreR: [-10, 0, 0], handR: [-10, 0, 0], thighL: [-50, 0, 6], shinL: [40, 0, 0], thighR: [34, 0, -6], shinR: [24, 0, 0] }, 'snap'],
    [0.7, { ...S, yaw: -180 }],
  ]),
  skillslash: mkClip(0.6, S, [
    [0, { ...S }],
    [0.2, { y: -0.14, pelvis: [0, -34, 0], spine: [8, -16, 0], chest: [8, -48, 0], armR: [-60, -10, -70], foreR: [-26, 0, 0], handR: [-10, 0, 0], armL: [-10, 0, 40], thighL: [-20, 0, 6], thighR: [26, 0, -8], shinR: [34, 0, 0], head: [0, 40, 0] }, 'out'],
    [0.34, { y: -0.18, z: 0.2, pelvis: [0, 34, 0], spine: [10, 16, 0], chest: [10, 52, 0], armR: [-80, 20, 20], foreR: [-8, 0, 0], handR: [-6, 0, 0], armL: [-40, 0, 40], thighL: [-50, 0, 6], shinL: [40, 0, 0], thighR: [36, 0, -6], shinR: [22, 0, 0] }, 'snap'],
    [0.6, { ...S }],
  ]),
  tempest: mkClip(1.2, S, [
    [0, { ...S }],
    [0.12, { y: -0.2, chest: [6, 0, 0], armR: [-86, 0, -6], foreR: [-4, 0, 0], handR: [-30, 0, 0], armL: [-30, 0, 60], thighL: [-20, 0, 12], shinL: [40, 0, 0], thighR: [10, 0, -12], shinR: [40, 0, 0] }, 'out'],
    [1.0, { y: -0.2, yaw: -1500, chest: [8, 0, 0], armR: [-86, 0, -6], foreR: [-4, 0, 0], handR: [-30, 0, 0], armL: [-30, 0, 60], thighL: [-20, 0, 12], shinL: [40, 0, 0], thighR: [10, 0, -12], shinR: [40, 0, 0] }, 'lin'],
    [1.2, { ...S, yaw: -1500 }],
  ]),
  vstance: mkClip(1, S, [
    [0, { ...S }],
    [0.2, { y: -0.22, pelvis: [0, -40, 0], spine: [10, -10, 0], chest: [8, -30, 0], armR: [-10, 0, -40], foreR: [-30, 0, 0], handR: [-30, 0, 0], armL: [-70, 0, 20], foreL: [-60, 0, 0], thighL: [-34, 0, 6], shinL: [50, 0, 0], thighR: [24, 0, -8], shinR: [60, 0, 0], head: [8, 30, 0] }, 'out'],
    [1, { y: -0.24, pelvis: [0, -42, 0], spine: [10, -10, 0], chest: [8, -32, 0], armR: [-10, 0, -40], foreR: [-30, 0, 0], handR: [-30, 0, 0], armL: [-70, 0, 20], foreL: [-60, 0, 0], thighL: [-34, 0, 6], shinL: [54, 0, 0], thighR: [24, 0, -8], shinR: [64, 0, 0], head: [8, 30, 0] }],
  ]),
  ultcharge: mkClip(1, S, [
    [0, { ...S }],
    [0.5, { y: -0.1, pelvis: [0, -10, 0], chest: [-12, 0, 0], head: [-18, 0, 0], armR: [-172, 0, -10], foreR: [-16, 0, 0], handR: [-24, 0, 0], armL: [-160, 0, 14], foreL: [-26, 0, 0], thighL: [-20, 0, 8], shinL: [26, 0, 0], thighR: [14, 0, -8], shinR: [24, 0, 0] }, 'out'],
    [1, { y: -0.1, pelvis: [0, -10, 0], chest: [-14, 0, 0], head: [-20, 0, 0], armR: [-174, 0, -10], foreR: [-16, 0, 0], handR: [-24, 0, 0], armL: [-160, 0, 14], foreL: [-26, 0, 0], thighL: [-20, 0, 8], shinL: [26, 0, 0], thighR: [14, 0, -8], shinR: [24, 0, 0] }],
  ]),
  block: mkClip(0.3, S, [
    [0, { ...S }],
    [0.15, { y: -0.12, pelvis: [0, -16, 0], spine: [8, 0, 0], chest: [6, -10, 0], armR: [-70, 20, -30], foreR: [-100, 0, 0], handR: [-30, 0, 0], armL: [-60, 0, 20], foreL: [-90, 0, 0], thighL: [-26, 0, 6], shinL: [36, 0, 0], thighR: [16, 0, -8], shinR: [34, 0, 0], head: [6, 0, 0] }, 'out'],
    [0.3, { y: -0.13, pelvis: [0, -16, 0], spine: [8, 0, 0], chest: [6, -10, 0], armR: [-70, 20, -30], foreR: [-100, 0, 0], handR: [-30, 0, 0], armL: [-60, 0, 20], foreL: [-90, 0, 0], thighL: [-26, 0, 6], shinL: [38, 0, 0], thighR: [16, 0, -8], shinR: [36, 0, 0], head: [6, 0, 0] }],
  ]),
  parry: mkClip(0.35, S, [
    [0, { ...S, armR: [-70, 20, -30], foreR: [-100, 0, 0] }],
    [0.12, { y: -0.12, chest: [6, 24, 0], pelvis: [0, 10, 0], armR: [-80, 0, 40], foreR: [-30, 0, 0], handR: [-10, 0, 0], thighL: [-30, 0, 6], shinL: [36, 0, 0] }, 'snap'],
    [0.35, { ...S }],
  ]),
  hit: mkClip(0.32, S, [
    [0, { ...S, y: -0.07, spine: [-16, 0, 0], chest: [-10, 6, 0], head: [-22, 0, 0], armR: [-20, 0, -30], armL: [-20, 0, 30], pelvis: [0, -12, 4] }],
    [0.12, { ...S, y: -0.12, spine: [-22, 0, 0], chest: [-14, 8, 0], head: [-28, 0, 0], armR: [-20, 0, -40], foreR: [-30, 0, 0], armL: [-14, 0, 40], z: -0.12 }, 'out'],
    [0.32, { ...S }],
  ]),
  stagger: mkClip(1.0, S, [
    [0, { ...S, spine: [-20, 0, 0], head: [-24, 0, 0] }],
    [0.2, { y: -0.3, spine: [28, 0, 0], chest: [24, 0, 0], head: [24, 0, 0], armR: [-6, 0, -20], foreR: [-14, 0, 0], armL: [-6, 0, 20], foreL: [-14, 0, 0], thighL: [-50, 0, 6], shinL: [70, 0, 0], thighR: [-30, 0, -6], shinR: [70, 0, 0] }, 'out'],
    [0.75, { y: -0.3, spine: [30, 0, 0], chest: [26, 0, 0], head: [26, 0, 0], armR: [-6, 0, -20], foreR: [-14, 0, 0], armL: [-6, 0, 20], foreL: [-14, 0, 0], thighL: [-50, 0, 6], shinL: [70, 0, 0], thighR: [-30, 0, -6], shinR: [70, 0, 0] }],
    [1.0, { ...S }],
  ]),
  knock: mkClip(0.9, S, [
    [0, { ...S, spine: [-20, 0, 0] }],
    [0.25, { y: -0.2, z: -0.1, pitch: -50, spine: [-10, 0, 0], head: [-20, 0, 0], armR: [-80, 0, -50], armL: [-80, 0, 50], thighL: [-20, 0, 6], shinL: [40, 0, 0], thighR: [-10, 0, -6], shinR: [40, 0, 0] }, 'out'],
    [0.5, { y: -0.7, pitch: -90, spine: [0, 0, 0], head: [-6, 0, 0], armR: [-10, 0, -30], armL: [-10, 0, 30], thighL: [-10, 0, 6], shinL: [20, 0, 0], thighR: [-6, 0, -6], shinR: [16, 0, 0] }, 'in'],
    [0.7, { y: -0.78, pitch: -90, armR: [-10, 0, -30], armL: [-10, 0, 30], thighL: [-6, 0, 6], shinL: [14, 0, 0], thighR: [-4, 0, -6], shinR: [10, 0, 0] }, 'out'],
    [0.9, { y: -0.78, pitch: -90, armR: [-10, 0, -30], armL: [-10, 0, 30], thighL: [-6, 0, 6], shinL: [14, 0, 0], thighR: [-4, 0, -6], shinR: [10, 0, 0] }],
  ]),
  getup: mkClip(0.7, S, [
    [0, { y: -0.78, pitch: -90, armR: [-10, 0, -30], armL: [-10, 0, 30] }],
    [0.35, { y: -0.4, pitch: -30, spine: [30, 0, 0], thighL: [-90, 0, 6], shinL: [100, 0, 0], thighR: [-20, 0, -6], shinR: [110, 0, 0], armR: [-50, 0, -30], armL: [-50, 0, 30] }],
    [0.7, { ...S }],
  ]),
  death: mkClip(1.5, S, [
    [0, { ...S, spine: [-16, 0, 0], head: [-20, 0, 0] }],
    [0.45, { y: -0.5, spine: [24, 0, 0], chest: [20, 0, 0], head: [30, 0, 0], armR: [-10, 0, -20], foreR: [-20, 0, 0], armL: [-10, 0, 20], foreL: [-10, 0, 0], thighL: [-95, 0, 6], shinL: [105, 0, 0], thighR: [10, 0, -6], shinR: [120, 0, 0] }, 'out'],
    [1.05, { y: -0.78, pitch: -90, spine: [0, 0, 0], head: [-8, 0, 0], armR: [-10, 0, -40], armL: [-10, 0, 40], foreR: [-10, 0, 0], thighL: [-8, 0, 8], shinL: [20, 0, 0], thighR: [-4, 0, -8], shinR: [16, 0, 0] }, 'in'],
    [1.5, { y: -0.8, pitch: -90, armR: [-10, 0, -40], armL: [-10, 0, 40], thighL: [-6, 0, 8], shinL: [14, 0, 0], thighR: [-2, 0, -8], shinR: [10, 0, 0] }, 'out'],
  ]),
  victory: mkClip(1.8, S, [
    [0, { ...S }],
    [0.4, { y: -0.04, chest: [-8, 0, 0], head: [-14, 0, 0], armR: [-172, 0, -22], foreR: [-16, 0, 0], handR: [-30, 0, 0], armL: [-20, 0, 30], thighL: [-16, 0, 8], shinL: [14, 0, 0], thighR: [6, 0, -8], shinR: [14, 0, 0], pelvis: [0, 0, 0] }, 'out'],
    [1.8, { y: -0.03, chest: [-10, 0, 0], head: [-16, 0, 0], armR: [-176, 0, -22], foreR: [-16, 0, 0], handR: [-30, 0, 0], armL: [-20, 0, 30], thighL: [-16, 0, 8], shinL: [14, 0, 0], thighR: [6, 0, -8], shinR: [14, 0, 0] }],
  ]),
  roll: mkClip(0.62, S, [
    [0, { ...S }],
    [0.1, { y: -0.25, spine: [40, 0, 0], chest: [20, 0, 0], head: [30, 0, 0], thighL: [-100, 0, 0], shinL: [110, 0, 0], thighR: [-100, 0, 0], shinR: [110, 0, 0], armR: [-60, 0, -20], foreR: [-70, 0, 0], armL: [-60, 0, 20], foreL: [-70, 0, 0] }, 'out'],
    [0.5, { y: -0.3, pitch: 360, spine: [50, 0, 0], chest: [24, 0, 0], head: [34, 0, 0], thighL: [-110, 0, 0], shinL: [120, 0, 0], thighR: [-110, 0, 0], shinR: [120, 0, 0], armR: [-60, 0, -20], foreR: [-70, 0, 0], armL: [-60, 0, 20], foreL: [-70, 0, 0] }, 'lin'],
    [0.62, { ...S, y: -0.15, pitch: 360 }],
  ]),
  sidestep: mkClip(0.4, S, [
    [0, { ...S }],
    [0.12, { y: -0.14, chest: [8, 0, -14], spine: [0, 0, -8], thighL: [-20, 0, 25], shinL: [60, 0, 0], thighR: [-10, 0, 30], shinR: [20, 0, 0] }, 'out'],
    [0.4, { ...S }],
  ]),
  // ---- ศัตรู ----
  shoot: mkClip(1.0, S, [
    [0, { ...S, pelvis: [0, -50, 0], chest: [2, -30, 0], armL: [-86, 0, 6], foreL: [-4, 0, 0], armR: [-60, 10, -40], foreR: [-30, 0, 0], handR: [0, 0, 0], thighL: [-14, 0, 12], thighR: [14, 0, -12] }],
    [0.6, { ...S, pelvis: [0, -50, 0], chest: [2, -30, 0], armL: [-88, 0, 6], foreL: [-4, 0, 0], armR: [-76, 40, -56], foreR: [-120, 0, 0], handR: [0, 0, 0], thighL: [-14, 0, 12], thighR: [14, 0, -12] }, 'out'],
    [0.7, { ...S, pelvis: [0, -50, 0], chest: [2, -30, 0], armL: [-88, 0, 6], foreL: [-4, 0, 0], armR: [-60, 0, -66], foreR: [-20, 0, 0], handR: [0, 0, 0], thighL: [-14, 0, 12], thighR: [14, 0, -12] }, 'snap'],
    [1.0, { ...S }],
  ]),
  slam: mkClip(1.5, S, [
    [0, { ...S }],
    [0.9, { y: 0.1, spine: [-20, 0, 0], chest: [-26, 0, 0], head: [-14, 0, 0], armR: [-178, 0, -14], armL: [-178, 0, 14], foreR: [-14, 0, 0], foreL: [-14, 0, 0], thighL: [-12, 0, 8], thighR: [8, 0, -8] }, 'out'],
    [1.05, { y: -0.35, z: 0.2, spine: [40, 0, 0], chest: [30, 0, 0], head: [14, 0, 0], armR: [-40, 0, -10], armL: [-40, 0, 10], foreR: [-14, 0, 0], foreL: [-14, 0, 0], thighL: [-50, 0, 8], shinL: [60, 0, 0], thighR: [20, 0, -8], shinR: [50, 0, 0] }, 'snap'],
    [1.5, { ...S }],
  ]),
  stab2: mkClip(0.8, S, [
    [0, { ...S }],
    [0.3, { y: -0.2, pelvis: [0, -24, 0], chest: [10, -30, 0], armR: [-40, 0, -50], foreR: [-30, 0, 0], armL: [-40, 0, 50], foreL: [-30, 0, 0], thighL: [-30, 0, 6], shinL: [50, 0, 0], thighR: [26, 0, -6], shinR: [50, 0, 0] }, 'out'],
    [0.42, { y: -0.2, z: 0.3, pelvis: [0, 20, 0], chest: [14, 40, 0], armR: [-74, 14, 18], foreR: [-8, 0, 0], armL: [-74, -14, -18], foreL: [-8, 0, 0], thighL: [-50, 0, 6], shinL: [50, 0, 0] }, 'snap'],
    [0.8, { ...S }],
  ]),
  roar: mkClip(1.4, S, [
    [0, { ...S }],
    [0.4, { y: 0.0, chest: [-24, 0, 0], head: [-30, 0, 0], armR: [-30, 0, -70], armL: [-30, 0, 70], foreR: [-30, 0, 0], foreL: [-30, 0, 0] }, 'out'],
    [1.0, { y: 0.0, chest: [-26, 0, 0], head: [-32, 0, 0], armR: [-30, 0, -74], armL: [-30, 0, 74], foreR: [-30, 0, 0], foreL: [-30, 0, 0] }],
    [1.4, { ...S }],
  ]),
};

// ===================== Rig =====================
export interface Chain { segs: THREE.Group[]; th: number[]; om: number[]; ph: number[]; po: number[]; k: number; d: number; ac: number; fz: number; fx: number; ft: number; sw: number; wf: number; w0: number; grow: number }
export interface Rig { blob?: THREE.Mesh;
  root: THREE.Group; body: THREE.Group; j: Record<string, THREE.Group>; pose: Float32Array;
  weapon: THREE.Group | null; mountR: THREE.Object3D; mountL: THREE.Object3D; sheath: THREE.Object3D | null; tip: THREE.Object3D; base: THREE.Object3D; tip2?: THREE.Object3D;
  chains: Chain[]; flashMats: THREE.Material[]; mats: Record<string, THREE.Material>; eyeMats: THREE.MeshBasicMaterial[]; kind: string; scale: number; glowCol: number; weaponGlow: THREE.MeshBasicMaterial[]; dual: boolean; vis: THREE.Object3D; swordInHand: boolean;
  extra?: (dt: number, vx: number, vz: number, turn: number, t: number) => void;
}

interface Prof {
  s: number; bulk: number; armor: number; trim: number; cloth: number; skin: number; glow: number; weapon: string; helm: boolean; horns: number; spikes: boolean; gem: boolean; cape: boolean; hood: boolean; stone: boolean; scarf: boolean; blade: number; bw: number; bl: number; slim: number; leather: number; ar: number; hair?: boolean;
}
const PROF: Record<string, Prof> = {
  player: { s: 1, bulk: 1, armor: 0x15161e, trim: 0xe3b449, cloth: 0xb0202f, skin: 0xf4cfb0, glow: 0x59d6ff, weapon: 'sword', helm: false, horns: 0, spikes: false, gem: true, cape: true, hood: false, stone: false, scarf: true, blade: 0xe6eef8, bw: 0.045, bl: 1.05, slim: 1, leather: 0x4a2e1c, ar: 0.35, hair: true },
  knight: { s: 1.0, bulk: 1.12, armor: 0x101016, trim: 0xd1a33d, cloth: 0x2a0f1a, skin: 0x222230, glow: 0xff2a2a, weapon: 'sword', helm: true, horns: 1, spikes: true, gem: true, cape: true, hood: false, stone: false, scarf: false, blade: 0x9aa0ad, bw: 0.05, bl: 1.0, slim: 1, leather: 0x2a1a14, ar: 0.4 },
  archer: { s: 0.98, bulk: 0.9, armor: 0x17131f, trim: 0x8a5cff, cloth: 0x14101c, skin: 0x2a2236, glow: 0xb06cff, weapon: 'bow', helm: false, horns: 0, spikes: false, gem: false, cape: true, hood: true, stone: false, scarf: false, blade: 0xb06cff, bw: 0.04, bl: 1, slim: 0.9, leather: 0x241a2a, ar: 0.5 },
  assassin: { s: 0.88, bulk: 0.86, armor: 0x16141c, trim: 0x992244, cloth: 0x201018, skin: 0x2c2430, glow: 0xff3a5a, weapon: 'dagger2', helm: false, horns: 0, spikes: false, gem: false, cape: false, hood: true, stone: false, scarf: true, blade: 0xcdd3e0, bw: 0.03, bl: 0.5, slim: 0.85, leather: 0x2a1a1a, ar: 0.5 },
  guardian: { s: 1.0, bulk: 1.9, armor: 0x6c7078, trim: 0x4e535c, cloth: 0x3a3e46, skin: 0x5c6068, glow: 0x4ad8ff, weapon: 'none', helm: false, horns: 0, spikes: false, gem: true, cape: false, hood: false, stone: true, scarf: false, blade: 0, bw: 0, bl: 0, slim: 1, leather: 0x3a3e46, ar: 0.95 },
  elite: { s: 1, bulk: 1.28, armor: 0x14090e, trim: 0xe0b040, cloth: 0x8a1020, skin: 0x2a1a20, glow: 0xff3030, weapon: 'greatsword', helm: true, horns: 2, spikes: true, gem: true, cape: true, hood: false, stone: false, scarf: false, blade: 0xb8a8b0, bw: 0.075, bl: 1.4, slim: 1, leather: 0x3a1a14, ar: 0.35 },
  mini: { s: 1, bulk: 1.4, armor: 0x0e0e18, trim: 0xe0b040, cloth: 0x5a1070, skin: 0x2a2030, glow: 0xc050ff, weapon: 'greatsword', helm: true, horns: 2, spikes: true, gem: true, cape: true, hood: false, stone: false, scarf: false, blade: 0x8a7ab0, bw: 0.08, bl: 1.5, slim: 1, leather: 0x2a1a30, ar: 0.35 },
  boss_abyss: { s: 1, bulk: 1.5, armor: 0x08080f, trim: 0xe9b948, cloth: 0x3a0a6a, skin: 0x2a1a38, glow: 0x9a50ff, weapon: 'greatsword', helm: true, horns: 3, spikes: true, gem: true, cape: true, hood: false, stone: false, scarf: false, blade: 0x7a6aa8, bw: 0.095, bl: 1.7, slim: 1, leather: 0x20102a, ar: 0.3 },
  boss_titan: { s: 1, bulk: 2.1, armor: 0x5a5e66, trim: 0x3e424a, cloth: 0x3a3e46, skin: 0x4c5058, glow: 0xff9a3a, weapon: 'none', helm: false, horns: 0, spikes: false, gem: true, cape: false, hood: false, stone: true, scarf: false, blade: 0, bw: 0, bl: 0, slim: 1, leather: 0x3a3e46, ar: 0.95 },
  boss_phantom: { s: 1, bulk: 1.0, armor: 0x2a0810, trim: 0xd8a860, cloth: 0x7a0c1c, skin: 0xb89898, glow: 0xff2040, weapon: 'katana', helm: false, horns: 1, spikes: true, gem: true, cape: true, hood: false, stone: false, scarf: true, blade: 0xff9aa8, bw: 0.04, bl: 1.3, slim: 0.95, leather: 0x2a0a10, ar: 0.35, hair: true },
  statue: { s: 1, bulk: 1.25, armor: 0x5a6070, trim: 0x3e4452, cloth: 0x4a5060, skin: 0x626878, glow: 0x2a8ac0, weapon: 'greatsword', helm: true, horns: 0, spikes: true, gem: false, cape: false, hood: false, stone: false, scarf: false, blade: 0x707a88, bw: 0.08, bl: 1.5, slim: 1, leather: 0x3a4050, ar: 0.9 },
  dummy: { s: 1, bulk: 1.1, armor: 0x8a6a44, trim: 0xb89a60, cloth: 0xc2a870, skin: 0xc2a870, glow: 0xffaa44, weapon: 'none', helm: false, horns: 0, spikes: false, gem: false, cape: false, hood: false, stone: false, scarf: false, blade: 0, bw: 0, bl: 0, slim: 1, leather: 0x6a4a2a, ar: 0.9 },
};

function mkSword(pr: Prof, rig: Rig, hand: THREE.Object3D, kind: string) {
  const g = new THREE.Group();
  const len = pr.bl, w = pr.bw;
  const steel = metal(pr.blade, 0.2, 0.95), gold = metal(pr.trim, 0.3, 1), lea = toon(pr.leather);
  const gl = glow(pr.glow, 2.4); rig.weaponGlow.push(gl);
  if (kind !== 'katana') {
    const sh = new THREE.Shape(); sh.moveTo(-w, 0); sh.lineTo(-w, len * 0.88); sh.lineTo(0, len); sh.lineTo(w, len * 0.88); sh.lineTo(w, 0); sh.closePath();
    const bg = gc(`blade${len}_${w}`, () => { const e = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 }); e.translate(0, 0, -0.006); return e; });
    const bl = M(bg, steel, g, 0, 0.1, 0); bl.castShadow = true;
    M(box(0.01, len * 0.72, 0.03), gl, g, 0, 0.14 + len * 0.36, 0, { cast: false });
    for (let i = 0; i < 4; i++) M(box(0.022, 0.018, 0.034), gl, g, 0, 0.2 + i * len * 0.17, 0, { cast: false });
  } else {
    const bg = gc(`kat${len}`, () => { const sh = new THREE.Shape(); sh.moveTo(-0.02, 0); sh.lineTo(-0.02, len * 0.9); sh.lineTo(0.012, len); sh.lineTo(0.026, len * 0.9); sh.lineTo(0.02, 0); sh.closePath(); const e = new THREE.ExtrudeGeometry(sh, { depth: 0.01, bevelEnabled: false }); e.translate(0, 0, -0.005); return e; });
    M(bg, steel, g, 0, 0.1, 0); M(box(0.006, len * 0.8, 0.014), gl, g, 0.002, 0.1 + len * 0.45, 0, { cast: false });
  }
  const gw = kind === 'greatsword' ? 0.3 : 0.2;
  M(box(gw, 0.035, 0.055), gold, g, 0, 0.1, 0, { o: false });
  M(cone(0.03, 0.09, 4), gold, g, gw / 2, 0.12, 0, { r: [0, 0, -Math.PI / 2 + 0.3] }); M(cone(0.03, 0.09, 4), gold, g, -gw / 2, 0.12, 0, { r: [0, 0, Math.PI / 2 - 0.3] });
  M(sph(0.03, 8, 6), gl, g, 0, 0.1, 0.03, { cast: false });
  M(cyl(0.022, 0.024, 0.26, 8), lea, g, 0, -0.04, 0);
  for (let i = 0; i < 4; i++) M(tor(0.024, 0.005, 4, 8), gold, g, 0, -0.12 + i * 0.06, 0, { r: [Math.PI / 2, 0, 0] });
  M(sph(0.035, 8, 6), gold, g, 0, -0.18, 0);
  const tip = new THREE.Object3D(); tip.position.set(0, 0.1 + len, 0); g.add(tip);
  const base = new THREE.Object3D(); base.position.set(0, 0.16, 0); g.add(base);
  g.rotation.x = Math.PI - 0.45;
  hand.add(g);
  return { g, tip, base };
}
function mkBow(pr: Prof, rig: Rig, hand: THREE.Object3D) {
  const g = new THREE.Group(); const gl = glow(pr.glow, 2.2); rig.weaponGlow.push(gl);
  const wood = metal(0x2a1c3a, 0.5, 0.4), gold = metal(pr.trim, 0.3, 0.9);
  M(tor(0.55, 0.025, 6, 20, Math.PI), wood, g, 0, 0, 0, { r: [0, 0, Math.PI / 2], o: true });
  M(cyl(0.012, 0.012, 1.1, 4), gl, g, -0.0, 0, 0, { cast: false });
  M(box(0.05, 0.16, 0.05), gold, g, 0.0, 0, 0);
  M(octa(0.05), gl, g, -0.0, 0.57, 0, { cast: false }); M(octa(0.05), gl, g, 0, -0.57, 0, { cast: false });
  g.rotation.set(0, 0, 0); g.position.set(0, -0.04, 0.05);
  const outer = new THREE.Group(); outer.add(g); outer.rotation.x = -Math.PI / 2 * 0 + 0; g.rotation.y = -Math.PI / 2;
  hand.add(outer);
  const tip = new THREE.Object3D(); tip.position.set(0, 0.5, 0); g.add(tip);
  const base = new THREE.Object3D(); g.add(base);
  return { g: outer, tip, base };
}

let blobMat: THREE.MeshBasicMaterial | null = null;
const blobGeo = new THREE.PlaneGeometry(1.15, 1.15).rotateX(-Math.PI / 2);
/** เงานุ่มติดเท้า — ให้ตัวละครดูยืนบนพื้นจริง แม้บนมือถือที่ปิดเงาไว้ */
function addContactShadow(rig: Rig) {
  if (!blobMat) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d')!;
    const g = c.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(0,0,0,0.62)'); g.addColorStop(0.55, 'rgba(0,0,0,0.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    blobMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  }
  const m = new THREE.Mesh(blobGeo, blobMat); m.position.y = 0.035; m.userData.blob = true; m.userData.noMerge = true; m.castShadow = false;
  rig.root.add(m); rig.blob = m;
}
export function buildHumanoid(kind: string, opt: { hair?: number; cape?: number; hairColors?: string[]; capeColors?: string[]; model?: HeroModel } = {}): Rig {
  const rig = buildBody(kind, opt); if (kind !== 'void_decoy') addContactShadow(rig); return rig;
}
function buildBody(kind: string, opt: { hair?: number; cape?: number; hairColors?: string[]; capeColors?: string[]; model?: HeroModel }): Rig {
  if (kind === 'boss_sentry') return buildHero(false);
  if (kind === 'void_decoy') return buildHero(true);
  const pr = PROF[kind] || PROF.knight;
  const root = new THREE.Group(); const body = G3(root, 0, 0.9, 0);
  const rig: Rig = {
    root, body, j: {}, pose: new Float32Array(NP), weapon: null, mountR: null as any, mountL: null as any, sheath: null, tip: null as any, base: null as any,
    chains: [], flashMats: [], mats: {}, eyeMats: [], kind, scale: 1, glowCol: pr.glow, weaponGlow: [], dual: false, vis: body, swordInHand: false,
  };
  const b = pr.bulk, sl = pr.slim;
  const stone = pr.stone;
  const armorM = stone ? new THREE.MeshStandardMaterial({ color: pr.armor, roughness: 0.95, metalness: 0.02, flatShading: true }) : metal(pr.armor, 0.38, 0.7);
  const trimM = stone ? new THREE.MeshStandardMaterial({ color: pr.trim, roughness: 0.9, metalness: 0.05, flatShading: true }) : metal(pr.trim, 0.28, 1);
  const clothM = toon(pr.cloth, { side: THREE.DoubleSide });
  const skinM = stone ? new THREE.MeshStandardMaterial({ color: pr.skin, roughness: 0.95, metalness: 0, flatShading: true }) : toon(pr.skin);
  const leaM = toon(pr.leather);
  const underM = toon(kind === 'player' ? 0x24242e : new THREE.Color(pr.armor).multiplyScalar(1.8).getHex());
  const glowM = glow(pr.glow, 2.4);
  rig.flashMats.push(armorM, trimM, clothM, skinM, leaM, underM);
  rig.mats = { armor: armorM, trim: trimM, cloth: clothM, skin: skinM, glow: glowM };
  rig.eyeMats.push(glowM);

  const mk = (n: string, p: THREE.Object3D, x = 0, y = 0, z = 0, rot: [number, number, number] = [0, 0, 0]) => { const g = G3(p, x, y, z); g.rotation.set(...rot); if (['arm', 'sh', 'fore', 'hand', 'thigh', 'shin', 'foot'].some((s) => n.startsWith(s))) g.rotation.order = 'XYZ'; else g.rotation.order = 'YXZ'; rig.j[n] = g; return g; };
  const o = true;
  const robe = kind === 'player' && !!opt.model && opt.model !== 'classic';
  if (robe) buildRobeHero(rig, mk, opt.model!);
  else {
  // ---------- สะโพก ----------
  const pelvis = mk('pelvis', body, 0, 0.06, 0);
  M(cyl(0.165 * b * sl, 0.145 * b * sl, 0.17, 12), underM, pelvis, 0, 0, 0, { s: [1, 1, 0.78], o });
  M(cyl(0.17 * b * sl, 0.17 * b * sl, 0.05, 14), leaM, pelvis, 0, 0.07, 0, { s: [1, 1, 0.8], o });
  M(box(0.07, 0.06, 0.03), trimM, pelvis, 0, 0.07, 0.14 * b * 0.8);
  M(box(0.05, 0.04, 0.02), glowM, pelvis, 0, 0.07, 0.16 * b * 0.8, { cast: false });
  for (const sx of [-1, 1]) { // กระเป๋าเข็มขัด + แผ่นเกราะข้าง
    M(box(0.06, 0.08, 0.05), leaM, pelvis, sx * 0.16 * b, 0.0, -0.03, { o });
    M(box(0.025 * b, 0.2, 0.15), armorM, pelvis, sx * 0.175 * b * sl, -0.12, 0.0, { r: [0, 0, sx * 0.12], o });
    M(box(0.028 * b, 0.015, 0.15), trimM, pelvis, sx * 0.19 * b * sl, -0.22, 0.0, { r: [0, 0, sx * 0.12] });
  }
  for (let i = -1; i <= 1; i++) { // ผ้ากางเกงเกราะหน้า
    M(box(0.075 * b, 0.22, 0.02), armorM, pelvis, i * 0.08 * b, -0.14, 0.13 * b * 0.8, { r: [0.15, 0, i * 0.08], o });
    M(box(0.075 * b, 0.014, 0.022), trimM, pelvis, i * 0.083 * b, -0.245, 0.145 * b * 0.8, { r: [0.15, 0, i * 0.08] });
  }
  M(box(0.2 * b, 0.28, 0.02), clothM, pelvis, 0, -0.15, -0.13 * b * 0.8, { r: [-0.1, 0, 0] });
  // ---------- ลำตัว ----------
  const spine = mk('spine', pelvis, 0, 0.09, 0);
  M(cyl(0.135 * b * sl, 0.15 * b * sl, 0.2, 12), underM, spine, 0, 0.1, 0, { s: [1, 1, 0.76], o });
  M(cyl(0.14 * b * sl, 0.14 * b * sl, 0.03, 12), trimM, spine, 0, 0.0, 0, { s: [1, 1, 0.78] });
  const chest = mk('chest', spine, 0, 0.2, 0);
  M(cyl(0.2 * b * sl, 0.145 * b * sl, 0.32, 12), armorM, chest, 0, 0.14, 0, { s: [1.0, 1, 0.74], o });
  M(cyl(0.205 * b * sl, 0.2 * b * sl, 0.03, 12), trimM, chest, 0, 0.3, 0, { s: [1, 1, 0.75] });
  // แผ่นอกด้านหน้า
  const cz = 0.148 * b;
  M(box(0.09 * b, 0.26, 0.025), stone ? trimM : trimM, chest, 0, 0.15, cz, { r: [-0.1, 0, 0] });
  for (const sx of [-1, 1]) {
    M(box(0.12 * b, 0.2, 0.03), armorM, chest, sx * 0.09 * b, 0.19, cz * 0.97, { r: [-0.15, sx * -0.35, 0], o });
    M(box(0.12 * b, 0.012, 0.034), trimM, chest, sx * 0.09 * b, 0.09, cz * 0.98, { r: [-0.15, sx * -0.35, 0] });
  }
  if (pr.gem) { M(octa(0.045 * Math.min(b, 1.4), 0), glowM, chest, 0, 0.2, cz + 0.035, { s: [0.8, 1.3, 0.7], cast: false }); M(tor(0.05 * Math.min(b, 1.4), 0.01, 5, 8), trimM, chest, 0, 0.2, cz + 0.02, { s: [0.8, 1.3, 1] }); }
  if (kind === 'player') for (const sx of [-1, 1]) M(box(0.01, 0.17, 0.01), glowM, chest, sx * 0.045, 0.13, cz + 0.02, { cast: false });
  M(cyl(0.12 * b * 0.85, 0.15 * b, 0.07, 12), kind === 'player' ? trimM : armorM, chest, 0, 0.32, 0, { s: [1, 1, 0.82], o }); // ปกคอเสื้อ
  // สายคาดอกเฉียง + หัวเข็มขัด + แผ่นหลังลายทอง + หมุดเกราะ
  M(box(0.035, 0.4, 0.018), leaM, chest, 0.005, 0.13, cz + 0.022, { r: [-0.1, 0, 0.62] });
  M(box(0.055, 0.045, 0.022), trimM, chest, -0.07 * b, 0.07, cz + 0.032, { r: [-0.1, 0, 0.62] });
  M(box(0.2 * b, 0.25, 0.028), armorM, chest, 0, 0.16, -cz * 0.98, { r: [0.08, 0, 0], o });
  M(box(0.014, 0.25, 0.032), trimM, chest, 0, 0.16, -cz * 1.04, { r: [0.08, 0, 0] });
  for (const sx of [-1, 1]) { M(box(0.1 * b, 0.012, 0.032), trimM, chest, sx * 0.048 * b, 0.2, -cz * 1.04, { r: [0.08, 0, sx * 0.55] }); for (const yy of [0.25, 0.12]) M(sph(0.011, 8, 6), trimM, chest, sx * 0.135 * b * sl, yy, cz * 0.9, { cast: false }); }
  // เป้หลัง / ตะขอเสื้อคลุม
  for (const sx of [-1, 1]) M(cyl(0.03, 0.03, 0.015, 8), trimM, chest, sx * 0.12 * b, 0.28, -0.12 * b, { r: [Math.PI / 2, 0, 0] });
  const neck = mk('neck', chest, 0, 0.34, 0);
  M(cyl(0.052 * b * 0.8, 0.058 * b * 0.8, 0.1, 8), skinM, neck, 0, 0.03, 0);
  if (pr.scarf) { // ผ้าพันคอ
    const sc = toon(kind === 'player' ? 0xc4222f : pr.trim, { side: THREE.DoubleSide }); rig.flashMats.push(sc); rig.mats.scarf = sc;
    M(tor(0.075 * b * 0.9, 0.034, 6, 14), sc, neck, 0, 0.0, 0.0, { r: [Math.PI / 2, 0, 0], o });
    M(sph(0.05, 8, 6), sc, neck, 0.06, -0.02, 0.07, { s: [1.2, 1, 0.9], o });
    for (const sx of [-1, 1]) {
      const ch = makeChain(neck, 3, 0.15, () => sc, 0.065 - 0.0, 0.01, [sx * 0.04, -0.02, -0.09 * b], { k: 55, d: 5, ac: 3.5, fz: 0.17, fx: 0.08, ft: 0.05, sw: 0.1, wf: 3 + sx, grow: 1.5 });
      rig.chains.push(ch);
    }
  }
  // ---------- หัว ----------
  const head = mk('head', neck, 0, 0.08, 0);
  const hs = stone ? 0.14 * Math.min(b, 1.2) : 0.125 * (pr.hood || pr.helm ? 1.02 : 1);
  M(sph(hs, 16, 12), skinM, head, 0, 0.12, 0, { s: [0.93, 1.04, 0.96], o });
  if (!stone) M(sph(hs * 0.62, 10, 8), skinM, head, 0, 0.06, 0.04, { s: [0.9, 0.9, 0.9] });
  if (kind === 'player' || kind === 'boss_phantom') {
    const hairHex = kind === 'player' ? (opt.hairColors?.[opt.hair || 0] || '#dfe7f2') : '#1a0c14';
    const hairM = toon(hairHex); rig.mats.hair = hairM; rig.flashMats.push(hairM);
    const eyeC = kind === 'player' ? 0x3aa8ff : 0xff2040;
    const hz = 0.108;
    for (const sx of [-1, 1]) {
      M(sph(1, 10, 8), toon(0xffffff), head, sx * 0.05, 0.115, hz, { s: [0.032, 0.04, 0.012] });
      const iris = glow(eyeC, 1.6); rig.eyeMats.push(iris);
      M(sph(1, 10, 8), iris, head, sx * 0.05, 0.113, hz + 0.006, { s: [0.024, 0.034, 0.01], cast: false });
      M(sph(1, 6, 6), toon(0x0a0a18), head, sx * 0.05, 0.113, hz + 0.011, { s: [0.011, 0.02, 0.006], cast: false });
      M(sph(0.007, 6, 5), toon(0xffffff, { emissive: 0xffffff }), head, sx * 0.05 - 0.01, 0.125, hz + 0.014, { cast: false });
      M(box(0.06, 0.009, 0.012), toon(0x14141c), head, sx * 0.05, 0.16, hz - 0.004, { r: [0, 0, sx * -0.2] });
      M(box(0.045, 0.008, 0.01), hairM, head, sx * 0.052, 0.178, hz - 0.012, { r: [0, 0, sx * 0.22] });
      M(sph(0.022, 6, 5), skinM, head, sx * 0.118, 0.1, -0.005, { s: [0.5, 1.2, 0.9] });
    }
    M(box(0.028, 0.005, 0.01), toon(0x8a3a3a), head, 0, 0.05, 0.116);
    M(cone(0.007, 0.02, 4), skinM, head, 0, 0.085, 0.118, { r: [Math.PI / 2 + 0.3, 0, 0] });
    // ผม
    M(dome(hs * 1.1, 1.95, 16), hairM, head, 0, 0.125, -0.005, { s: [1, 1.02, 1.04], r: [-0.28, 0, 0], o });
    const sp = (x: number, y: number, z: number, rx: number, rz: number, len: number, r: number) => M(cone(r, len, 5), hairM, head, x, y, z, { r: [rx, 0, rz], o });
    for (let i = -2; i <= 2; i++) sp(i * 0.045, 0.225 - Math.abs(i) * 0.012, 0.085, 2.2 - Math.abs(i) * 0.08, i * 0.2, 0.15 - Math.abs(i) * 0.015, 0.032); // ปอยหน้า
    sp(-0.115, 0.11, 0.04, 3.0, 0.15, 0.21, 0.034); sp(0.115, 0.11, 0.04, 3.0, -0.15, 0.21, 0.034);
    sp(-0.13, 0.17, -0.03, 2.6, 0.5, 0.15, 0.03); sp(0.13, 0.17, -0.03, 2.6, -0.5, 0.15, 0.03);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.3; sp(Math.sin(a) * 0.09, 0.22 + Math.cos(i * 2) * 0.02, Math.cos(a) * 0.08 - 0.03, -Math.cos(a) * 0.9 - 0.2, Math.sin(a) * 0.9, 0.2 + (i % 3) * 0.05, 0.04); }
    for (let i = -1; i <= 1; i++) sp(i * 0.05, 0.3, 0.02, -0.4, -i * 0.3, 0.14, 0.035);
    for (const hx of [-0.07, -0.025, 0.025, 0.07]) { // ผมยาวด้านหลัง (secondary motion)
      const ch = makeChain(head, 3, 0.11, () => hairM, 0.038, 0.01, [hx, 0.15, -0.1], { k: 70, d: 5, ac: 2.6, fz: 0.12, fx: 0.06, ft: 0.05, sw: 0.06, wf: 2 + hx * 10, grow: 1.3 });
      rig.chains.push(ch);
    }
  }
  if (pr.helm) {
    const hm = armorM;
    M(sph(hs * 1.13, 14, 10), hm, head, 0, 0.125, -0.005, { s: [0.97, 1.05, 1.03], o });
    M(box(0.2, 0.05, 0.02), glowM, head, 0, 0.12, hz0(hs) + 0.03, { cast: false });
    M(box(0.01, 0.24, 0.02), trimM, head, 0, 0.14, hz0(hs) + 0.03); M(tor(hs * 1.12, 0.012, 4, 18), trimM, head, 0, 0.17, 0, { r: [Math.PI / 2, 0, 0], s: [1, 1.03, 1] });
    M(box(0.09, 0.06, 0.06), hm, head, 0, 0.03, 0.09, { o }); M(box(0.01, 0.09, 0.02), glowM, head, 0, 0.12, hz0(hs) + 0.032, { cast: false });
    for (const sx of [-1, 1]) { M(box(0.01, 0.09, 0.02), glowM, head, sx * 0.065, 0.12, hz0(hs) + 0.02, { cast: false, r: [0, sx * -0.4, 0] }); }
    M(cone(0.03, 0.22, 5), trimM, head, 0, 0.3, -0.04, { r: [-0.4, 0, 0], o });
    for (let i = 0; i < pr.horns; i++) for (const sx of [-1, 1]) {
      const hh = 0.2 + i * 0.07;
      const hornBase = G3(head, sx * (0.105 + i * 0.012), 0.2 - i * 0.03, 0.0); hornBase.rotation.set(-0.1 - i * 0.2, 0, sx * -0.9 + i * 0.25);
      M(cone(0.032, hh, 6), trimM, hornBase, 0, hh / 2, 0, { o }); const t2 = G3(hornBase, 0, hh, 0); t2.rotation.z = sx * 0.55; M(cone(0.02, hh * 0.65, 6), trimM, t2, 0, hh * 0.3, 0, { o });
    }
  }
  if (pr.hood) {
    const hoodM = toon(kind === 'archer' ? 0x1a1424 : 0x241018, { side: THREE.DoubleSide }); rig.flashMats.push(hoodM);
    M(dome(hs * 1.22, 2.3, 14), hoodM, head, 0, 0.12, -0.01, { s: [1, 1.08, 1.05], r: [-0.15, 0, 0], o });
    M(cone(0.1, 0.25, 6), hoodM, head, 0, 0.16, -0.17, { r: [-2.0, 0, 0], o });
    M(box(0.2, 0.05, 0.02), glowM, head, 0, 0.115, hz0(hs) + 0.02, { cast: false });
    M(box(0.2, 0.1, 0.03), toon(0x0a0810), head, 0, 0.04, hz0(hs) + 0.015);
    M(box(0.01, 0.01, 0.01), glowM, head, 0, 0, 0);
  }
  if (stone) {
    M(box(0.2, 0.04, 0.02), glowM, head, 0, 0.12, hs + 0.0, { cast: false });
    for (let i = 0; i < 5; i++) M(ico(0.05 + (i % 2) * 0.02), armorM, head, (i - 2) * 0.06, 0.27 + (i % 2) * 0.03, -0.02 + (i % 3) * 0.02, { s: [1, 1.5, 1], o });
  }
  if (kind === 'dummy') {
    M(cyl(0.03, 0.03, 0.5, 6), leaM, neck, 0, -0.2, 0);
    M(box(0.04, 0.04, 0.02), toon(0x222222), head, -0.04, 0.14, 0.12); M(box(0.04, 0.04, 0.02), toon(0x222222), head, 0.04, 0.14, 0.12);
  }
  // ---------- แขน ----------
  const arm = (side: 'L' | 'R') => {
    const sx = side === 'L' ? 1 : -1;
    const sh = mk('sh' + side, chest, sx * 0.205 * b * sl, 0.27, 0);
    // เกราะไหล่
    const pa = G3(sh, 0, 0.02, 0); pa.rotation.z = sx * -0.35;
    M(dome(0.115 * Math.min(b, 1.5), 1.45), armorM, pa, sx * 0.03, 0.0, 0, { s: [1.15, 0.8, 1.05], o });
    M(dome(0.12 * Math.min(b, 1.5), 1.2), armorM, pa, sx * 0.045, -0.04, 0, { s: [1.2, 0.8, 1.1], o });
    M(tor(0.115 * Math.min(b, 1.5), 0.014, 5, 16), trimM, pa, sx * 0.03, 0.004, 0, { r: [Math.PI / 2, 0, 0], s: [1.15, 1.05, 1.0] });
    M(tor(0.12 * Math.min(b, 1.5), 0.012, 5, 16), trimM, pa, sx * 0.045, -0.044, 0, { r: [Math.PI / 2, 0, 0], s: [1.2, 1.1, 1.0] });
    if (pr.spikes) for (let i = 0; i < 3; i++) M(cone(0.025, 0.12 + i * 0.03, 5), trimM, pa, sx * (0.03 + i * 0.045), 0.08 - i * 0.02, (i - 1) * 0.05, { r: [(i - 1) * 0.4, 0, sx * -0.4 - i * 0.2], o });
    if (stone) { M(ico(0.12), armorM, pa, sx * 0.04, 0.05, 0, { s: [1.2, 0.9, 1], o }); M(ico(0.07), trimM, pa, sx * 0.1, 0.1, 0.05, { o }); }
    M(dome(0.09 * Math.min(b, 1.5), 1.1), trimM, pa, sx * 0.065, -0.085, 0, { s: [1.15, 0.6, 1.08], o });
    M(octa(0.022 * Math.min(b, 1.5)), glowM, pa, sx * 0.05, 0.095 * Math.min(b, 1.5), 0, { s: [1, 0.7, 1], cast: false });
    const ua = mk('arm' + side, sh, 0, 0, 0);
    const ul = 0.3, fl = 0.28;
    M(limbG(0.052 * b * sl, 0.042 * b * sl, ul), underM, ua, 0, 0, 0, { o });
    M(sph(0.048 * b * sl, 8, 6), underM, ua, 0, 0, 0);
    M(limbG(0.058 * b * sl, 0.05 * b * sl, 0.14), armorM, ua, 0, -0.06, 0, { o });
    M(sph(0.046 * b * sl, 8, 6), trimM, ua, 0, -ul, 0);
    const fa = mk('fore' + side, ua, 0, -ul, 0);
    M(limbG(0.043 * b * sl, 0.036 * b * sl, fl), kind === 'player' ? underM : skinM, fa, 0, 0, 0, { o });
    M(limbG(0.052 * b * sl, 0.046 * b * sl, 0.17), armorM, fa, 0, -0.04, 0, { o });
    M(tor(0.05 * b * sl, 0.01, 5, 12), trimM, fa, 0, -0.04, 0, { r: [Math.PI / 2, 0, 0] }); M(tor(0.047 * b * sl, 0.01, 5, 12), trimM, fa, 0, -0.205, 0, { r: [Math.PI / 2, 0, 0] });
    M(box(0.05 * b, 0.12, 0.012), trimM, fa, 0, -0.12, 0.045 * b * sl, { r: [0, 0, 0] });
    const ha = mk('hand' + side, fa, 0, -fl, 0);
    M(sph(0.045 * b * sl, 8, 6), kind === 'player' || stone ? (stone ? armorM : toon(0x1a1a22)) : skinM, ha, 0, -0.03, 0, { s: [1, 1.15, 0.95], o });
    M(box(0.07 * b * sl, 0.02, 0.05), trimM, ha, 0, 0.0, 0.0);
    M(box(0.022, 0.05, 0.03), toon(0x1a1a22), ha, sx * 0.04, -0.03, 0.025, { r: [0.3, 0, 0] });
    for (let i = 0; i < 3; i++) M(box(0.014, 0.012, 0.012), trimM, ha, (i - 1) * 0.022 * b, -0.06, 0.036);
    const mount = new THREE.Object3D(); mount.position.set(0, -0.045, 0.0); ha.add(mount);
    if (side === 'R') rig.mountR = mount; else rig.mountL = mount;
    if (stone) { M(ico(0.1 * Math.min(b, 1.6)), armorM, ha, 0, -0.09, 0.02, { s: [1.2, 1, 1.1], o }); M(ico(0.075), trimM, fa, 0, -0.08, 0, { s: [1.3, 1, 1.2], o }); }
  };
  arm('L'); arm('R');
  // ---------- ขา ----------
  const leg = (side: 'L' | 'R') => {
    const sx = side === 'L' ? 1 : -1;
    const th = mk('thigh' + side, pelvis, sx * 0.1 * b * sl, -0.03, 0);
    const tl = 0.45, shl = 0.43;
    M(limbG(0.088 * b * sl, 0.066 * b * sl, tl), underM, th, 0, 0, 0, { o });
    M(limbG(0.098 * b * sl, 0.08 * b * sl, 0.26), armorM, th, 0, -0.04, 0, { o });
    M(tor(0.098 * b * sl, 0.012, 5, 14), trimM, th, 0, -0.04, 0, { r: [Math.PI / 2, 0, 0] });
    M(sph(0.068 * b * sl, 8, 6), trimM, th, 0, -tl, 0);
    const sn = mk('shin' + side, th, 0, -tl, 0);
    M(limbG(0.066 * b * sl, 0.046 * b * sl, shl), underM, sn, 0, 0, 0, { o });
    M(limbG(0.074 * b * sl, 0.056 * b * sl, 0.3), armorM, sn, 0, -0.06, 0, { o });
    M(tor(0.073 * b * sl, 0.011, 5, 14), trimM, sn, 0, -0.06, 0, { r: [Math.PI / 2, 0, 0] }); M(tor(0.058 * b * sl, 0.011, 5, 14), trimM, sn, 0, -0.36, 0, { r: [Math.PI / 2, 0, 0] });
    M(dome(0.062 * b * sl, 1.3), trimM, sn, 0, 0.02, 0.04 * b, { r: [Math.PI / 2 + 0.2, 0, 0], s: [1, 1, 0.8], o });
    const ft = mk('foot' + side, sn, 0, -shl, 0);
    M(cyl(0.058 * b * sl, 0.062 * b * sl, 0.13, 8), leaM, ft, 0, 0.04, 0, { o });
    M(sph(0.062 * b * sl, 8, 6), armorM, ft, 0, -0.03, 0.055 * b, { s: [1, 0.62, 1.75], o });
    M(box(0.1 * b * sl, 0.02, 0.2 * b), toon(0x0a0a10), ft, 0, -0.065, 0.05 * b);
    M(cone(0.04, 0.05, 5), trimM, ft, 0, -0.025, 0.15 * b, { r: [Math.PI / 2, 0, 0] });
    M(box(0.1 * b, 0.02, 0.05), trimM, ft, 0, 0.1, 0);
    if (stone) { M(ico(0.1 * b), armorM, th, 0, -0.1, 0, { s: [1, 1.5, 1], o }); M(ico(0.1 * Math.min(b, 1.5)), trimM, sn, 0, -0.1, 0.03, { s: [1, 1.5, 1], o }); }
  };
  leg('L'); leg('R');
  if (stone) { // หินพอก และคริสตัลหลัง
    for (let i = 0; i < 5; i++) M(octa(0.1 + (i % 2) * 0.05, 0), glowM, chest, (i - 2) * 0.09 * b, 0.28 + (i % 2) * 0.06, -0.15 * b, { s: [0.7, 2.4, 0.7], r: [-0.3, 0, (i - 2) * 0.2], cast: false });
    M(ico(0.2 * b), armorM, chest, 0, 0.22, -0.1 * b, { s: [1.2, 0.9, 0.7], o }); M(ico(0.14 * b), trimM, spine, 0.1 * b, 0.1, 0.1 * b, { o });
  }
  // ---------- ผ้าคลุม ----------
  if (pr.cape) {
    const capeC: THREE.ColorRepresentation = kind === 'player' ? (opt.capeColors?.[opt.cape || 0] || '#a6192b') : pr.cloth;
    const capeM = toon(capeC, { side: THREE.DoubleSide }); rig.mats.cape = capeM; rig.flashMats.push(capeM);
    const ch = makeCape(chest, capeM, trimM, b, kind);
    rig.chains.push(ch);
    if (kind === 'player' || kind === 'boss_abyss' || kind === 'elite') { // แผ่นผ้าตกแต่งทอง
      M(box(0.3 * b, 0.03, 0.03), trimM, chest, 0, 0.3, -0.14 * b, { r: [0, 0, 0] });
    }
  }
  }
  // ---------- อุปกรณ์ ----------
  const w = pr.weapon;
  if (w === 'sword' || w === 'greatsword' || w === 'katana') {
    const s = mkSword(pr, rig, rig.mountR, w); rig.weapon = s.g; rig.tip = s.tip; rig.base = s.base; rig.swordInHand = true;
    if (kind === 'player') { // ฝักดาบที่เอว
      const sheath = new THREE.Object3D(); sheath.position.set(robe ? 0.225 : 0.2 * b, 0.0, 0.0); sheath.rotation.set(-2.1, 0.0, 0.1); rig.j.pelvis.add(sheath); rig.sheath = sheath;
      M(box(0.055, 0.98, 0.03), toon(0x1a1a22), sheath, 0, 0.62, 0, { o });
      M(box(0.064, 0.05, 0.04), trimM, sheath, 0, 1.1, 0); M(box(0.064, 0.03, 0.04), trimM, sheath, 0, 0.7, 0); M(box(0.064, 0.03, 0.04), trimM, sheath, 0, 0.3, 0);
      M(cone(0.03, 0.08, 4), trimM, sheath, 0, 0.12, 0, { r: [0, 0, Math.PI] });
      M(box(0.02, 0.02, 0.06), glowM, sheath, 0, 0.9, 0.0, { cast: false });
    }
  } else if (w === 'bow') {
    const s = mkBow(pr, rig, rig.mountL); rig.weapon = s.g; rig.tip = s.tip; rig.base = s.base;
  } else if (w === 'dagger2') {
    const p2 = { ...pr, bl: 0.38 };
    const a = mkSword(p2, rig, rig.mountR, 'dagger'); rig.weapon = a.g; rig.tip = a.tip; rig.base = a.base;
    const bb = mkSword(p2, rig, rig.mountL, 'dagger'); rig.tip2 = bb.tip; rig.dual = true;
  }
  rig.root.scale.setScalar(pr.s);
  batchRig(rig.root, outlineMat);
  return rig;
}
const hz0 = (hs: number) => hs * 0.9;

function makeChain(parent: THREE.Object3D, n: number, len: number, matf: (i: number) => THREE.Material, w0: number, _th: number, pos: number[], c: Partial<Chain>): Chain {
  const segs: THREE.Group[] = []; let p: THREE.Object3D = parent;
  const first = G3(parent, pos[0], pos[1], pos[2]); p = first;
  for (let i = 0; i < n; i++) {
    const sg = i === 0 ? first : G3(p, 0, -len, 0);
    const wd = w0 * (1 - i * 0.22);
    const isHair = parent === undefined;
    void isHair;
    M(cone(wd, len * 1.15, 5), matf(i), sg, 0, -len * 0.5, 0, { r: [Math.PI, 0, 0], o: true });
    segs.push(sg); p = sg;
  }
  return { segs, th: new Array(n).fill(0), om: new Array(n).fill(0), ph: new Array(n).fill(0), po: new Array(n).fill(0), k: 60, d: 5, ac: 3, fz: 0.15, fx: 0.08, ft: 0.05, sw: 0.1, wf: 3, w0: Math.random() * 6, grow: 1.4, ...c };
}
function makeCape(chest: THREE.Object3D, capeM: THREE.Material, trimM: THREE.Material, b: number, kind: string): Chain {
  const n = 5, len = kind === 'player' ? 0.3 : 0.28; const segs: THREE.Group[] = [];
  const top = G3(chest, 0, 0.31, -0.13 * b); let p: THREE.Object3D = top;
  for (let i = 0; i < n; i++) {
    const sg = i === 0 ? top : G3(p, 0, -len, 0);
    const wd = (0.36 + i * 0.045) * b * (kind === 'archer' ? 0.9 : 1);
    M(box(wd, len, 0.022), capeM, sg, 0, -len / 2, 0, { o: false });
    M(box(0.014, len, 0.03), trimM, sg, wd / 2, -len / 2, 0, { cast: false }); M(box(0.014, len, 0.03), trimM, sg, -wd / 2, -len / 2, 0, { cast: false });
    if (i === n - 1) { M(box(wd, 0.02, 0.03), trimM, sg, 0, -len, 0, { cast: false }); for (let k = -1; k <= 1; k += 2) M(cone(0.04, 0.09, 4), trimM, sg, k * wd * 0.25, -len - 0.04, 0, { r: [Math.PI, 0, 0] }); }
    segs.push(sg); p = sg;
  }
  return { segs, th: new Array(n).fill(0), om: new Array(n).fill(0), ph: new Array(n).fill(0), po: new Array(n).fill(0), k: 38, d: 4.5, ac: 2.2, fz: 0.12, fx: 0.06, ft: 0.04, sw: 0.06, wf: 1.6, w0: 0, grow: 1.35 };
}

export function applyPose(rig: Rig, p: Float32Array) {
  rig.body.position.set(p[1], 0.9 + p[0], p[2]);
  rig.body.rotation.set(p[4], p[3], p[5]);
  for (const n of JN) { const i = JI[n]; rig.j[n].rotation.set(p[i], p[i + 1], p[i + 2]); }
}

// Secondary motion (ผม/ผ้าคลุม/ผ้าพันคอ)
export function updateSecondary(rig: Rig, dt: number, vx: number, vz: number, ax: number, az: number, turn: number, t: number) {
  const h = Math.min(dt, 1 / 30);
  for (const c of rig.chains) {
    for (let i = 0; i < c.segs.length; i++) {
      const g = 1 + i * (c.grow - 1) * 0.6;
      const wind = Math.sin(t * c.wf + c.w0 + i * 0.8) * c.sw;
      const tx = clamp(vz * c.fz * g, -0.5, 1.2) + wind + 0.02;
      const tz = clamp(-vx * c.fx * g - turn * c.ft * g, -0.6, 0.6) + Math.cos(t * c.wf * 0.8 + c.w0) * c.sw * 0.5;
      let a = -c.k * (c.th[i] - tx) - c.d * c.om[i] + clamp(az, -30, 30) * c.ac * 0.12;
      c.om[i] += a * h; c.th[i] += c.om[i] * h; c.th[i] = clamp(c.th[i], -1.0, 1.6);
      a = -c.k * (c.ph[i] - tz) - c.d * c.po[i] - clamp(ax, -30, 30) * c.ac * 0.1;
      c.po[i] += a * h; c.ph[i] += c.po[i] * h; c.ph[i] = clamp(c.ph[i], -0.9, 0.9);
      c.segs[i].rotation.x = c.th[i] * (i === 0 ? 0.6 : 0.8); c.segs[i].rotation.z = c.ph[i] * (i === 0 ? 0.5 : 0.7);
    }
  }
  rig.extra?.(dt, vx, vz, turn, t);
}

export function setAppearance(rig: Rig, hair: string, cape: string) {
  (rig.mats.hair as THREE.MeshToonMaterial)?.color.set(hair);
  (rig.mats.cape as THREE.MeshToonMaterial)?.color.set(cape);
}
const flashColor = new THREE.Color(); // ใช้ซ้ำ: ฟังก์ชันนี้ถูกเรียกหลายครั้งต่อเฟรม
export function flashRig(rig: Rig, k: number, col = 0xffffff) {
  const c = flashColor.set(col).multiplyScalar(k);
  for (const m of rig.flashMats) (m as any).emissive?.copy(c);
}
export function setSwordHand(rig: Rig, inHand: boolean) {
  if (!rig.weapon || !rig.sheath) return;
  if (inHand) { rig.mountR.add(rig.weapon); rig.weapon.rotation.set(Math.PI - 0.45, 0, 0); rig.weapon.position.set(0, 0, 0); }
  else { rig.sheath.add(rig.weapon); rig.weapon.rotation.set(0, 0, 0); rig.weapon.position.set(0, 0.0, 0); }
  rig.swordInHand = inHand;
}
