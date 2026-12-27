// ท่า Q E C V X G ของเซนทรี — บอส ผู้เล่น และเวอร์ชันมืดใช้โค้ดแอนิเมชัน/เอฟเฟกต์ชุดเดียวกัน
import * as THREE from 'three';
import { G, V3, angDiff, rnd, clamp, yawOf } from '../core';
import { CLIPS, mkClip } from '../rig';
import type { Rig, Spec } from '../rig';
import { sfx } from '../audio';
import { task, pal, glowMat, flatMat, spray, smoke, circleMark, lineMark, aimMark, flashMark, shockwave, scorch, screenFlash, up } from './vfx';
import { solarBeam, solarAura, pillar, redSigil, wash, domGuard, SUN_WASH, gather, sprite, ribbon, speedLines } from './solar/fx';
import { formLift, setFormLift } from './solar/form';
import { topView } from './solar/cinema';

export interface Caster {
  boss: boolean; dark: boolean; rig: Rig; pos: THREE.Vector3; height: number; lift: number;
  yaw: () => number; setYaw: (y: number) => void;
  /** จุดเป้าหมายบนพื้น */
  aim: () => THREE.Vector3;
  move: (dx: number, dz: number) => void;
  /** ทำดาเมจผู้ที่เข้าเงื่อนไข (บอส → ผู้เล่น, ผู้เล่น → ศัตรู); คืนรายชื่อที่โดน */
  hit: (test: (p: THREE.Vector3, r: number) => boolean, mult: number, kb: number, from: THREE.Vector3, except?: Set<unknown>) => unknown[];
  guard?: (sec: number) => void;
}
export interface Move { clip: string; dur: number; update: (u: number, dt: number) => void; cancel: () => void }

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
  clip('sn_c', [[0, REST], [0.5, { y: -0.14, pitch: 24, chest: [10, -26, 0], armR: [46, 0, -22], foreR: [-92, 0, 0], armL: [-44, 0, 10], thighL: [-40, 0, 4], shinL: [52, 0, 0], thighR: [20, 0, -4], shinR: [34, 0, 0], head: [-20, 0, 0] }, 'out'], [0.62, { pitch: 80, armR: [-168, 0, -6], foreR: [0, 0, 0], armL: [14, 0, 10], head: [-62, 0, 0], thighL: [6, 0, 2], thighR: [12, 0, -2], footL: [40, 0, 0], footR: [40, 0, 0] }, 'snap'], [1.05, { pitch: 80, armR: [-168, 0, -6], armL: [14, 0, 10], head: [-62, 0, 0], footL: [40, 0, 0], footR: [40, 0, 0] }], [1.45, REST]]);
  clip('sn_v', [[0, REST], [0.3, { y: -0.05, armL: [-30, 0, 30], armR: [-30, 0, -30], foreL: [-80, 0, 0], foreR: [-80, 0, 0], chest: [10, 0, 0] }], [0.6, { ...LEGS, chest: [-14, 0, 0], armL: [-148, 0, 38], armR: [-148, 0, -38], foreL: [-10, 0, 0], foreR: [-10, 0, 0], head: [-28, 0, 0] }, 'snap'], [1.5, { ...LEGS, chest: [-14, 0, 0], armL: [-152, 0, 42], armR: [-152, 0, -42], head: [-28, 0, 0] }], [2, REST]]);
  clip('sn_x', [[0, REST], [0.3, { chest: [8, 0, 0], head: [16, 0, 0], armL: [-34, -38, -6], armR: [-34, 38, 6], foreL: [-118, -52, 0], foreR: [-108, 52, 0] }, 'out'], [0.72, { chest: [12, 0, 0], head: [18, 0, 0], armL: [-34, -38, -6], armR: [-34, 38, 6], foreL: [-118, -52, 0], foreR: [-108, 52, 0] }], [0.92, { ...LEGS, chest: [-18, 0, 0], head: [-18, 0, 0], armL: [-12, 0, 82], armR: [-12, 0, -82], foreL: [-14, 0, 0], foreR: [-14, 0, 0] }, 'snap'], [3, { ...LEGS, chest: [-16, 0, 0], head: [-16, 0, 0], armL: [-12, 0, 78], armR: [-12, 0, -78] }], [3.4, REST]]);
  clip('sn_g', [[0, REST], [0.5, { ...LEGS, chest: [-20, 0, 0], head: [-30, 0, 0], armL: [0, 0, 86], armR: [0, 0, -86], foreL: [-20, 0, 0], foreR: [-20, 0, 0] }, 'out'], [4, { ...LEGS, chest: [-24, 0, 0], head: [-32, 0, 0], armL: [8, 0, 92], armR: [8, 0, -92], foreL: [-12, 0, 0], foreR: [-12, 0, 0] }]]);
  clip('sn_kneel', [[0, REST], [0.9, { y: -0.44, spine: [14, 0, 0], chest: [10, 0, 0], head: [30, 0, 0], thighL: [-90, 0, 6], shinL: [92, 0, 0], thighR: [4, 0, -5], shinR: [104, 0, 0], footR: [40, 0, 0], armL: [-44, 0, 8], foreL: [-46, 0, 0], armR: [4, 0, -12], foreR: [-16, 0, 0] }, 'out'], [3, { y: -0.45, spine: [17, 0, 0], chest: [11, 0, 0], head: [34, 0, 0], thighL: [-90, 0, 6], shinL: [92, 0, 0], thighR: [4, 0, -5], shinR: [104, 0, 0], footR: [40, 0, 0], armL: [-44, 0, 8], foreL: [-46, 0, 0], armR: [4, 0, -12], foreR: [-16, 0, 0] }]]);
}

export const MOVE_NAMES = ['SOLAR BEAM', 'SOLAR DESCENT', 'SOLAR AFTERIMAGE', 'ONE MILLION SUNS', 'SOLAR AWAKENING', 'VOID TRANSFORMATION'];
export const MOVE_ICONS = ['☀️', '☄️', '💨', '✨', '🛡️', '🌟'];
export const PLAYER_CD = [8, 10, 5, 12, 15, 60];
export const BOSS_CD = [9, 12, 7, 14, 18, Infinity]; // G ของบอสใช้เฉพาะตอนเปลี่ยนเฟส (50% / 20%)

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
  const done = () => { ends.forEach((f) => f()); ends.length = 0; c.lift = 0; if (!c.boss) setFormLift(0); eyes(c, 0); };
  /** ความสูงลอยเชิงภาพของร่างผู้เล่น */
  const vl = () => (c.boss ? 0 : formLift());
  const face = (rate: number, dt: number) => { const t = c.aim(); const d = angDiff(c.yaw(), yawOf(t.x - c.pos.x, t.z - c.pos.z)); if (flat(t, c.pos) > 0.3) c.setYaw(c.yaw() + clamp(d, -rate * dt, rate * dt)); };
  const make = (clipName: string, dur: number, update: (u: number, dt: number) => void, sample?: (u: number) => number): Move & { sample?: (u: number) => number } => ({ clip: clipName, dur, update: (u, dt) => { update(u, dt); if (u >= dur) done(); }, cancel: done, sample });

  if (id === 0) { // ===== Q แสงสุริยะ =====
    const len = c.boss ? 44 : 17, wid = c.boss ? 2.6 : 1.1; let tick = 0, mk: THREE.Object3D | null = null;
    const beam = solarBeam(wid, c.boss, c.dark);
    let light: HTMLDivElement | null = null;
    return make('sn_q', 3.2, (u, dt) => {
      c.lift = (c.boss ? 1.0 : 0.45) * Math.min(1, u / 0.5) * clamp((3.2 - u) / 0.35, 0, 1);
      if (at('start', true)) { ends.push(handGlow(owner, c, 0.11 * c.height / 1.86)); sfx('portal'); if (c.boss) { mk = lineMark(len, wid); ends.push(task(owner, () => false, mk)); }
        light = wash(c.dark ? 'radial-gradient(circle, rgba(150,80,255,.35), rgba(50,0,110,.45))' : SUN_WASH);
        ends.push(task(owner, () => false, beam.group, domGuard(light)));
        ends.push(solarAura(owner, () => up(c.pos, c.height * 0.55 + c.lift + vl()), c.height * 0.5, 3.2, c.dark));
      }
      if (!c.boss) setFormLift(u < 2.8 ? 0.9 : 0); // ท่าบินระหว่างยิง
      eyes(c, Math.min(1, u * 2));
      face(u < 0.65 ? 7 : u < 0.8 ? 0 : (c.boss ? 0.55 : 1.6), dt);
      const yaw = c.yaw(); if (mk) aimMark(mk, c.pos, yaw);
      if (u < 0.8) { gather(up(c.pos, c.height * 0.72 + c.lift + vl()), c.height * 1.1, 6); gather(up(c.pos, c.height * 0.55 + c.lift + vl()), c.height * 0.6, 2, 0.2); }
      const on = u >= 0.8 && u < 2.8;
      if (light) light.style.opacity = String(on ? (c.boss ? 0.34 : 0.42) + Math.sin(u * 40) * 0.05 : u < 0.8 ? u * 0.2 : 0);
      const from = up(c.pos, c.height * 0.72 + c.lift + vl()); from.x += Math.sin(yaw) * 0.7; from.z += Math.cos(yaw) * 0.7;
      const reach = len * Math.min(1, (u - 0.8) / 0.18); const end = new V3(c.pos.x + Math.sin(yaw) * reach, c.boss ? 0.9 : 1.1, c.pos.z + Math.cos(yaw) * reach);
      beam.set(on, from, end, dt);
      if (!on) return;
      spray(end, col.p, 5, 6, 0.14, 0.5); spray(from, col.p2, 1, 2, 0.2, 0.2); shake(c.boss ? 0.22 : 0.12);
      tick -= dt; if (tick <= 0) {
        tick = c.boss ? 0.5 : 0.25; sfx('boom');
        c.hit(inLine(c.pos, yaw, reach, wid), c.boss ? 0.6 : 0.35, 1.5, c.pos);
        const k = rnd(0.3, 1); scorch(owner, new V3(c.pos.x + Math.sin(yaw) * reach * k, 0, c.pos.z + Math.cos(yaw) * reach * k), wid * 0.45, c.dark);
      }
    });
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
  if (id === 2) { // ===== C ความเร็วเหนือเสียง =====
    const wind = c.boss ? 0.85 : 0.4, time = c.boss ? 0.55 : 0.34, wid = c.boss ? 3.6 : 2.2, dur = wind + time + 0.4;
    let dist = c.boss ? 30 : 12, mk: THREE.Object3D | null = null, ring = 0; const hitSet = new Set<unknown>();
    const sample = (u: number) => u < wind ? (u / wind) * 0.5 : u < wind + time ? 0.5 + Math.min(0.5, (u - wind) * 1.6) : 1.05 + (u - wind - time);
    return make('sn_c', dur, (u, dt) => {
      if (at('start', true)) { dist = clamp(flat(c.aim(), c.pos) + (c.boss ? 7 : 3), c.boss ? 18 : 10, c.boss ? 46 : 14); if (c.boss) { mk = lineMark(dist, wid); ends.push(task(owner, () => false, mk)); } sfx('jump'); }
      if (u < wind - (c.boss ? 0.3 : 0.12)) { face(10, dt); if (mk) aimMark(mk, c.pos, c.yaw()); }
      if (u > wind + time && at('finale', true)) finale(owner, c, ends);
      c.lift = (c.boss ? 0.8 : 0.35) * clamp((u - wind * 0.6) / (wind * 0.4), 0, 1) * clamp((dur - u) / 0.3, 0, 1);
      if (u < wind || u > wind + time) return;
      if (mk) mk.visible = false;
      const yaw = c.yaw(), step = (dist / time) * dt; const n = Math.ceil(step / 0.6);
      const prev = up(c.pos, c.lift);
      for (let i = 0; i < n; i++) { c.move((Math.sin(yaw) * step) / n, (Math.cos(yaw) * step) / n); c.hit(inCircle(c.pos, wid / 2), c.boss ? 1.6 : 2.0, 8, c.pos, hitSet).forEach((e) => hitSet.add(e)); }
      spray(up(c.pos, c.height * 0.5 + c.lift), col.p, 6, 1.2, 0.3, 0.35);
      ribbon(owner, prev, up(c.pos, c.lift), c.height); ghost(owner, c.rig, col.mid, 0.55);
      if (!c.boss && at('lines', true)) speedLines(owner, time + 0.25);
      ring -= dt; if (ring <= 0) {
        ring = 0.07; sfx('swing');
        const boom = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 6, 32), glowMat(col.core, 0.8, 1.6)); boom.position.copy(up(c.pos, c.height * 0.55 + c.lift)); boom.rotation.y = yaw;
        task(owner, (_d, t) => { boom.scale.setScalar(c.height * (0.4 + t * 2.4)); (boom.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - t / 0.35); return t >= 0.35; }, boom);
        const streak = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1), glowMat(col.mid, 0.9)); streak.position.copy(up(c.pos, c.height * rnd(0.2, 0.9) + c.lift)); streak.position.x += rnd(-0.6, 0.6); streak.position.z += rnd(-0.6, 0.6); streak.rotation.y = yaw; streak.scale.z = c.boss ? 6 : 3.5;
        task(owner, (_d, t) => { (streak.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - t / 0.3); return t >= 0.3; }, streak);
      }
    }, sample);
  }
  if (id === 3) { // ===== V พายุโฟตอน =====
    return make('sn_v', c.boss ? 2.0 : 1.3, (u, dt) => {
      face(4, dt);
      c.lift = (c.boss ? 0.6 : 0.3) * clamp(u / 0.4, 0, 1) * clamp(((c.boss ? 2 : 1.3) - u) / 0.3, 0, 1);
      if (at('start', true)) {
        ends.push(handGlow(owner, c, 0.13 * c.height / 1.86));
        // ออร่าล้านดวงอาทิตย์: ของผู้เล่นคงอยู่ต่อหลังจบท่า (ภาพล้วน)
        const stop = solarAura(owner, () => up(c.pos, c.height * 0.55 + c.lift + vl()), c.height * 1.15, c.boss ? 2.2 : 5, c.dark);
        if (c.boss) ends.push(stop);
        screenFlash(c.dark ? '#3a0a6a' : '#ffe08a', 0.3, 0.5); shockwave(owner, c.pos.clone(), c.height * 2, c.dark, 0.7);
      }
      if (!c.boss) setFormLift(u < 1 ? 0.5 : 0);
      if (u < 0.55) gather(up(c.pos, c.height * 0.6 + c.lift), c.height * 1.6, 5);
      if (at('fire', u >= 0.55)) photonRain(owner, c);
    });
  }
  if (id === 4) { // ===== X ออร่าอมตะ =====
    const R = c.boss ? 11 : 6, burst = 2.75;
    return make('sn_x', c.boss ? 3.3 : 1.15, (u) => {
      if (at('start', true)) { sfx('levelup'); ends.push(handGlow(owner, c, 0.08 * c.height / 1.86)); }
      if (u < 0.75) { const p = up(c.pos, c.height * 0.55); for (let i = 0; i < 3; i++) { const a = rnd(0, 6.28), d = rnd(1.2, 2.4) * c.height / 1.86; G.fx.add.emit(p.x + Math.cos(a) * d, p.y + rnd(-1, 1), p.z + Math.sin(a) * d, -Math.cos(a) * d * 2.4, 0, -Math.sin(a) * d * 2.4, 0.4, 0.14, col.p[0], col.p[1], col.p[2], 1, 0, 0); } }
      if (at('aura', u >= 0.75)) {
        c.guard?.(2);
        const shell = new THREE.Mesh(new THREE.SphereGeometry(c.height * 0.62, 24, 16), glowMat(col.mid, 0.3, 1.8));
        const mk = c.boss ? circleMark(c.pos, R) : null;
        const objs: THREE.Object3D[] = mk ? [shell, mk] : [shell];
        const sun = solarAura(owner, () => up(c.pos, c.height * 0.55 + c.lift), c.height, burst - 0.4, c.dark);
        if (c.boss) ends.push(sun);
        pillar(owner, c.pos, 16, c.height * 0.7, 0.8, c.dark); screenFlash(c.dark ? '#3a0a6a' : '#ffe9a0', c.boss ? 0.35 : 0.5, 0.6);
        // ออร่าผู้เล่นเดินตามตัว; ของบอสถูกยกเลิกพร้อมท่า (ยกเลิกเฟส/ตาย)
        const stop = task(owner, (_d, t) => {
          shell.position.copy(up(c.pos, c.height * 0.5 + c.lift)); shell.scale.set(0.85, 1.05 + Math.sin(t * 14) * 0.04, 0.85);
          spray(up(c.pos, rnd(0.2, c.height)), col.p, 1, 1, 0.14, 0.4);
          if (t < burst - 0.75) return false;
          const p = c.pos.clone(); shockwave(owner, p, R * 1.1, c.dark); spray(up(p, 1), col.p, 60, 12, 0.26, 0.7); sfx('boom'); shake(0.7);
          c.hit(inCircle(p, R), c.boss ? 1.8 : 2.2, 9, p); return true;
        }, ...objs);
        if (c.boss) ends.push(stop);
      }
    });
  }
  // ===== G พลังล้านดวงอาทิตย์ =====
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

/** จบ SOLAR AFTERIMAGE: พลังพุ่งขึ้นฟ้าแล้วตกกลับสู่พื้น (ภาพล้วน) */
function finale(owner: 'boss' | 'player', c: Caster, ends: (() => void)[]) {
  const p = c.pos.clone(), col = pal(c.dark), R = c.height * 1.5;
  pillar(owner, p, 14, c.height * 0.35, 0.35, c.dark);
  const orb = sprite(c.dark ? 0x9a50ff : 0xffd050, 1.8); orb.scale.setScalar(c.height);
  ends.length = 0;
  task(owner, (_d, t) => {
    const k = t / 0.45; orb.position.copy(up(p, 0.3 + Math.sin(Math.min(1, k) * Math.PI) * 9));
    spray(orb.position, col.p, 4, 0.8, 0.3, 0.35);
    if (k < 1) return false;
    pillar(owner, p, 16, R * 0.6, 0.7, c.dark); shockwave(owner, p, R * 2, c.dark, 0.6); solarAura(owner, () => up(p, 0.8), c.height, 0.7, c.dark);
    spray(up(p, 0.4), col.p, 50, 10, 0.25, 0.8); screenFlash(c.dark ? '#4a108a' : '#fff0b8', c.boss ? 0.4 : 0.6, 0.5); sfx('boom'); shake(0.7);
    return true;
  }, orb);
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
function photonRain(owner: 'boss' | 'player', c: Caster) {
  const col = pal(c.dark), R = c.boss ? 2.8 : 2.4, n = c.boss ? 13 : 8, spread = c.boss ? 17 : 8;
  const center = c.aim(); const pts: THREE.Vector3[] = [new V3(center.x, 0, center.z)];
  // จุดตกห่างกันพอให้มีช่องหลบ
  for (let i = 0; i < 250 && pts.length < n; i++) { const a = rnd(0, 6.28), d = Math.sqrt(Math.random()) * spread; const p = new V3(center.x + Math.cos(a) * d, 0, center.z + Math.sin(a) * d); if (pts.every((q) => flat(p, q) > R * 2 + (c.boss ? 1.3 : 0.2))) pts.push(p); }
  const counts = new Map<unknown, number>(); sfx('portal');
  const orbGeo = new THREE.SphereGeometry(c.boss ? 0.55 : 0.34, 12, 10);
  pts.forEach((p, i) => {
    const rise = new THREE.Mesh(orbGeo.clone(), glowMat(col.mid, 0.95, 2.5)); const from = up(c.pos, c.height * 0.9 + c.lift);
    const delay = 1.1 + i * 0.09;
    if (c.boss) flashMark(circleMark(p, R), delay);
    task(owner, (_d, t) => {
      if (t < 0.45) rise.position.set(from.x + rnd(-0.1, 0.1) + (p.x - from.x) * (t / 0.45) * 0.3, from.y + t * 34, from.z + (p.z - from.z) * (t / 0.45) * 0.3);
      else rise.position.set(p.x, 0.4 + Math.max(0, (delay - t) / (delay - 0.45)) * 16, p.z);
      spray(rise.position, col.p, 1, 0.4, 0.22, 0.25);
      if (t < delay) return false;
      shockwave(owner, p, R, c.dark, 0.35); spray(up(p, 0.4), col.p, 22, 7, 0.2, 0.6); spray(up(p, 0.4), col.p2, 8, 3, 0.3, 0.3); if (i % 2 === 0) { sfx('boom'); shake(0.3); }
      // จำกัดจำนวนครั้งต่อเป้าหมาย
      const skip = new Set([...counts].filter(([, v]) => v >= (c.boss ? 2 : 4)).map(([k]) => k));
      c.hit(inCircle(p, R), c.boss ? 1.1 : 0.8, 3, p, skip).forEach((e) => counts.set(e, (counts.get(e) || 0) + 1));
      return true;
    }, rise);
  });
  orbGeo.dispose();
}
/** เงาตามตัว */
export function ghost(owner: 'boss' | 'player', rig: Rig, color: number, life = 0.35) {
  const g = rig.root.clone(true); const m = glowMat(color, 0.35, 1.2);
  const rm: THREE.Object3D[] = []; g.traverse((o: any) => { if (o.isMesh) { if (o.userData.outline) rm.push(o); else { o.material = m; o.userData.shared = true; o.castShadow = false; } } }); rm.forEach((o) => o.parent?.remove(o));
  task(owner, (_d, t) => { m.opacity = 0.35 * (1 - t / life); if (t >= life) m.dispose(); return t >= life; }, g);
}
export { smoke };
