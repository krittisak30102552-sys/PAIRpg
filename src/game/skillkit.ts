// ============ ตัวช่วยสร้างสกิล + รูปทรงเอฟเฟค ============
// ทุกอย่างเดินด้วย dt ของเกม (หยุดเมื่อ Pause) และถูกล้างเมื่อสลับอุปกรณ์ / เปลี่ยนฉาก
import * as THREE from 'three';
import { G, V3, angDiff, rnd, clamp } from './core';
import { sfx } from './audio';
import { run, temp, bolt, mat, targets, hit, stun, glowDust, smoke, budget, setGuard } from './weaponSkills';
import type { Cast } from './weaponSkills';
import type { Enemy } from './enemy';

export { run, temp, bolt, mat, targets, hit, stun, glowDust, smoke, budget, setGuard, sfx, rnd, clamp, G, V3, THREE };
export type { Cast, Enemy };

export interface Ctx {
  yaw: number; /** ดาเมจรวมของสกิล (เท่าของ ATK) รวมโบนัสเลเวลสกิลแล้ว */ m: number; col: string;
}
export interface SkillDef { name: string; icon: string; cd: number; pct: number; desc: string; cast: (c: Ctx) => Cast | string }
export interface Kit { color: string; skills: SkillDef[] }
const SLOT = [[180, 6], [220, 8], [200, 10], [250, 12], [300, 16], [600, 45]];
/** pct/cd ไม่ระบุ = ค่าเริ่มต้นของช่อง (Q E C V X G); pct 0 = สกิลบัฟ/ป้องกัน/ฮีล */
export const sk = (slot: number, name: string, icon: string, desc: string, cast: SkillDef['cast'], cd = SLOT[slot][1], pct = SLOT[slot][0]): SkillDef => ({ name, icon, desc, cast, cd, pct });
export const act = (clip: string, dur: number, at: number, fire: () => void, o: Partial<Cast> = {}): Cast => ({ clip, dur, at, fire, ...o });

// ---------- ตำแหน่ง / เป้าหมาย ----------
export const ppos = () => G.pl.pos as THREE.Vector3;
export const dirOf = (yaw: number) => new V3(Math.sin(yaw), 0, Math.cos(yaw));
export const at = (yaw: number, d: number, y = 0, side = 0) => new V3(G.pl.pos.x + Math.sin(yaw) * d + Math.cos(yaw) * side, G.pl.pos.y + y, G.pl.pos.z + Math.cos(yaw) * d - Math.sin(yaw) * side);
export const dist2 = (a: THREE.Vector3, b: THREE.Vector3) => Math.hypot(a.x - b.x, a.z - b.z);
export const yawTo = (a: THREE.Vector3, b: THREE.Vector3) => Math.atan2(b.x - a.x, b.z - a.z);
export const chest = (e: Enemy) => new V3(e.pos.x, e.pos.y + e.height * 0.6, e.pos.z);
export function nearest(max = 16, yaw?: number, cone = 0.8): Enemy | null {
  const pl = G.pl; if (pl.lock && !pl.lock.dead && dist2(pl.lock.pos, pl.pos) <= max) return pl.lock;
  let best: Enemy | null = null, bd = max;
  for (const e of targets()) { const d = dist2(e.pos, pl.pos); if (d > bd) continue; if (yaw !== undefined && Math.abs(angDiff(yaw, yawTo(pl.pos, e.pos))) > cone) continue; bd = d; best = e; }
  return best;
}
/** จุดตกของสกิลวางพื้น: เป้าหมายใกล้สุดด้านหน้า หรือระยะหน้าตัว */
export function aimPoint(yaw: number, range = 15, fallback = 7) { const e = nearest(range, yaw); return e ? new V3(e.pos.x, G.pl.pos.y, e.pos.z) : at(yaw, fallback); }
export const inRadius = (c: THREE.Vector3, r: number) => targets().filter((e) => dist2(e.pos, c) < r + e.def.radius && Math.abs(e.pos.y - c.y) < 3);
export const inCone = (yaw: number, r: number, arc: number) => inRadius(ppos(), r).filter((e) => dist2(e.pos, ppos()) < 1.2 || Math.abs(angDiff(yaw, yawTo(ppos(), e.pos))) <= (arc * Math.PI) / 360);
export function inLine(from: THREE.Vector3, yaw: number, len: number, width: number) {
  const dx = Math.sin(yaw), dz = Math.cos(yaw);
  return targets().filter((e) => { const ex = e.pos.x - from.x, ez = e.pos.z - from.z; const along = ex * dx + ez * dz; return along > -0.8 && along < len + e.def.radius && Math.abs(ex * dz - ez * dx) < width + e.def.radius; });
}
export function strike(list: Enemy[], mult: number, o: any = {}) { let d = 0; for (const e of list) d += hit(e, mult, { kb: 1, stg: 10, ...o }) || 0; return d; }
export const blast = (c: THREE.Vector3, r: number, mult: number, o: any = {}) => strike(inRadius(c, r), mult, o);
export const shake = (v: number) => { G.shake = Math.max(G.shake, v); };

// ---------- เวลา ----------
export function every(n: number, gap: number, fn: (i: number) => void, delay = 0) { let i = 0; run((_d, t) => { while (i < n && t >= delay + i * gap) fn(i++); return i >= n; }); }
export function during(sec: number, fn: (dt: number, t: number) => void, end?: () => void) { run((dt, t) => { fn(dt, t); return t >= sec; }, end); }
// run() เรียก end ตอนถูกยกเลิกด้วย จึงใช้ธงกันไม่ให้ fn ทำงานเมื่อยกเลิก
export function later(sec: number, fn: () => void) { let done = false; run((_d, t) => { if (t >= sec) { done = true; return true; } }, () => { if (done) fn(); }); }

/** เคลื่อนผู้เล่นตามทิศ (ชนกำแพงได้) */
export const slide = (dx: number, dz: number) => G.world.move(G.pl.pos, dx, dz, 0.4, 1.8, 0.5);
export function teleport(p: THREE.Vector3) { if (!G.world.blockedAt(p.x, p.z, G.pl.pos.y, 0.4, 1.8, 0.5) && G.world.rayClear(new V3(G.pl.pos.x, 1.2, G.pl.pos.z), new V3(p.x, 1.2, p.z))) { G.pl.pos.x = p.x; G.pl.pos.z = p.z; return true; } return false; }
/** ท่าประชิด: ก้าวเข้าหาเป้าที่อยู่ใกล้ (ไม่เกิน 7 ม.) ก่อนออกท่า */
export function stepIn(yaw: number) { const t = nearest(7, yaw, 0.8); if (!t) return; const d = dist2(ppos(), t.pos); if (d > 2.2) teleport(at(yawTo(ppos(), t.pos), d - 2)); }
export function dash(clip: string, yaw: number, distance: number, time: number, total: number, onTick?: (u: number) => void, onEnd?: (start: THREE.Vector3) => void): Cast {
  const start = ppos().clone(); let ended = false;
  return { clip, dur: total, armor: true, update: (dt, u) => { if (u <= time + dt) { const s = (distance / time) * dt; slide(Math.sin(yaw) * s, Math.cos(yaw) * s); G.pl.invuln = 0.12; onTick?.(u); } if (u >= time && !ended) { ended = true; onEnd?.(start); } } };
}
/** กระโดดเป็นส่วนโค้งไปยังจุดหมาย */
export function leap(clip: string, to: THREE.Vector3, height: number, time: number, total: number, onLand: () => void): Cast {
  const from = ppos().clone(); let px = from.x, pz = from.z, landed = false;
  return { clip, dur: total, armor: true, update: (_dt, u) => {
    const k = clamp(u / time, 0, 1);
    if (!landed) { const nx = from.x + (to.x - from.x) * k, nz = from.z + (to.z - from.z) * k; slide(nx - px, nz - pz); px = nx; pz = nz; G.pl.invuln = 0.12; G.pl.hopY = Math.sin(k * Math.PI) * height; }
    if (k >= 1 && !landed) { landed = true; G.pl.hopY = 0; onLand(); }
  } };
}

// ---------- หน้าจอ ----------
const overlay = (bg: string) => { const d = document.createElement('div'); d.className = 'skill-ov'; d.style.cssText = `position:absolute;inset:0;pointer-events:none;background:${bg};opacity:0`; document.getElementById('ui')?.prepend(d); return d; };
export function screenFlash(color = '#fff', peak = 0.75, sec = 0.3) { const d = overlay(color); during(sec, (_d, t) => { d.style.opacity = String(peak * (1 - t / sec)); }, () => d.remove()); }
export function screenDim(sec: number, peak = 0.45) { const d = overlay('#01030c'); during(sec, (_d, t) => { d.style.opacity = String(peak * clamp(Math.min(t / 0.25, (sec - t) / 0.35), 0, 1)); }, () => d.remove()); }
export function zoomOut(sec: number, amount = 4) { during(sec, (_d, t) => { G.skillZoom = amount * clamp(Math.min(t / 0.35, (sec - t) / 0.35), 0, 1); }, () => { G.skillZoom = 0; }); }

// ---------- รูปทรง ----------
export type Obj = THREE.Object3D;
// สีหลักใช้ NormalBlending เพื่อคงสีประจำอุปกรณ์บนพื้นสว่าง · k สูง = แกนเรืองแสงสีขาว (Additive)
export const mesh = (g: THREE.BufferGeometry, c: string | number, o = 0.9, k = 1.15) => { const m = mat(c, o, k < 1.7 ? 1.15 : k); if (k < 1.7) m.blending = THREE.NormalBlending; return new THREE.Mesh(g, m); };
/** วัสดุทึบ (ไม่เรืองแสง) สำหรับหิน เงา ฯลฯ */
export const solid = (g: THREE.BufferGeometry, c: number, o = 1) => new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, side: THREE.DoubleSide, depthWrite: o >= 1 }));
export const group = (...kids: Obj[]) => { const g = new THREE.Group(); if (kids.length) g.add(...kids); return g; };
export function place<T extends Obj>(o: T, p: THREE.Vector3, yaw = 0) { o.position.copy(p); o.rotation.y = yaw; return o; }
export function fadeOut(o: Obj, k: number) { o.traverse((x: any) => { const m = x.material; if (m) { m.userData.o ??= m.opacity; m.opacity = m.userData.o * (1 - k); } }); }
/** แสดงชั่วคราวแล้วจางหาย */
export function show<T extends Obj>(o: T, life: number, upd?: (k: number, dt: number) => void) { temp(o, life, (k, dt) => { upd?.(k, dt); if (k > 0.65) fadeOut(o, (k - 0.65) / 0.35); }); return o; }
/** แนวคม: พระจันทร์เสี้ยวนอนราบ หันออกทาง +Z พร้อมขอบขาว */
export function crescentShape(color: string, r: number, arc = 2.2) {
  const body = mesh(new THREE.RingGeometry(r * 0.62, r, 30, 1, -arc / 2, arc), color, 0.85);
  const edge = mesh(new THREE.RingGeometry(r * 0.95, r * 1.06, 30, 1, -arc / 2, arc), '#ffffff', 0.95, 1.8);
  for (const m of [body, edge]) m.rotation.set(-Math.PI / 2, 0, -Math.PI / 2);
  return group(body, edge);
}
/** ใบดาบแสง ปลายชี้ลง -Y ยาว len */
export function swordShape(color: string, len: number, w = len * 0.09) {
  const s = new THREE.Shape(); s.moveTo(0, -len); s.lineTo(w, -len * 0.82); s.lineTo(w * 0.8, -len * 0.22); s.lineTo(-w * 0.8, -len * 0.22); s.lineTo(-w, -len * 0.82); s.closePath();
  const a = mesh(new THREE.ShapeGeometry(s), color, 0.7); const core = mesh(new THREE.PlaneGeometry(w * 0.45, len * 0.72), '#ffffff', 0.9); core.position.y = -len * 0.55;
  const guard = mesh(new THREE.BoxGeometry(w * 4.2, len * 0.045, w * 0.8), color, 1, 1.8); guard.position.y = -len * 0.2;
  const grip = mesh(new THREE.CylinderGeometry(w * 0.3, w * 0.3, len * 0.18, 8), '#ffffff', 0.9); grip.position.y = -len * 0.09;
  const blade = group(a, core); const cross = blade.clone(); cross.rotation.y = Math.PI / 2;
  return group(blade, cross, guard, grip);
}
/** วงเวท: วงซ้อน + ดาวหกแฉก */
export function magicCircle(color: string, r: number) {
  const g = group();
  for (const [a, b] of [[0.96, 1], [0.78, 0.8], [0.3, 0.34]]) g.add(mesh(new THREE.RingGeometry(r * a, r * b, 48), color, 0.85));
  for (const off of [0, Math.PI]) g.add(mesh(new THREE.RingGeometry(r * 0.72, r * 0.78, 3, 1, off + Math.PI / 2), color, 0.8));
  g.add(mesh(new THREE.CircleGeometry(r, 48), color, 0.12, 1));
  g.children.forEach((c) => (c.rotation.x = -Math.PI / 2)); return g;
}
export function warnCircle(p: THREE.Vector3, r: number, color: string, life: number) { const c = magicCircle(color, r); place(c, new V3(p.x, p.y + 0.08, p.z)); show(c, life, (k) => { c.rotation.y = k * 3; c.scale.setScalar(Math.min(1, 0.3 + k * 4)); }); return c; }
export function shock(p: THREE.Vector3, r: number, color: string, life = 0.45) { const m = mesh(new THREE.RingGeometry(0.82, 1, 48), color, 0.9); m.rotation.x = -Math.PI / 2; m.position.set(p.x, p.y + 0.12, p.z); temp(m, life, (k) => { m.scale.setScalar(0.2 + r * (1 - (1 - k) ** 2)); (m.material as THREE.Material).opacity = 0.9 * (1 - k); }); }
export function pillarOfLight(p: THREE.Vector3, r: number, h: number, color: string, life = 0.5) { const m = mesh(new THREE.CylinderGeometry(r, r * 1.15, h, 16, 1, true), color, 0.45); m.position.set(p.x, p.y + h / 2, p.z); show(m, life, (k) => { m.scale.x = m.scale.z = 1 + k * 0.4; m.rotation.y = k * 4; }); }
/** ประกายแตกกระจาย */
export function burst(p: THREE.Vector3, color: string, n = 18, speed = 6, size = 0.16) { const c = new THREE.Color(color); G.fx.sparks(p, budget(n), [c.r, c.g, c.b], speed, size); G.fx.sparks(p, budget(n / 3), [1, 1, 1], speed * 0.7, size * 0.8); }
/** เศษชิ้นส่วนปลิวกระจาย */
export function shards(p: THREE.Vector3, color: string, n = 8, size = 0.16, opaque?: number) {
  for (let i = 0; i < budget(n); i++) {
    const m = opaque !== undefined ? solid(new THREE.DodecahedronGeometry(size * rnd(0.6, 1.5), 0), opaque) : mesh(new THREE.OctahedronGeometry(size * rnd(0.6, 1.4)), color, 0.9);
    const v = new V3(rnd(-4, 4), rnd(2, 7), rnd(-4, 4)); m.position.copy(p);
    temp(m, rnd(0.45, 0.8), (k, dt) => { v.y -= 16 * dt; m.position.addScaledVector(v, dt); m.rotation.x += dt * 8; m.rotation.z += dt * 6; m.scale.setScalar(1 - k * k); });
  }
}
/** รอยฟันเส้นยาวเฉียง */
export function slash(p: THREE.Vector3, yaw: number, roll: number, color: string, len = 3, life = 0.28) {
  const a = mesh(new THREE.PlaneGeometry(len, len * 0.09), color, 0.95); const b = mesh(new THREE.PlaneGeometry(len * 0.9, len * 0.025), '#ffffff', 1, 2);
  const g = group(a, b); g.position.copy(p); g.rotation.order = 'YXZ'; g.rotation.set(0, yaw, roll);
  show(g, life, (k) => { g.scale.set(0.3 + Math.min(1, k * 4) * 0.7, 1 - k * 0.8, 1); });
}
/** เส้นแสง/ลำแสงตรงระหว่างสองจุด */
export function beamLine(a: THREE.Vector3, b: THREE.Vector3, radius: number, color: string, life: number, opacity = 0.8) {
  const len = a.distanceTo(b) || 0.1; const m = mesh(new THREE.CylinderGeometry(radius, radius, len, 10, 1, true), color, opacity);
  m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), b.clone().sub(a).normalize());
  temp(m, life, (k) => { (m.material as THREE.Material).opacity = opacity * (1 - k * k); m.scale.x = m.scale.z = 1 - k * 0.6; }); return m;
}
/** รอยแตกบนพื้นตามแนว พร้อมแสงพุ่ง */
export function crack(from: THREE.Vector3, yaw: number, len: number, color: string, life = 1.4, width = 0.7, light = true) {
  const g = group(); let x = 0;
  const n = Math.ceil(len / 1.1);
  for (let i = 0; i < n; i++) {
    const nx = i === n - 1 ? 0 : rnd(-0.5, 0.5); const seg = len / n; const L = Math.hypot(seg, nx - x); const w = width * (1 - (i / n) * 0.55);
    const dark = solid(new THREE.PlaneGeometry(w, L), 0x05070d, 0.85); const hot = mesh(new THREE.PlaneGeometry(w * 0.32, L), color, 0.95, 2);
    for (const [m, y] of [[dark, 0.05], [hot, 0.07]] as const) { m.rotation.order = 'YXZ'; m.rotation.set(-Math.PI / 2, Math.atan2(nx - x, seg), 0); m.position.set((x + nx) / 2, y, i * seg + seg / 2); g.add(m); }
    if (light && i % 2 === 0) { const l = mesh(new THREE.PlaneGeometry(w * 0.9, 2.4), color, 0.35); l.position.set(nx, 1.2, i * seg + seg / 2); g.add(l); temp(l.clone(), 0.01); }
    x = nx;
  }
  place(g, from, yaw); show(g, life);
}
export function chainLinks(a: THREE.Vector3, b: THREE.Vector3, color: string, life: number) {
  const g = group(); const d = b.clone().sub(a); const n = Math.max(2, Math.round(d.length() / 0.35)); const q = new THREE.Quaternion().setFromUnitVectors(new V3(1, 0, 0), d.clone().normalize());
  for (let i = 0; i <= n; i++) { const m = mesh(new THREE.TorusGeometry(0.16, 0.045, 5, 10), color, 0.95); m.position.copy(a).addScaledVector(d, i / n); m.quaternion.copy(q); if (i % 2) m.rotateX(Math.PI / 2); g.add(m); }
  show(g, life); return g;
}
/** พายุ/น้ำวน: วงแหวนซ้อนหมุน */
export function vortex(color: string, r: number, h: number, layers = 7) { const g = group(); for (let i = 0; i < layers; i++) { const k = i / (layers - 1); const t = mesh(new THREE.TorusGeometry(r * (0.35 + 0.65 * k), 0.05 + 0.05 * k, 5, 28, Math.PI * 1.55), color, 0.45); t.rotation.set(Math.PI / 2, 0, i * 1.7); t.position.y = 0.15 + k * h; g.add(t); } return g; }
export const spin = (g: Obj, dt: number, speed = 9) => g.children.forEach((c, i) => (c.rotation.z += dt * speed * (1 + i * 0.07)));
export const hexShield = (color: string, r: number) => group(mesh(new THREE.CircleGeometry(r, 6), color, 0.22), mesh(new THREE.RingGeometry(r * 0.9, r, 6), color, 0.95), mesh(new THREE.RingGeometry(r * 0.5, r * 0.55, 6), '#ffffff', 0.6));
export const domeShape = (color: string, r: number) => { const geo = new THREE.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2); const w = mesh(new THREE.IcosahedronGeometry(r, 1), color, 0.35); (w.material as THREE.MeshBasicMaterial).wireframe = true; return group(mesh(geo, color, 0.14), w); };

/** ของตกจากฟ้าใส่จุด p */
export function fall(obj: Obj, p: THREE.Vector3, height: number, time: number, onLand: () => void, stay = 0.2, drift = 0) {
  obj.position.set(p.x + drift, p.y + height, p.z); let landed = false;
  temp(obj, time + stay, (_k, dt) => {
    if (landed) return;
    obj.position.y -= (height / time) * dt; obj.position.x -= (drift / time) * dt;
    if (obj.position.y <= p.y) { obj.position.y = p.y; obj.position.x = p.x; landed = true; onLand(); }
  });
}
/** ขว้างแล้ววนกลับมาหาผู้เล่น โดนได้เที่ยวละครั้ง */
export function boomerang(obj: Obj, yaw: number, range: number, time: number, curve: number, radius: number, mult: number, color: string) {
  const from = at(yaw, 0.6, 1.1); const passes = [new Set<Enemy>(), new Set<Enemy>()]; obj.position.copy(from); G.scene.add(obj);
  run((dt, t) => {
    const k = Math.min(1, t / time); const out = Math.sin(k * Math.PI), side = Math.sin(k * Math.PI * 2) * curve; const home = at(yaw, 0.6, 1.1);
    const base = k < 0.5 ? from : home; obj.position.set(base.x + Math.sin(yaw) * range * out + Math.cos(yaw) * side, base.y, base.z + Math.cos(yaw) * range * out - Math.sin(yaw) * side);
    obj.rotation.y += dt * 18; const c = new THREE.Color(color); glowDust(obj.position, [c.r, c.g, c.b], 2, 0.2, 0.25, 0.25);
    const set = passes[k < 0.5 ? 0 : 1];
    for (const e of targets()) if (!set.has(e) && dist2(e.pos, obj.position) < radius + e.def.radius) { set.add(e); hit(e, mult, { kb: 2, stg: 18 }); burst(chest(e), color, 10); }
    return k >= 1;
  }, () => { G.scene.remove(obj); obj.traverse((o: any) => { o.geometry?.dispose(); o.material?.dispose(); }); });
}
/** ลูกพลังพุ่งตรง/ติดตาม */
export function shoot(o: { yaw: number; shape: Obj; speed?: number; range?: number; radius?: number; mult: number; pierce?: boolean; homing?: Enemy | null; color: string; y?: number; side?: number; kb?: number; onHit?: (e: Enemy, p: THREE.Vector3) => void; onEnd?: (p: THREE.Vector3) => void }) {
  const c = new THREE.Color(o.color); const speed = o.speed ?? 24;
  bolt({ from: at(o.yaw, 0.9, o.y ?? 1.15, o.side ?? 0), yaw: o.yaw, speed, life: (o.range ?? 18) / speed, radius: o.radius ?? 0.45, mesh: o.shape, pierce: o.pierce, homing: o.homing, trail: [c.r, c.g, c.b],
    onHit: (e, p) => { if (o.mult) hit(e, o.mult, { kb: o.kb ?? 1.5, stg: 14, at: p }); burst(p, o.color, 10); o.onHit?.(e, p); }, onEnd: o.onEnd });
}
export function explode(p: THREE.Vector3, r: number, mult: number, color: string, o: any = {}) {
  const g = new V3(p.x, G.pl.pos.y, p.z); shock(g, r, color); burst(new V3(p.x, g.y + 0.8, p.z), color, 40, 9, 0.22);
  const core = mesh(new THREE.SphereGeometry(r * 0.55, 14, 10), color, 0.7); core.position.set(p.x, g.y + 0.7, p.z); temp(core, 0.25, (k) => { core.scale.setScalar(0.4 + k); (core.material as THREE.Material).opacity = 0.7 * (1 - k); });
  smoke(g, 10); if (mult) blast(g, r, mult, { kb: 4, stg: 25, ...o }); sfx('boom'); shake(0.35);
}
/** บัฟพลังโจมตี */
export function powerBuff(mul: number, sec: number, color: string) {
  const c = new THREE.Color(color); G.pl.dmgBuff = mul;
  during(sec, (_dt) => { if (Math.random() < 0.5) G.fx.add.emit(G.pl.pos.x + rnd(-0.6, 0.6), G.pl.pos.y + rnd(0.1, 1), G.pl.pos.z + rnd(-0.6, 0.6), 0, rnd(1, 2.5), 0, 0.5, 0.22, c.r, c.g, c.b, 1, 0, 0); }, () => { G.pl.dmgBuff = 1; });
}
