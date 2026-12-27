// ท่าเฉพาะ The Void (บอสเท่านั้น)
import * as THREE from 'three';
import { G, V3, rnd, angDiff, yawOf, clamp } from '../core';
import { CLIPS, mkClip } from '../rig';
import type { Spec } from '../rig';
import { sfx } from '../audio';
import { spawnEnemy } from '../enemy';
import type { Enemy } from '../enemy';
import { task, glowMat, flatMat, smoke, spray, circleMark, fanMark, flashMark, shockwave, up, RGB } from './vfx';
import { pickSafe, ghost, initClips } from './moves';
import type { Caster, Move } from './moves';
import { playerUntouchable } from './status';
import { strand } from './geo';

const PUR: RGB = [0.45, 0.1, 0.85];
const clip = (name: string, keys: [number, Spec, string?][]) => (CLIPS[name] = mkClip(keys[keys.length - 1][0], {}, keys));
function initVoidClips() {
  initClips(); if (CLIPS.vd_cast) return;
  const rest: Spec = { armL: [0, 0, 9], armR: [0, 0, -9] };
  clip('vd_cast', [[0, rest], [0.4, { chest: [14, 0, 0], head: [12, 0, 0], armL: [-44, 0, 40], armR: [-44, 0, -40], foreL: [-40, 0, 0], foreR: [-40, 0, 0] }, 'out'], [0.8, { chest: [-16, 0, 0], head: [-20, 0, 0], armL: [-130, 0, 45], armR: [-130, 0, -45], foreL: [-10, 0, 0], foreR: [-10, 0, 0] }, 'snap'], [8, { chest: [-14, 0, 0], head: [-18, 0, 0], armL: [-126, 0, 50], armR: [-126, 0, -50] }]]);
  clip('vd_claw', [[0, rest], [0.9, { pelvis: [0, -40, 0], chest: [6, -40, 0], armR: [-40, 0, -100], foreR: [-20, 0, 0], armL: [-30, 0, 20], y: -0.12, thighL: [-24, 0, 8], shinL: [28, 0, 0] }, 'out'], [1.25, { pelvis: [0, 45, 0], chest: [12, 45, 0], armR: [-86, 0, 40], foreR: [0, 0, 0], armL: [30, 0, 40], y: -0.2, thighL: [-40, 0, 8], shinL: [45, 0, 0] }, 'snap'], [1.9, { pelvis: [0, 30, 0], chest: [10, 30, 0], armR: [-70, 0, 30], armL: [20, 0, 30], y: -0.14 }]]);
}
const flat = (a: THREE.Vector3, b: THREE.Vector3) => Math.hypot(a.x - b.x, a.z - b.z);
const inCircle = (c: THREE.Vector3, r: number) => (p: THREE.Vector3, pr: number) => flat(p, c) < r + pr * 0.5;
const dim = (op: number, sec: () => boolean) => {
  const d = document.createElement('div'); d.style.cssText = 'position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .5s;background:radial-gradient(circle,rgba(8,0,16,0.55) 20%,rgba(2,0,6,0.95) 80%)';
  document.getElementById('ui')?.prepend(d); requestAnimationFrame(() => (d.style.opacity = String(op)));
  return task('boss', () => sec(), Object.assign(new THREE.Group(), { userData: {} }), ((): THREE.Object3D => { const g = new THREE.Group(); g.addEventListener('removed', () => d.remove()); return g; })());
};

export const VOID_MOVES = ['tendrils', 'claw', 'step', 'storm', 'nightmare', 'consume'] as const;
export type VoidId = (typeof VOID_MOVES)[number];
export const VOID_CD: Record<VoidId, number> = { tendrils: 12, claw: 8, step: 9, storm: 15, nightmare: 34, consume: 32 };
export const VOID_NAME: Record<VoidId, string> = { tendrils: 'หนวดอเวจี', claw: 'กรงเล็บเงา', step: 'ก้าวในความมืด', storm: 'พายุแห่งความว่างเปล่า', nightmare: 'ฝันร้าย', consume: 'ความมืดกลืนกิน' };

export function voidMove(id: VoidId, c: Caster, boss: Enemy): Move {
  initVoidClips();
  const ends: (() => void)[] = []; const once = new Set<string>(); const at = (k: string, cond: boolean) => cond && !once.has(k) && !!once.add(k);
  const done = () => { ends.forEach((f) => f()); ends.length = 0; c.lift = 0; c.rig.root.visible = true; };
  const make = (clipName: string, dur: number, update: (u: number, dt: number) => void): Move => { const m = { clip: clipName, dur, update: (u: number, dt: number) => { update(u, dt); if (u >= m.dur) done(); }, cancel: done }; return m; };
  const player = () => G.pl.pos as THREE.Vector3;
  const look = () => c.setYaw(yawOf(player().x - c.pos.x, player().z - c.pos.z));

  if (id === 'tendrils') {
    let n = 0;
    return make('vd_cast', 5.2, (u) => {
      look(); c.lift = 0.4 * Math.min(1, u);
      if (n < 7 && u >= 0.4 + n * 0.55) {
        n++; const p = player().clone(); p.y = 0; flashMark(circleMark(p, 2.2), 1.0); sfx('portal');
        const g = new THREE.Group(); g.position.copy(p);
        for (let i = 0; i < 5; i++) { const a = i * 1.256, d = i ? 1.1 : 0, h = i ? rnd(2.4, 3.6) : 4.8; const m = new THREE.Mesh(strand([new V3(Math.cos(a) * d, 0, Math.sin(a) * d), new V3(Math.cos(a) * d * 1.4, h * 0.45, Math.sin(a) * d * 1.4), new V3(Math.cos(a + 0.8) * d * 0.6, h * 0.8, Math.sin(a + 0.8) * d * 0.6), new V3(rnd(-0.3, 0.3), h, rnd(-0.3, 0.3))], 0.3, 0.02, 10, 6), new THREE.MeshStandardMaterial({ color: 0x07030c, emissive: 0x3a0c6a, roughness: 0.8 })); g.add(m); }
        g.scale.set(1, 0.001, 1);
        task('boss', (_d, t) => {
          if (t < 1) { smoke(p, 1, 1.2); return false; }
          if (g.scale.y < 0.01) { c.hit(inCircle(p, 2.2), 1.1, 3, p); spray(up(p, 0.5), PUR, 24, 5, 0.2); sfx('boom'); G.shake = Math.max(G.shake, 0.3); }
          g.scale.y = t < 1.15 ? (t - 1) / 0.15 : Math.max(0.01, 1 - Math.max(0, t - 1.6) / 0.4); g.rotation.y += 0.02; return t >= 2.0;
        }, g);
      }
    });
  }
  if (id === 'claw') {
    const R = 16; let yaw = 0;
    return make('vd_claw', 2.2, (u) => {
      if (u < 0.3) look();
      if (at('mark', u >= 0.3)) {
        yaw = c.yaw(); flashMark(fanMark(c.pos, yaw, R), 0.85); sfx('bossroar');
      }
      if (at('swipe', u >= 1.15)) {
        const g = new THREE.Group(); g.position.copy(up(c.pos, 1.4));
        const arm = new THREE.Mesh(strand([new V3(0, 0.6, 0.6), new V3(0, 0.5, R * 0.4), new V3(0, 0.1, R * 0.72)], 0.5, 0.75, 12, 8, 0.45), new THREE.MeshStandardMaterial({ color: 0x07030c, emissive: 0x31095c, roughness: 0.8 })); g.add(arm);
        for (let i = -2; i <= 2; i++) g.add(new THREE.Mesh(strand([new V3(i * 0.3, 0.1, R * 0.68), new V3(i * 0.95, 0, R * 0.86), new V3(i * 0.9 - 0.5, -0.9, R)], 0.32, 0.01, 10, 5, 0.5), glowMat(0x7a20d0, 0.9, 1.5)));
        task('boss', (_d, t) => { const k = Math.min(1, t / 0.32); g.rotation.y = yaw - Math.PI / 2 + Math.PI * k; spray(new V3(c.pos.x + Math.sin(g.rotation.y) * R * 0.8, 1, c.pos.z + Math.cos(g.rotation.y) * R * 0.8), PUR, 5, 3, 0.35); return t > 0.5; }, g);
        G.shake = Math.max(G.shake, 0.7); sfx('swing');
        c.hit((p, pr) => flat(p, c.pos) < R + pr && (flat(p, c.pos) < 1.5 || Math.abs(angDiff(yaw, yawOf(p.x - c.pos.x, p.z - c.pos.z))) <= Math.PI / 2), 2.0, 8, c.pos);
      }
    });
  }
  if (id === 'step') {
    let spot = new V3();
    return make('vd_claw', 2.6, (u) => {
      if (at('gone', u >= 0.25)) { smoke(up(c.pos, 1), 40, 1.4, 1.2); ghost('boss', c.rig, 0x5a12a8, 0.6); c.rig.root.visible = false; sfx('portal'); }
      if (at('mark', u >= 0.55)) {
        const yaw = G.pl.yaw; spot = new V3(player().x - Math.sin(yaw) * 3.2, 0, player().z - Math.cos(yaw) * 3.2);
        const lim = (G.world.circle ?? 45) - 3, d = Math.hypot(spot.x, spot.z); if (d > lim) spot.multiplyScalar(lim / d);
        const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.6, 28), flatMat(0x05000a, 0.85)); shadow.rotation.x = -Math.PI / 2; shadow.position.set(spot.x, 0.09, spot.z);
        task('boss', (_d, t) => { shadow.scale.setScalar(0.5 + Math.min(1, t / 0.8) * 1.3); smoke(spot, 1, 1.5); return t >= 0.85; }, shadow);
        flashMark(circleMark(spot, 4), 0.8);
      }
      if (at('appear', u >= 1.35)) {
        c.pos.x = spot.x; c.pos.z = spot.z; look(); c.rig.root.visible = true; smoke(up(c.pos, 1), 36, 1.4, 1.2);
        shockwave('boss', c.pos, 4.2, true); c.hit(inCircle(c.pos, 4), 1.8, 6, c.pos); sfx('boom'); G.shake = Math.max(G.shake, 0.6);
      }
    });
  }
  if (id === 'storm') {
    let n = 0; let cloud: THREE.Group | null = null;
    return make('vd_cast', 5.5, (u) => {
      c.lift = 1.2 * Math.min(1, u) * clamp(5.5 - u, 0, 1);
      if (at('cloud', true)) {
        cloud = new THREE.Group(); cloud.position.set(player().x, 16, player().z);
        const m = new THREE.MeshBasicMaterial({ color: 0x0a0412, transparent: true, opacity: 0.55, depthWrite: false });
        const geo = new THREE.IcosahedronGeometry(1, 1);
        for (let i = 0; i < 26; i++) { const a = i * 2.4, d = 2 + i * 0.6; const s = new THREE.Mesh(geo, m); s.position.set(Math.cos(a) * d, rnd(-0.6, 0.6), Math.sin(a) * d); s.scale.set(rnd(3, 5), rnd(0.8, 1.3), rnd(3, 5)); cloud.add(s); }
        ends.push(task('boss', (dt) => { cloud!.rotation.y += dt * 0.7; return false; }, cloud)); sfx('bossroar');
      }
      if (n < 14 && u >= 0.7 + n * 0.3) {
        n++; const around = n % 2 === 0; const a = rnd(0, 6.28), d = around ? 0 : rnd(5, 12); const p = new V3(player().x + Math.cos(a) * d, 0, player().z + Math.sin(a) * d);
        flashMark(circleMark(p, 2.6), 0.9);
        const pts: THREE.Vector3[] = []; for (let i = 0; i <= 8; i++) pts.push(new V3(i && i < 8 ? rnd(-0.9, 0.9) : 0, 16 - i * 2, i && i < 8 ? rnd(-0.9, 0.9) : 0));
        const bolt = new THREE.Mesh(strand(pts, 0.22, 0.1, 20, 5), glowMat(0xb060ff, 1, 2.6)); bolt.position.copy(p); bolt.visible = false;
        task('boss', (_d, t) => {
          if (t < 0.9) return false;
          if (!bolt.visible) { bolt.visible = true; c.hit(inCircle(p, 2.6), 1.2, 2, p); spray(up(p, 0.3), PUR, 26, 7, 0.2); shockwave('boss', p, 2.6, true, 0.3); sfx('boom'); G.shake = Math.max(G.shake, 0.3); }
          (bolt.material as THREE.MeshBasicMaterial).opacity = 1 - (t - 0.9) / 0.25; return t >= 1.15;
        }, bolt);
      }
    });
  }
  if (id === 'nightmare') {
    let decoys: Enemy[] = []; let hp0 = 0; let broke = false;
    const clear = () => { for (const d of decoys) { if (!d.dead) { d.dead = true; smoke(up(d.pos, 1), 16, 1); G.scene.remove(d.rig.root); d.bar?.remove(); const i = G.enemies.indexOf(d); if (i >= 0) G.enemies.splice(i, 1); } } decoys = []; };
    ends.push(clear);
    const m = make('vd_cast', 6.4, (u) => {
      if (at('eyes', u >= 0.2)) {
        const eye = (c.rig as any).eyes as THREE.MeshBasicMaterial; eye.color.set(0xff1020).multiplyScalar(4);
        ends.push(() => eye.color.set(0xffffff).multiplyScalar(3.2));
        const flash = document.createElement('div'); flash.style.cssText = 'position:absolute;inset:0;pointer-events:none;background:#a00018;opacity:.45;transition:opacity .6s'; document.getElementById('ui')?.prepend(flash); setTimeout(() => (flash.style.opacity = '0'), 60); setTimeout(() => flash.remove(), 800);
        // สลับตำแหน่ง: ตัวจริง 1 + ร่างปลอม 3 รอบผู้เล่น
        const base = rnd(0, 6.28), real = Math.floor(rnd(0, 4)); const lim = (G.world.circle ?? 45) - 3;
        for (let i = 0; i < 4; i++) {
          const a = base + (i * Math.PI) / 2; const p = new V3(player().x + Math.cos(a) * 10, 0, player().z + Math.sin(a) * 10); const d = Math.hypot(p.x, p.z); if (d > lim) p.multiplyScalar(lim / d);
          smoke(up(p, 1), 20, 1.2, 1);
          if (i === real) { c.pos.x = p.x; c.pos.z = p.z; look(); }
          else { const e = spawnEnemy('void_decoy', boss.lvl, p, { diff: boss.diff, room: -1, alert: true }); e.maxHp = e.hp = 1; e.bar?.remove(); e.bar = null; decoys.push(e); }
        }
        hp0 = boss.hp; sfx('bossroar');
        G.ui.toast('ฝันร้าย! ตีร่างจริงภายใน 5 วินาที (ร่างจริงมีวงม่วงที่เท้า)', 'warn');
        const tell = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.8, 32), glowMat(0x9030ff, 0.55, 1.6)); tell.rotation.x = -Math.PI / 2;
        ends.push(task('boss', () => { tell.position.set(c.pos.x, 0.1, c.pos.z); return false; }, tell));
      }
      if (hp0 && !broke && boss.hp < hp0) { broke = true; clear(); G.ui.toast('ทำลายฝันร้ายได้!', 'good'); sfx('parry'); m.dur = u + 0.7; }
      if (!broke && at('blast', u >= 5.2)) {
        for (const d of decoys) shockwave('boss', d.pos, 4, true); clear();
        dim(0.8, (() => { let n = 0; return () => ++n > 30; })());
        // ไม่ทันหยุด: ดาเมจหนัก (หลบไม่ได้ จึงไม่ถึงตาย)
        const pl = G.pl; const dmg = Math.min(Math.round(pl.maxHp * 0.35), Math.max(0, Math.ceil(pl.hp) - 1));
        if (dmg > 0 && !pl.dead && !playerUntouchable()) { pl.hp -= dmg; G.fx.float(up(pl.pos, 2.2), String(dmg), 'hurt'); G.ui.hurt(); sfx('hurt'); G.shake = 0.8; }
      }
    });
    return m;
  }
  // ความมืดกลืนกิน
  let safe = new V3(); const WARN = 4.2;
  return make('vd_cast', WARN + 1.6, (u) => {
    c.lift = 1.5 * Math.min(1, u) * clamp(WARN + 1.6 - u, 0, 1);
    if (at('start', u >= 0.2)) {
      safe = pickSafe(player(), 8);
      let fin = false; ends.push(() => (fin = true)); ends.push(dim(0.75, () => fin));
      const ring = circleMark(safe, 4.2, 0x66ffcc);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 9, 32, 1, true), glowMat(0x2fd8c0, 0.09, 1)); col.position.set(safe.x, 4.5, safe.z);
      ends.push(task('boss', (dt) => { col.rotation.y += dt; return false; }, ring, col)); sfx('bossroar');
      G.ui.toast('ความมืดกลืนกิน — วิ่งเข้าวงแสง!', 'warn');
    }
    if (at('wave', u >= WARN)) {
      const wave = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 6, 64, 1, true), new THREE.MeshBasicMaterial({ color: 0x10001e, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })); wave.position.set(c.pos.x, 3, c.pos.z);
      const rim = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 64), glowMat(0x8a20e0, 0.9, 1.8)); rim.rotation.x = -Math.PI / 2; rim.position.set(c.pos.x, 0.2, c.pos.z);
      task('boss', (_d, t) => { const r = 1 + t * 130; wave.scale.set(r, 1, r); rim.scale.setScalar(r); return t > 0.9; }, wave, rim);
      sfx('boom'); G.shake = 1;
      const s = safe; c.hit((p) => flat(p, s) > 4.3, 2.8, 6, c.pos);
    }
  });
}
