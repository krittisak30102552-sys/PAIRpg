// AI บอสเซนทรี: เฟส 1 (ร่างเซนทรี) → 50% G เปลี่ยนร่าง → The Void → 20% G มืด → แพ้แล้วคืนร่างคุกเข่า
import * as THREE from 'three';
import { G, V3, rnd, angDiff, yawOf, clamp } from '../core';
import { CLIPS, sampleClip, locoPose, applyPose, flashRig, Animator } from '../rig';
import type { Enemy } from '../enemy';
import { targets } from '../weaponSkills';
import { sfx } from '../audio';
import { buildHero, HeroRig } from './heroModels';
import { sentryMove, initClips, MOVE_NAMES, BOSS_CD, Caster, Move } from './moves';
import { voidMove, VOID_MOVES, VOID_CD, VOID_NAME, VoidId } from './voidMoves';
import { clearVfx, smoke, screenFlash, up } from './vfx';
import { strand } from './geo';
import { playCinema } from './solar/cinema';
void targets;

interface AI {
  stage: 0 | 1 | 2; floor: number; invuln: boolean; pending: boolean;
  move: Move | null; u: number; speed: number; rest: number; cds: Record<string, number>; lastKind: 'dark' | 'void';
  caster: Caster; lift: number; t: number; playerDead: boolean; defeated: boolean; decor: THREE.Object3D | null; base: THREE.Fog | THREE.FogExp2 | null;
}
const FORM = 1.6, VOID_SCALE = FORM * 1.3;
const aiOf = (e: Enemy) => (e as any).ai as AI | undefined;

export function initBoss(e: Enemy) {
  initClips();
  const ai: AI = { stage: 0, floor: 0.5, invuln: false, pending: false, move: null, u: 0, speed: 1, rest: 2, cds: {}, lastKind: 'void', caster: null as any, lift: 0, t: 0, playerDead: false, defeated: false, decor: null, base: null };
  (e as any).ai = ai;
  e.def = { ...e.def };
  e.rig.root.scale.setScalar(FORM); e.height = 1.86 * FORM;
  ai.caster = {
    boss: true, get dark() { return ai.stage > 0; }, get rig() { return e.rig; }, get pos() { return e.pos; }, get height() { return e.height; },
    get lift() { return ai.lift; }, set lift(v: number) { ai.lift = v; },
    yaw: () => e.yaw, setYaw: (y) => (e.yaw = y), aim: () => G.pl.pos.clone().setY(0),
    move: (dx, dz) => G.world.move(e.pos, dx, dz, e.def.radius, 2.5, 0.5),
    hit: (test, mult, kb, from) => {
      const pl = G.pl; if (pl.dead || !test(pl.pos, 0.45)) return [];
      const dir = new V3(pl.pos.x - from.x, 0, pl.pos.z - from.z); if (dir.lengthSq() < 0.01) dir.set(Math.sin(e.yaw), 0, Math.cos(e.yaw));
      pl.invuln = pl.state === 'dodge' ? pl.invuln : 0; // ท่าบอสไม่ถูกกันด้วยช่วงอมตะหลังโดนตี (หลบกลิ้งยังใช้ได้)
      G.hurtPlayer(e, mult, { kb: Math.min(kb, 6), dir: dir.normalize(), unblock: true }); return [pl];
    },
  };
}

/** เรียกจาก damageEnemy: กันเลือดทะลุเกณฑ์เปลี่ยนเฟส และอมตะระหว่างเปลี่ยนร่าง */
export function limitBossDamage(e: Enemy, dmg: number): number {
  const ai = aiOf(e); if (!ai) return dmg;
  if (ai.invuln) return 0;
  if (ai.floor > 0) {
    const floor = Math.ceil(e.maxHp * ai.floor);
    if (e.hp - dmg <= floor) { ai.invuln = true; ai.pending = true; return Math.max(0, e.hp - floor); }
  }
  return dmg;
}
export function bossIsInvulnerable(e: Enemy) { return !!aiOf(e)?.invuln; }

function swapForm(e: Enemy, toVoid: boolean) {
  const ai = aiOf(e)!; const old = e.rig; const rig: HeroRig = buildHero(toVoid);
  rig.root.scale.setScalar(toVoid ? VOID_SCALE : FORM); rig.root.position.copy(old.root.position); rig.root.rotation.y = e.yaw;
  G.scene.remove(old.root); G.scene.add(rig.root); e.rig = rig; e.anim = new Animator(); e.height = 1.86 * (toVoid ? VOID_SCALE : FORM);
  ai.decor = toVoid ? voidDecor(rig) : null;
  darkSky(toVoid);
}
/** หนวดและปีกเงาด้านหลัง */
function voidDecor(rig: HeroRig) {
  const g = new THREE.Group(); rig.j.chest.add(g);
  const m = new THREE.MeshStandardMaterial({ color: 0x06030a, emissive: 0x25074a, roughness: 0.9, side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? 1 : -1, k = Math.floor(i / 2);
    const pts = [new V3(0, 0, 0), new V3(s * 0.35, 0.18 - k * 0.3, -0.25), new V3(s * (0.7 + k * 0.1), 0.45 - k * 0.55, -0.3), new V3(s * (0.95 + k * 0.05), 0.3 - k * 0.6, -0.05)];
    const t = new THREE.Mesh(strand(pts, 0.05, 0.004, 14, 6), m); t.position.set(s * 0.07, 0.18 - k * 0.07, -0.14); t.userData.i = i; g.add(t);
  }
  const wm = new THREE.MeshBasicMaterial({ color: 0x14042a, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false });
  for (const s of [-1, 1]) {
    const sh = new THREE.Shape(); sh.moveTo(0, 0);
    for (const [x, y] of [[0.5, 0.55], [1.35, 0.75], [1.1, 0.35], [1.45, 0.15], [0.95, 0.02], [1.15, -0.4], [0.65, -0.2], [0.6, -0.65], [0.25, -0.3]]) sh.lineTo(x * s, y);
    const w = new THREE.Mesh(new THREE.ShapeGeometry(sh), wm); w.position.set(s * 0.1, 0.2, -0.26); w.userData.wing = s; g.add(w);
  }
  return g;
}
function darkSky(on: boolean) {
  const w = G.world; if (!w.arena) return; w.setDark?.(on);
}

function startMove(e: Enemy, move: Move, speed: number, name: string) {
  const ai = aiOf(e)!; ai.move = move; ai.u = 0; ai.speed = speed; e.state = 'atk'; G.ui.bossCast?.(name);
}

function choose(e: Enemy, dist: number) {
  const ai = aiOf(e)!, c = ai.caster;
  const ready = (k: string) => !(ai.cds[k] > 0);
  const sentry = (i: number) => { ai.cds['s' + i] = BOSS_CD[i] * (ai.stage ? 0.85 : 1); startMove(e, sentryMove(i, c), ai.stage ? 1.25 : 1, (ai.stage ? 'ความมืด · ' : '') + MOVE_NAMES[i]); };
  // ผู้เล่นอยู่ไกล: พุ่งเข้าหา
  if (dist > 22 && ready('s2')) return sentry(2);
  const wantVoid = ai.stage > 0 && ai.lastKind === 'dark';
  if (wantVoid) {
    const list = VOID_MOVES.filter((v) => ready(v) && (v !== 'claw' || dist < 15));
    if (list.length) { // หมุนเวียน: เลือกจากสองท่าที่ไม่ได้ใช้นานที่สุด (ได้เห็นครบทุกท่า)
      const old = [...list].sort((a, b) => (ai.cds[a] ?? -1e6) - (ai.cds[b] ?? -1e6)).slice(0, 2); const v: VoidId = old[Math.floor(rnd(0, old.length))]; ai.cds[v] = VOID_CD[v]; ai.lastKind = 'void'; return startMove(e, voidMove(v, c, e), 1, VOID_NAME[v]); }
  }
  const list = [0, 1, 2, 3, 4].filter((i) => ready('s' + i) && (i !== 4 || dist < 13) && (i !== 2 || dist > 7));
  if (list.length) { ai.lastKind = 'dark'; const old = list.sort((a, b) => (ai.cds['s' + a] ?? -1e6) - (ai.cds['s' + b] ?? -1e6)).slice(0, 2); return sentry(old[Math.floor(rnd(0, old.length))]); }
  ai.lastKind = 'dark';
}

export function updateBoss(e: Enemy, dt: number) {
  const ai = aiOf(e)!; const pl = G.pl;
  ai.t += dt; e.flash = Math.max(0, e.flash - dt * 4);
  for (const k in ai.cds) ai.cds[k] -= dt;
  const dx = pl.pos.x - e.pos.x, dz = pl.pos.z - e.pos.z, dist = Math.hypot(dx, dz);
  let speed = 0;
  const tg = e.anim.tgt;

  if (e.dead) {
    if (!ai.defeated) { // คืนร่างเซนทรีและคุกเข่า
      ai.defeated = true; ai.move?.cancel(); ai.move = null; clearVfx();
      smoke(up(e.pos, 1.5), 50, 2, 1.4); if (e.rig.kind === 'void') swapForm(e, false); else darkSky(false);
      screenFlash('#fff1c0', 0.7, 0.8); ai.lift = 0; ai.t = 0; e.pos.y = 0;
    }
    e.anim.set('kneel', 0.25); sampleClip(CLIPS.sn_kneel, ai.t, tg);
  } else if (pl.dead) {
    if (!ai.playerDead) { ai.playerDead = true; ai.move?.cancel(); ai.move = null; clearVfx(); ai.lift = 0; }
    e.anim.set('idle', 0.3); sampleClip(CLIPS.sn_idle, 0, tg);
  } else {
    if (ai.pending) { // เปลี่ยนเฟส: ยกเลิกท่าเดิม ใช้ G
      ai.pending = false; ai.move?.cancel(); ai.move = null; clearVfx('boss'); ai.lift = 0; e.rig.root.visible = true;
      const second = ai.stage === 1;
      const g = sentryMove(5, { ...ai.caster, boss: true, dark: second, rig: e.rig, pos: e.pos, height: e.height, get lift() { return ai.lift; }, set lift(v: number) { ai.lift = v; } }, 9);
      let swapped = false;
      const transform: Move = {
        clip: g.clip, dur: g.dur + 0.6,
        update: (u, d) => {
          if (u <= g.dur + 0.1) g.update(u, d);
          if (!swapped && u >= 4.05) { swapped = true; if (!second) {
            const become = () => { smoke(up(e.pos, 2), 60, 2.2, 1.6); swapForm(e, true); e.def.name = 'The Void'; G.ui.toast('เซนทรีถูกความมืดครอบงำ — The Void!', 'warn'); };
            playCinema('void', { pos: e.pos.clone().setY(0), yaw: e.yaw, scale: FORM, actor: e.rig.root, onEnd: become });
          } }
          if (u >= g.dur + 0.6) { ai.invuln = false; ai.stage = second ? 2 : 1; ai.floor = second ? 0 : 0.2; e.phase = ai.stage + 1; ai.lastKind = 'dark'; }
        },
        cancel: () => g.cancel(),
      };
      startMove(e, transform, 1, second ? 'ความมืด · พลังล้านดวงอาทิตย์' : 'พลังล้านดวงอาทิตย์');
    }
    if (ai.move) {
      const step = dt * ai.speed; ai.u += step; const m = ai.move as Move & { sample?: (u: number) => number };
      m.update(ai.u, step);
      const clip = CLIPS[m.clip]; e.anim.set(m.clip, 0.15); sampleClip(clip, m.sample ? m.sample(ai.u) : ai.u, tg);
      if (ai.u >= m.dur) { ai.move = null; ai.rest = ai.stage ? 0.9 : 1.3; e.state = 'chase'; }
    } else {
      ai.lift += (0 - ai.lift) * Math.min(1, dt * 5);
      const want = yawOf(dx, dz); e.yaw += clamp(angDiff(e.yaw, want), -5 * dt, 5 * dt);
      if (dist > 7) { speed = e.def.speed * (dist > 18 ? 2 : 1) * (ai.stage ? 1.2 : 1); G.world.move(e.pos, (dx / dist) * speed * dt, (dz / dist) * speed * dt, e.def.radius, 2.5, 0.5); }
      ai.rest -= dt; if (ai.rest <= 0) { ai.rest = 0.4; choose(e, dist); }
      if (speed > 0.1) { e.anim.set('run', 0.2); locoPose(tg, { t: G.time, phase: (e.wdir += (speed / FORM) * dt * 1.7), speed: Math.min(6, speed), lx: 0, lz: Math.min(6, speed), armed: false, sprint: false, turn: 0 }); }
      else { e.anim.set('idle', 0.25); sampleClip(CLIPS.sn_idle, 0, tg); }
    }
  }
  e.anim.update(dt); applyPose(e.rig, e.anim.cur);
  e.rig.root.position.set(e.pos.x, e.pos.y + ai.lift + (e.rig.kind === 'void' && !e.dead ? 0.15 + Math.sin(ai.t * 2) * 0.1 : 0), e.pos.z);
  e.rig.root.rotation.y = e.yaw;
  e.rig.extra?.(dt, Math.sin(e.yaw) * speed, Math.cos(e.yaw) * speed, 0, ai.t);
  const hero = e.rig as HeroRig; hero.lod?.(G.camera.position.distanceTo(e.pos) > 45);
  flashRig(e.rig, ai.invuln && !e.dead ? 0.12 + Math.sin(ai.t * 12) * 0.08 : e.flash * 0.45, ai.invuln ? 0xffc040 : 0xffffff);
  if (e.rig.kind === 'void') {
    if (Math.random() < dt * 30) smoke(new V3(e.pos.x, e.rig.root.position.y, e.pos.z), 1, 0.9, 0.9);
    if (Math.random() < dt * 16) smoke(new V3(e.pos.x - Math.sin(e.yaw) * 1, e.rig.root.position.y + 0.6, e.pos.z - Math.cos(e.yaw) * 1), 1, 0.8, 0.7);
    ai.decor?.children.forEach((c: any) => { if (c.userData.wing) c.rotation.y = c.userData.wing * (0.25 + Math.sin(ai.t * 2.2) * 0.18); else c.rotation.set(Math.sin(ai.t * 2 + c.userData.i) * 0.16, Math.sin(ai.t * 1.4 + c.userData.i * 2) * 0.2, Math.sin(ai.t * 1.7 + c.userData.i) * 0.14); });
  }
  sfx; // เสียงจัดการในท่า
}

/** โหมดทดสอบ: ตั้งเลือดบอส (ยังผ่านเกณฑ์เปลี่ยนเฟสตามลำดับ) */
export function debugSetBossHp(e: Enemy, frac: number) {
  const ai = aiOf(e); if (!ai) { e.hp = Math.max(1, Math.round(e.maxHp * frac)); return; }
  if (ai.invuln) return;
  const want = Math.max(1, Math.round(e.maxHp * frac)), floor = Math.ceil(e.maxHp * ai.floor);
  if (ai.floor > 0 && want <= floor) { e.hp = floor; ai.invuln = true; ai.pending = true; } else e.hp = want;
}

/** ร่างเงาปลอม (ฝันร้าย): ยืนหลอก ตีครั้งเดียวหาย */
export function updateDecoy(e: Enemy, dt: number) {
  e.t += dt; e.yaw = yawOf(G.pl.pos.x - e.pos.x, G.pl.pos.z - e.pos.z);
  e.anim.set('cast', 0.2); if (CLIPS.vd_cast) sampleClip(CLIPS.vd_cast, e.t, e.anim.tgt); e.anim.update(dt); applyPose(e.rig, e.anim.cur);
  e.rig.root.position.set(e.pos.x, 0.15 + Math.sin(e.t * 2) * 0.1, e.pos.z); e.rig.root.rotation.y = e.yaw; e.rig.extra?.(dt, 0, 0, 0, e.t);
  if (Math.random() < dt * 10) smoke(e.pos, 1, 0.9, 0.9);
}
