import { sentryOn, castSentry, sentryPress, updatePlayerPower } from './pai/playerPower';
import { sn, playerUntouchable } from './pai/status';
import * as THREE from 'three';
import { G, V3, clamp, damp, dampAng, angDiff, yawOf, rnd } from './core';
import { buildHumanoid, Animator, locoPose, airPose, sampleClip, CLIPS, applyPose, updateSecondary, flashRig, setSwordHand, JI, P, STANCE, Rig, setAppearance } from './rig';
import { CFG, APPEARANCE, RARITIES } from './data';
import { KITS, SKILL_MP, SKILL_LV_IDS } from './kits';
import { damageEnemy, spawnProj, Enemy } from './enemy';
import { skillMul, countOf, consume } from './state';
import { sfx } from './audio';
import { Trail } from './fx';
import { PAtk, weaponDef, weaponType } from './weapons';
import { syncWeaponModel } from './weaponModels';
import { Cast, fireShot, resetWeaponFx, absorbDamage } from './weaponSkills';

const PA: Record<string, PAtk> = {
  a1: { clip: 'a1', dur: 0.6, h0: 0.2, h1: 0.34, mult: 1.0, lunge: 1.8, range: 2.9, arc: 150, kb: 1.5, stg: 10, sfx: 'swing', tr0: 0.14, tr1: 0.4, next: 'a2' },
  a2: { clip: 'a2', dur: 0.6, h0: 0.19, h1: 0.33, mult: 1.05, lunge: 1.8, range: 2.9, arc: 150, kb: 1.5, stg: 10, sfx: 'swing', tr0: 0.13, tr1: 0.4, next: 'a3' },
  a3: { clip: 'a3', dur: 0.65, h0: 0.27, h1: 0.42, mult: 1.25, lunge: 2.2, range: 3.1, arc: 150, kb: 3, stg: 16, sfx: 'swing2', tr0: 0.2, tr1: 0.5, next: 'a4' },
  a4: { clip: 'a4', dur: 0.95, h0: 0.35, h1: 0.62, mult: 1.9, lunge: 2.0, range: 3.4, arc: 360, kb: 7, stg: 34, sfx: 'swing2', heavy: true, tr0: 0.28, tr1: 0.7 },
  heavy: { clip: 'heavy', dur: 0.9, h0: 0.38, h1: 0.5, mult: 2.4, lunge: 1.8, range: 3.3, arc: 200, kb: 7, stg: 45, sfx: 'heavy', heavy: true, tr0: 0.3, tr1: 0.62, slam: true },
  dash: { clip: 'dashatk', dur: 0.65, h0: 0.2, h1: 0.4, mult: 1.7, lunge: 4.8, range: 3.3, arc: 110, kb: 5, stg: 25, sfx: 'swing2', tr0: 0.16, tr1: 0.46 },
  jump: { clip: 'jumpatk', dur: 0.6, h0: 0.2, h1: 0.45, mult: 1.5, lunge: 0.6, range: 3.2, arc: 260, kb: 4, stg: 20, sfx: 'swing2', tr0: 0.14, tr1: 0.5 },
  counter: { clip: 'counter', dur: 0.7, h0: 0.3, h1: 0.5, mult: 3.5, lunge: 3.8, range: 3.7, arc: 230, kb: 7, stg: 60, sfx: 'heavy', heavy: true, tr0: 0.24, tr1: 0.6 },
};
const UPPER = ['spine', 'chest', 'neck', 'head', 'shL', 'shR', 'armL', 'armR', 'foreL', 'foreR', 'handL', 'handR'];
function mixUpper(dst: Float32Array, src: Float32Array) { for (const n of UPPER) { const i = JI[n]; dst[i] = src[i]; dst[i + 1] = src[i + 1]; dst[i + 2] = src[i + 2]; } }

const heroOpts = () => ({ model: G.save.settings.model, hair: G.save.hair, cape: G.save.cape, hairColors: APPEARANCE.hair.map((h) => h.color), capeColors: APPEARANCE.cape.map((h) => h.color) });
/** สลับโมเดลตัวละครทันที (ใช้โครงกระดูกและท่าเดิม) */
export function rebuildPlayerRig() {
  const pl = G.pl; G.scene.remove(pl.rig.root);
  pl.rig = buildHumanoid('player', heroOpts()); setSwordHand(pl.rig, pl.armed); G.scene.add(pl.rig.root); pl.weaponId = null; setWeaponLook();
  pl.rig.root.position.copy(pl.pos); pl.rig.root.rotation.y = pl.yaw;
}
export function createPlayer() {
  const rig = buildHumanoid('player', heroOpts());
  setSwordHand(rig, false);
  G.scene.add(rig.root);
  const trail = new Trail(G.scene, 0x7fe8ff); const trail2 = new Trail(G.scene, 0xffffff);
  const pl: any = {
    rig, anim: new Animator(), pos: new V3(0, 0, 0), vel: new V3(), vy: 0, yaw: Math.PI, hp: 100, maxHp: 100, mp: 100, maxMp: 100, st: 100, maxSt: 100, ult: 0,
    state: 'free', t: 0, u: 0, armed: false, grounded: true, airT: 0, jumpT: 0, landT: 0, coyote: 0, phase: 0, prevYaw: Math.PI, turn: 0, bank: 0, pvel: new V3(),
    atkKey: '', atk: null as PAtk | null, hitSet: new Set(), queued: false, queueT: 0, comboT: 0, comboKey: 'a1', swingN: 0, swingSound: false,
    invuln: 0, dodgeT: 0, dodgeDir: new V3(), dodgeKind: 'roll', dodgeStart: 0, blockT: 0, counterT: 0, perfBuff: 0, charge: 0, chargeOn: false, atkDown: 0,
    stDelay: 0, cds: {} as Record<string, number>, dmgBuff: 1, stealth: false, hopY: 0, rollA: 0, counterFn: null as null | ((e: Enemy) => void), skill: '', skillN: 0, cStance: 0, lock: null as Enemy | null,
    prevTip: new V3(), prevBase: new V3(), trail, trail2, hitReact: 0, lastSafe: new V3(), safeT: 0, potionCd: 0, ghosts: [] as any[], perfCd: 0, drawFlag: false, queuedDraw: false, ultT: 0, ultDash: -1, ultFrom: new V3(), ultTo: new V3(), ultDashT: 0, dead: false, deadT: 0, victory: 0, lobbyRegen: true, kbv: new V3(), sprintOn: false, lastHit: 0, ultFlag: 0,
  };
  G.pl = pl; return pl;
}

// ---- อุปกรณ์ที่ถืออยู่ ----
// เปิดพลังเซนทรี: เก็บอุปกรณ์ ใช้หมัดเปล่า (สไตล์สนับมือ แต่ไม่แสดงโมเดลอุปกรณ์)
export const curWeapon = () => (sentryOn() ? 'knuckle' : weaponType(G.save.eq.weapon));
function attackFor(key: string): PAtk {
  const d = weaponDef(curWeapon()); const own = d.attacks?.[key]; if (own) return own;
  if (d.ranged) return d.attacks!.a1;
  return d.reach === 1 ? PA[key] : { ...PA[key], range: PA[key].range * d.reach };
}
export function setWeaponLook() {
  const pl = G.pl; const w = G.save.eq.weapon;
  const id = sentryOn() ? 'sentry' : w ? w.id : '';
  if (pl.weaponId !== id) { // เปลี่ยน/ถอดอุปกรณ์: ยกเลิกท่าที่ค้างอยู่ (คูลดาวน์ไม่รีเซ็ต)
    pl.weaponId = id; resetWeaponFx(); pl.wcast = null; // ล้างเอฟเฟค/บัฟ/อัญเชิญของอุปกรณ์เก่าทั้งหมด
    if (pl.state === 'atk' || pl.state === 'charge' || (pl.state === 'skill' && pl.skill.startsWith('w_'))) { pl.state = 'free'; pl.skill = ''; pl.t = 0; }
    pl.queued = false; pl.comboT = 0; pl.comboKey = 'a1'; pl.heavyMul = 1; pl.wcast = null;
  }
  syncWeaponModel(pl.rig, curWeapon(), !!w && !sentryOn()); const r = w ? RARITIES[w.rarity] : RARITIES[0];
  const col = r.color === 'rainbow' ? '#ff9ad8' : r.color;
  pl.trail.setColor(w && w.rarity >= 2 ? col : '#7fe8ff');
  for (const m of pl.rig.weaponGlow) m.color.set(w && w.rarity >= 2 ? col : '#59d6ff').multiplyScalar(2.4);
}
export function refreshPlayerAppearance() { const pl = G.pl; setAppearance(pl.rig, APPEARANCE.hair[G.save.hair].color, APPEARANCE.cape[G.save.cape].color); }

const tmpA = new V3(), tmpB = new V3(), tmpC = new V3();
function camFwd() { return [-Math.sin(G.cam.yaw), -Math.cos(G.cam.yaw)]; }
function camRight() { return [Math.cos(G.cam.yaw), -Math.sin(G.cam.yaw)]; }
function localVel(vx: number, vz: number, yaw: number) { const c = Math.cos(yaw), s = Math.sin(yaw); return [vx * c - vz * s, vx * s + vz * c]; }

function inputDir() {
  const k = G.input.keys as Set<string>; let ix = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0), iy = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0);
  ix += G.input.mx; iy += G.input.my; const m = Math.hypot(ix, iy); if (m > 1) { ix /= m; iy /= m; }
  return { ix, iy, mag: Math.min(1, m) };
}
function wishDir(ix: number, iy: number) { const f = camFwd(), r = camRight(); return new V3(f[0] * iy + r[0] * ix, 0, f[1] * iy + r[1] * ix); }

export function canControl() { return (G.mode === 'lobby' || G.mode === 'dungeon') && !G.uiOpen && !G.cine && !G.paused && !G.fading; }

function nearestEnemy(maxD: number, dir?: V3, maxAng = 1.2): Enemy | null {
  let best: Enemy | null = null, bd = 1e9; const pl = G.pl;
  for (const e of G.enemies as Enemy[]) {
    if (e.dead || (e.dummy && G.mode === 'dungeon')) continue; const dx = e.pos.x - pl.pos.x, dz = e.pos.z - pl.pos.z; const d = Math.hypot(dx, dz); if (d > maxD) continue;
    if (dir && Math.abs(angDiff(Math.atan2(dir.x, dir.z), Math.atan2(dx, dz))) > maxAng) continue; if (d < bd) { bd = d; best = e; }
  }
  return best;
}
export function findLock() {
  const pl = G.pl; let best: Enemy | null = null, bs = 1e9;
  const f = camFwd();
  for (const e of G.enemies as Enemy[]) {
    if (e.dead) continue; const dx = e.pos.x - pl.pos.x, dz = e.pos.z - pl.pos.z; const d = Math.hypot(dx, dz); if (d > 20) continue;
    const a = Math.abs(angDiff(Math.atan2(f[0], f[1]), Math.atan2(dx, dz))); const s = d * 0.5 + a * 6; if (a < 1.7 && s < bs && G.world.rayClear(new V3(pl.pos.x, 1.2, pl.pos.z), new V3(e.pos.x, 1.2, e.pos.z))) { bs = s; best = e; }
  }
  return best;
}
export function toggleLock() { const pl = G.pl; if (pl.lock) { pl.lock = null; return; } pl.lock = findLock(); if (!pl.lock) G.ui.toast('ไม่พบเป้าหมาย'); sfx('ui'); }

function aimYaw(): number | null {
  const pl = G.pl;
  if (pl.lock && !pl.lock.dead) return yawOf(pl.lock.pos.x - pl.pos.x, pl.lock.pos.z - pl.pos.z);
  const { ix, iy } = inputDir(); const w = ix || iy ? wishDir(ix, iy) : new V3(Math.sin(pl.yaw), 0, Math.cos(pl.yaw));
  const e = nearestEnemy(5.5, w, 1.1); if (e) return yawOf(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z);
  if (pl.armed) { const f = camFwd(); return Math.atan2(f[0], f[1]); }
  return ix || iy ? Math.atan2(w.x, w.z) : null;
}

function spendSt(n: number) { G.pl.st = Math.max(0, G.pl.st - n); G.pl.stDelay = 0.7; }

export function startDraw() {
  const pl = G.pl; if (pl.state !== 'free' || pl.armed) return; pl.state = 'draw'; pl.t = 0; pl.u = 0; pl.drawFlag = false; sfx('draw');
}
export function startSheathe() {
  const pl = G.pl; if (pl.state !== 'free' || !pl.armed) return; pl.state = 'sheathe'; pl.t = 0; pl.u = 0; pl.drawFlag = false; pl.lock = null; pl.charge = 0; sfx('sheathe');
}
export function toggleWeapon() { const pl = G.pl; if (pl.armed) startSheathe(); else startDraw(); }

function startAtk(key: string) {
  const pl = G.pl; const a = attackFor(key); pl.shotDone = false; pl.state = 'atk'; pl.atkKey = key; pl.atk = a; pl.u = 0; pl.t = 0; pl.hitSet = new Set(); pl.queued = false; pl.swingSound = false; pl.slamDone = false;
  pl.swingN++; spendSt(a.st ?? (key === 'heavy' ? CFG.stCosts.heavy : CFG.stCosts.attack));
  const ay = aimYaw(); if (ay !== null) pl.yawTarget = ay; else pl.yawTarget = pl.yaw;
  pl.yaw = dampAng(pl.yaw, pl.yawTarget, 30, 0.05);
  if (key.startsWith('a')) {
    if (G.D.passives.wave5 && pl.swingN % 5 === 0) { setTimeout(() => { const p = spawnProj(new V3(pl.pos.x + Math.sin(pl.yaw) * 1.0, pl.pos.y + 1.0, pl.pos.z + Math.cos(pl.yaw) * 1.0), pl.yaw, 18, 1.0, null, 'wave', 'player'); void p; sfx('skill'); }, 180); }
    if (G.D.passives.spirit && pl.swingN % 3 === 0) { setTimeout(() => spiritSword(), 220); }
  }
}
function spiritSword() { const pl = G.pl; const e = nearestEnemy(14); if (!e) return; const yaw = yawOf(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z); spawnProj(new V3(pl.pos.x - Math.cos(pl.yaw) * 0.6, pl.pos.y + 2.2, pl.pos.z + Math.sin(pl.yaw) * 0.6), yaw, 26, 0.8, null, 'spirit', 'player'); sfx('swing'); }

function startDodge(ix: number, iy: number) {
  const pl = G.pl; if (pl.st < 10) return;
  spendSt(CFG.stCosts.dodge); pl.state = 'dodge'; pl.t = 0; pl.perfCd = 0; pl.queued = false;
  const f = camFwd(); const moving = Math.hypot(ix, iy) > 0.15;
  let dir = moving ? wishDir(ix, iy).normalize() : new V3(-Math.sin(pl.yaw), 0, -Math.cos(pl.yaw));
  pl.dodgeKind = 'roll';
  if (pl.armed && moving) { const fw = new V3(Math.sin(pl.yaw), 0, Math.cos(pl.yaw)); const side = Math.abs(dir.x * fw.z - dir.z * fw.x); const along = dir.dot(fw); if (side > 0.75 && Math.abs(along) < 0.55) pl.dodgeKind = 'side'; }
  pl.dodgeDir.copy(dir); void f;
  if (pl.dodgeKind === 'roll') pl.yaw = Math.atan2(dir.x, dir.z);
  pl.invuln = 0; sfx('dodge'); G.fx.dust(pl.pos, 6, 2);
}

export function attackPressed() {
  const pl = G.pl; if (!canControl() || pl.dead) return;
  pl.atkDown = 0;
  if (!pl.armed) { if (pl.state === 'free') { startDraw(); pl.queuedDraw = true; } return; }
  if (pl.state === 'draw') { pl.queuedDraw = true; return; }
  if (pl.state === 'atk') { pl.queued = true; pl.queueT = 0.4; return; }
  if (pl.state === 'dodge' && pl.t > 0.25) { pl.queued = true; pl.queueT = 0.3; return; }
  if (pl.state !== 'free' && pl.state !== 'block') return;
  if (pl.st < 3) return;
  const sprinting = pl.sprintOn && Math.hypot(pl.vel.x, pl.vel.z) > 5;
  if (pl.counterT > 0) { pl.counterT = 0; counterAttack(); return; }
  if (!pl.grounded) { startAtk('jump'); return; }
  if (sprinting) { startAtk('dash'); return; }
  if (weaponDef(curWeapon()).chargeShot) { pl.state = 'charge'; pl.t = 0; pl.charge = 0; sfx('windup'); return; }
  startAtk(pl.comboT > 0 ? pl.comboKey : 'a1');
}
export function attackReleased() {
  const pl = G.pl; if (pl.state === 'charge') {
    const lv = clamp(pl.charge, 0, 1); pl.chargeLv = lv; startAtk('heavy'); pl.heavyMul = 1 + lv * 1.6; pl.invuln = 0; pl.chargeOn = false;
    if (lv < 0.2) pl.heavyMul = 1;
  }
}
function counterAttack() {
  const pl = G.pl; const e = nearestEnemy(8); startAtk('counter'); sfx('skill'); if (e) pl.yaw = yawOf(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z); G.fx.ring(pl.pos, 3, 0.4, 0xffd34a);
}

export function startBlock() { const pl = G.pl; if (!canControl() || !pl.armed || pl.dead) return; if (pl.state === 'free' && pl.st > 5) { pl.state = 'block'; pl.t = 0; pl.blockT = 0; } }
export function endBlock() { const pl = G.pl; if (pl.state === 'block') { pl.state = 'free'; pl.t = 0; } }
export function dodgePressed() { const pl = G.pl; if (!canControl() || pl.dead) return; const { ix, iy } = inputDir(); if (pl.state === 'free' || pl.state === 'block' || (pl.state === 'atk' && pl.u > pl.atk.h1) || pl.state === 'draw' || pl.state === 'sheathe') startDodge(ix, iy); }
export function jumpPressed() { const pl = G.pl; if (!canControl() || pl.dead) return; const s = sn(); if (s.fly && G.input.touch) { s.alt = s.alt >= 5 ? 1.2 : s.alt + 1.9; return; } if ((pl.state === 'free' || pl.state === 'block') && (pl.grounded || pl.coyote > 0) && pl.st >= 6) { pl.vy = 8.6; pl.grounded = false; pl.coyote = 0; pl.jumpT = 0; spendSt(CFG.stCosts.jump); sfx('jump'); if (pl.state === 'block') pl.state = 'free'; } }

// ================== สกิลอุปกรณ์ (ปุ่ม G) ==================
// ================== สกิล Q E C V X G ตามอุปกรณ์ที่ถือ ==================
export function skillCooldown(type: keyof typeof KITS, slot: number) { return (KITS[type].skills[slot].cd * (1 - G.D.cdr)) / (slot === 5 ? G.D.ultGain : 1); }
export function useSkill(slot: number) {
  const pl = G.pl; if (!canControl() || pl.dead) return;
  if (sentryOn()) { if (sentryPress(slot)) return; if (pl.state === 'free' || pl.state === 'block' || pl.state === 'draw' || pl.state === 'sheathe' || (pl.state === 'atk' && pl.u > pl.atk.h1)) castSentry(slot); return; }
  if (!G.save.eq.weapon) { G.ui.toast('ไม่ได้ใส่อุปกรณ์ — ใช้สกิลไม่ได้', 'warn'); return; }
  if (pl.state !== 'free' && !(pl.state === 'atk' && pl.u > pl.atk.h1) && pl.state !== 'block') return;
  const type = curWeapon(); const key = type + '_' + slot; if (pl.cds[key] > 0) return;
  if (pl.mp < SKILL_MP[slot]) { G.ui.toast('MP ไม่พอ'); return; }
  if (!pl.armed) { startDraw(); return; }
  const ay = aimYaw(); const yaw = ay !== null ? ay : pl.yaw;
  const def = KITS[type].skills[slot]; const lv = SKILL_LV_IDS[slot];
  const cast = def.cast({ yaw, col: KITS[type].color, m: (def.pct / 100) * (lv ? skillMul(G.save, lv) : 1) });
  if (typeof cast === 'string') { G.ui.toast(cast, 'warn'); return; }
  pl.mp -= SKILL_MP[slot]; pl.yaw = yaw; pl.state = 'skill'; pl.skill = 'w_' + key; pl.wcast = cast; pl.t = 0; pl.u = 0; pl.skillFired = false; pl.hitSet = new Set(); pl.invuln = 0;
  pl.cds[key] = skillCooldown(type, slot);
}
function updateSkill(dt: number) {
  const pl = G.pl; pl.t += dt; const c = pl.wcast as Cast; if (!c) { endSkill(); return; }
  pl.u += dt;
  if (c.move) { const { ix, iy } = inputDir(); if (ix || iy) { const w = wishDir(ix, iy); G.world.move(pl.pos, w.x * c.move * dt, w.z * c.move * dt, 0.4, 1.8, 0.5); } }
  if (c.fire && !pl.skillFired && pl.u >= (c.at ?? 0)) { pl.skillFired = true; c.fire(); }
  c.update?.(dt, pl.u);
  if (pl.u >= c.dur) { pl.wcast = null; endSkill(); }
}
function endSkill() { const pl = G.pl; pl.state = 'free'; pl.skill = ''; pl.skillFired = false; pl.t = 0; pl.comboT = 0; }
function damageAround(c: THREE.Vector3, r: number, mult: number, o: any, once: boolean) {
  const pl = G.pl; let n = 0;
  for (const e of G.enemies as Enemy[]) {
    if (e.dead || (once && pl.hitSet.has(e)) || (e.dummy && G.mode === 'dungeon')) continue; if (pl.hitSet.has(e) && !once) continue;
    if (Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < r + e.def.radius && Math.abs(e.pos.y - c.y) < 3) { pl.hitSet.add(e); damageEnemy(e, mult, { ...o, dir: new V3(e.pos.x - c.x, 0, e.pos.z - c.z).normalize() }); n++; }
  }
  return n;
}
function spawnGhost(tint = 0x7a6aff) {
  const pl = G.pl; const g = pl.rig.root.clone(true); const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(1.4), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
  const rm: THREE.Object3D[] = []; g.traverse((o: any) => { if (o.isMesh) { if (o.userData.outline || o.userData.blob) rm.push(o); else o.material = mat; } }); rm.forEach((o) => o.parent?.remove(o));
  g.position.copy(pl.rig.root.position); G.scene.add(g); G.fx.timed.push({ obj: g, life: 0.5, age: 0, upd: (k: number) => { mat.opacity = 0.5 * (1 - k); }, end: () => mat.dispose() });
}
G.spawnGhost = spawnGhost;

// ================== รับดาเมจ ==================
export function hurtPlayer(e: Enemy | null, mult: number, o: { kb?: number; dir?: THREE.Vector3; unblock?: boolean; proj?: boolean } = {}) {
  const pl = G.pl; if (pl.dead || G.mode !== 'dungeon' || G.run?.done) return; // ชนะแล้ว ไม่รับดาเมจ
  if (playerUntouchable()) return; // โล่อมตะ / บินยิง / ร่าง Void / อัลติเมท
  const raw = (e ? e.atk : 10) * mult * rnd(0.95, 1.05);
  if (pl.stealth) return;
  if (pl.counterFn && e && !o.unblock) { const f = pl.counterFn; pl.counterFn = null; f(e); return; }
  if (pl.invuln > 0) {
    if (pl.state === 'dodge' && pl.perfCd <= 0 && pl.t < 0.45 && e && !o.proj) { // Perfect dodge
      pl.perfCd = 1.2; pl.perfBuff = 3; G.slowT = 0.8; G.slowScale = 0.28; pl.ult = Math.min(100, pl.ult + 10); G.ui.toast('หลบสมบูรณ์!', 'good'); sfx('parry'); G.fx.ring(pl.pos, 3, 0.5, 0x7fe8ff); G.fx.sparks(new V3(pl.pos.x, 1, pl.pos.z), 25, [0.5, 0.9, 1], 7, 0.14); G.ui.flash('#7fe8ff');
    }
    return;
  }
  // Block / Parry
  if (pl.state === 'block' && !o.unblock && e) {
    const toE = Math.atan2(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z);
    if (Math.abs(angDiff(pl.yaw, toE)) < 1.75) {
      if (pl.blockT < 0.24 && !o.proj) { // PARRY
        pl.counterT = 1.6; pl.ult = Math.min(100, pl.ult + 8 * G.D.ultGain); sfx('parry'); G.fx.sparks(new V3(pl.pos.x + Math.sin(pl.yaw) * 0.8, 1.3, pl.pos.z + Math.cos(pl.yaw) * 0.8), 36, [1, 0.95, 0.7], 9, 0.15);
        G.fx.ring(new V3(pl.pos.x, 0, pl.pos.z), 2.8, 0.35, 0xffe9a0, 1, 0.9); G.hitstop = 0.09; G.shake = 0.35; G.ui.toast('ป้องกันสมบูรณ์! โจมตีสวนกลับ!', 'good'); G.ui.flash('#ffe9a0');
        e.atkDef = null; if (e.state === 'atk' && !e.isBoss) { e.poise = 0; } else e.poise -= 80;
        if (e.token) G.endToken?.(e); e.state = 'stagger'; e.t = 0; e.ttl = e.isBoss ? 1.0 : 1.5; e.poise = e.maxPoise; flashRig(e.rig, 0);
        pl.anim.set('parry', 0.04); pl.parryAnim = 0.35; return;
      }
      const cost = 10 + raw * 0.35;
      if (pl.st < cost) { // Guard Break
        pl.st = 0; pl.state = 'stagger'; pl.t = 0; pl.stagT = 1.0; sfx('crit'); G.ui.toast('ป้องกันแตก!', 'bad'); G.shake = 0.5; G.fx.sparks(new V3(pl.pos.x, 1.3, pl.pos.z), 30, [1, 0.5, 0.3], 8, 0.15); return;
      }
      spendSt(cost); const dmg = raw * (100 / (100 + G.D.def)) * 0.3; applyDamage(absorbDamage(Math.max(1, Math.round(dmg)), e), true); sfx('block');
      G.fx.sparks(new V3(pl.pos.x + Math.sin(pl.yaw) * 0.8, 1.3, pl.pos.z + Math.cos(pl.yaw) * 0.8), 18, [1, 0.9, 0.7], 6, 0.12); G.shake = 0.18; G.hitstop = 0.04;
      pl.kbv.copy(o.dir || new V3()).multiplyScalar(((o.kb || 1) * 1.2)); return;
    }
  }
  const dmg = Math.max(1, Math.round(raw * (100 / (100 + G.D.def))));
  applyDamage(absorbDamage(dmg, e), false);
  if (pl.dead || sn().grab) return; // ถูกจับอยู่: ไม่เปลี่ยนท่า
  const kb = o.kb || 0;
  if (pl.state === 'skill' && pl.wcast?.armor) return; // super armor
  if (pl.state === 'atk' && pl.atkKey === 'heavy' && pl.u > pl.atk.h0 - 0.2) return;
  pl.invuln = 0.45; pl.lock = pl.lock;
  if (kb >= 4) { pl.state = 'knock'; pl.t = 0; pl.kbv.copy(o.dir || new V3()).multiplyScalar(kb * 1.7); pl.vy = 0; }
  else { pl.state = kb >= 2.5 ? 'stagger' : 'hit'; pl.t = 0; pl.stagT = kb >= 2.5 ? 0.6 : 0.32; pl.kbv.copy(o.dir || new V3()).multiplyScalar(kb * 1.4); }
  pl.queued = false; pl.charge = 0; pl.chargeOn = false; pl.trail.hist.length = 0;
}
/** ตายทันที ("ทิพ" ของบอส Void): เกราะ บล็อก และอมตะตอนกลิ้งกันไม่ได้ — กันได้เฉพาะโล่อมตะ V และสถานะที่โจมตีไม่ได้ */
export function killPlayer() {
  const pl = G.pl; if (pl.dead || G.mode !== 'dungeon' || G.run?.done || playerUntouchable()) return;
  if (G.debug?.god) return;
  G.fx.float(new V3(pl.pos.x, pl.pos.y + 2.2, pl.pos.z), 'ถูกลบ!', 'hurt');
  sfx('hurt'); G.ui.hurt(); G.shake = Math.max(G.shake, 0.6); flashRig(pl.rig, 0.9, 0x9030ff); sn().grab = null;
  die();
}
function die() {
  const pl = G.pl; pl.hp = 0; pl.dead = true; pl.state = 'dead'; pl.t = 0; pl.deadT = 0; pl.charge = 0; G.cine = null; sfx('die'); G.slowT = 1.2; G.slowScale = 0.3;
}
function applyDamage(d: number, blocked: boolean) {
  const pl = G.pl;
  if (G.debug?.god) return;
  if (pl.dr) d = Math.max(1, Math.round(d * (1 - pl.dr))); pl.hp -= d; pl.lastHit = 0;
  G.fx.float(new V3(pl.pos.x, pl.pos.y + 2.2, pl.pos.z), String(d), blocked ? 'guard' : 'hurt');
  if (!blocked) { sfx('hurt'); G.shake = Math.max(G.shake, 0.4); G.hitstop = Math.max(G.hitstop, 0.05); G.ui.hurt(); flashRig(pl.rig, 0.9, 0xff3030); pl.flash = 1; pl.ult = Math.min(100, pl.ult + 2); }
  if (pl.hp <= 0) die();
}

// ================== อัปเดตหลัก ==================
export function updatePlayer(dt: number, rdt: number) {
  const pl = G.pl, D = G.D, rig = pl.rig, world = G.world;
  void rdt;
  const ctrl = canControl();
  updatePlayerPower(dt);
  for (const k in pl.cds) if (pl.cds[k] > 0) pl.cds[k] = Math.max(0, pl.cds[k] - dt);
  pl.invuln = Math.max(0, pl.invuln - dt); pl.perfBuff = Math.max(0, pl.perfBuff - dt); pl.counterT = Math.max(0, pl.counterT - dt); pl.potionCd = Math.max(0, pl.potionCd - dt); pl.perfCd = Math.max(0, pl.perfCd - dt); pl.lastHit += dt; pl.parryAnim = Math.max(0, (pl.parryAnim || 0) - dt);
  pl.flash = Math.max(0, (pl.flash || 0) - dt * 4); if (!pl.flash && pl.invuln <= 0) flashRig(rig, 0); else if (pl.flash) flashRig(rig, pl.flash * 0.7, 0xff3030);
  if (pl.comboT > 0) { pl.comboT -= dt; if (pl.comboT <= 0) pl.comboKey = 'a1'; }
  if (pl.queueT > 0) { pl.queueT -= dt; if (pl.queueT <= 0) pl.queued = false; }
  // รีเจน
  const lobby = G.mode === 'lobby';
  if (lobby) { pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.12 * dt); pl.mp = Math.min(pl.maxMp, pl.mp + pl.maxMp * 0.2 * dt); pl.st = Math.min(pl.maxSt, pl.st + 80 * dt); }
  else { pl.mp = Math.min(pl.maxMp, pl.mp + (CFG.mpRegen + G.D.skillMul * 0.8) * dt); }
  pl.stDelay -= dt;
  const busy = pl.state === 'atk' || pl.state === 'dodge' || pl.state === 'block' || pl.state === 'skill' || pl.sprintOn;
  if (pl.stDelay <= 0 && !busy && pl.state !== 'charge') pl.st = Math.min(pl.maxSt, pl.st + CFG.stRegen * D.stRegen * dt * (pl.state === 'block' ? 0 : 1));
  if (pl.state === 'dead') {
    pl.deadT += dt; pl.t += dt; pl.anim.set('dead', 0.12); sampleClip(CLIPS.death, pl.t, pl.anim.tgt); finishAnim(dt);
    if (pl.deadT > 2.6 && !pl.deadHandled) { pl.deadHandled = true; G.onPlayerDead(); } return;
  }
  const grab = sn().grab;
  if (grab) { // ถูกบอสจับ: ลอยตามท่าของบอส ควบคุมไม่ได้
    pl.state = 'knock'; pl.t = 0.3; pl.vel.set(0, 0, 0); pl.kbv.set(0, 0, 0); pl.anim.set('knock', 0.08); sampleClip(CLIPS.knock, 0.3, pl.anim.tgt); finishAnim(dt); pl.rig.root.position.y += grab.y; return;
  }
  const { ix, iy, mag } = ctrl ? inputDir() : { ix: 0, iy: 0, mag: 0 };
  const ctrlMove = ctrl || !!G.autoWish;
  const aw: THREE.Vector3 | null = G.autoWish || null;
  const wish = aw ? aw.clone() : wishDir(ix, iy);
  const moving = aw ? true : mag > 0.1;
  // lock-on validity
  if (pl.lock && (pl.lock.dead || pl.lock.pos.distanceTo(pl.pos) > 28)) { pl.lock = null; if (G.mode === 'dungeon') { const n = findLock(); if (n && G.enemies.some((e: Enemy) => !e.dead)) pl.lock = n; } }
  pl.t += dt;
  let targetSpeed = 0; let faceYaw: number | null = null; let canMove = true; let moveMul = 1;
  const sprintWant = ctrl && (G.input.sprint || G.input.keys.has('ShiftLeft') || G.input.keys.has('ShiftRight')) && moving && pl.st > 3 && (pl.state === 'free');
  pl.sprintOn = sprintWant;

  switch (pl.state) {
    case 'free': {
      if (pl.landT > 0) { pl.landT -= dt; moveMul = 0.45; }
      if (ctrl && G.input.attackHeld && pl.armed && pl.atkDown > -1) { pl.atkDown += dt; if (pl.atkDown > 0.28 && !weaponDef(curWeapon()).ranged && pl.grounded && pl.st > 8 && pl.comboT <= 0.0001 + 0.5) { pl.state = 'charge'; pl.t = 0; pl.charge = 0; sfx('windup'); } }
      else pl.atkDown = 0;
      if (ctrl && G.input.attackHeld && pl.armed && pl.state === 'free' && pl.st >= 3 && weaponDef(curWeapon()).ranged && !weaponDef(curWeapon()).chargeShot) startAtk('a1');
      if (ctrl && G.input.blockHeld && pl.armed && pl.st > 5 && pl.grounded) { pl.state = 'block'; pl.t = 0; pl.blockT = 0; }
      break;
    }
    case 'charge': {
      pl.charge = Math.min(1, pl.charge + dt / 1.1); moveMul = 0.3; faceYaw = aimYaw();
      if (pl.charge > 0.98 && Math.random() < 0.5) G.fx.add.emit(pl.pos.x + rnd(-0.5, 0.5), pl.pos.y + rnd(0.2, 2), pl.pos.z + rnd(-0.5, 0.5), 0, 1.4, 0, 0.5, 0.18, 1, 0.8, 0.3, 1, 0, 0);
      else if (Math.random() < pl.charge * 0.6) { const a = rnd(0, 6.28); G.fx.add.emit(pl.pos.x + Math.cos(a) * 1.2, pl.pos.y + 1, pl.pos.z + Math.sin(a) * 1.2, -Math.cos(a) * 2, 0.5, -Math.sin(a) * 2, 0.4, 0.12, 0.5, 0.9, 1, 1, 0, 0); }
      pl.st = Math.max(0, pl.st - 4 * dt); pl.stDelay = 0.5;
      if (!G.input.attackHeld || !ctrl) attackReleased();
      break;
    }
    case 'block': {
      pl.blockT += dt; moveMul = 0.45; faceYaw = aimYaw();
      pl.st = Math.max(0, pl.st - 0.0 * dt); pl.stDelay = 0.6;
      if (!G.input.blockHeld || !ctrl) { pl.state = 'free'; pl.t = 0; }
      break;
    }
    case 'draw': case 'sheathe': {
      moveMul = 0.55; pl.u += dt; const dur = pl.state === 'draw' ? CLIPS.draw.dur : CLIPS.sheathe.dur;
      if (!pl.drawFlag && pl.u > (pl.state === 'draw' ? 0.27 : 0.34)) { pl.drawFlag = true; setSwordHand(rig, pl.state === 'draw'); G.fx.sparks(new V3(pl.pos.x, 1.2, pl.pos.z), 8, [0.7, 0.9, 1], 4, 0.1); }
      if (pl.u >= dur) { const wasDraw = pl.state === 'draw'; pl.armed = wasDraw; pl.state = 'free'; pl.t = 0; if (wasDraw && pl.queuedDraw) { pl.queuedDraw = false; pl.queued = false; startAtk('a1'); } pl.queuedDraw = false; }
      break;
    }
    case 'atk': {
      const a = pl.atk as PAtk; pl.u += dt * D.aspd * (a.speed || 1); canMove = false;
      if (a.shot && !pl.shotDone && pl.u >= a.h0) { pl.shotDone = true; fireShot(a, a.mult * (pl.heavyMul || 1), pl.yaw, curWeapon()); }
      if (pl.u < a.h0) { const ay = aimYaw(); if (ay !== null && pl.atkKey !== 'jump') pl.yawTarget = ay; pl.yaw = dampAng(pl.yaw, pl.yawTarget, 18, dt); }
      if (!pl.swingSound && pl.u >= a.h0 - 0.07) { pl.swingSound = true; sfx(a.sfx); }
      if (pl.u >= a.h0 - 0.1 && pl.u <= a.h1 + 0.02) { const sp = (a.lunge / (a.h1 - a.h0 + 0.1)) * D.aspd; world.move(pl.pos, Math.sin(pl.yaw) * sp * dt, Math.cos(pl.yaw) * sp * dt, 0.4, 1.8, 0.5); }
      if (a.slam && pl.u >= a.h0 + 0.04 && !pl.slamDone) { pl.slamDone = true; const sp2 = new V3(pl.pos.x + Math.sin(pl.yaw) * 2.4, pl.pos.y, pl.pos.z + Math.cos(pl.yaw) * 2.4); G.fx.ring(sp2, 3.4 + (pl.heavyMul || 1) * 0.5, 0.45, 0xffd080); G.fx.dust(sp2, 18, 3); G.fx.sparks(new V3(sp2.x, 0.3, sp2.z), 22, [1, 0.8, 0.4], 8, 0.14); G.shake = Math.max(G.shake, 0.5); sfx('slam'); damageAround(sp2, 3.2, a.mult * (pl.heavyMul || 1) * 0.8, { kb: a.kb, stg: a.stg, heavy: true }, true); }
      if (pl.queued && pl.u >= a.h1 + 0.02 && a.next) { const nx = a.next; pl.queued = false; pl.comboKey = nx; startAtk(nx); pl.comboKey = attackFor(nx).next || 'a1'; break; }
      if (pl.queued && pl.u >= a.h1 + 0.02 && !a.next && (pl.atkKey === 'a4')) { pl.queued = false; }
      if (pl.u >= a.dur) { pl.state = 'free'; pl.t = 0; pl.comboT = a.next ? 0.55 : 0; pl.comboKey = a.next || 'a1'; pl.heavyMul = 1; if (pl.atkKey === 'jump' && !pl.grounded) { /* ลงพื้นต่อ */ } }
      if (G.input.blockHeld && pl.u > a.h1 && pl.armed) { pl.state = 'block'; pl.t = 0; pl.blockT = 0; }
      break;
    }
    case 'dodge': {
      const kind = pl.dodgeKind; const dur = kind === 'roll' ? CLIPS.roll.dur : CLIPS.sidestep.dur; canMove = false;
      const inv = (kind === 'roll' ? 0.38 : 0.28) * D.dodgeBonus;
      pl.invuln = (pl.t > 0.03 && pl.t < inv) ? 0.05 : Math.max(pl.invuln, 0);
      const sp = (kind === 'roll' ? 9.2 : 8.2) * Math.pow(Math.max(0, 1 - pl.t / dur), 0.8) * (0.9 + D.move * 0.1);
      world.move(pl.pos, pl.dodgeDir.x * sp * dt, pl.dodgeDir.z * sp * dt, 0.4, 1.8, 0.5);
      if (kind === 'side') { const ay = aimYaw(); if (ay !== null) pl.yaw = dampAng(pl.yaw, ay, 12, dt); }
      if (Math.random() < 0.5) G.fx.dust(pl.pos, 1, 1);
      if (pl.queued && pl.t > dur * 0.6 && pl.armed) { pl.queued = false; startAtk('dash'); break; }
      if (pl.t >= dur) { pl.state = 'free'; pl.t = 0; pl.invuln = 0; }
      break;
    }
    case 'hit': case 'stagger': {
      canMove = false; world.move(pl.pos, pl.kbv.x * dt, pl.kbv.z * dt, 0.4, 1.8, 0.5); pl.kbv.multiplyScalar(Math.pow(0.01, dt));
      if (pl.t >= (pl.stagT || 0.32)) { pl.state = 'free'; pl.t = 0; }
      break;
    }
    case 'knock': {
      canMove = false; world.move(pl.pos, pl.kbv.x * dt, pl.kbv.z * dt, 0.4, 1.8, 0.5); pl.kbv.multiplyScalar(Math.pow(0.02, dt));
      if (pl.t >= 0.9 + 0.7) { pl.state = 'free'; pl.t = 0; pl.invuln = 0.5; }
      break;
    }
    case 'skill': { canMove = false; updateSkill(dt); break; }
  }
  if (pl.victory > 0) { pl.victory -= dt; }

  // ---- การเคลื่อนที่ ----
  const armed = pl.armed;
  if (canMove && ctrlMove) {
    let base = armed ? 3.7 : 4.6; if (sprintWant) base = armed ? 6.4 : 7.6;
    targetSpeed = moving ? base * D.move * moveMul * (aw ? 0.75 : Math.min(1, 0.35 + mag * 0.9)) : 0; if (pl.state === 'free' && pl.landT > 0) targetSpeed *= 0.5;
    if (sprintWant) { pl.st -= CFG.stCosts.sprintPerSec * dt; pl.stDelay = 0.8; if (pl.st <= 0) { pl.st = 0; } }
    const tv = wish.clone().multiplyScalar(targetSpeed); const acc = pl.grounded ? (moving ? 22 : 16) : 5;
    pl.vel.x = damp(pl.vel.x, tv.x, acc, dt); pl.vel.z = damp(pl.vel.z, tv.z, acc, dt);
  } else if (!canMove || !ctrlMove) { pl.vel.x = damp(pl.vel.x, 0, 14, dt); pl.vel.z = damp(pl.vel.z, 0, 14, dt); }
  if (pl.state === 'atk' || pl.state === 'dodge' || pl.state === 'skill' || pl.state === 'hit' || pl.state === 'stagger' || pl.state === 'knock') { pl.vel.x = damp(pl.vel.x, 0, 20, dt); pl.vel.z = damp(pl.vel.z, 0, 20, dt); }
  // ทิศหันหน้า
  const spd = Math.hypot(pl.vel.x, pl.vel.z);
  if ((pl.state === 'free' || pl.state === 'draw' || pl.state === 'sheathe' || pl.state === 'block' || pl.state === 'charge') && ctrlMove) {
    if (aw) faceYaw = Math.atan2(aw.x, aw.z);
    if (faceYaw === null) { if (armed && !sprintWant && (pl.state !== 'free' || true)) faceYaw = aimYaw() ?? pl.yaw; else if (spd > 0.5) faceYaw = Math.atan2(pl.vel.x, pl.vel.z); }
    if (armed && !sprintWant && pl.state === 'free') { const f = camFwd(); faceYaw = pl.lock ? yawOf(pl.lock.pos.x - pl.pos.x, pl.lock.pos.z - pl.pos.z) : Math.atan2(f[0], f[1]); if (!moving && !pl.lock && Math.abs(angDiff(pl.yaw, faceYaw)) < 0.6) faceYaw = pl.yaw; }
    if (faceYaw !== null) pl.yaw = dampAng(pl.yaw, faceYaw, armed ? 13 : 11, dt);
  }
  if (!ctrl && G.mode === 'lobby' && G.cine?.kind === 'portal') { /* หันหน้าไปทางประตู */ }
  if (spd > 0.01 && pl.state !== 'dodge' && pl.state !== 'knock') { const mdx = pl.vel.x * dt, mdz = pl.vel.z * dt; world.move(pl.pos, mdx, mdz, 0.4, 1.8, 0.5); }
  // แรงโน้มถ่วง / พื้น
  const gnd = world.groundAt(pl.pos.x, pl.pos.z, pl.pos.y, 0.5);
  if (pl.grounded) {
    pl.coyote = 0.1;
    if (gnd < pl.pos.y - 0.35) { pl.grounded = false; pl.airT = 0; pl.vy = 0; }
    else pl.pos.y = Math.abs(gnd - pl.pos.y) < 0.6 ? damp(pl.pos.y, gnd, 38, dt) : gnd;
    if (Math.abs(gnd - pl.pos.y) < 0.02) pl.pos.y = gnd;
  } else {
    pl.coyote -= dt; pl.airT += dt; pl.jumpT += dt; pl.vy -= 26 * dt;
    const ceil = world.ceilAt(pl.pos.x, pl.pos.z, pl.pos.y, 1.8); if (pl.vy > 0 && pl.pos.y + 1.8 + pl.vy * dt > ceil) pl.vy = -0.5;
    pl.pos.y += pl.vy * dt;
    if (pl.pos.y <= gnd && pl.vy <= 0) {
      pl.pos.y = gnd; pl.grounded = true;
      if (pl.airT > 0.25) { pl.landT = pl.vy < -11 ? 0.4 : 0.26; sfx('land'); G.fx.dust(pl.pos, 6, 2); if (pl.vy < -13) G.shake = Math.max(G.shake, 0.2); }
      if (pl.state === 'atk' && pl.atkKey === 'jump') { G.fx.ring(pl.pos, 3, 0.35, 0xffd080); damageAround(pl.pos, 3, 1.2, { kb: 5, stg: 20, heavy: true }, true); sfx('slam'); G.shake = 0.4; }
      pl.vy = 0; pl.airT = 0;
    }
  }
  if (pl.state === 'atk' && pl.atkKey === 'jump' && !pl.grounded) pl.vy = Math.min(pl.vy, -3);
  pl.safeT -= dt; if (pl.grounded && pl.safeT <= 0 && pl.state === 'free' && !world.blockedAt(pl.pos.x, pl.pos.z, pl.pos.y, 1.0, 1.8, 0.5)) { pl.lastSafe.copy(pl.pos); pl.safeT = 0.5; }
  if (pl.pos.y < -12 || !Number.isFinite(pl.pos.x)) { pl.pos.copy(pl.lastSafe); pl.vy = 0; if (G.mode === 'dungeon') G.hurtPlayer?.(null, 0.2, {}); }

  // ---- Animation ----
  const tg = pl.anim.tgt; const an = pl.anim; let fade = 0.2;
  const lv = localVel(pl.vel.x, pl.vel.z, pl.yaw);
  const turnRaw = angDiff(pl.prevYaw, pl.yaw) / Math.max(dt, 1e-4); pl.prevYaw = pl.yaw; pl.turn = damp(pl.turn, clamp(turnRaw, -8, 8), 12, dt);
  const sp2 = Math.hypot(pl.vel.x, pl.vel.z);
  const strideCycle = 1.9 + 0.35 * sp2; pl.phase += (sp2 / strideCycle) * Math.PI * 2 * dt * (armed ? 0.92 : 1) * (pl.grounded ? 1 : 0);
  if (pl.grounded && sp2 > 1) { const ph = Math.floor(pl.phase / Math.PI); if (ph !== pl.lastStep) { pl.lastStep = ph; if (sp2 > 2) sfx('step'); if (sp2 > 5.5) G.fx.dust(pl.pos, 1, 0.6); } }
  const loco = () => locoPose(tg, { t: G.time, phase: pl.phase, speed: sp2, lx: lv[0], lz: lv[1], armed, sprint: pl.sprintOn, turn: pl.turn, stance: G.save.eq.weapon ? weaponDef(curWeapon()).stance : undefined });
  const airOrLoco = () => {
    if (!pl.grounded) { an.set(pl.vy > 1 ? (pl.jumpT < 0.16 ? 'jump' : 'air') : 'fall', 0.12); if (pl.vy > 1) airPose(tg, pl.jumpT < 0.16 ? 'jump' : 'air', pl.jumpT, armed); else airPose(tg, 'fall', pl.airT, armed); }
    else if (pl.landT > 0) { an.set('land', 0.06); airPose(tg, 'land', 0.26 - pl.landT, armed); }
    else { an.set('loco', 0.2); loco(); }
  };
  switch (pl.state) {
    case 'free': airOrLoco(); if (pl.victory > 0) { an.set('victory', 0.2); sampleClip(CLIPS.victory, 0.9 - pl.victory + 0.4, tg); } break;
    case 'charge': an.set('charge', 0.1); sampleClip(weaponDef(curWeapon()).chargeShot ? CLIPS.bowdraw : CLIPS.charge, pl.t, tg); if (pl.charge > 0.2) { const k = pl.charge; tg[0] -= 0.04 * k; } break;
    case 'atk': { an.set('atk' + pl.atkKey, pl.u < 0.05 ? 0.07 : 0.07); sampleClip(CLIPS[pl.atk.clip], pl.u, tg); break; }
    case 'dodge': an.set('dodge' + pl.dodgeKind, 0.06); sampleClip(pl.dodgeKind === 'roll' ? CLIPS.roll : CLIPS.sidestep, pl.t, tg); if (pl.dodgeKind === 'roll') tg[3] += 0; break;
    case 'block': { an.set('block', 0.1); const tmp = new Float32Array(tg.length); loco(); sampleClip(pl.parryAnim > 0 ? CLIPS.parry : CLIPS.block, pl.parryAnim > 0 ? 0.35 - pl.parryAnim : Math.min(pl.t, 0.3), tmp); mixUpper(tg, tmp); tg[0] = tmp[0] * 0.6 + tg[0] * 0.4; break; }
    case 'draw': case 'sheathe': { an.set(pl.state, 0.12); const tmp = new Float32Array(tg.length); locoPose(tg, { t: G.time, phase: pl.phase, speed: sp2, lx: lv[0], lz: lv[1], armed: pl.state === 'sheathe', sprint: false, turn: pl.turn }); sampleClip(pl.state === 'draw' ? CLIPS.draw : CLIPS.sheathe, pl.u, tmp); mixUpper(tg, tmp); tg[0] = tmp[0] * (sp2 > 1 ? 0.3 : 1) + tg[0] * (sp2 > 1 ? 0.7 : 0); break; }
    case 'hit': an.set('hit', 0.04); sampleClip(CLIPS.hit, pl.t, tg); break;
    case 'stagger': an.set('stagger', 0.05); sampleClip(CLIPS.stagger, pl.t * (1 / (pl.stagT || 0.6)) , tg); break;
    case 'knock': an.set('knock', 0.05); sampleClip(CLIPS.knock, pl.t, tg); break;
    case 'skill': {
      fade = 0.08;
      if (pl.wcast) { const c = pl.wcast as Cast; an.set('sk' + pl.skill, 0.08); sampleClip(CLIPS[c.clip], c.sample ? c.sample(pl.u) : (pl.u * (c.speed || 1)) % (CLIPS[c.clip].dur + 0.001), tg); }
      break;
    }
  }
  void fade;
  an.update(dt);
  applyPose(rig, an.cur);
  syncWeaponModel(rig, curWeapon(), !!G.save.eq.weapon && !sentryOn());
  if (pl.state !== 'skill') { pl.hopY = 0; pl.rollA = 0; pl.counterFn = null; }
  rig.root.position.copy(pl.pos); rig.root.position.y += pl.hopY; rig.root.rotation.y = pl.yaw; rig.body.rotation.x += pl.rollA;
  // เอนตัวเข้าโค้งตอนวิ่งเลี้ยว (เฉพาะท่าเคลื่อนที่ปกติ ไม่กระทบจังหวะโจมตี)
  const lean = pl.state === 'free' && pl.grounded ? Math.max(-0.13, Math.min(0.13, -pl.turn * Math.hypot(pl.vel.x, pl.vel.z) * 0.006)) : 0;
  pl.bank = (pl.bank || 0) + (lean - (pl.bank || 0)) * (1 - Math.exp(-9 * dt)); rig.body.rotation.z += pl.bank;
  const ax = (pl.vel.x - pl.pvel.x) / Math.max(dt, 1e-3), az = (pl.vel.z - pl.pvel.z) / Math.max(dt, 1e-3); pl.pvel.copy(pl.vel);
  const al = localVel(ax, az, pl.yaw);
  updateSecondary(rig, dt, lv[0], lv[1], al[0], al[1], pl.turn, G.time);
  rig.root.updateMatrixWorld(true);
  // ---- รอยดาบ + Hit detection ----
  const tip = tmpA, base = tmpB; rig.tip.getWorldPosition(tip); rig.base.getWorldPosition(base);
  const a: PAtk | null = pl.state === 'atk' ? pl.atk : null;
  const trailOn = (pl.state === 'skill' && !weaponDef(curWeapon()).ranged) || (a && pl.u >= a.tr0 && pl.u <= a.tr1);
  const tint = pl.state === 'skill' ? KITS[curWeapon()].color : '';
  if (pl.trailTint !== tint) { pl.trailTint = tint; if (tint) pl.trail.setColor(tint); else { const w = G.save.eq.weapon; const c = w && w.rarity >= 2 ? RARITIES[w.rarity].color : '#7fe8ff'; pl.trail.setColor(c === 'rainbow' ? '#ff9ad8' : c); } }
  if (trailOn && armed) { pl.trail.push(tip, base); }
  pl.trail.update(dt);
  if (a && !a.shot && pl.u >= a.h0 && pl.u <= a.h1 + 0.015) sweepHit(a, tip, base);
  pl.prevTip.copy(tip); pl.prevBase.copy(base);
  if (pl.state === 'charge' && pl.charge > 0.1) { G.fx.add.emit(tip.x, tip.y, tip.z, rnd(-0.3, 0.3), rnd(0, 0.6), rnd(-0.3, 0.3), 0.3, 0.12 + pl.charge * 0.1, 0.4, 0.8, 1, 1, 0, 0); }
}
function finishAnim(dt: number) { const pl = G.pl; pl.anim.update(dt); applyPose(pl.rig, pl.anim.cur); pl.rig.root.position.copy(pl.pos); pl.rig.root.rotation.y = pl.yaw; updateSecondary(pl.rig, dt, 0, 0, 0, 0, 0, G.time); }

function sweepHit(a: PAtk, tip: THREE.Vector3, base: THREE.Vector3) {
  const pl = G.pl; const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 4; i++) { pts.push(tmpC.clone().lerpVectors(base, tip, i / 4)); pts.push(tmpC.clone().lerpVectors(pl.prevBase, pl.prevTip, i / 4)); }
  pts.push(new V3(pl.pos.x, pl.pos.y + 1.1, pl.pos.z));
  const mult = a.mult * (pl.atkKey === 'heavy' ? (pl.heavyMul || 1) : 1);
  for (const e of G.enemies as Enemy[]) {
    if (e.dead || pl.hitSet.has(e)) continue; if (e.dummy && G.mode === 'dungeon') continue;
    const dx = e.pos.x - pl.pos.x, dz = e.pos.z - pl.pos.z; const d = Math.hypot(dx, dz);
    let hit = false;
    const R = e.def.radius + 0.32;
    for (let i = 0; i < pts.length - 1; i++) { const p = pts[i]; if ((p.x - e.pos.x) ** 2 + (p.z - e.pos.z) ** 2 < R * R && p.y > e.pos.y - 0.4 && p.y < e.pos.y + e.height + 0.3) { hit = true; break; } }
    if (!hit && pl.u >= a.h0 + 0.025 && d <= a.range + e.def.radius * 0.6) { const ang = Math.abs(angDiff(pl.yaw, Math.atan2(dx, dz))); if (a.arc >= 359 || ang <= (a.arc * Math.PI) / 360) hit = true; }
    if (!hit) continue;
    if (!G.world.rayClear(new V3(pl.pos.x, pl.pos.y + 1.2, pl.pos.z), new V3(e.pos.x, pl.pos.y + 1.2, e.pos.z))) continue;
    pl.hitSet.add(e);
    const at = new V3(e.pos.x - dx / (d || 1) * e.def.radius * 0.6, e.pos.y + Math.min(e.height * 0.65, 1.3), e.pos.z - dz / (d || 1) * e.def.radius * 0.6);
    damageEnemy(e, mult, { kb: a.kb, stg: a.stg, heavy: a.heavy, dir: new V3(dx, 0, dz).normalize(), at });
    G.fx.crescent(new V3(pl.pos.x, pl.pos.y + 1.0, pl.pos.z), pl.yaw + Math.PI / 2, 0xffffff, 2.2, 0.16);
  }
}
export { PA }; void P; void STANCE; void countOf; void consume; void Trail; void (null as unknown as Rig);
