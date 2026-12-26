// เครื่องมือสร้างเมชทรงอินทรีย์ (mid-poly) — loft, แผ่นแนบผิว, ปอยผม
import * as THREE from 'three';

export interface Sec { y: number; rx: number; rz: number; x?: number; z?: number }
export type Mod = (a: number, y: number) => number;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** หาหน้าตัดที่ความสูง y (เรียง sections จากล่างขึ้นบน) แบบเส้นโค้งเนียน */
export function secAt(s: Sec[], y: number): Required<Sec> {
  let i = 0; while (i < s.length - 2 && y > s[i + 1].y) i++;
  const p0 = s[Math.max(0, i - 1)], p1 = s[i], p2 = s[i + 1], p3 = s[Math.min(s.length - 1, i + 2)];
  const t = THREE.MathUtils.clamp((y - p1.y) / Math.max(1e-5, p2.y - p1.y), 0, 1), t2 = t * t, t3 = t2 * t;
  const cr = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
  const f = (k: 'rx' | 'rz' | 'x' | 'z') => cr(p0[k] ?? 0, p1[k] ?? 0, p2[k] ?? 0, p3[k] ?? 0);
  return { y, rx: Math.max(0.001, f('rx')), rz: Math.max(0.001, f('rz')), x: f('x'), z: f('z') };
}
/** จุดบนผิว: a = มุมรอบตัว (0 = ด้านหน้า +Z) */
export function surf(s: Sec[], a: number, y: number, off = 0, mod?: Mod, out = new THREE.Vector3()) {
  const c = secAt(s, y); const m = mod ? mod(a, y) : 1;
  return out.set(c.x + Math.sin(a) * (c.rx * m + off), y, c.z + Math.cos(a) * (c.rz * m + off));
}
let detail = 1;
/** ตัวคูณความละเอียดของเมช (ใช้คุมงบสามเหลี่ยม) */
export const setDetail = (d: number) => { detail = d; };
const scaled = (n: number, min: number) => Math.max(min, Math.round(n * detail));
function grid(nu: number, nv: number, fn: (u: number, v: number, out: THREE.Vector3) => void, uv?: (u: number, v: number) => [number, number]) {
  nu = scaled(nu, 4); nv = scaled(nv, 2);
  const pos: number[] = [], uvs: number[] = [], idx: number[] = []; const p = new THREE.Vector3();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; fn(u, v, p); pos.push(p.x, p.y, p.z); uvs.push(...(uv ? uv(u, v) : [u, v] as [number, number])); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** ท่อหน้าตัดวงรีตามชุด sections, u=0.5 คือด้านหน้า, ปิดหัวท้ายแบบมน */
export function loft(s: Sec[], nu = 20, nv = 12, mod?: Mod, cap = true) {
  const y0 = s[0].y, y1 = s[s.length - 1].y;
  return grid(nu, cap ? nv + 4 : nv, (u, v, out) => {
    const a = (u - 0.5) * Math.PI * 2;
    if (!cap) { surf(s, a, lerp(y0, y1, v), 0, mod, out); return; }
    const n = scaled(nv + 4, 6), j = Math.round(v * n);
    if (j === 0 || j === n) { const c = secAt(s, j ? y1 : y0); out.set(c.x, c.y + (j ? 1 : -1) * Math.min(c.rx, c.rz) * 0.35, c.z); return; }
    if (j === 1 || j === n - 1) { const yy = j === 1 ? y0 : y1; const c = secAt(s, yy); surf(s, a, yy, 0, mod, out); out.x = lerp(c.x, out.x, 0.7); out.z = lerp(c.z, out.z, 0.7); out.y = yy + (j === 1 ? -1 : 1) * Math.min(c.rx, c.rz) * 0.25; return; }
    surf(s, a, lerp(y0, y1, (j - 2) / (n - 4)), 0, mod, out);
  });
}
/** แผ่นนูนแนบผิว loft ระหว่างมุม a0(t)..a1(t) สูง y0..y1 */
export function patch(s: Sec[], y0: number, y1: number, a0: (t: number) => number, a1: (t: number) => number, off: number, nu = 10, nv = 8, mod?: Mod) {
  return grid(nu, nv, (u, v, out) => { surf(s, lerp(a0(v), a1(v), u), lerp(y0, y1, v), off, mod, out); });
}
/** ท่อเรียวปลายตามเส้นโค้ง (ปอยผม/หนวด) */
export function strand(pts: THREE.Vector3[], r0: number, r1: number, nv = 8, nu = 5, flat = 1) {
  const curve = new THREE.CatmullRomCurve3(pts); const fr = curve.computeFrenetFrames(nv, false);
  return grid(nu, nv, (u, v, out) => {
    const j = Math.round(v * nv), a = u * Math.PI * 2; const r = lerp(r0, r1, v * v) * (0.55 + 0.45 * Math.sin(Math.min(1, v * 2.2) * Math.PI / 2));
    out.copy(curve.getPointAt(v)).addScaledVector(fr.normals[j], Math.cos(a) * r).addScaledVector(fr.binormals[j], Math.sin(a) * r * flat);
  });
}
export function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function add(p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) {
  const me = new THREE.Mesh(g, m); me.position.set(x, y, z); me.castShadow = true; p.add(me); return me;
}
export function triCount(o: THREE.Object3D) {
  let n = 0; o.traverse((x: any) => { if (x.isMesh && x.visible) n += (x.geometry.index ? x.geometry.index.count : x.geometry.attributes.position.count) / 3 * (x.isInstancedMesh ? x.count : 1); });
  return Math.round(n);
}
export const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
