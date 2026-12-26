// การทำงานของการยิงและสกิลอุปกรณ์ — ทุกอย่างเดินด้วยเวลาในเกม (dt) จึงหยุดเมื่อ Pause
import * as THREE from 'three';
import { G, V3, angDiff, rnd } from './core';
import { PAtk, WeaponType } from './weapons';
import { sfx } from './audio';
import type { Enemy } from './enemy';

interface Task { t: number; tick: (dt: number, t: number) => boolean | void; end?: () => void; bound?: boolean /* ยกเลิกเมื่อเปลี่ยนอุปกรณ์ */; kind?: string }
let tasks: Task[] = [];
export const run = (tick: Task['tick'], end?: () => void, bound = false, kind?: string) => { tasks.push({ t: 0, tick, end, bound, kind }); };
export function updateWeaponFx(dt: number) {
  if (dt <= 0) return;
  if (G.pl.dead && tasks.length) resetWeaponFx(); // ตาย: ล้างเอฟเฟค/บัฟทั้งหมด
  for (const k of tasks.slice()) {
    k.t += dt;
    if (k.tick(dt, k.t)) { const i = tasks.indexOf(k); if (i >= 0) { tasks.splice(i, 1); k.end?.(); } }
  }
}
function drop(f: (k: Task) => boolean) { const out = tasks.filter(f); tasks = tasks.filter((k) => !f(k)); out.forEach((k) => k.end?.()); }
export function dropBound() { drop((k) => !!k.bound); }
export function resetWeaponFx() { drop(() => true); }
export const activeTasks = () => tasks.length;

// ---------- ตัวช่วย ----------
export const budget = (n: number) => Math.max(1, Math.round(n * G.fx.budget)); // มือถือ/กราฟิกต่ำ อนุภาคน้อยลง
export const targets = (): Enemy[] => (G.enemies as Enemy[]).filter((e) => !e.dead && !(e.dummy && G.mode === 'dungeon'));
const fwd = (yaw: number, d: number, y = 0) => new V3(G.pl.pos.x + Math.sin(yaw) * d, G.pl.pos.y + y, G.pl.pos.z + Math.cos(yaw) * d);
const flat = (a: THREE.Vector3, b: THREE.Vector3) => Math.hypot(a.x - b.x, a.z - b.z);
export const hit = (e: Enemy, mult: number, o: any = {}) => G.hitEnemy(e, mult, { skill: true, dir: new V3(e.pos.x - G.pl.pos.x, 0, e.pos.z - G.pl.pos.z).normalize(), ...o }) as number;
function nearest(max: number, yaw?: number, cone = 1.2): Enemy | null {
  const pl = G.pl; if (pl.lock && !pl.lock.dead && flat(pl.lock.pos, pl.pos) <= max) return pl.lock;
  let best: Enemy | null = null, bd = max;
  for (const e of targets()) { const d = flat(e.pos, pl.pos); if (d > bd) continue; if (yaw !== undefined && Math.abs(angDiff(yaw, Math.atan2(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z))) > cone) continue; bd = d; best = e; }
  return best;
}
export const mat = (color: number | string, opacity = 1, k = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
/** เมชชั่วคราวที่ลบและคืนหน่วยความจำเองเมื่อจบ */
export function temp(obj: THREE.Object3D, life: number, upd?: (k: number, dt: number) => void, bound = false) {
  G.scene.add(obj);
  run((dt, t) => { upd?.(Math.min(1, t / life), dt); return t >= life; }, () => { G.scene.remove(obj); obj.traverse((o: any) => { o.geometry?.dispose(); o.material?.dispose(); }); }, bound);
  return obj;
}
export function smoke(p: THREE.Vector3, n: number, r = 0.3, g = 0.28, b = 0.26) { for (let i = 0; i < budget(n); i++) G.fx.norm.emit(p.x + rnd(-0.6, 0.6), p.y + rnd(0, 0.8), p.z + rnd(-0.6, 0.6), rnd(-0.7, 0.7), rnd(0.5, 1.6), rnd(-0.7, 0.7), rnd(0.6, 1.2), rnd(0.5, 1.1), r, g, b, 0.55, 0, 1, 0); }
export function glowDust(p: THREE.Vector3, col: [number, number, number], n: number, spread = 0.2, life = 0.3, size = 0.25) { for (let i = 0; i < budget(n); i++) G.fx.add.emit(p.x + rnd(-spread, spread), p.y + rnd(-spread, spread), p.z + rnd(-spread, spread), rnd(-0.4, 0.4), rnd(-0.2, 0.6), rnd(-0.4, 0.4), life, size, col[0], col[1], col[2], 0.9, 0, 2); }

// ---------- ลูกพลัง ----------
interface BoltOpt { from: THREE.Vector3; yaw: number; speed: number; life: number; radius: number; mesh: THREE.Object3D; pierce?: boolean; homing?: Enemy | null; trail?: [number, number, number]; onHit: (e: Enemy, p: THREE.Vector3) => void; onEnd?: (p: THREE.Vector3) => void }
export function bolt(o: BoltOpt) {
  const pos = o.from.clone(); const vel = new V3(Math.sin(o.yaw) * o.speed, 0, Math.cos(o.yaw) * o.speed); const done = new Set<Enemy>();
  if (o.homing) vel.y = ((o.homing.pos.y + o.homing.height * 0.6 - pos.y) / Math.max(1, flat(o.homing.pos, pos))) * o.speed;
  o.mesh.position.copy(pos); o.mesh.rotation.y = o.yaw; G.scene.add(o.mesh);
  run((dt, t) => {
    const h = o.homing;
    if (h && !h.dead) { const want = new V3(h.pos.x, h.pos.y + h.height * 0.6, h.pos.z).sub(pos).setLength(o.speed); vel.lerp(want, Math.min(1, dt * 7)); o.mesh.rotation.y = Math.atan2(vel.x, vel.z); }
    const next = pos.clone().addScaledVector(vel, dt);
    const wall = G.world.blockedAt(next.x, next.z, 0.2, 0.15, 2.0, 0.2) && G.world.rayClear(pos, next, true, 0.0) === false;
    if (!wall) pos.copy(next);
    o.mesh.position.copy(pos);
    if (o.trail) glowDust(pos, o.trail, 2, 0.15, 0.35, 0.28);
    for (const e of targets()) {
      if (done.has(e) || flat(e.pos, pos) >= o.radius + e.def.radius || pos.y > e.pos.y + e.height + 0.5) continue;
      done.add(e); o.onHit(e, pos.clone()); if (!o.pierce) { o.onEnd?.(pos.clone()); return true; }
    }
    if (wall || t >= o.life) { o.onEnd?.(pos.clone()); return true; }
  }, () => { G.scene.remove(o.mesh); o.mesh.traverse((x: any) => { x.geometry?.dispose(); x.material?.dispose(); }); });
}
const ball = (r: number, color: number) => new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), mat(color, 1, 2.5));

// ---------- การโจมตีปกติแบบยิง ----------
export function fireShot(a: PAtk, mult: number, yaw: number, type: WeaponType) {
  const aim = nearest(a.range, yaw, 0.35); const y = aim ? Math.atan2(aim.pos.x - G.pl.pos.x, aim.pos.z - G.pl.pos.z) : yaw;
  const from = fwd(y, 0.8, 1.15);
  const dir = (e: Enemy) => new V3(e.pos.x - G.pl.pos.x, 0, e.pos.z - G.pl.pos.z).normalize();
  const basic = (e: Enemy, p: THREE.Vector3, o: any = {}) => G.hitEnemy(e, mult, { kb: a.kb, stg: a.stg, dir: dir(e), at: p, ...o });
  if (a.shot === 'bullet') { G.fx.add.emit(from.x, from.y, from.z, 0, 0, 0, 0.08, 0.9, 1, 0.8, 0.4, 1, 0, 0); bolt({ from, yaw: y, speed: 34, life: a.range / 34, radius: 0.35, mesh: new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.55), mat(0xffd080)), homing: aim, onHit: basic }); }
  else if (a.shot === 'arrow') { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.9), mat(0x9affb8))); const full = mult > a.mult * 2; if (full) g.scale.setScalar(1.6); bolt({ from, yaw: y, speed: full ? 40 : 30, life: a.range / 30, radius: full ? 0.6 : 0.35, mesh: g, pierce: full, homing: full ? null : aim, trail: full ? [0.4, 1, 0.6] : undefined, onHit: basic }); }
  else if (a.shot === 'homing') bolt({ from, yaw: y, speed: 16, life: a.range / 16, radius: 0.45, mesh: ball(0.14, 0x9fd8ff), homing: aim ?? nearest(a.range, y, 1.2), trail: [0.55, 0.8, 1], onHit: basic });
  else if (a.shot === 'orb') bolt({ from, yaw: y, speed: 17, life: a.range / 17, radius: 0.5, mesh: ball(0.2, 0x9a6cff), homing: aim, trail: [0.6, 0.35, 1], onHit: () => {}, onEnd: (p) => { G.fx.ring(new V3(p.x, G.pl.pos.y, p.z), 1.6, 0.3, 0x9a6cff); for (const e of targets()) if (flat(e.pos, p) < 1.6 + e.def.radius) basic(e, p); } });
  sfx(a.shot === 'orb' || a.shot === 'homing' ? 'skill' : 'swing2'); void type;
}

// มึน: บอสไม่มึน
export function stun(e: Enemy, sec: number) {
  if (e.dead || e.isBoss) return; G.endToken?.(e); e.atkDef = null; e.state = 'stagger'; e.t = 0; e.ttl = sec; e.kbv.set(0, 0, 0);
  G.fx.float(new V3(e.pos.x, e.pos.y + e.height + 0.9, e.pos.z), 'มึน!', 'tag');
}

// ---------- การ์ด/โดมป้องกัน (ใช้ค่าที่ลดดาเมจได้มากสุด) ----------
interface Guard { reduce: number; reflect: number; active: () => boolean }
let guards: Guard[] = [];
export function setGuard(sec: number, reduce: number, reflect: number, inside: () => boolean, tick?: (dt: number) => void, end?: () => void) {
  const g: Guard = { reduce, reflect, active: inside }; guards.push(g);
  run((dt, t) => { tick?.(dt); return t >= sec; }, () => { guards = guards.filter((x) => x !== g); end?.(); });
}
/** คืนค่าดาเมจที่ผู้เล่นต้องรับจริง และสะท้อนส่วนหนึ่งกลับหาผู้โจมตี */
export function absorbDamage(dmg: number, attacker: any): number {
  const g = guards.filter((x) => x.active()).sort((a, b) => b.reduce - a.reduce)[0];
  if (!g) return dmg;
  const taken = Math.max(1, Math.round(dmg * (1 - g.reduce))); const back = Math.round((dmg - taken) * g.reflect);
  sfx('block');
  if (back > 0 && attacker && !attacker.dead && typeof attacker.hp === 'number') G.reflectDamage(attacker, back);
  return taken;
}

export interface Cast { clip: string; dur: number; at?: number; speed?: number; fire?: () => void; move?: number; update?: (dt: number, u: number) => void; armor?: boolean; sample?: (u: number) => number }
