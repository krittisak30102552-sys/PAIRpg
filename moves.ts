// ท่า Q E C V X G ของเซนทรี — บอส ผู้เล่น และเวอร์ชันมืดใช้โค้ดแอนิเมชัน/เอฟเฟกต์ชุดเดียวกัน
import * as THREE from 'three';
import { G, V3, angDiff, rnd, clamp, yawOf } from '../core';
import { CLIPS, mkClip } from '../rig';
import type { Rig, Spec } from '../rig';
import { sfx } from '../audio';
import { task, pal, glowMat, flatMat, spray, smoke, circleMark, lineMark, aimMark, flashMark, shockwave, scorch, screenFlash, up } from './vfx';
import { solarBeam, solarAura, pillar, redSigil, wash, domGuard, SUN_WASH, gather, sprite, speedLines } from './solar/fx';
import { formLift, setFormLift } from './solar/form';
import { topView } from './solar/cinema';
import { dashTrail } from './dashTrail';

export interface Caster {
  boss: boolean; dark: boolean; rig: Rig; pos: THREE.Vector3; height: number; lift: number;
  yaw: () => number; setYaw: (y: number) => void;
  /** จุดเป้าหมายบนพื้น */
  aim: () => THREE.Vector3;
  move: (dx: number, dz: number) => void;
  /** ทำดาเมจผู้ที่เข้าเงื่อนไข (บอส → ผู้เล่น, ผู้เล่น → ศัตรู); คืนรายชื่อที่โดน */
  hit: (test: (p: THREE.Vector3, r: number) => boolean, mult: number, kb: number, from: THREE.Vector3, except?: Set<unknown>) => unknown[];
  /** เปิดโล่อมตะ */
  shield: (sec: number) => void;
  /** จับเป้าหมายตัวแรกที่เข้าเงื่อนไข (null = ไม่โดน) */
  grab: (test: (p: THREE.Vector3, r: number) => boolean) => Grip | null;
  /** ความสูงบินที่ต้องการระหว่าง Q (ผู้เล่นคุมเอง) */
  alt?: () => number;
  /** แปลง "สัดส่วนเลือดสูงสุดของผู้เล่น" เป็นตัวคูณดาเมจ (บอสเท่านั้น) */
  pct?: (frac: number) => number;
}
/** เป้าหมายที่ถูกจับอยู่: set ย้ายตำแหน่ง (y = สูงจากพื้น) */
export interface Grip { pos: THREE.Vector3; radius: number; set: (x: number, y: number, z: number) => void; hurt: (mult: number) => void; release: () => void }
export interface Move { clip: string; dur: number; update: (u: number, dt: number) => void; cancel: () => void; sample?: (u: number) => number; stop?: () => void }

// ---------- ท่าทาง ----------
const clip = (name: string, keys: [number, Spec, string?][]) => (CLIPS[name] = mkClip(keys[keys.length - 1][0], {}, keys));
const REST: Spec = { armL: [0, 0, 7], armR: [0, 0, -7], foreL: [-8, 0, 0], foreR: [-8, 0, 0] };
const LEGS: Spec = { y: 0, thighL: [4, 0, 3], shinL: [10, 0, 0], thighR: [-12, 0, -3], shinR: [28, 0, 0], footL: [25, 0, 0], footR: [30, 0, 0] };
export function initClips() {
  if (CLIPS.sn_idle) return;
  clip('sn_idle', [[0, REST], [1, REST]]);
  clip('sn_q', [[0, REST], [0.8, { ...LEGS, armL: [-62, 0, -14], armR: [-62, 0, 14], foreL: [-48, 0, 0], foreR: [-48, 0, 0], head: [6, 0, 0] }, 'out'], [1.0, { ...LEGS, chest: [-6, 0, 0], armL: [-84, 0, -8], armR: [-84, 0, 8], foreL: [-6, 0, 0], foreR: [-6, 0, 0], head: [2, 0, 0] }], [2.8, { ...LEGS, chest: [-6, 0, 0], armL: [-84, 0, -8], armR: [-84, 0, 8], head: [2, 0, 0] }], [3.2, REST]]);
  // E: บินขึ้น → ค้างชูหมัด → พุ่งลง → กระแทกพื้น (เวลาปกติ 0..1 ถูกยืดตามช่วง)
  clip('sn_e', [[0, REST], [0.3, { ...LEGS, armR: [-20, 0, -18], armL: [-10, 0, 18] }, 'out'], [1, { ...LEGS, chest: [-12, 20, 0], armR: [-172, 0, -14], foreR: [-20, 0, 0], armL: [20, 0, 40], head: [20, 0, 0] }], [1.25, { pitch: 62, armR: [-150, 0, -4], foreR: [0, 0, 0], armL: [35, 0, 14], head: [-35, 0, 0], thighL: [8, 0, 3], thighR: [18, 0, -3], shinR: [20, 0, 0] }, 'in'], [1.4, { y: -0.42, pitch: 14, spine: [22, 0, 0], armR: [-55, 0, -6], foreR: [-4, 0, 0], armL: [30, 0, 55], thighL: [-88, 0, 10], shinL: [96, 0, 0], thighR: [8, 0, -8], shinR: [96, 0, 0], head: [-24, 0, 0] }, 'snap'], [2, { y: -0.4, spine: [20, 0, 0], armR: [-50, 0, -8], armL: [25, 0, 50], thighL: [-84, 0, 10], shinL: [94, 0, 0], thighR: [8, 0, -8], shinR: [94, 0, 0] }], [2.4, REST]]);
  // C: พุ่งจับ → อัปเปอร์คัต → ลอยตาม → ง้างสองมือ → ทุบลง
  clip('sn_grab', [[0, REST], [0.3, { pitch: 62, armR: [-160, 0, -6], foreR: [-10, 0, 0], armL: [20, 0, 16], head: [-45, 0, 0], thighL: [6, 0, 2], thighR: [12, 0, -2] }, 'out'], [0.38, { y: -0.16, pitch: 16, chest: [8, -30, 0], armR: [35, 0, -20], foreR: [-95, 0, 0], armL: [-60, 0, 10], thighL: [-40, 0, 4], shinL: [50, 0, 0] }], [0.55, { y: 0.05, pitch: -12, chest: [-14, 24, 0], head: [-30, 0, 0], armR: [-168, 0, -10], foreR: [-6, 0, 0], armL: [30, 0, 30] }, 'snap'], [1.2, { ...LEGS, chest: [-10, 16, 0], head: [-24, 0, 0], armR: [-172, 0, -14], foreR: [-14, 0, 0], armL: [16, 0, 36] }], [1.5, { ...LEGS, chest: [-24, 0, 0], head: [-14, 0, 0], armL: [-176, 0, 10], armR: [-176, 0, -10], foreL: [-30, 0, 0], foreR: [-30, 0, 0] }, 'out'], [1.75, { pitch: 42, spine: [18, 0, 0], head: [-18, 0, 0], armL: [-38, 0, 8], armR: [-38, 0, -8], foreL: [-4, 0, 0], foreR: [-4, 0, 0], thighL: [-30, 0, 6], shinL: [50, 0, 0], thighR: [10, 0, -6], shinR: [40, 0, 0] }, 'snap'], [2.0, { y: -0.3, pitch: 14, armL: [-30, 0, 20], armR: [-30, 0, -20], thighL: [-70, 0, 8], shinL: [80, 0, 0], thighR: [8, 0, -8], shinR: [80, 0, 0] }], [2.4, REST]]);
  clip('sn_c', [[0, REST], [0.5, { y: -0.14, pitch: 24, chest: [10, -26, 0], armR: [46, 0, -22], foreR: [-92, 0, 0], armL: [-44, 0, 10], thighL: [-40, 0, 4], shinL: [52, 0, 0], thighR: [20, 0, -4], shinR: [34, 0, 0], head: [-20, 0, 0] }, 'out'], [0.62, { pitch: 80, armR: [-168, 0, -6], foreR: [0, 0, 0], armL: [14, 0, 10], head: [-62, 0, 0], thighL: [6, 0, 2], thighR: [12, 0, -2], footL: [40, 0, 0], footR: [40, 0, 0] }, 'snap'], [1.05, { pitch: 80, armR: [-168, 0, -6], armL: [14, 0, 10], head: [-62, 0, 0], footL: [40, 0, 0], footR: [40, 0, 0] }], [1.45, REST]]);
  clip('sn_v', [[0, REST], [0.3, { y: -0.05, armL: [-30, 0, 30], armR: [-30, 0, -30], foreL: [-80, 0, 0], foreR: [-80, 0, 0], chest: [10, 0, 0] }], [0.6, { ...LEGS, chest: [-14, 0, 0], armL: [-148, 0, 38], armR: [-148, 0, -38], foreL: [-10, 0, 0], foreR: [-10, 0, 0], head: [-28, 0, 0] }, 'snap'], [1.5, { ...LEGS, chest: [-14, 0, 0], armL: [-152, 0, 42], armR: [-152, 0, -42], head: [-28, 0, 0] }], [2, REST]]);
  clip('sn_x', [[0, REST], [0.3, { chest: [8, 0, 0], head: [16, 0, 0], armL: [-34, -38, -6], armR: [-34, 38, 6], foreL: [-118, -52, 0], foreR: [-108, 52, 0] }, 'out'], [0.72, { chest: [12, 0, 0], head: [18, 0, 0], armL: [-34, -38, -6], armR: [-34, 38, 6], foreL: [-118, -52, 0], foreR: [-108, 52, 0] }], [0.92, { ...LEGS, chest: [-18, 0, 0], head: [-18, 0, 0], armL: [-12, 0, 82], armR: [-12, 0, -82], foreL: [-14, 0, 0], foreR: [-14, 0, 0] }, 'snap'], [3, { ...LEGS, chest: [-16, 0, 0], head: [-16, 0, 0], armL: [-12, 0, 78], armR: [-12, 0, -78] }], [3.4, REST]]);
  clip('sn_g', [[0, REST], [0.5, { ...LEGS, chest: [-20, 0, 0], head: [-30, 0, 0], armL: [0, 0, 86], armR: [0, 0, -86], foreL: [-20, 0, 0], foreR: [-20, 0, 0] }, 'out'], [4, { ...LEGS, chest: [-24, 0, 0], head: [-32, 0, 0], armL: [8, 0, 92], armR: [8, 0, -92], foreL: [-12, 0, 0], foreR: [-12, 0, 0] }]]);
  clip('sn_kneel', [[0, REST], [0.9, { y: -0.44, spine: [14, 0, 0], chest: [10, 0, 0], head: [30, 0, 0], thighL: [-90, 0, 6], shinL: [92, 0, 0], thighR: [4, 0, -5], shinR: [104, 0, 0], footR: [40, 0, 0], armL: [-44, 0, 8], foreL: [-46, 0, 0], armR: [4, 0, -12], foreR: [-16, 0, 0] }, 'out'], [3, { y: -0.45, spine: [17, 0, 0], chest: [11, 0, 0], head: [34, 0, 0], thighL: [-90, 0, 6], shinL: [92, 0, 0], thighR: [4, 0, -5], shinR: [104, 0, 0], footR: [40, 0, 0], armL: [-44, 0, 8], foreL: [-46, 0, 0], armR: [4, 0, -12], foreR: [-16, 0, 0] }]]);
}

export const MOVE_NAMES = ['SOLAR BEAM', 'SOLAR DESCENT', 'SOLAR GRAB', 'SOLAR SHIELD', 'ONE MILLION SUNS', 'VOID FORM'];
export const MOVE_ICONS = ['☀️', '☄️', '👊', '🛡️', '✨', '🕳️'];
// ผู้เล่น: Q / V / G เริ่มนับคูลดาวน์ "หลังผลสกิลจบ"
export const PLAYER_CD = [10, 10, 8, 30, 60, 60];
export const BOSS_CD = [24, 12, 10, 40, 55, 60];
/** ระยะเวลา (วิ) — ฝั่งบอสสั้นลงเพื่อไม่ให้ฆ่าไม่ได้ */
export const BEAM_SEC = { player: 15, boss: 7 };
export const SHIELD_SEC = { player: 30, boss: 6 };
export const VOID_SEC = { player: 60, boss: 18 };

const flat = (a: THREE.Vector3, b: THREE.Vector3) => Math.hypot(a.x - b.x, a.z - b.z);
const inCircle = (c: THREE.Vector3, r: number) => (p: THREE.Vector3, pr: number) => flat(p, c) < r + pr;
const inLine = (from: THREE.Vector3, yaw: number, len: number, w: number) => (p: THREE.Vector3, pr: number) => {
  const dx = Math.sin(yaw), dz = Math.cos(yaw), ex = p.x - from.x, ez = p.z - from.z, along = ex * dx + ez * dz;
  return along > -0.5 && along < len + pr && Math.abs(ex * dz - ez * dx) < w / 2 + pr;
};
const shake = (v: number) => { G.shake = Math.max(G.shake, v); };

/** ลูกแสงเกาะมือและตาขณะรวมพลัง */
function handGlow(owner: 'boss' | 'player', c: Caster, size: number) {
  const col = pal(c.dark);
  const objs = ['handL', 'handR', 'head'].map((n, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(i === 2 ? size * 0.35 : size, 10, 8), glowMat(col.mid, 0.85, 2.4)); m.userData.joint = n; return m; });
  const tmp = new V3();
  return task(owner, (_d, t) => {
    for (const m of objs) { c.rig.j[m.userData.joint].getWorldPosition(tmp); if (m.userData.joint === 'head') { tmp.y += 0.11 * c.height / 1.86; tmp.x += Math.sin(c.yaw()) * 0.13 * c.height / 1.86; tmp.z += Math.cos(c.yaw()) * 0.13 * c.height / 1.86; } m.position.copy(tmp); m.scale.setScalar(Math.min(1, t * 2.5) * (1 + Math.sin(t * 30) * 0.15)); }
    return false;
  }, ...objs);
}
function eyes(c: Caster, v: number) { const e = (c.rig as any).eyes as THREE.MeshBasicMaterial | undefined; if (e && c.rig.kind !== 'void') e.opacity = v; }

export function sentryMove(id: number, c: Caster, safeDist = 8): Move {
  initClips();
  const owner = c.boss ? 'boss' as const : 'player' as const; const col = pal(c.dark); const big = c.boss ? 1 : 0;
  const ends: (() => void)[] = []; const once = new Set<string>(); const at = (k: string, cond: boolean) => cond && !once.has(k) && !!once.add(k);
  const done = () => { ends.splice(0).forEach((f) => f()); c.lift = 0; if (!c.boss) setFormLift(0); eyes(c, 0); };
  /** ความสูงลอยเชิงภาพของร่างผู้เล่น */
  const vl = () => (c.boss ? 0 : formLift());
  const face = (rate: number, dt: number) => { const t = c.aim(); const d = angDiff(c.yaw(), yawOf(t.x - c.pos.x, t.z - c.pos.z)); if (flat(t, c.pos) > 0.3) c.setYaw(c.yaw() + clamp(d, -rate * dt, rate * dt)); };
  const make = (clipName: string, dur: number, update: (u: number, dt: number) => void, sample?: (u: number) => number): Move => {
    const m: Move = { clip: clipName, dur, update: (u, dt) => { update(u, dt); if (u >= m.dur) done(); }, cancel: done, sample };
    return m;
  };

  if (id === 0) { // ===== Q แสงสุริยะ =====
    const len = c.boss ? 44 : 24, wid = c.boss ? 2.6 : 1.3; let tick = 0, mk: THREE.Object3D | null = null, now = 0;
    const full = c.boss ? BEAM_SEC.boss : BEAM_SEC.player;
    const beam = solarBeam(wid, c.boss, c.dark);
    let light: HTMLDivElement | null = null;
    const m: Move = make('sn_q', full, (u, dt) => {
      now = u; const off = m.dur - 0.4; // จุดที่ลำแสงดับ
      const want = c.alt ? c.alt() : 2.4;
      c.lift = (want + Math.sin(u * 2.2) * 0.18) * Math.min(1, u / 0.6) * clamp((m.dur - u) / 0.4, 0, 1);
      if (at('start', true)) { ends.push(handGlow(owner, c, 0.11 * c.height / 1.86)); sfx('portal'); if (c.boss) { mk = lineMark(len, wid); ends.push(task(owner, () => false, mk)); }
        light = wash(c.dark ? 'radial-gradient(circle, rgba(150,80,255,.35), rgba(50,0,110,.45))' : SUN_WASH);
        ends.push(task(owner, () => false, beam.group, domGuard(light)));
        ends.push(solarAura(owner, () => up(c.pos, c.height * 0.55 + c.lift + vl()), c.height * (c.boss ? 0.5 : 0.28), full + 0.6, c.dark));
      }
      if (!c.boss) setFormLift(u < off ? 0.5 : 0); // ท่าบินระหว่างยิง
      eyes(c, Math.min(1, u * 2));
      face(u < 0.65 ? 7 : u < 0.8 ? 0 : (c.boss ? 0.55 : 6), dt);
      const yaw = c.yaw(); if (mk) aimMark(mk, c.pos, yaw);
      if (u < 0.8) { gather(up(c.pos, c.height * 0.72 + c.lift + vl()), c.height * 1.1, 6); gather(up(c.pos, c.height * 0.55 + c.lift + vl()), c.height * 0.6, 2, 0.2); }
      const on = u >= 0.8 && u < off;
      if (light) light.style.opacity = String(on ? (c.boss ? 0.26 : 0.2) + Math.sin(u * 40) * 0.04 : u < 0.8 ? u * 0.2 : 0);
      const from = up(c.pos, c.height * 0.72 + c.lift + vl()); from.x += Math.sin(yaw) * 0.7; from.z += Math.cos(yaw) * 0.7;
      const reach = len * Math.min(1, (u - 0.8) / 0.18); const end = new V3(c.pos.x + Math.sin(yaw) * reach, c.boss ? 0.9 : 1.1, c.pos.z + Math.cos(yaw) * reach);
      beam.set(on, from, end, dt);
      if (!on) return;
      spray(end, col.p, 5, 6, 0.14, 0.5); spray(from, col.p2, 1, 2, 0.2, 0.2); shake(c.boss ? 0.2 : 0.07);
      tick -= dt; if (tick <= 0) {
        tick = c.boss ? 0.5 : 0.25; sfx('boom');
        c.hit(inLine(c.pos, yaw, reach, wid), c.boss ? 0.6 : 0.35, 1.5, c.pos);
        const k = rnd(0.3, 1); scorch(owner, new V3(c.pos.x + Math.sin(yaw) * reach * k, 0, c.pos.z + Math.cos(yaw) * reach * k), wid * 0.45, c.dark, 2.5);
      }
    }, (u) => (u < 1.5 ? u : u < m.dur - 0.4 ? 1.5 : 2.8 + (u - (m.dur - 0.4))));
    m.stop = () => { m.dur = Math.min(m.dur, Math.max(now, 0.1) + 0.4); };
    return m;
  }
  if (id === 1) { // ===== E หมัดเทพตกสวรรค์ =====
    const H = c.boss ? 11 : 6.5, R = c.boss ? 9 : 5, hang = c.boss ? 1.35 : 0.75, land = hang + 0.22, dur = land + 0.75;
    const from = c.pos.clone(); let target = from.clone(); let prev = 0;
    const sample = (u: number) => u < 0.45 ? (u / 0.45) * 0.3 : u < hang ? 0.3 + ((u - 0.45) / (hang - 0.45)) * 0.7 : u < land ? 1 + ((u - hang) / 0.22) * 0.4 : 1.4 + (u - land) * 1.33;
    return Object.assign(make('sn_e', dur, (u, dt) => {
      if (u < 0.35) face(9, dt);
      if (at('lock', u >= 0.3)) {
        const t = c.aim(); const d = flat(t, c.pos), max = c.boss ? 55 : 15; const k = d > max ? max / d : 1;
        target = new V3(c.pos.x + (t.x - c.pos.x) * k, 0, c.pos.z + (t.z - c.pos.z) * k); from.copy(c.pos);
        ends.push(redSigil(owner, target, R, land - u + 0.35));
        if (!c.boss) topView(c.pos, target.clone(), dur - u - 0.1);
        if (c.boss) flashMark(circleMark(target, R), land - u);
        sfx('jump'); spray(up(c.pos, 0.3), col.p, 24, 4, 0.2);
      }
      // เคลื่อนเข้าหาจุดลง
      const k = clamp((u - 0.35) / (land - 0.35), 0, 1); const e = k * k * (3 - 2 * k); const dk = e - prev; prev = e;
      if (dk > 0) c.move((target.x - from.x) * dk, (target.z - from.z) * dk);
      c.lift = u < 0.45 ? H * (1 - (1 - u / 0.45) ** 3) : u < hang ? H + Math.sin(u * 9) * 0.15 : u < land ? H * (1 - ((u - hang) / 0.22) ** 2) : 0;
      if (at('charge', true)) ends.push(solarAura(owner, () => up(c.pos, c.height * 0.55 + c.lift), c.height * 0.8, land, c.dark));
      if (u < hang) gather(up(c.pos, c.height * 0.55 + c.lift), c.height * 1.4, 5);
      if (u < land) spray(up(c.pos, c.lift + 1), col.p, 2, 0.6, 0.22, 0.35);
      if (u >= hang && u < land) { spray(up(c.pos, c.lift + 1.4), col.p2, 10, 1, 0.45, 0.45); ghost(owner, c.rig, col.mid, 0.25); }
      if (at('impact', u >= land)) {
        const p = c.pos.clone(); shockwave(owner, p, R * 1.15, c.dark); shockwave(owner, p, R * 0.7, c.dark, 0.35); scorch(owner, p, R * 0.55, c.dark, 5);
        const crater = new THREE.Mesh(new THREE.TorusGeometry(R * 0.55, 0.25 + big * 0.25, 6, 28), glowMat(col.mid, 0.9)); crater.rotation.x = Math.PI / 2; crater.position.set(p.x, 0.1, p.z);
        task(owner, (_d, t) => { (crater.material as THREE.MeshBasicMaterial).opacity = 0.9 * Math.max(0, 1 - t / 2.5); return t > 2.5; }, crater);
        G.fx.dust(p, c.boss ? 46 : 26, R * 0.7); spray(up(p, 0.3), col.p, 60, 10, 0.24, 0.8); sfx('boom'); shake(c.boss ? 1.0 : 0.7);
        c.hit(inCircle(p, R), c.boss ? 2.0 : 2.8, 7, p);
        screenFlash(c.dark ? '#5a1a9a' : '#fff0b0', c.boss ? 0.55 : 0.7, 0.55); pillar(owner, p, 18, R * 0.5, 0.9, c.dark);
        shockwave(owner, p, R * 1.7, c.dark, 0.9); solarAura(owner, () => up(p, 0.6), R * 0.55, 0.9, c.dark);
      }
    }, sample), {});
  }
  if (id === 2) { // ===== C พุ่งจับ → ต่อยลอยฟ้า → ทุบลงพื้น =====
    const range = c.boss ? 30 : 16, speed = c.boss ? 36 : 32, wind = c.boss ? 0.75 : 0.12, reach = c.boss ? 2.4 : 1.8, H = c.boss ? 9 : 8;
    let trail: ReturnType<typeof dashTrail> | null = null;
    let tc = -1, gone = 0, grip: Grip | null = null, mk: THREE.Object3D | null = null, gx = 0, gz = 0;
    const letGo = () => { grip?.release(); grip = null; };
    const m: Move = make('sn_grab', wind + range / speed + 2, (u, dt) => {
      if (at('start', true)) { trail = dashTrail(owner, col.mid); ends.push(trail.close, letGo, handGlow(owner, c, 0.1 * c.height / 1.86)); sfx('jump'); if (c.boss) { mk = lineMark(range, reach * 2); ends.push(task(owner, () => false, mk)); } }
      if (u < wind) { if (u < wind - 0.25 || !c.boss) face(12, dt); if (mk) aimMark(mk, c.pos, c.yaw()); return; }
      if (tc < 0) { // พุ่งเข้าหา (ผู้เล่นตามเป้าได้ บอสพุ่งตรงเพื่อให้หลบได้)
        if (mk) mk.visible = false;
        if (!c.boss) face(14, dt);
        const step = Math.min(speed * dt, range - gone), n = Math.max(1, Math.ceil(step / 0.5)); const prev = up(c.pos, 0);
        grip = c.grab(inCircle(c.pos, reach));
        for (let i = 0; i < n && !grip; i++) { c.move((Math.sin(c.yaw()) * step) / n, (Math.cos(c.yaw()) * step) / n); grip = c.grab(inCircle(c.pos, reach)); }
        gone += step; trail?.streak(prev, up(c.pos, 0), c.height); trail?.ghost(c.rig); spray(up(c.pos, c.height * 0.5), col.p, 6, 1.2, 0.3, 0.35);
        if (grip || gone >= range - 0.01) { tc = u; if (grip) { gx = grip.pos.x; gz = grip.pos.z; m.dur = u + 1.95; } else m.dur = u + 0.45; }
        return;
      }
      if (!grip) return;
      const k = u - tc, yaw = c.yaw(), d = grip.radius + 0.6;
      // ดึงเป้าหมายมาอยู่หน้าตัว
      const near = clamp(k / 0.2, 0, 1); const tx = gx + (c.pos.x + Math.sin(yaw) * d - gx) * near, tz = gz + (c.pos.z + Math.cos(yaw) * d - gz) * near;
      const pz = clamp((k - 1.15) / 0.25, 0, 1); // ช่วงทุบลง
      const hy = k < 0.2 ? 0 : k < 1.15 ? H * (1 - (1 - clamp((k - 0.2) / 0.5, 0, 1)) ** 3) : H * (1 - pz * pz);
      const rise = clamp((k - 0.45) / 0.45, 0, 1);
      c.lift = k < 1.15 ? (H + 0.9) * rise * rise * (3 - 2 * rise) : k < 1.9 ? (H + 0.9) * (1 - pz * 0.82) * clamp((1.9 - k) / 0.45, 0, 1) : 0;
      if (k < 1.4) grip.set(tx, hy, tz);
      if (at('punch', k >= 0.2)) {
        const p = new V3(tx, 1, tz); grip.hurt(c.boss ? 0.8 : 5); sfx('crit'); shake(0.6);
        shockwave(owner, new V3(tx, 0, tz), 3.5, c.dark, 0.35); spray(p, col.p2, 40, 9, 0.24, 0.6); pillar(owner, p, H, 0.7, 0.45, c.dark);
        screenFlash(c.dark ? '#4a108a' : '#fff0b8', 0.3, 0.25);
      }
      if (k > 0.25 && k < 1.15) spray(new V3(tx, hy + 0.6, tz), col.p, 3, 0.8, 0.26, 0.4);
      if (at('down', k >= 1.15)) sfx('heavy');
      if (k >= 1.15 && k < 1.4) { spray(new V3(tx, hy + 0.8, tz), col.p2, 14, 1.2, 0.45, 0.45); trail?.ghost(c.rig); }
      if (at('impact', k >= 1.4)) {
        grip.set(tx, 0, tz); const p = new V3(tx, 0, tz); grip.hurt(c.boss ? 1.6 : 14); letGo();
        shockwave(owner, p, 8, c.dark); shockwave(owner, p, 5, c.dark, 0.3); scorch(owner, p, 3.4, c.dark, 6); pillar(owner, p, 14, 2, 0.7, c.dark);
        G.fx.dust(p, 40, 5); spray(up(p, 0.4), col.p, 70, 11, 0.26, 0.8); sfx('boom'); sfx('slam'); shake(1.1); screenFlash(c.dark ? '#5a1a9a' : '#fff0b0', 0.55, 0.45);
        if (!c.boss) { // สาดแรงกระแทกใส่ตัวรอบๆ
          c.hit(inCircle(p, 4.5), 3, 5, p);
        }
      }
    }, (u) => (u < wind ? (u / wind) * 0.3 : tc < 0 ? 0.3 : 0.35 + (u - tc)));
    return m;
  }
  if (id === 3) { // ===== V โล่อมตะ =====
    const dur = c.boss ? 1.0 : 0.6;
    return make('sn_v', dur, (u) => {
      if (at('start', true)) { sfx('levelup'); ends.push(handGlow(owner, c, 0.1 * c.height / 1.86)); }
      if (u < dur * 0.5) gather(up(c.pos, c.height * 0.55), c.height * 1.5, 5);
      if (at('on', u >= dur * 0.5)) {
        c.shield(c.boss ? SHIELD_SEC.boss : SHIELD_SEC.player);
        shockwave(owner, c.pos.clone(), c.height * 2.2, c.dark, 0.6); screenFlash(c.dark ? '#3a0a6a' : '#ffe08a', 0.35, 0.5); sfx('parry');
      }
    }, (u) => (u / dur) * 1.5);
  }
  if (id === 4) { // ===== X ONE MILLION SUNS (คัตซีนเล่นก่อนเริ่มท่านี้) =====
    const charge = c.boss ? 3.4 : 0.35, dur = charge + 2.4, R = c.boss ? 80 : 60, peak = c.boss ? 8 : 7, SAFE = 4.5;
    let safe: THREE.Vector3 | null = null;
    return make('sn_x', dur, (u) => {
      c.lift = peak * Math.min(1, u / (c.boss ? 1.2 : 0.05)) * clamp((dur - u) / 0.9, 0, 1);
      const chest = () => up(c.pos, c.height * 0.6 + c.lift + vl());
      if (at('start', true)) {
        ends.push(handGlow(owner, c, 0.14 * c.height / 1.86));
        const star = sprite(c.dark ? 0x9a50ff : 0xffc830, 1.8, 0.95);
        ends.push(task(owner, (_d, t) => { star.position.copy(chest()); star.scale.setScalar(t < charge ? 1 + (t / charge) * 5 : 0.01); return false; }, star));
        if (c.boss) ends.push(...dangerFloor(c, (safe = pickSafe(c.aim(), safeDist)), SAFE));
      }
      if (u < charge) { gather(chest(), c.height * 3, 10, 0.2); shake(0.2 + (u / charge) * 0.4); }
      if (at('boom', u >= charge)) {
        ends.splice(1).forEach((f) => f()); // ลบพื้นเตือนและดาวรวมพลัง
        const p = c.pos.clone(), origin = chest(); million(owner, c, p, origin, R);
        const s = safe;
        if (c.boss) c.hit((q, pr) => flat(q, p) < R + pr && !(s && flat(q, s) < SAFE), c.pct!(0.85), 9, p);
        else c.hit((q, pr) => flat(q, p) < R + pr, 150, 9, p);
        if (s) shockwave(owner, s, SAFE, false, 0.5);
      }
      if (u > charge && u < charge + 1.2) { shake(0.8 * (1 - (u - charge) / 1.2)); spray(chest(), col.p, 6, 20, 0.5, 1); }
    });
  }
  // ===== พลังล้านดวงอาทิตย์: ใช้เฉพาะตอนบอสเปลี่ยนเฟส (50% / 20%) =====
  const charge = c.boss ? 4 : 2, dur = charge + 1.0, R = c.boss ? 75 : 17;
  let safe: THREE.Vector3 | null = null; const SAFE_R = 4.5;
  return make('sn_g', dur, (u) => {
    c.lift = (c.boss ? 4 : 2.6) * Math.min(1, u / 0.8) * clamp((dur - u) / 0.4, 0, 1);
    if (at('start', true)) {
      sfx('bossroar'); ends.push(handGlow(owner, c, 0.14 * c.height / 1.86));
      const core = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), glowMat(col.mid, 0.9, 2.5));
      ends.push(task(owner, (_d, t) => { core.position.copy(up(c.pos, c.height * 0.68 + c.lift)); core.scale.setScalar(0.05 + Math.min(1, t / charge) * 0.3 * c.height / 1.86); core.visible = t < charge; return false; }, core));
      if (c.boss) ends.push(...dangerFloor(c, (safe = pickSafe(c.aim(), safeDist)), SAFE_R));
    }
    if (u < charge) {
      const p = up(c.pos, c.height * 0.68 + c.lift);
      for (let i = 0; i < 5; i++) { const a = rnd(0, 6.28), d = rnd(2, 6) * c.height / 1.86, h = rnd(-2.5, 2.5); G.fx.add.emit(p.x + Math.cos(a) * d, p.y + h, p.z + Math.sin(a) * d, -Math.cos(a) * d * 2, -h * 2, -Math.sin(a) * d * 2, 0.5, 0.16, col.p[0], col.p[1], col.p[2], 1, 0, 0); }
      shake(0.1 + (u / charge) * 0.25);
    }
    if (at('boom', u >= charge)) {
      ends.splice(1).forEach((f) => f()); // ลบพื้นเตือนและแกนพลัง
      const p = c.pos.clone(); const origin = up(p, c.height * 0.6);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20), glowMat(col.mid, c.boss ? 0.45 : 0.28, 1.3)); dome.position.copy(origin);
      const ground = new THREE.Mesh(new THREE.CircleGeometry(1, 56), glowMat(col.mid, c.boss ? 0.5 : 0.32, 1.1)); ground.rotation.x = -Math.PI / 2; ground.position.set(p.x, 0.09, p.z);
      task(owner, (_d, t) => { const k = Math.min(1, t / 0.7), s = R * (1 - (1 - k) ** 2); dome.scale.setScalar(Math.max(0.1, s)); ground.scale.setScalar(Math.max(0.1, s)); (dome.material as THREE.MeshBasicMaterial).opacity = (c.boss ? 0.45 : 0.28) * (1 - k); (ground.material as THREE.MeshBasicMaterial).opacity = (c.boss ? 0.5 : 0.32) * Math.max(0, 1 - t / 2); return t >= 2; }, dome, ground);
      screenFlash(c.dark ? '#3a0a5a' : '#fff4c8', c.boss ? 0.7 : 0.45, 0.4); sfx('boom'); shake(1.3); spray(origin, col.p, 90, 16, 0.35, 0.9);
      const s = safe; c.hit((q, pr) => flat(q, p) < R + pr && !(s && flat(q, s) < SAFE_R), c.boss ? 3.0 : 8, 9, p);
      if (s) shockwave(owner, s, SAFE_R, false, 0.5);
    }
  });
}

/** ระเบิดระดับดวงอาทิตย์หนึ่งล้านดวง (ภาพล้วน) */
function million(owner: 'boss' | 'player', c: Caster, p: THREE.Vector3, origin: THREE.Vector3, R: number) {
  const col = pal(c.dark), dk = c.dark;
  const sun = sprite(dk ? 0x8a40ff : 0xff9a10, 1.0, 0.8), core = sprite(dk ? 0xd0a0ff : 0xfff6d0, 1.3, 1), rays = sprite(dk ? 0xa060ff : 0xffd050, 1.0, 0.8, true);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), glowMat(col.mid, 0.3, 1.0));
  const ground = new THREE.Mesh(new THREE.CircleGeometry(1, 64), glowMat(col.mid, 0.35, 1.0)); ground.rotation.x = -Math.PI / 2; ground.position.set(p.x, 0.1, p.z);
  const waves = [0, 1, 2, 3, 4].map(() => new THREE.Mesh(new THREE.TorusGeometry(1, 0.025, 6, 96), glowMat(dk ? 0xc090ff : 0xffe9a0, 1, 2)));
  for (const o of [sun, core, rays, dome]) o.position.copy(origin);
  waves.forEach((w) => { w.position.copy(origin); w.rotation.x = Math.PI / 2; });
  task(owner, (_d, t) => {
    const k = Math.min(1, t / 1.1), e = 1 - (1 - k) ** 3, fade = Math.max(0, 1 - Math.max(0, t - 0.8) / 1.6);
    sun.scale.setScalar(2 + e * R * 0.6); sun.material.opacity = fade * 0.6;
    core.scale.setScalar(2 + e * R * 0.16); core.material.opacity = fade;
    rays.scale.setScalar(4 + e * R * 1.6); rays.material.opacity = fade * 0.6; rays.material.rotation = t * 0.7;
    dome.scale.setScalar(Math.max(0.1, e * R * 0.75)); (dome.material as THREE.MeshBasicMaterial).opacity = 0.3 * fade;
    ground.scale.setScalar(Math.max(0.1, e * R)); (ground.material as THREE.MeshBasicMaterial).opacity = 0.35 * fade;
    waves.forEach((w, i) => { const q = Math.min(1, Math.max(0, (t - i * 0.16) / 1.2)); w.scale.setScalar(0.1 + q * R * (0.5 + i * 0.12)); (w.material as THREE.MeshBasicMaterial).opacity = q > 0 ? 1 - q : 0; });
    return t >= 2.6;
  }, sun, core, rays, dome, ground, ...waves);
  pillar(owner, p, 90, 7, 1.8, dk); shockwave(owner, p, R, dk, 1.2); shockwave(owner, p, R * 0.55, dk, 0.7); scorch(owner, p, 14, dk, 9);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, d = 8 + (i % 3) * 6; pillar(owner, new V3(p.x + Math.cos(a) * d, 0, p.z + Math.sin(a) * d), 30, 1.2, 1 + (i % 4) * 0.2, dk); }
  screenFlash(dk ? '#5a1a9a' : '#fff6d8', 0.9, 0.9); spray(origin, col.p, 160, 26, 0.55, 1.3); spray(origin, col.p2, 90, 14, 0.8, 1);
  sfx('boom'); sfx('ult'); sfx('slam'); shake(2.4);
}
/** จุดปลอดภัย: ห่างผู้เล่นไม่เกิน dist (เดินถึงทันแน่นอน) และอยู่ในลาน */
export function pickSafe(from: THREE.Vector3, dist: number) {
  const lim = (G.world.circle ?? 40) - 7;
  let p = new V3();
  for (let i = 0; i < 20; i++) { const a = rnd(0, 6.28); p = new V3(from.x + Math.cos(a) * dist, 0, from.z + Math.sin(a) * dist); if (Math.hypot(p.x, p.z) < lim && !G.world.blockedAt(p.x, p.z, 0, 1, 1.8, 0.4)) return p; }
  const len = Math.hypot(from.x, from.z) || 1; return new V3(from.x - (from.x / len) * dist, 0, from.z - (from.z / len) * dist);
}
/** ทั้งลานแดง เว้นวงเขียว */
function dangerFloor(c: Caster, safe: THREE.Vector3, r: number) {
  const R = G.world.circle ?? 40;
  const sh = new THREE.Shape(); sh.absarc(0, 0, R, 0, Math.PI * 2, false);
  const hole = new THREE.Path(); hole.absarc(safe.x, -safe.z, r, 0, Math.PI * 2, true); sh.holes.push(hole);
  const red = new THREE.Mesh(new THREE.ShapeGeometry(sh, 48), flatMat(0xff1a1a, 0.3)); red.rotation.x = -Math.PI / 2; red.position.y = 0.06;
  const green = circleMark(safe, r, 0x22ff55);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 7, 32, 1, true), glowMat(0x22ff66, 0.18, 1.2)); beam.position.set(safe.x, 3.5, safe.z);
  return [task('boss', (_d, t) => { (red.material as THREE.MeshBasicMaterial).opacity = 0.22 + Math.abs(Math.sin(t * 4)) * 0.16; beam.rotation.y = t; void c; return false; }, red, green, beam)];
}
/** เงาตามตัว */
const ghostAt = new WeakMap<Rig, number>();
export function ghost(owner: 'boss' | 'player', rig: Rig, color: number, life = 0.35) {
  // clone โมเดลทั้งตัวมีราคาแพง: จำกัดไม่เกิน ~15 เงาต่อวินาทีต่อร่าง (เดิมสร้างทุกเฟรม)
  const last = ghostAt.get(rig); if (last !== undefined && G.time >= last && G.time - last < 0.065) return; ghostAt.set(rig, G.time);
  const g = rig.root.clone(true); const m = glowMat(color, 0.35, 1.2);
  const rm: THREE.Object3D[] = []; g.traverse((o: any) => { if (o.isMesh) { if (o.userData.outline || o.userData.blob) rm.push(o); else { o.material = m; o.userData.shared = true; o.castShadow = false; } } }); rm.forEach((o) => o.parent?.remove(o));
  task(owner, (_d, t) => { m.opacity = 0.35 * (1 - t / life); if (t >= life) m.dispose(); return t >= life; }, g);
}
export { smoke };
