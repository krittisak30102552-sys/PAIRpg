// เอฟเฟกต์/อันตรายของพลังเซนทรีและ Void — ทุกชิ้นอยู่ในรายการเดียว ล้างได้ทันทีด้วย clearVfx()
import * as THREE from 'three';
import { G, V3, rnd } from '../core';

interface Task { done?: boolean; t: number; upd: (dt: number, t: number) => boolean | void; objs: THREE.Object3D[]; owner: 'boss' | 'player' }
let tasks: Task[] = [];

function free(k: Task) {
  k.done = true;
  for (const o of k.objs) { o.parent?.remove(o); o.traverse((x: any) => { if (x.userData.shared) return; if (x.isInstancedMesh) x.dispose(); // คืน buffer ของ instance
 x.geometry?.dispose(); x.material?.dispose?.(); }); }
}
/** เริ่มงานเอฟเฟกต์: upd คืน true เมื่อจบ */
export function task(owner: 'boss' | 'player', upd: Task['upd'], ...objs: THREE.Object3D[]) {
  for (const o of objs) G.scene.add(o);
  const k = { t: 0, upd, objs, owner }; tasks.push(k);
  return () => { const i = tasks.indexOf(k); if (i >= 0) { tasks.splice(i, 1); free(k); } };
}
export function updateVfx(dt: number) {
  if (dt <= 0) return;
  for (const k of tasks.slice()) {
    if (k.done) continue; // ถูกยกเลิกระหว่างเฟรมนี้
    k.t += dt;
    if (k.upd(dt, k.t)) { const i = tasks.indexOf(k); if (i >= 0) { tasks.splice(i, 1); free(k); } }
  }
}
export function clearVfx(owner?: 'boss' | 'player') {
  const out = tasks.filter((k) => !owner || k.owner === owner);
  tasks = tasks.filter((k) => !out.includes(k)); out.forEach(free);
}

export type RGB = [number, number, number];
export const pal = (dark: boolean) => dark
  ? { core: 0xb070ff, mid: 0x5a12a8, p: [0.45, 0.12, 0.85] as RGB, p2: [0.2, 0.02, 0.35] as RGB }
  : { core: 0xffffff, mid: 0xffb21e, p: [1, 0.72, 0.18] as RGB, p2: [1, 0.92, 0.6] as RGB };

export const glowMat = (color: number, opacity = 1, k = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
export const flatMat = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
const count = (n: number) => Math.max(1, Math.round(n * (G.fx?.budget ?? 1) * (G.input.touch ? 0.6 : 1)));

/** อนุภาคพุ่งกระจาย (จำกัดจำนวนบนมือถือ) */
export function spray(p: THREE.Vector3, col: RGB, n: number, speed = 4, size = 0.2, life = 0.6, up = 1) {
  for (let i = 0; i < count(n); i++) G.fx.add.emit(p.x, p.y, p.z, rnd(-speed, speed), rnd(-speed * 0.3, speed) * up, rnd(-speed, speed), life * rnd(0.6, 1.2), size, col[0], col[1], col[2], 1, 1, 0.5);
}
export function smoke(p: THREE.Vector3, n: number, spread = 1, size = 0.6, dark = true) {
  const c = dark ? [0.03, 0.0, 0.05] : [0.35, 0.3, 0.22];
  for (let i = 0; i < count(n); i++) G.fx.norm.emit(p.x + rnd(-spread, spread), p.y + rnd(0, spread * 0.4), p.z + rnd(-spread, spread), rnd(-0.6, 0.6), rnd(0.3, 1.4), rnd(-0.6, 0.6), rnd(0.5, 1.1), size, c[0], c[1], c[2], 0.75, -0.2, 1);
}

// ---------- พื้นเตือน (เฉพาะบอส) ----------
const Y = 0.07;
function mark(g: THREE.BufferGeometry, color = 0xff2222, opacity = 0.34) {
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, flatMat(color, opacity)); m.renderOrder = 3;
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 })); m.add(edge);
  return m;
}
export const circleMark = (p: THREE.Vector3, r: number, color?: number) => { const m = mark(new THREE.CircleGeometry(r, 40), color); m.position.set(p.x, Y, p.z); return m; };
/** แถบสี่เหลี่ยมจากจุดเริ่มไปตามทิศ (ใช้ aimMark เพื่อหมุน) */
export const lineMark = (len: number, width: number) => mark(new THREE.PlaneGeometry(width, len).translate(0, len / 2, 0));
export function aimMark(m: THREE.Object3D, p: THREE.Vector3, yaw: number) { m.position.set(p.x, Y, p.z); m.rotation.y = yaw + Math.PI; }
/** พัดครึ่งวงด้านหน้า */
export function fanMark(p: THREE.Vector3, yaw: number, r: number) { const m = mark(new THREE.CircleGeometry(r, 32, Math.PI, Math.PI)); m.position.set(p.x, Y, p.z); m.rotation.y = yaw; return m; }
/** เตือนชั่วคราว */
export function flashMark(m: THREE.Object3D, life: number) { task('boss', (_d, t) => { (m as any).material.opacity = 0.22 + 0.22 * Math.min(1, t / life); return t >= life; }, m); }

// ---------- เอฟเฟกต์ร่วม ----------
export function shockwave(owner: 'boss' | 'player', p: THREE.Vector3, r: number, dark: boolean, life = 0.55) {
  const c = pal(dark);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 48), glowMat(c.mid, 0.9)); ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, 0.15, p.z);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 40, 1, true), glowMat(c.mid, 0.4, 1.4)); wall.position.set(p.x, 0.5, p.z);
  task(owner, (_d, t) => { const k = Math.min(1, t / life), s = r * (1 - (1 - k) ** 3); ring.scale.setScalar(s); wall.scale.set(s, 1.2 * (1 - k) + 0.1, s); (ring.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - k); (wall.material as THREE.MeshBasicMaterial).opacity = 0.4 * (1 - k); return k >= 1; }, ring, wall);
}
export function scorch(owner: 'boss' | 'player', p: THREE.Vector3, r: number, dark: boolean, life = 4) {
  const burn = new THREE.Mesh(new THREE.CircleGeometry(r, 18), flatMat(0x120a04, 0.6)); burn.rotation.x = -Math.PI / 2; burn.position.set(p.x, 0.04 + Math.random() * 0.01, p.z);
  const ember = new THREE.Mesh(new THREE.RingGeometry(r * 0.35, r * 0.8, 9), glowMat(pal(dark).mid, 0.7, 1.4)); ember.rotation.x = -Math.PI / 2; ember.position.set(p.x, 0.055, p.z);
  task(owner, (_d, t) => { (burn.material as THREE.MeshBasicMaterial).opacity = 0.6 * Math.min(1, (life - t) / 1.5); (ember.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.7 * (1 - t / (life * 0.6))); return t >= life; }, burn, ember);
}
export function screenFlash(color = '#fff6d0', peak = 0.7, sec = 0.35) {
  const d = document.createElement('div'); d.style.cssText = `position:absolute;inset:0;pointer-events:none;background:${color};opacity:${peak};transition:opacity ${sec}s ease-out`;
  document.getElementById('ui')?.prepend(d); requestAnimationFrame(() => requestAnimationFrame(() => (d.style.opacity = '0'))); setTimeout(() => d.remove(), sec * 1000 + 100);
}
export const up = (p: THREE.Vector3, y: number) => new V3(p.x, p.y + y, p.z);
