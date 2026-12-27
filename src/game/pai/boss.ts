// AI บอสเซนทรี: เฟส 1 (ร่างเซนทรี ใช้ Q E C V X) → 30% คัตซีน → The Void ถาวร (เหลือสกิลเดียว "ทิพ") → แพ้แล้วคุกเข่าในร่าง Void
import * as THREE from 'three';
import { G, V3, rnd, angDiff, yawOf, clamp } from '../core';
import { CLIPS, sampleClip, locoPose, applyPose, flashRig, Animator } from '../rig';
import { eraseEnemy } from '../enemy';
import type { Enemy } from '../enemy';
import { targets } from '../weaponSkills';
import { sfx } from '../audio';
import { buildHero, HeroRig } from './heroModels';
import { sentryMove, initClips, MOVE_NAMES, BOSS_CD, BEAM_SEC, Caster, Move } from './moves';
import { task, glowMat, flatMat } from './vfx';
import { sn, playerUntouchable } from './status';
import { tipErase, makeBubble, freeBubble } from './tip';
import { clearVfx, smoke, screenFlash, up } from './vfx';
import { strand } from './geo';
import { playCinema, cinemaActive } from './solar/cinema';
import { standIn } from './solar/form';
void targets;

interface AI {
  stage: 0 | 1; floor: number; invuln: boolean; pending: boolean;
  move: Move | null; u: number; speed: number; rest: number; cds: Record<string, number>;
  caster: Caster; lift: number; t: number; playerDead: boolean; defeated: boolean; decor: THREE.Object3D | null; base: THREE.Fog | THREE.FogExp2 | null;
  /** สกิลชุดเซนทรีที่กำลังใช้ (-1 = ไม่ใช่) */
  skill: number; qStop: number; shieldT: number; bubble: THREE.Group | null; exposeT: number; noteT: number;
  /** ร่าง Void ถาวร (หลัง 30%) */
  eternal: boolean; voidRig: HeroRig | null;
}
const FORM = 1.6, VOID_SCALE = FORM * 1.3;
/** ตัวคูณดาเมจทุกท่าของบอสเซนทรี */
export const BOSS_DMG = 2;
/** "ทิพ": ตามตัว FOLLOW วิ → ล็อก → อีก FUSE วิระเบิด · ความเร็ววงช้ากว่าผู้เล่นเดิน (3.7–4.6) */
export const TIP = { radius: 2.6, follow: 1.0, fuse: 1.1, speed: 3.2, expose: 3.2 };
const aiOf = (e: Enemy) => (e as any).ai as AI | undefined;

export function initBoss(e: Enemy) {
  initClips();
  const ai: AI = { stage: 0, floor: 0.3, invuln: false, pending: false, move: null, u: 0, speed: 1, rest: 2, cds: {}, caster: null as any, lift: 0, t: 0, playerDead: false, defeated: false, decor: null, base: null, skill: -1, qStop: 6, shieldT: 0, bubble: null, exposeT: 0, noteT: 0, eternal: false, voidRig: null };
  ai.cds = { s0: 7, s3: 14, s4: 30 }; // ไม่ให้เปิดท่าใหญ่ทันทีตอนเริ่มสู้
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
      G.hurtPlayer(e, mult * BOSS_DMG, { kb: Math.min(kb, 6), dir: dir.normalize(), unblock: true }); return [pl];
    },
    shield: (sec) => { ai.shieldT = sec; G.ui.toast('บอสเปิดโล่อมตะ — หลบรอให้โล่หมด', 'warn'); },
    grab: (test) => { // หลบกลิ้ง / โล่ / ร่าง Void กันการจับได้
      const pl = G.pl; if (pl.dead || G.mode !== 'dungeon' || G.run?.done || playerUntouchable() || (pl.state === 'dodge' && pl.invuln > 0) || !test(pl.pos, 0.45)) return null;
      const s = sn(); s.grab = { y: 0 }; pl.state = 'knock'; pl.t = 0; pl.queued = false; pl.charge = 0; pl.chargeOn = false;
      return {
        pos: pl.pos, radius: 0.45,
        set: (x, y, z) => { if (!s.grab) return; G.world.move(pl.pos, x - pl.pos.x, z - pl.pos.z, 0.4, 1.8, 0.5); s.grab.y = y; },
        hurt: (mult) => { pl.invuln = 0; G.hurtPlayer(e, mult * BOSS_DMG, { unblock: true }); },
        release: () => { if (!s.grab) return; s.grab = null; if (!pl.dead) { pl.state = 'free'; pl.t = 0; pl.invuln = 1; } },
      };
    },
    // ดาเมจเป็นสัดส่วนเลือดสูงสุดของผู้เล่น (หักล้างเกราะ) จึงไม่ตายทันทีจากเลือดเต็ม
    pct: (frac) => (frac * G.pl.maxHp * (100 + G.D.def)) / 100 / e.atk,
  };
  prebuild(ai);
}

/** สร้างโมเดล Void และร่างในคัตซีนไว้ตั้งแต่ตอนเข้าด่าน (ระหว่างจอดำ) จะได้ไม่กระตุกตอนเปลี่ยนร่าง */
function prebuild(ai: AI) {
  ai.voidRig = buildHero(true);
  const rigs = [ai.voidRig, standIn(false, 'cine'), standIn(true, 'cine')];
  for (const r of rigs) { try { G.renderer?.compile(r.root, G.camera, G.scene); } catch { /* คอมไพล์ตอนแสดงครั้งแรกแทน */ } }
}

/** บอสอยู่ในช่วงที่โจมตีไม่เข้า: โล่ / บินยิง / ร่าง Void (ยกเว้นช่วงเปิดช่องหลัง "ทิพ") */
function guarded(ai: AI) {
  const flying = ai.skill === 0 && !!ai.move && ai.u > 0.6 && ai.u < ai.move.dur - 0.4;
  return ai.shieldT > 0 || flying || (ai.eternal && ai.exposeT <= 0);
}
/** ถูกจับ: ท่าที่ทำอยู่ถูกขัดจังหวะ */
export function interruptBoss(e: Enemy) {
  const ai = aiOf(e); if (!ai) return; ai.move?.cancel(); ai.move = null; ai.skill = -1; ai.lift = 0; e.rig.root.visible = true; e.state = 'chase'; ai.rest = 1.2;
}
/** ศัตรู/บอสที่ถูกผู้เล่นจับค้างอยู่ */
export function updateHeld(e: Enemy, dt: number) {
  e.flash = Math.max(0, e.flash - dt * 4);
  e.anim.set('knock', 0.08); sampleClip(CLIPS.knock, 0.3, e.anim.tgt); e.anim.update(dt); applyPose(e.rig, e.anim.cur);
  e.rig.root.position.copy(e.pos); e.rig.root.rotation.y = e.yaw; flashRig(e.rig, e.flash * 0.5);
}

/** เรียกจาก damageEnemy: กันเลือดทะลุเกณฑ์เปลี่ยนเฟส และอมตะระหว่างเปลี่ยนร่าง */
export function limitBossDamage(e: Enemy, dmg: number): number {
  const ai = aiOf(e); if (!ai) return dmg;
  if (ai.invuln) return 0;
  if (guarded(ai)) { if (G.time - ai.noteT > 0.8) { ai.noteT = G.time; G.fx.float(new V3(e.pos.x, e.pos.y + e.height + 0.4, e.pos.z), 'อมตะ', 'guard'); } return 0; }
  if (ai.floor > 0) {
    const floor = Math.ceil(e.maxHp * ai.floor);
    if (e.hp - dmg <= floor) { ai.invuln = true; ai.pending = true; return Math.max(0, e.hp - floor); }
  }
  return dmg;
}
export function bossIsInvulnerable(e: Enemy) { const ai = aiOf(e); return !!ai && (ai.invuln || guarded(ai)); }
/** วินาทีที่เหลือของช่องโจมตี (0 = ปิดอยู่) */
export function bossExposed(e: Enemy) { const ai = aiOf(e); return ai && ai.eternal && !e.dead ? Math.max(0, ai.exposeT) : 0; }

function swapForm(e: Enemy, toVoid: boolean) {
  const ai = aiOf(e)!; const old = e.rig; const rig: HeroRig = toVoid && ai.voidRig ? ai.voidRig : buildHero(toVoid);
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
  const ai = aiOf(e)!; ai.move = move; ai.skill = -1; ai.u = 0; ai.speed = speed; e.state = 'atk'; G.ui.bossCast?.(name);
}

// ---------- 30%: คัตซีน → Void ถาวร ----------
function becomeVoid(e: Enemy) {
  const ai = aiOf(e)!;
  ai.pending = false; ai.invuln = false; ai.floor = 0; ai.stage = 1; ai.eternal = true; ai.exposeT = 0; e.phase = 2; e.state = 'chase';
  smoke(up(e.pos, 2), 60, 2.2, 1.6); swapForm(e, true); e.def.name = 'The Void'; ai.rest = 1.1;
  G.ui.toast('เซนทรีกลายเป็น The Void ถาวร! ออกจากวงม่วงของ"ทิพ" แล้วสวนกลับตอนเปิดช่อง', 'warn');
}
function startTransform(e: Enemy) {
  const ai = aiOf(e)!; ai.move?.cancel(); ai.move = null; ai.skill = -1; ai.lift = 0; ai.shieldT = 0; clearVfx('boss'); e.rig.root.visible = true;
  e.pos.y = 0;
  // pending ยังเป็น true จนคัตซีนจบจริง ถ้าถูกคัตซีนอื่นแทรกจะเล่นใหม่เอง
  playCinema('abyss', { pos: e.pos.clone().setY(0), yaw: e.yaw, scale: FORM, actor: e.rig.root, onEnd: () => becomeVoid(e) });
}

// ---------- "ทิพ" ของบอส: วงม่วงตามตัว → ล็อกตำแหน่ง → ระเบิด (อยู่ในวง = ตายทันที, โล่อมตะ V กันได้) ----------
function tipMarks(R: number) {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(R, 48), flatMat(0x9a2cff, 0.42));
  const fill = new THREE.Mesh(new THREE.CircleGeometry(R, 48), flatMat(0xe060ff, 0.45)); fill.position.z = 0.005; // ค่อยๆ เต็มวง = เวลาที่เหลือ
  const rim = new THREE.Mesh(new THREE.RingGeometry(R - 0.24, R, 64), glowMat(0xe090ff, 1, 2.6)); rim.position.z = 0.01;
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.7, 64, 1, true), glowMat(0xc060ff, 0.5, 1.8)); wall.rotation.x = Math.PI / 2; wall.position.z = 0.35; // กำแพงแสงบอกขอบวง
  g.add(disc, fill, rim, wall); g.rotation.x = -Math.PI / 2; g.position.y = 0.09; fill.scale.setScalar(0.01);
  return { g, fill, rim, wall };
}
function tipMove(e: Enemy): Move {
  const ai = aiOf(e)!, c = ai.caster; const R = TIP.radius, boomAt = TIP.follow + TIP.fuse, spot = G.pl.pos.clone().setY(0);
  let mk: ReturnType<typeof tipMarks> | null = null, stop: (() => void) | null = null, locked = false, fired = false;
  const done = () => { stop?.(); stop = null; };
  return { clip: 'sn_q', dur: boomAt + 0.2, sample: (u) => Math.min(u, 1.5), cancel: done, update: (u, dt) => {
    if (!mk) { mk = tipMarks(R); mk.g.position.set(spot.x, 0.09, spot.z); stop = task('boss', () => false, mk.g); sfx('portal'); }
    const pp = G.pl.pos, dx = e.pos.x - pp.x, dz = e.pos.z - pp.z, d = Math.hypot(dx, dz);
    if (d > 7) { const k = Math.min(d - 7, 14 * dt) / d; G.world.move(e.pos, -dx * k, -dz * k, e.def.radius, 2.5, 0.5); } // ลอยเข้ามาใกล้ ให้สวนกลับทัน
    if (u < TIP.follow) {
      const sx = pp.x - spot.x, sz = pp.z - spot.z, sd = Math.hypot(sx, sz); const k = sd > 0 ? Math.min(1, (TIP.speed * dt) / sd) : 0;
      spot.x += sx * k; spot.z += sz * k; mk.g.position.set(spot.x, 0.09, spot.z); c.setYaw(yawOf(spot.x - e.pos.x, spot.z - e.pos.z));
    } else if (!locked) {
      locked = true; sfx('windup'); (mk.rim.material as THREE.MeshBasicMaterial).color.setRGB(3, 0.35, 1.1); (mk.wall.material as THREE.MeshBasicMaterial).color.setRGB(2.2, 0.2, 0.8);
      G.fx.float(new V3(spot.x, 2.2, spot.z), 'ล็อกแล้ว! ออกจากวง', 'tag');
    }
    mk.fill.scale.setScalar(Math.max(0.01, Math.min(1, u / boomAt)));
    if (!fired && u >= boomAt) {
      fired = true; done();
      if (Math.hypot(pp.x - spot.x, pp.z - spot.z) < R) G.killPlayer(); // โล่อมตะ/สถานะที่โจมตีไม่ได้ ถูกเช็กใน killPlayer
      for (const o of [...G.enemies] as Enemy[]) if (o !== e && !o.dead && !(o as any).ai && Math.hypot(o.pos.x - spot.x, o.pos.z - spot.z) < R) eraseEnemy(o); // เป้าหมายอื่นถูกลบเต็มสเปก
      tipErase(spot, 1.8, R, 'boss');
      ai.exposeT = TIP.expose; G.fx.float(up(e.pos, e.height + 0.6), 'เปิดช่องโจมตี!', 'tag');
    }
  } };
}

function choose(e: Enemy, dist: number) {
  const ai = aiOf(e)!, c = ai.caster;
  const ready = (k: string) => !(ai.cds[k] > 0);
  if (ai.eternal) { // ร่าง Void: มีสกิลเดียวคือ "ทิพ" และยืนเปิดช่องให้ครบก่อนยิงครั้งต่อไป
    if (ai.exposeT <= 0) startMove(e, tipMove(e), 1, 'ทิพ');
    return;
  }
  const sentry = (i: number) => {
    ai.cds['s' + i] = BOSS_CD[i];
    const name = MOVE_NAMES[i];
    if (i === 4) { // คัตซีนก่อน (โลกหยุด) แล้วค่อยปล่อยพลังในสนามจริง พร้อมวงปลอดภัย
      playCinema('awaken', { pos: e.pos.clone().setY(0), yaw: e.yaw, scale: FORM, actor: e.rig.root, onEnd: () => { startMove(e, sentryMove(4, c), 1, name); ai.skill = 4; } });
      return;
    }
    startMove(e, sentryMove(i, c), 1, name); ai.skill = i;
    if (i === 0) ai.qStop = rnd(4.5, BEAM_SEC.boss);
  };
  if (ready('s4')) return sentry(4);
  // ผู้เล่นอยู่ไกล: พุ่งเข้าจับ
  if (dist > 22 && ready('s2')) return sentry(2);
  const list = [0, 1, 2, 3].filter((i) => ready('s' + i) && (i !== 2 || dist > 3) && (i !== 3 || ai.shieldT <= 0));
  if (list.length) { const old = list.sort((a, b) => (ai.cds['s' + a] ?? -1e6) - (ai.cds['s' + b] ?? -1e6)).slice(0, 2); return sentry(old[Math.floor(rnd(0, old.length))]); }
}

export function updateBoss(e: Enemy, dt: number) {
  const ai = aiOf(e)!; const pl = G.pl;
  ai.t += dt; e.flash = Math.max(0, e.flash - dt * 4);
  for (const k in ai.cds) ai.cds[k] -= dt;
  if (ai.shieldT > 0) ai.shieldT -= dt;
  if (ai.exposeT > 0) ai.exposeT -= dt;
  if (e.dead || pl.dead) { ai.shieldT = 0; ai.skill = -1; }
  const dx = pl.pos.x - e.pos.x, dz = pl.pos.z - e.pos.z, dist = Math.hypot(dx, dz);
  let speed = 0;
  const tg = e.anim.tgt;

  if (e.dead) {
    if (!ai.defeated) { // คุกเข่า (ร่าง Void เป็นร่างถาวร ไม่กลับร่างเดิม)
      ai.defeated = true; ai.move?.cancel(); ai.move = null; clearVfx(); ai.exposeT = 0;
      smoke(up(e.pos, 1.5), 50, 2, 1.4); darkSky(false);
      screenFlash('#fff1c0', 0.7, 0.8); ai.lift = 0; ai.t = 0; e.pos.y = 0;
    }
    e.anim.set('kneel', 0.25); sampleClip(CLIPS.sn_kneel, ai.t, tg);
  } else if (pl.dead) {
    if (!ai.playerDead) { ai.playerDead = true; ai.move?.cancel(); ai.move = null; clearVfx(); ai.lift = 0; }
    e.anim.set('idle', 0.3); sampleClip(CLIPS.sn_idle, 0, tg);
  } else {
    if (ai.pending && !cinemaActive()) startTransform(e);
    if (ai.move && ai.skill === 0) { // บินยิง: เคลื่อนรอบผู้เล่น และตัดสินใจยกเลิกตามจังหวะ
      const side = Math.sin(ai.t * 0.45) >= 0 ? 1 : -1, pull = clamp((dist - 15) / 6, -1, 1), d = dist || 1;
      const vx = (dz / d) * side + (dx / d) * pull, vz = (-dx / d) * side + (dz / d) * pull, k = 5.5 * dt;
      G.world.move(e.pos, vx * k, vz * k, e.def.radius, 2.5, 0.5);
      if (ai.u > ai.qStop || (ai.u > 3 && (dist < 6 || playerUntouchable()))) { ai.move.stop?.(); ai.qStop = Infinity; }
    }
    if (ai.move) {
      const step = dt * ai.speed; ai.u += step; const m = ai.move as Move & { sample?: (u: number) => number };
      m.update(ai.u, step);
      const clip = CLIPS[m.clip]; e.anim.set(m.clip, 0.15); sampleClip(clip, m.sample ? m.sample(ai.u) : ai.u, tg);
      if (ai.u >= m.dur) { ai.move = null; ai.skill = -1; ai.rest = ai.eternal ? 0.5 : 1.3; e.state = 'chase'; }
    } else {
      ai.lift += (0 - ai.lift) * Math.min(1, dt * 5);
      const want = yawOf(dx, dz); e.yaw += clamp(angDiff(e.yaw, want), -5 * dt, 5 * dt);
      const open = ai.eternal && ai.exposeT > 0; // ช่องโจมตี: ทรุดตัวอยู่กับที่
      if (!open && dist > 7) { speed = e.def.speed * (dist > 18 ? 2 : 1) * (ai.stage ? 1.2 : 1); G.world.move(e.pos, (dx / dist) * speed * dt, (dz / dist) * speed * dt, e.def.radius, 2.5, 0.5); }
      ai.rest -= dt; if (ai.rest <= 0 && !ai.pending) { ai.rest = 0.4; choose(e, dist); }
      if (speed > 0.1) { e.anim.set('run', 0.2); locoPose(tg, { t: G.time, phase: (e.wdir += (speed / FORM) * dt * 1.7), speed: Math.min(6, speed), lx: 0, lz: Math.min(6, speed), armed: false, sprint: false, turn: 0 }); }
      else if (open) { e.anim.set('kneel', 0.18); sampleClip(CLIPS.sn_kneel, TIP.expose - ai.exposeT, tg); }
      else { e.anim.set('idle', 0.25); sampleClip(CLIPS.sn_idle, 0, tg); }
    }
  }
  e.anim.update(dt); applyPose(e.rig, e.anim.cur);
  e.rig.root.position.set(e.pos.x, e.pos.y + ai.lift + (e.rig.kind === 'void' && !e.dead && !(ai.exposeT > 0) ? 0.15 + Math.sin(ai.t * 2) * 0.1 : 0), e.pos.z);
  e.rig.root.rotation.y = e.yaw;
  e.rig.extra?.(dt, Math.sin(e.yaw) * speed, Math.cos(e.yaw) * speed, 0, ai.t);
  const hero = e.rig as HeroRig; hero.lod?.(G.camera.position.distanceTo(e.pos) > 45);
  const gold = !e.dead && (ai.invuln || guarded(ai));
  flashRig(e.rig, gold ? 0.12 + Math.sin(ai.t * 12) * 0.08 : e.flash * 0.45, gold ? (ai.eternal ? 0x8030ff : 0xffc040) : 0xffffff);
  // ฟองโล่: ผูกกับโมเดลบอส จึงถูกลบไปพร้อมกันตอนออกจากด่าน
  if (ai.shieldT > 0 && !e.dead) {
    ai.bubble ||= makeBubble(1.2); if (ai.bubble.parent !== e.rig.root) e.rig.root.add(ai.bubble);
    ai.bubble.position.y = 1; ai.bubble.userData.tick(ai.t);
  } else if (ai.bubble) { freeBubble(ai.bubble); ai.bubble = null; }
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
