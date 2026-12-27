import { sentryCut, SENTRY_VS_SENTRY } from './pai/status';
import { initBoss, updateBoss, updateDecoy, limitBossDamage, updateHeld } from './pai/boss';
import * as THREE from 'three';
import { G, V3, clamp, damp, dampAng, angDiff, yawOf, rnd } from './core';
import { buildHumanoid, Animator, locoPose, sampleClip, CLIPS, applyPose, updateSecondary, flashRig, JI, Rig, P, STANCE } from './rig';
import { ENEMIES, DIFFS, EnemyDef } from './data';
import { sfx } from './audio';

export interface AtkDef { id: string; clip: string; rate: number; h0: number; h1: number; dur: number; range: number; arc: number; dmg: number; kb: number; type: string; cd: number; lunge?: number; minD?: number; maxD?: number; ev?: number; n?: number; ring?: number; chain?: string; w?: number; phase?: number; unb?: boolean }
const A = (o: Partial<AtkDef> & { id: string; clip: string; h0: number; h1: number; dur: number }): AtkDef => ({ rate: 0.8, range: 2.4, arc: 120, dmg: 1, kb: 1.5, type: 'melee', cd: 1.5, w: 1, ...o } as AtkDef);
export const AI: Record<string, AtkDef[]> = {
  knight: [A({ id: 'slash', clip: 'a1', rate: 0.72, h0: 0.24, h1: 0.34, dur: 0.6, range: 2.5, dmg: 1, chain: 'slash2', cd: 1.6 }), A({ id: 'slash2', clip: 'a2', rate: 0.8, h0: 0.2, h1: 0.3, dur: 0.6, range: 2.6, dmg: 1.1, w: 0, cd: 0 })],
  archer: [A({ id: 'shoot', clip: 'shoot', rate: 0.85, h0: 0.7, h1: 0.7, dur: 1, type: 'proj', ev: 0.7, n: 1, minD: 5, maxD: 17, range: 17, dmg: 1, cd: 2.2 })],
  assassin: [A({ id: 'dash', clip: 'dashatk', rate: 0.95, h0: 0.2, h1: 0.4, dur: 0.65, type: 'lunge', lunge: 5.5, range: 2.2, minD: 2.5, maxD: 7.5, dmg: 1, kb: 2, cd: 2.2 }), A({ id: 'stab', clip: 'stab2', rate: 0.95, h0: 0.34, h1: 0.46, dur: 0.8, range: 2.2, arc: 100, dmg: 1.2, cd: 1.4, maxD: 2.4 })],
  guardian: [A({ id: 'slam', clip: 'slam', rate: 0.75, h0: 1.0, h1: 1.12, dur: 1.5, type: 'slam', ring: 7.5, range: 8, dmg: 1.4, kb: 4, cd: 3.2, maxD: 6.5, unb: true }), A({ id: 'swing', clip: 'a1', rate: 0.5, h0: 0.24, h1: 0.36, dur: 0.6, range: 3.8, arc: 170, dmg: 1.2, kb: 6, cd: 2, maxD: 3.6 })],
  elite: [A({ id: 'slash', clip: 'a1', rate: 0.85, h0: 0.24, h1: 0.34, dur: 0.6, range: 3.0, dmg: 1, chain: 'slash2', cd: 1.2 }), A({ id: 'slash2', clip: 'a2', rate: 0.9, h0: 0.2, h1: 0.3, dur: 0.6, range: 3.0, dmg: 1.1, chain: 'heavyc', w: 0, cd: 0 }), A({ id: 'heavyc', clip: 'a3', rate: 0.8, h0: 0.3, h1: 0.42, dur: 0.65, range: 3.1, dmg: 1.5, kb: 4, w: 0, cd: 0 }), A({ id: 'charge', clip: 'dashatk', rate: 0.75, h0: 0.2, h1: 0.4, dur: 0.65, type: 'lunge', lunge: 7, range: 2.8, minD: 4, maxD: 10, dmg: 1.4, kb: 5, cd: 4 }), A({ id: 'guard', clip: 'block', rate: 1, h0: 99, h1: 99, dur: 1.6, type: 'guard', range: 99, cd: 5, w: 0.6, minD: 0, maxD: 5 })],
  mini: [A({ id: 'slash', clip: 'a1', rate: 0.8, h0: 0.24, h1: 0.34, dur: 0.6, range: 3.4, dmg: 1, chain: 'slash3', cd: 1.2 }), A({ id: 'slash3', clip: 'a3', rate: 0.85, h0: 0.3, h1: 0.42, dur: 0.65, range: 3.4, dmg: 1.3, kb: 3, w: 0, cd: 0 }), A({ id: 'slam', clip: 'heavy', rate: 0.7, h0: 0.4, h1: 0.5, dur: 0.9, type: 'slam', ring: 6, range: 6.5, dmg: 1.6, kb: 4, cd: 4, maxD: 5, unb: true }), A({ id: 'dash', clip: 'dashatk', rate: 0.8, h0: 0.2, h1: 0.4, dur: 0.65, type: 'lunge', lunge: 7, range: 3, minD: 4, maxD: 11, dmg: 1.3, kb: 4, cd: 4 })],
  boss_abyss: [A({ id: 'slash', clip: 'a1', rate: 0.85, h0: 0.24, h1: 0.34, dur: 0.6, range: 4.2, dmg: 1, chain: 'slash2', cd: 1 }), A({ id: 'slash2', clip: 'a2', rate: 0.9, h0: 0.2, h1: 0.3, dur: 0.6, range: 4.2, dmg: 1.1, chain: 'spin', w: 0, cd: 0 }), A({ id: 'spin', clip: 'a4', rate: 0.75, h0: 0.38, h1: 0.6, dur: 0.95, type: 'melee', range: 4.8, arc: 360, dmg: 1.5, kb: 7, w: 0, cd: 0 }), A({ id: 'slam', clip: 'heavy', rate: 0.7, h0: 0.4, h1: 0.5, dur: 0.9, type: 'slam', ring: 10, range: 10, dmg: 1.6, kb: 4, cd: 5, maxD: 7, unb: true }), A({ id: 'fan', clip: 'skillslash', rate: 0.8, h0: 0.34, h1: 0.34, dur: 0.6, type: 'fan', ev: 0.34, n: 3, range: 18, minD: 5, maxD: 18, dmg: 1, cd: 4 }), A({ id: 'dash', clip: 'dashatk', rate: 0.8, h0: 0.2, h1: 0.4, dur: 0.65, type: 'lunge', lunge: 8, range: 3.5, minD: 5, maxD: 14, dmg: 1.3, kb: 4, cd: 4.5 }), A({ id: 'summon', clip: 'roar', rate: 0.9, h0: 99, h1: 99, dur: 1.4, type: 'summon', ev: 0.6, n: 2, range: 99, cd: 20, w: 0, phase: 2 }), A({ id: 'rain', clip: 'ultcharge', rate: 1.2, h0: 99, h1: 99, dur: 1, type: 'rain', ev: 0.5, n: 6, range: 99, cd: 9, w: 0, phase: 4 })],
  boss_titan: [A({ id: 'slam', clip: 'slam', rate: 0.7, h0: 1.0, h1: 1.12, dur: 1.5, type: 'slam', ring: 13, range: 13, dmg: 1.4, kb: 5, cd: 3, maxD: 9, unb: true }), A({ id: 'sweep', clip: 'a1', rate: 0.45, h0: 0.24, h1: 0.4, dur: 0.6, range: 6.2, arc: 200, dmg: 1.3, kb: 8, cd: 2, maxD: 6 }), A({ id: 'rain', clip: 'ultcharge', rate: 1.0, h0: 99, h1: 99, dur: 1, type: 'rain', ev: 0.5, n: 7, range: 99, cd: 7, w: 0.8 }), A({ id: 'stomp', clip: 'heavy', rate: 0.6, h0: 0.4, h1: 0.5, dur: 0.9, type: 'slam', ring: 8, range: 8, dmg: 1.1, kb: 3, cd: 3, maxD: 7, w: 0.7, phase: 2, unb: true }), A({ id: 'bolt', clip: 'skillslash', rate: 0.7, h0: 0.34, h1: 0.34, dur: 0.6, type: 'fan', ev: 0.34, n: 5, range: 20, minD: 7, maxD: 20, dmg: 0.9, cd: 6, w: 0.6, phase: 2 })],
  boss_phantom: [A({ id: 'slash', clip: 'a1', rate: 1.05, h0: 0.24, h1: 0.34, dur: 0.6, range: 3.6, dmg: 1, chain: 'slash2', cd: 0.8 }), A({ id: 'slash2', clip: 'a2', rate: 1.1, h0: 0.2, h1: 0.3, dur: 0.6, range: 3.6, dmg: 1, chain: 'slash3', w: 0, cd: 0 }), A({ id: 'slash3', clip: 'a3', rate: 1, h0: 0.3, h1: 0.42, dur: 0.65, range: 3.8, dmg: 1.3, kb: 4, w: 0, cd: 0 }), A({ id: 'dash', clip: 'dashatk', rate: 1.1, h0: 0.2, h1: 0.4, dur: 0.65, type: 'lunge', lunge: 9, range: 3.2, minD: 4, maxD: 14, dmg: 1.2, kb: 3, cd: 3, chain: 'slash2' }), A({ id: 'fan', clip: 'skillslash', rate: 0.9, h0: 0.34, h1: 0.34, dur: 0.6, type: 'fan', ev: 0.34, n: 5, range: 20, minD: 4, maxD: 20, dmg: 0.9, cd: 4.5 }), A({ id: 'blink', clip: 'roar', rate: 1.6, h0: 99, h1: 99, dur: 0.7, type: 'blink', ev: 0.3, range: 99, cd: 6, chain: 'slash2', minD: 3, maxD: 20, w: 0.8 }), A({ id: 'spin', clip: 'a4', rate: 0.9, h0: 0.38, h1: 0.6, dur: 0.95, range: 4.4, arc: 360, dmg: 1.4, kb: 6, cd: 5, w: 0.7, phase: 2, maxD: 4.5 })],
};
export interface Enemy {
  id: number; def: EnemyDef; kind: string; lvl: number; rig: Rig; anim: Animator; pos: THREE.Vector3; vel: THREE.Vector3; pvel: THREE.Vector3; yaw: number; hp: number; maxHp: number; atk: number; defn: number; poise: number; maxPoise: number;
  state: string; t: number; u: number; atkDef: AtkDef | null; hitDone: boolean; evDone: boolean; cds: Record<string, number>; flash: number; dead: boolean; alerted: boolean; circleDir: number; circleT: number; home: THREE.Vector3;
  recoverT: number; guardT: number; speed: number; bar: HTMLElement | null; isBoss: boolean; isElite: boolean; diff: number; phase: number; height: number; token: boolean; wanderT: number; wdir: number; ttl: number; reactCd: number; tele: THREE.Object3D | null; chainNext: string | null; room: number; dummy: boolean; dmgTaken: number; ptime: number; keyDrop: boolean; kbv: THREE.Vector3; turn: number; steerT: number; steerDir: number; phaseA: number;
}
let EID = 1;
export function spawnEnemy(kind: string, lvl: number, pos: THREE.Vector3, o: { diff?: number; room?: number; alert?: boolean } = {}): Enemy {
  const def = ENEMIES[kind]; const d = DIFFS[o.diff || 0]; const sc = 1 + (lvl - 1) * 0.18;
  const rig = buildHumanoid(kind === 'dummy' ? 'dummy' : kind);
  rig.root.scale.multiplyScalar(def.scale); rig.root.position.copy(pos); G.scene.add(rig.root);
  const boss = !!def.boss, dummy = kind === 'dummy';
  const e: Enemy = {
    id: EID++, def, kind, lvl, rig, anim: new Animator(), pos: pos.clone(), vel: new THREE.Vector3(), pvel: new THREE.Vector3(), yaw: Math.PI, hp: 0, maxHp: 0, atk: def.atk * sc * d.atk, defn: def.def * (1 + (lvl - 1) * 0.12), poise: 0, maxPoise: boss ? 260 : 28 + def.hp * 0.12,
    state: 'idle', t: 0, u: 0, atkDef: null, hitDone: false, evDone: false, cds: {}, flash: 0, dead: false, alerted: !!o.alert, circleDir: Math.random() < 0.5 ? 1 : -1, circleT: rnd(1, 3), home: pos.clone(), recoverT: 0, guardT: 0, speed: def.speed * (1 + (o.diff || 0) * 0.025),
    bar: null, isBoss: boss, isElite: !!def.elite || !!def.mini, diff: o.diff || 0, phase: 1, height: 1.8 * def.scale, token: false, wanderT: rnd(0, 3), wdir: rnd(0, 6.28), ttl: 0, reactCd: 0, tele: null, chainNext: null, room: o.room ?? -1, dummy, dmgTaken: 0, ptime: 0, keyDrop: false, kbv: new THREE.Vector3(), turn: 0, steerT: 0, steerDir: 1, phaseA: 0,
  };
  e.maxHp = def.hp * sc * d.hp * (dummy ? 1 : 1); e.hp = e.maxHp;
  e.yaw = Math.atan2(G.pl.pos.x - pos.x, G.pl.pos.z - pos.z);
  if (e.diff >= 5 && !dummy) flashRig(rig, 0.0);
  if (!dummy) { const b = document.createElement('div'); b.className = 'ehp' + (e.isElite ? ' elite' : ''); b.innerHTML = `<b>${def.name}${boss ? '' : ' Lv.' + lvl}</b><div><i></i></div>`; G.ui.hpLayer.appendChild(b); e.bar = b; if (boss) b.style.display = 'none'; }
  rig.root.rotation.y = e.yaw; G.enemies.push(e);
  if (kind === 'boss_sentry') initBoss(e);
  // เอฟเฟกต์เกิด
  G.fx.burst(new V3(pos.x, pos.y + 0.8, pos.z), 18, [0.6, 0.2, 1], 1.2, 0.2);
  G.fx.ring(pos, 2.2, 0.6, 0x9a50ff);
  return e;
}

function localVel(vx: number, vz: number, yaw: number) { const c = Math.cos(yaw), s = Math.sin(yaw); return [vx * c - vz * s, vx * s + vz * c]; }

function speedMul(e: Enemy) { return 1 + e.diff * 0.04 + (e.phase >= 2 ? 0.2 : 0); }

export function setEState(e: Enemy, s: string) { e.state = s; e.t = 0; }

function startAttack(e: Enemy, a: AtkDef) {
  e.atkDef = a; e.u = 0; e.hitDone = false; e.evDone = false; setEState(e, 'atk'); e.cds[a.id] = a.cd * (1 - e.diff * 0.05) + rnd(0, 0.6);
  if (!e.isBoss && a.id !== 'guard') { if (!e.token) { e.token = true; G.tokens.push(e); } }
  const rate = a.rate * (1 + e.diff * 0.05) * (e.phase >= 2 ? 1.2 : 1);
  const wt = a.h0 < 90 ? a.h0 / rate : 0.6;
  if (a.type === 'melee') { e.tele = G.fx.telegraph(e.pos, e.yaw, a.range, (a.arc * Math.PI) / 180, wt); }
  else if (a.type === 'slam') { e.tele = G.fx.telegraph(new V3(e.pos.x, e.pos.y, e.pos.z), 0, a.ring! * 0.35, 6.3, wt, 0xff5a2a); }
  else if (a.type === 'lunge') { e.tele = G.fx.telegraph(e.pos, e.yaw, a.lunge! + 1.2, 0.5, wt); }
  sfx('windup');
}

function pickAttack(e: Enemy, dist: number): AtkDef | null {
  const list = (AI[e.kind] || []).filter((a) => (a.w ?? 1) > 0 && (e.cds[a.id] || 0) <= 0 && (!a.phase || e.phase >= a.phase || (a.phase === 4 && e.diff >= 4 && e.phase >= 1)) && dist >= (a.minD ?? 0) && dist <= (a.maxD ?? a.range * 0.98));
  if (a0(e, 'archer', list)) { /* no-op */ }
  if (!list.length) return null;
  let tot = 0; for (const a of list) tot += a.w ?? 1; let r = Math.random() * tot;
  for (const a of list) { r -= a.w ?? 1; if (r <= 0) return a; }
  return list[0];
}
function a0(_e: Enemy, _k: string, _l: AtkDef[]) { return false; }

function endToken(e: Enemy) { if (e.token) { e.token = false; const i = G.tokens.indexOf(e); if (i >= 0) G.tokens.splice(i, 1); } }

function steerMove(e: Enemy, dx: number, dz: number, speed: number, dt: number, accel = 14) {
  const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  // เลี่ยงสิ่งกีดขวาง: หากด้านหน้าชนให้เลี้ยว
  if (e.steerT > 0) { e.steerT -= dt; const c = Math.cos(0.9 * e.steerDir), s = Math.sin(0.9 * e.steerDir); const nx = dx * c - dz * s, nz = dx * s + dz * c; dx = nx; dz = nz; }
  const tx = dx * speed, tz = dz * speed;
  e.vel.x = damp(e.vel.x, tx, accel, dt); e.vel.z = damp(e.vel.z, tz, accel, dt);
  const hit = G.world.move(e.pos, e.vel.x * dt, e.vel.z * dt, e.def.radius, e.height, 0.4);
  if (hit && speed > 0.1) { e.steerT = 0.5; e.steerDir = Math.random() < 0.5 ? 1 : -1; }
}

export function updateEnemy(e: Enemy, dt: number) {
  if ((e as any).held) { updateHeld(e, dt); return; } // ถูกจับอยู่ (SOLAR GRAB)
  if ((e as any).ai) { updateBoss(e, dt); return; }
  if (e.kind === 'void_decoy') { updateDecoy(e, dt); return; }
  const pl = G.pl; e.t += dt; e.ptime += dt;
  for (const k in e.cds) if (e.cds[k] > 0) e.cds[k] -= dt;
  e.flash = Math.max(0, e.flash - dt * 4); e.reactCd = Math.max(0, e.reactCd - dt);
  const dx = pl.pos.x - e.pos.x, dz = pl.pos.z - e.pos.z; const dist = Math.hypot(dx, dz); const toP = yawOf(dx, dz);
  const alive = pl.state !== 'dead' && G.mode === 'dungeon';
  if (e.dummy) { e.vel.set(0, 0, 0); if (e.hp < e.maxHp * 0.5 || e.ptime > 8) { e.hp = e.maxHp; } if (e.state === 'stagger' && e.t > 0.35) setEState(e, 'idle'); }
  else switch (e.state) {
    case 'idle': {
      e.wanderT -= dt; let sp = 0;
      if (e.wanderT < 0) { e.wanderT = rnd(2, 4); e.wdir = rnd(0, 6.28); }
      if (e.wanderT > 1.2 && dist > 2) { const hx = e.home.x - e.pos.x, hz = e.home.z - e.pos.z; if (Math.hypot(hx, hz) < 2.5) { steerMove(e, Math.sin(e.wdir), Math.cos(e.wdir), 0.9, dt); sp = 1; e.yaw = dampAng(e.yaw, e.wdir, 4, dt); } }
      if (!sp) { e.vel.x = damp(e.vel.x, 0, 10, dt); e.vel.z = damp(e.vel.z, 0, 10, dt); }
      const aggro = e.kind === 'archer' ? 22 : 15;
      if (alive && (e.alerted || (dist < aggro && G.world.rayClear(new V3(e.pos.x, 1.2, e.pos.z), new V3(pl.pos.x, 1.2, pl.pos.z))))) { setEState(e, 'alert'); alertAllies(e); }
      break;
    }
    case 'alert': { e.yaw = dampAng(e.yaw, toP, 10, dt); e.vel.multiplyScalar(0.8); if (e.t > (e.isBoss ? 1.2 : 0.45)) setEState(e, 'chase'); if (e.t < dt * 2 && (e.isElite || e.isBoss)) { sfx('bossroar'); } break; }
    case 'chase': case 'circle': case 'retreat': {
      if (!alive) { setEState(e, 'idle'); break; }
      const sp = e.speed * speedMul(e); const defA = AI[e.kind] || [];
      const archer = e.kind === 'archer';
      e.yaw = dampAng(e.yaw, toP, 9, dt);
      let want: AtkDef | null = null;
      if (e.state !== 'retreat' || e.t > 0.8) want = pickAttack(e, dist);
      const canTok = e.isBoss || e.token || G.tokens.length < (G.world?.rooms?.length && e.diff >= 5 ? 3 : 2);
      if (want && canTok && e.recoverT <= 0 && !pl.stealth) { startAttack(e, want); break; }
      e.recoverT = Math.max(0, e.recoverT - dt);
      if (archer) {
        if (dist < 7) { if (e.state !== 'retreat') setEState(e, 'retreat'); steerMove(e, -dx, -dz, sp * 1.25, dt); }
        else if (dist > 14) { setEState(e, 'chase'); steerMove(e, dx, dz, sp, dt); }
        else { if (e.state === 'retreat') setEState(e, 'circle'); e.circleT -= dt; if (e.circleT < 0) { e.circleDir *= -1; e.circleT = rnd(1.5, 3); } steerMove(e, -dz * e.circleDir, dx * e.circleDir, sp * 0.5, dt); }
      } else {
        const range = defA.length ? Math.min(...defA.filter((a) => (a.w ?? 1) > 0 && a.type !== 'guard' && a.type !== 'summon' && a.type !== 'rain').map((a) => Math.min(a.range, a.maxD ?? a.range))) : 2;
        const ring = Math.max(range * 0.8, 1.6) + (e.token || e.isBoss ? 0 : 1.8);
        if (dist > ring + 0.6) { if (e.state !== 'chase') setEState(e, 'chase'); steerMove(e, dx, dz, sp * (dist > 9 ? 1.15 : 1), dt); }
        else if (e.isBoss || e.token) { steerMove(e, dx, dz, dist > range * 0.7 ? sp * 0.8 : 0, dt); }
        else { if (e.state !== 'circle') setEState(e, 'circle'); e.circleT -= dt; if (e.circleT < 0) { e.circleDir *= -1; e.circleT = rnd(1.5, 3.5); } steerMove(e, -dz * e.circleDir + dx * (dist < ring - 0.7 ? -0.9 : 0.05), dx * e.circleDir + dz * (dist < ring - 0.7 ? -0.9 : 0.05), sp * 0.55, dt); }
      }
      break;
    }
    case 'atk': {
      const a = e.atkDef!; const rate = a.rate * (1 + e.diff * 0.05) * (e.phase >= 2 ? 1.2 : 1); e.u += dt * rate;
      e.vel.x = damp(e.vel.x, 0, 8, dt); e.vel.z = damp(e.vel.z, 0, 8, dt);
      if (a.type === 'guard') { e.yaw = dampAng(e.yaw, toP, 6, dt); if (e.u > a.dur) { endAtk(e); } break; }
      if (e.u < a.h0 * 0.95 || a.h0 > 90) e.yaw = dampAng(e.yaw, toP, a.type === 'lunge' ? 14 : 7, dt);
      if (e.isBoss || e.isElite) flashRig(e.rig, 0.35 * (0.5 + 0.5 * Math.sin(e.t * 25)) * (e.u < a.h0 ? 1 : 0), 0xff1818);
      if (a.type === 'lunge' && e.u > a.h0 - 0.06 && e.u < a.h1 + 0.1) { const sp = (a.lunge! / (a.h1 - a.h0 + 0.16)) * rate; const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw); G.world.move(e.pos, fx * sp * dt, fz * sp * dt, e.def.radius, e.height, 0.4); if (!(Math.random() < 0.5)) G.fx.dust(e.pos, 1, 1); }
      const inWin = e.u >= a.h0 && e.u <= a.h1 + 0.02;
      if ((a.type === 'melee' || a.type === 'lunge') && inWin && !e.hitDone) {
        const range = a.range + 0.4 + (pl.pos.distanceTo(e.pos) < 99 ? 0 : 0);
        const ang = Math.abs(angDiff(e.yaw, toP));
        if (dist <= range + e.def.radius * 0.5 && (a.arc >= 359 || ang <= (a.arc * Math.PI) / 360 + 0.2) && G.world.rayClear(new V3(e.pos.x, 1.2, e.pos.z), new V3(pl.pos.x, 1.2, pl.pos.z))) { e.hitDone = true; G.hurtPlayer(e, a.dmg, { kb: a.kb, dir: new V3(dx, 0, dz).normalize() }); }
      }
      if (a.type === 'slam' && e.u >= a.h0 && !e.evDone) { e.evDone = true; spawnRing(e.pos, a.ring!, a.dmg * 1, e, a.kb); }
      if ((a.type === 'proj' || a.type === 'fan') && e.u >= a.ev! && !e.evDone) {
        e.evDone = true; const n = a.type === 'fan' ? (a.n! + (e.diff >= 3 ? 0 : 0)) : (e.diff >= 3 ? 3 : 1); const sp = n > 1 ? 0.22 : 0; const base = Math.atan2(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z);
        for (let i = 0; i < n; i++) { const ang = base + (i - (n - 1) / 2) * sp; spawnProj(new V3(e.pos.x + Math.sin(ang) * 0.6, e.pos.y + 1.3 * e.def.scale * 0.8, e.pos.z + Math.cos(ang) * 0.6), ang, a.type === 'fan' ? 14 : 19, a.dmg * (n > 1 && a.type === 'proj' ? 0.7 : 1), e, a.type === 'fan' ? 'wave' : 'arrow'); }
        sfx(a.type === 'fan' ? 'skill' : 'arrow');
      }
      if (a.type === 'rain' && e.u >= a.ev! && !e.evDone) { e.evDone = true; for (let i = 0; i < a.n!; i++) { const ox = i === 0 ? 0 : rnd(-5, 5), oz = i === 0 ? 0 : rnd(-5, 5); spawnZone(new V3(pl.pos.x + ox, pl.pos.y, pl.pos.z + oz), 2.2, 1.0 + i * 0.15, e.atk * 1.2, e); } }
      if (a.type === 'summon' && e.u >= a.ev! && !e.evDone) { e.evDone = true; for (let i = 0; i < a.n!; i++) { const p = new V3(e.pos.x + (i ? 4 : -4), 0, e.pos.z + 3); const s = spawnEnemy('knight', Math.max(1, e.lvl - 1), p, { diff: e.diff, room: e.room, alert: true }); s.hp *= 0.6; s.maxHp *= 0.6; G.roomEnemies = (G.roomEnemies || 0) + 1; } sfx('bossroar'); }
      if (a.type === 'blink' && e.u >= a.ev! && !e.evDone) { e.evDone = true; const bx = pl.pos.x - Math.sin(pl.yaw) * 2.4, bz = pl.pos.z - Math.cos(pl.yaw) * 2.4; G.fx.burst(new V3(e.pos.x, 1, e.pos.z), 20, [1, 0.2, 0.3], 1.4, 0.2); if (!G.world.blockedAt(bx, bz, 0, e.def.radius, e.height, 0.4)) { e.pos.set(bx, e.pos.y, bz); } e.yaw = Math.atan2(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z); G.fx.burst(new V3(e.pos.x, 1, e.pos.z), 20, [1, 0.2, 0.3], 1.4, 0.2); sfx('rush'); }
      if (e.u >= a.dur) {
        const nxt = a.chain && (AI[e.kind] || []).find((q) => q.id === a.chain);
        const inReach = nxt && dist < nxt.range + 1.2 && Math.random() < 0.55 + e.diff * 0.07 || (nxt && a.type === 'lunge' && a.chain);
        if (nxt && inReach && alive) { startAttackChain(e, nxt); } else endAtk(e);
      }
      break;
    }
    case 'recover': {
      e.vel.x = damp(e.vel.x, 0, 8, dt); e.vel.z = damp(e.vel.z, 0, 8, dt);
      if (e.t > e.recoverT) { e.recoverT = 0; setEState(e, 'circle'); }
      break;
    }
    case 'stagger': {
      const dur = e.isBoss ? 1.1 : 1.0; e.vel.x = damp(e.vel.x, 0, 5, dt); e.vel.z = damp(e.vel.z, 0, 5, dt);
      G.world.move(e.pos, e.kbv.x * dt, e.kbv.z * dt, e.def.radius, e.height, 0.4); e.kbv.multiplyScalar(Math.pow(0.02, dt));
      if (e.t > (e.ttl || dur)) { e.ttl = 0; setEState(e, 'chase'); e.poise = e.maxPoise; }
      break;
    }
    case 'dead': break;
  }
  if (e.state === 'stagger' || e.state === 'chase' || e.state === 'circle' || e.state === 'retreat') { /* ok */ } else if (e.state !== 'idle' && e.state !== 'atk' && e.state !== 'recover' && e.state !== 'alert' && e.state !== 'dead') { /* noop */ }
  // แยกศัตรูไม่ให้ซ้อนทับกัน
  if (!e.dead) for (const o of G.enemies as Enemy[]) {
    if (o === e || o.dead) continue; const ox = e.pos.x - o.pos.x, oz = e.pos.z - o.pos.z; const mn = e.def.radius + o.def.radius; const d2 = ox * ox + oz * oz;
    if (d2 < mn * mn && d2 > 1e-6) { const d = Math.sqrt(d2); const push = (mn - d) * 0.5 * Math.min(1, dt * 12); G.world.move(e.pos, (ox / d) * push, (oz / d) * push, e.def.radius, e.height, 0.4); }
  }
  if (!e.dead && alive) { // ห้ามทับผู้เล่น
    const mn = e.def.radius + 0.4; if (dist < mn && dist > 1e-4) { const push = (mn - dist) * Math.min(1, dt * 10); G.world.move(e.pos, (-dx / dist) * push * 0.6, (-dz / dist) * push * 0.6, e.def.radius, e.height, 0.4); G.pushPlayer?.(dx / dist * push * 0.4, dz / dist * push * 0.4); }
  }
  // พื้น
  const gnd = G.world.groundAt(e.pos.x, e.pos.z, e.pos.y, 0.5, 0.3); e.pos.y = damp(e.pos.y, gnd, 25, dt);
  animateEnemy(e, dt);
}

function startAttackChain(e: Enemy, a: AtkDef) { e.atkDef = a; e.u = 0; e.hitDone = false; e.evDone = false; e.cds[a.id] = a.cd; const rate = a.rate; if (a.type === 'melee') e.tele = G.fx.telegraph(e.pos, e.yaw, a.range, (a.arc * Math.PI) / 180, a.h0 / rate); e.t = 0; }
function endAtk(e: Enemy) {
  const a = e.atkDef!; e.atkDef = null; flashRig(e.rig, 0);
  endToken(e);
  e.recoverT = a.type === 'guard' ? 0.1 : e.isBoss ? rnd(0.5, 0.9) / (1 + e.diff * 0.06) : rnd(0.7, 1.3) / (1 + e.diff * 0.05);
  setEState(e, a.type === 'guard' ? 'circle' : 'recover'); if (a.type === 'guard') e.recoverT = 0.2;
}

function animateEnemy(e: Enemy, dt: number) {
  const an = e.anim; const rig = e.rig; const sp = Math.hypot(e.vel.x, e.vel.z);
  let fade = 0.18; const tg = an.tgt;
  if (e.state === 'dead') { an.set('dead', 0.12); sampleClip(CLIPS.death, e.t, tg); }
  else if (e.state === 'stagger') { const knocked = e.kbv.lengthSq() > 1 && e.ttl > 0.9; if (knocked) { an.set('knock', 0.06); sampleClip(CLIPS.knock, e.t, tg); } else if (e.isBoss || e.t > 0.2 || (e.ttl && e.ttl > 0.5)) { an.set('stagger', 0.06); sampleClip(CLIPS.stagger, e.t, tg); } else { an.set('hit', 0.04); sampleClip(CLIPS.hit, e.t, tg); } }
  else if (e.state === 'atk' && e.atkDef) { const a = e.atkDef; if (a.type === 'guard') { an.set('guard', 0.1); sampleClip(CLIPS.block, Math.min(0.3, e.t), tg); } else { an.set('atk' + a.id, 0.08); sampleClip(CLIPS[a.clip], e.u, tg); } }
  else {
    an.set('loco', fade);
    const [lx, lz] = localVel(e.vel.x, e.vel.z, e.yaw);
    e.phaseA = (e.phaseA || 0) + (sp / (1.9 + 0.35 * sp)) * Math.PI * 2 * dt * (e.rig.kind === 'guardian' || e.rig.kind === 'boss_titan' ? 0.7 : 1);
    locoPose(tg, { t: e.ptime, phase: e.phaseA, speed: sp, lx, lz, armed: true, sprint: false, turn: e.turn });
    if (e.kind === 'guardian' || e.kind === 'boss_titan') { tg[0] -= 0.04; }
  }
  if (rig.dual) { for (const [a, b] of [['armR', 'armL'], ['foreR', 'foreL'], ['handR', 'handL']]) { const i = JI[a], j = JI[b]; tg[j] = tg[i]; tg[j + 1] = -tg[i + 1]; tg[j + 2] = -tg[i + 2]; } }
  an.update(dt);
  applyPose(rig, an.cur);
  rig.root.position.set(e.pos.x, e.pos.y, e.pos.z); rig.root.rotation.y = e.yaw;
  const [lx, lz] = localVel(e.vel.x, e.vel.z, e.yaw);
  const ax = (e.vel.x - e.pvel.x) / Math.max(dt, 1e-3), az = (e.vel.z - e.pvel.z) / Math.max(dt, 1e-3); e.pvel.copy(e.vel);
  const [alx, alz] = localVel(ax, az, e.yaw);
  updateSecondary(rig, dt, lx, lz, alx, alz, 0, e.ptime);
  if (e.flash > 0) flashRig(rig, e.flash * 0.8); else if (!(e.state === 'atk' && (e.isBoss || e.isElite)) && e.diff >= 5 && !e.dummy) flashRig(rig, 0.08, 0xff2060);
  else if (e.state !== 'atk') flashRig(rig, 0);
}

function alertAllies(e: Enemy) { for (const o of G.enemies as Enemy[]) if (!o.dead && o !== e && o.state === 'idle' && o.pos.distanceTo(e.pos) < 14) o.alerted = true; }

// ====== วงคลื่นกระแทก / โพรเจกไทล์ / โซนระเบิด ======
export function spawnRing(pos: THREE.Vector3, maxR: number, dmg: number, e: Enemy, kb: number) {
  G.rings.push({ pos: pos.clone(), r: 0.5, maxR, dmg, owner: e, done: false, kb });
  G.fx.ring(pos, maxR, 0.55, 0xff7a3a, 1, 0.08); G.fx.ring(pos, maxR * 0.6, 0.45, 0xffc080, 1, 0.12); G.fx.dust(pos, 24, maxR * 0.5); G.fx.sparks(new V3(pos.x, pos.y + 0.2, pos.z), 20, [1, 0.6, 0.3], 7, 0.14, 0.6);
  sfx('slam'); G.shake = Math.max(G.shake, 0.5);
}
export function spawnProj(pos: THREE.Vector3, yaw: number, speed: number, dmg: number, owner: any, kind: string, own: 'enemy' | 'player' = 'enemy') {
  let mesh: THREE.Object3D;
  if (kind === 'arrow') { const g = new THREE.Group(); const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.0, 5).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xb06cff).multiplyScalar(1.6) })); g.add(sh); const hd = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 5).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xe0b0ff).multiplyScalar(2.5) })); hd.position.z = 0.55; g.add(hd); mesh = g; }
  else if (kind === 'spirit') { mesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.9), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x7fe8ff).multiplyScalar(2.5) })); }
  else { const col = own === 'player' ? 0x5ad2ff : (owner?.kind === 'boss_phantom' ? 0xff2a4a : 0xb050ff); mesh = G.fx.crescent(pos, yaw, col, own === 'player' ? 2.6 : 1.5, 99); G.fx.timed.pop(); }
  mesh.position.copy(pos); mesh.rotation.y = yaw; G.scene.add(mesh);
  const p = { pos: pos.clone(), vel: new V3(Math.sin(yaw) * speed, 0, Math.cos(yaw) * speed), life: kind === 'arrow' ? 2.5 : own === 'player' ? 0.85 : 2.5, dmg, owner, mesh, kind, own, hit: new Set<any>(), radius: kind === 'wave' ? (own === 'player' ? 1.6 : 0.9) : 0.35, pierce: own === 'player' };
  G.projs.push(p); return p;
}
export function spawnZone(pos: THREE.Vector3, r: number, delay: number, dmg: number, e: Enemy) {
  const tele = G.fx.telegraph(new V3(pos.x, pos.y, pos.z), 0, r, 6.3, delay, 0xff3a2a);
  G.zones.push({ pos: pos.clone(), r, t: delay, dmg, owner: e, tele });
}
export function updateHazards(dt: number) {
  const pl = G.pl;
  for (let i = G.rings.length - 1; i >= 0; i--) {
    const R = G.rings[i]; R.r += dt * 17;
    if (!R.done && G.mode === 'dungeon') { const d = Math.hypot(pl.pos.x - R.pos.x, pl.pos.z - R.pos.z); if (Math.abs(d - R.r) < 0.9 && pl.pos.y - R.pos.y < 0.7 && R.r < R.maxR) { R.done = true; G.hurtPlayer(R.owner, R.dmg, { kb: R.kb, dir: new V3(pl.pos.x - R.pos.x, 0, pl.pos.z - R.pos.z).normalize(), unblock: true }); } }
    if (R.r >= R.maxR) G.rings.splice(i, 1);
  }
  for (let i = G.zones.length - 1; i >= 0; i--) {
    const Z = G.zones[i]; Z.t -= dt;
    if (Z.t <= 0) {
      G.fx.ring(Z.pos, Z.r * 1.2, 0.4, 0xff5a3a); G.fx.burst(new V3(Z.pos.x, 0.5, Z.pos.z), 22, [1, 0.5, 0.2], 1.3, 0.22); G.fx.dust(Z.pos, 10, 2); sfx('boom'); G.shake = Math.max(G.shake, 0.25);
      if (Math.hypot(pl.pos.x - Z.pos.x, pl.pos.z - Z.pos.z) < Z.r && pl.pos.y < 2) G.hurtPlayer(Z.owner, 1.3, { kb: 3, dir: new V3(pl.pos.x - Z.pos.x, 0, pl.pos.z - Z.pos.z).normalize(), unblock: true });
      G.zones.splice(i, 1);
    }
  }
  for (let i = G.projs.length - 1; i >= 0; i--) {
    const p = G.projs[i]; p.life -= dt; const step = p.vel.clone().multiplyScalar(dt); let dead = p.life <= 0;
    const next = p.pos.clone().add(step);
    if (G.world.blockedAt(next.x, next.z, 0.2, 0.15, 2.0, 0.2) && G.world.rayClear(p.pos, next, true, 0.0) === false) { dead = true; G.fx.sparks(p.pos, 8, [0.7, 0.8, 1], 4, 0.1, 0.3); }
    else p.pos.copy(next);
    p.mesh.position.copy(p.pos);
    if (p.kind === 'wave' || p.kind === 'arrow') G.fx.add.emit(p.pos.x, p.pos.y, p.pos.z, rnd(-0.3, 0.3), rnd(-0.1, 0.4), rnd(-0.3, 0.3), 0.35, p.kind === 'wave' ? 0.35 : 0.18, ...(p.own === 'player' ? [0.3, 0.8, 1] : [0.7, 0.3, 1]) as [number, number, number], 0.9, 0, 2);
    if (p.own === 'enemy') {
      const dd = Math.hypot(pl.pos.x - p.pos.x, pl.pos.z - p.pos.z);
      if (dd < p.radius + 0.45 && p.pos.y > pl.pos.y - 0.2 && p.pos.y < pl.pos.y + 2.2 && G.mode === 'dungeon') { G.hurtPlayer(p.owner, p.dmg, { kb: 1.5, dir: p.vel.clone().setY(0).normalize(), proj: true }); dead = true; G.fx.sparks(p.pos, 10, [0.8, 0.4, 1], 5, 0.12, 0.3); }
    } else {
      for (const e of G.enemies as Enemy[]) {
        if (e.dead || p.hit.has(e)) continue; const dd = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z);
        if (dd < p.radius + e.def.radius && p.pos.y < e.pos.y + e.height + 0.5) { p.hit.add(e); G.hitEnemy(e, p.dmg, { skill: p.kind !== 'spirit', kb: 2.5, stg: 18, dir: p.vel.clone().normalize(), at: p.pos.clone() }); if (!p.pierce) dead = true; }
      }
    }
    if (dead) { G.scene.remove(p.mesh); G.projs.splice(i, 1); }
  }
}

// ====== รับดาเมจ ======
export function damageEnemy(e: Enemy, mult: number, o: { skill?: boolean; kb?: number; stg?: number; dir?: THREE.Vector3; at?: THREE.Vector3; heavy?: boolean; noCrit?: boolean; forceCrit?: boolean; noStagger?: boolean; fixed?: boolean; mini?: boolean } = {}) {
  if (e.dead) return 0;
  const D = G.D, pl = G.pl;
  let crit = !o.noCrit && Math.random() * 100 < D.crit;
  let dmg = D.atk * mult;
  if (D.passives.berserk && pl.hp < pl.maxHp * 0.4) dmg *= 1.4;
  if (pl.perfBuff > 0) dmg *= 1.3;
  if (o.skill) dmg *= D.skillMul;
  if (pl.dmgBuff > 1) dmg *= pl.dmgBuff;
  let weak = false, guard = false, back = false;
  if (e.state === 'recover' || e.state === 'stagger') { dmg *= 1.25; weak = true; }
  const toP = Math.atan2(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z);
  if (Math.abs(angDiff(e.yaw, toP)) > 2.1 && !e.dummy) { dmg *= 1.2; back = true; }
  let stg = o.stg ?? 8;
  if (e.state === 'atk' && e.atkDef?.type === 'guard' && !back) { dmg *= 0.2; stg *= 0.2; guard = true; crit = false; }
  if (o.forceCrit) crit = true;
  dmg *= 100 / (100 + e.defn);
  if (crit) dmg *= D.critDmg / 100;
  dmg *= rnd(0.95, 1.05);
  dmg *= sentryCut(e);
  dmg = Math.max(1, Math.round(dmg));
  if (e.kind === 'void_decoy') { e.dead = true; G.fx.burst(new V3(e.pos.x, e.pos.y + 2, e.pos.z), 30, [0.4, 0.1, 0.8], 2, 0.3); G.scene.remove(e.rig.root); e.bar?.remove(); const i = G.enemies.indexOf(e); if (i >= 0) G.enemies.splice(i, 1); G.ui.toast('นั่นคือร่างเงา!', 'warn'); return dmg; }
  dmg = limitBossDamage(e, dmg); if (dmg <= 0) return 0;
  e.hp -= dmg; e.dmgTaken += dmg; e.flash = 1; e.alerted = true; e.ptime = e.dummy ? 0 : e.ptime;
  const at = o.at || new V3(e.pos.x, e.pos.y + e.height * 0.6, e.pos.z);
  const cls = crit ? 'crit' : guard ? 'guard' : weak || back ? 'weak' : '';
  G.fx.float(new V3(e.pos.x, e.pos.y + e.height + 0.2, e.pos.z), (crit ? '' : '') + dmg, cls);
  if (back && !guard) G.fx.float(new V3(e.pos.x, e.pos.y + e.height + 0.7, e.pos.z), 'จู่โจมด้านหลัง!', 'tag');
  else if (weak && !guard) G.fx.float(new V3(e.pos.x, e.pos.y + e.height + 0.7, e.pos.z), 'จุดอ่อน!', 'tag');
  G.fx.sparks(at, crit ? 26 : 14, crit ? [1, 0.85, 0.3] : guard ? [0.7, 0.8, 1] : [1, 0.7, 0.35], crit ? 9 : 6, 0.12);
  G.fx.add.emit(at.x, at.y, at.z, 0, 0, 0, 0.12, crit ? 1.6 : 1.0, 1, 0.95, 0.8, 1, 0, 0);
  sfx(guard ? 'block' : crit ? 'crit' : 'hit');
  G.hitstop = Math.max(G.hitstop, crit || o.heavy ? 0.075 : 0.045);
  G.shake = Math.max(G.shake, (crit ? 0.32 : 0.14) + (o.heavy ? 0.2 : 0));
  // ปฏิกิริยา
  const boss = e.isBoss;
  if (!o.noStagger) e.poise -= stg;
  if (!e.dummy && !o.noStagger && !(e as any).ai) {
    const interruptible = !boss && !(e.def.id === 'guardian') && !e.def.elite && !e.def.mini;
    if (e.state === 'atk' && interruptible && e.u < (e.atkDef?.h0 ?? 0) && e.atkDef?.type !== 'guard') { endToken(e); e.atkDef = null; e.recoverT = 0.2; setEState(e, 'stagger'); e.ttl = 0.4; }
    else if (e.poise <= 0 && e.state !== 'dead') { endToken(e); e.atkDef = null; flashRig(e.rig, 0); setEState(e, 'stagger'); e.ttl = boss ? 1.4 : 1.2; e.poise = e.maxPoise; G.fx.float(new V3(e.pos.x, e.pos.y + e.height + 1.1, e.pos.z), 'ล้มเสียหลัก!', 'tag'); }
    else if (e.state !== 'atk' && e.state !== 'stagger' && !boss && e.reactCd <= 0 && e.state !== 'dead') { endToken(e); setEState(e, 'stagger'); e.ttl = 0.34; e.reactCd = 0.5; }
    if (o.dir && !guard && (o.kb ?? 0) > 0 && !boss && e.def.id !== 'guardian') { e.kbv.set(o.dir.x, 0, o.dir.z).multiplyScalar((o.kb ?? 0) * 2.2); if ((o.kb ?? 0) >= 6) { e.ttl = 1.15; e.kbv.multiplyScalar(1.4); } }
    else if (o.dir && boss) { /* บอสไม่กระเด็น */ }
  } else if (e.dummy) { setEState(e, 'stagger'); }
  G.onPlayerHit?.(e, dmg, crit);
  if (e.hp <= 0) killEnemy(e);
  return dmg;
}
/** ดาเมจสะท้อน: ค่าตายตัว ไม่คิดเกราะ/คริ */
export function reflectDamage(e: Enemy, dmg: number) {
  if (e.dead) return; dmg = limitBossDamage(e, Math.max(1, Math.round(dmg * sentryCut(e)))); if (dmg <= 0) return; e.hp -= dmg; e.dmgTaken += dmg; e.flash = 1;
  G.fx.float(new V3(e.pos.x, e.pos.y + e.height + 0.2, e.pos.z), 'สะท้อน ' + dmg, 'tag');
  if (e.hp <= 0) killEnemy(e);
}
export function killEnemy(e: Enemy) {
  if (e.dead) return; e.dead = true; e.hp = 0; endToken(e); setEState(e, 'dead'); e.atkDef = null; flashRig(e.rig, 0);
  if (e.tele) { e.tele = null; }
  sfx('die'); G.fx.burst(new V3(e.pos.x, e.pos.y + 1, e.pos.z), 30, [0.7, 0.3, 1], 1.6, 0.25); G.fx.ring(e.pos, 2.5, 0.6, 0x9a50ff);
  if (e.bar) e.bar.style.display = 'none';
  G.onEnemyKilled?.(e);
  if ((e as any).ai) return; // บอสเซนทรีคุกเข่าค้างไว้
  setTimeout(() => { G.scene.remove(e.rig.root); e.bar?.remove(); const i = G.enemies.indexOf(e); if (i >= 0) G.enemies.splice(i, 1); }, 2600);
}
/** สกิล "ทิพ" ของผู้เล่น: ลบเป้าหมายหายไปทันที (หุ่นฝึกจะกลับมาใน 4 วิ) */
export function eraseEnemy(e: Enemy) {
  if (e.dead) return;
  if (e.dummy) { e.rig.root.visible = false; setTimeout(() => (e.rig.root.visible = true), 4000); return; }
  if (e.kind === 'void_decoy') { damageEnemy(e, 1); return; }
  e.hp = 0; (e as any).held = false; killEnemy(e);
  if ((e as any).ai) return; // บอสเซนทรียังต้องคุกเข่าเพื่อให้ฉากจบ/รับรางวัลทำงาน
  G.scene.remove(e.rig.root); e.bar?.remove(); const i = G.enemies.indexOf(e); if (i >= 0) G.enemies.splice(i, 1);
}
/** "ทิพ" ใส่บอสเซนทรี: ลบหายทั้งตัวไม่ได้ กินเลือดสูงสุด 50% (ยังผ่านเกณฑ์เปลี่ยนเฟสตามปกติ) */
export function halfErase(e: Enemy) {
  if (e.dead) return;
  const dmg = limitBossDamage(e, Math.ceil(e.maxHp * SENTRY_VS_SENTRY)); if (dmg <= 0) return;
  e.hp -= dmg; e.dmgTaken += dmg; e.flash = 1; e.alerted = true;
  G.fx.float(new V3(e.pos.x, e.pos.y + e.height + 0.2, e.pos.z), String(dmg), 'crit');
  if (e.hp <= 0) killEnemy(e);
}
export function clearEnemies() { for (const e of G.enemies as Enemy[]) { G.scene.remove(e.rig.root); e.bar?.remove(); } G.enemies.length = 0; G.tokens.length = 0; for (const p of G.projs) G.scene.remove(p.mesh); G.projs.length = 0; G.rings.length = 0; G.zones.length = 0; G.resetWeaponFx?.(); }

export function updateBars(cam: THREE.Camera) {
  const v = new V3();
  for (const e of G.enemies as Enemy[]) {
    if (!e.bar || e.dead) continue;
    const show = !e.isBoss && (e.alerted || e.hp < e.maxHp) && e.pos.distanceTo(G.pl.pos) < 26;
    if (!show) { e.bar.style.display = 'none'; continue; }
    v.set(e.pos.x, e.pos.y + e.height + 0.35, e.pos.z).project(cam);
    if (v.z > 1) { e.bar.style.display = 'none'; continue; }
    e.bar.style.display = 'block'; e.bar.style.transform = `translate(-50%,-100%) translate(${((v.x + 1) / 2) * innerWidth}px,${((1 - v.y) / 2) * innerHeight}px)`;
    const eb = e as any; const bi: HTMLElement = eb._bi || (eb._bi = e.bar.querySelector('i') as HTMLElement); const bw = clamp(e.hp / e.maxHp, 0, 1) * 100 + '%'; if (eb._bw !== bw) { eb._bw = bw; bi.style.width = bw; }
  }
}
export function bossPhase(e: Enemy) {
  if (e.isBoss && !(e as any).ai && e.phase < 2 && e.hp < e.maxHp * 0.5 && !e.dead) {
    e.phase = 2; endToken(e); e.atkDef = { id: 'roar', clip: 'roar', rate: 1, h0: 99, h1: 99, dur: 1.4, range: 99, arc: 0, dmg: 0, kb: 0, type: 'roarp', cd: 0 } as AtkDef; e.u = 0; setEState(e, 'atk');
    sfx('bossroar'); G.shake = 0.7; G.fx.ring(e.pos, 9, 0.8, 0xff3a3a); G.ui.toast('บอสเข้าสู่เฟส 2 — คลั่ง!', 'warn');
    if (e.diff >= 2) setTimeout(() => { if (!e.dead && G.mode === 'dungeon') { for (let i = 0; i < 2; i++) { const s = spawnEnemy('assassin', Math.max(1, e.lvl - 1), new V3(e.pos.x + (i ? 5 : -5), 0, e.pos.z + 2), { diff: e.diff, room: e.room, alert: true }); s.hp *= 0.6; s.maxHp *= 0.6; G.roomEnemies = (G.roomEnemies || 0) + 1; } } }, 900);
  }
}
void P; void STANCE; void clamp;
