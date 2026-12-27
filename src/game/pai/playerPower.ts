// พลังเซนทรีฝั่งผู้เล่น: เล็งตามกล้อง + ช่วยล็อกเป้า ไม่มีพื้นเตือน
import * as THREE from 'three';
import { G, V3, yawOf, clamp, damp } from '../core';
import { damageEnemy, eraseEnemy } from '../enemy';
import type { Enemy } from '../enemy';
import { targets } from '../weaponSkills';
import { sentryMove, initClips, PLAYER_CD, MOVE_NAMES, MOVE_ICONS, SHIELD_SEC, VOID_SEC, Caster, Move, Grip } from './moves';
import { clearVfx } from './vfx';
import { wearForm, endForm, formRig, formLift, setFormLift } from './solar/form';
import { playCinema, abortCinema, resetView, cinemaActive } from './solar/cinema';
import { preloadMusic } from './solar/music';
import { sn, freshSn } from './status';
import { tipErase, clearCraters, makeBubble, freeBubble } from './tip';
import { bossIsInvulnerable, interruptBoss } from './boss';
import { snLv, snMul, snCdMul, snShieldSec, snVoidSec, snTipCd, snEffect } from './powerSkills';

export const sentryOn = () => G.save.power === 'sentry' && !!G.save.powers?.sentry;
export const powerCd = (i: number) => (PLAYER_CD[i] * snCdMul(i) * (1 - (G.D?.cdr || 0))) / (i === 4 || i === 5 ? G.D?.ultGain || 1 : 1);
let active: { slot: number; move: Move; cast: unknown } | null = null;
let bubble: THREE.Group | null = null;
let reticle: THREE.Mesh | null = null;
let status: HTMLDivElement | null = null;

/** เป้าใกล้กลางจอที่สุด (ช่วยเล็ง) */
function screenTarget(maxDist: number, maxOff: number): Enemy | null {
  const pl = G.pl, cam = G.camera as THREE.PerspectiveCamera;
  if (pl.lock && !pl.lock.dead) return pl.lock;
  let best: Enemy | null = null, bs = maxOff; const v = new V3();
  for (const e of targets()) {
    if (!e.rig.root.visible || e.pos.distanceTo(pl.pos) > maxDist) continue;
    v.set(e.pos.x, e.pos.y + e.height * 0.5, e.pos.z).project(cam); if (v.z > 1) continue;
    const s = Math.hypot(v.x * cam.aspect, v.y * 0.6); if (s < bs) { bs = s; best = e; }
  }
  return best;
}
const forward = (d: number) => { const dir = (G.camera as THREE.PerspectiveCamera).getWorldDirection(new V3()).setY(0).normalize(); return new V3(G.pl.pos.x + dir.x * d, 0, G.pl.pos.z + dir.z * d); };
/** เป้าล็อกไว้ตอนร่าย (หรือจุดข้างหน้าตามทิศกล้อง); live = ตามกล้องตลอด (ใช้ตอนบินยิง) */
function acquire(live: boolean): () => THREE.Vector3 {
  if (live) return () => { const e = screenTarget(45, 0.3); return e ? e.pos.clone().setY(0) : forward(14); };
  const best = screenTarget(45, 0.45), fallback = forward(10);
  return () => (best && !best.dead ? best.pos.clone().setY(0) : fallback.clone());
}

/** สกิลเซนทรีของผู้เล่นใช้กับบอสเซนทรี: ดาเมจลดลง 50% */
const bossCut = (e: any) => (e.ai ? 0.5 : 1);

/** จับศัตรูค้างกลางอากาศ (updateEnemy จะข้าม AI ของตัวที่ held) */
function gripEnemy(e: Enemy, power: number): Grip {
  const y0 = e.pos.y; const h = e as any;
  h.held = true; e.atkDef = null; e.vel.set(0, 0, 0); e.kbv.set(0, 0, 0); G.endToken?.(e);
  if (h.ai) interruptBoss(e); else if (!e.dead) { e.state = 'stagger'; e.t = 0; e.ttl = 1; }
  return {
    pos: e.pos, radius: e.def.radius,
    set: (x, y, z) => { if (!e.dummy) G.world.move(e.pos, x - e.pos.x, z - e.pos.z, e.def.radius, 2.5, 0.5); e.pos.y = y0 + y; },
    hurt: (mult) => { if (!e.dead) damageEnemy(e, mult * power * bossCut(e), { skill: true, heavy: true, stg: 60 }); },
    release: () => { h.held = false; e.pos.y = y0; if (!e.dead && !h.ai) { e.state = 'stagger'; e.t = 0; e.ttl = 0.9; } },
  };
}

/** เรียกจาก useSkill ก่อนเช็กสถานะตัวละคร: จัดการการกดซ้ำ/ร่าง Void; คืน true ถ้าจัดการแล้ว */
export function sentryPress(slot: number): boolean {
  const s = sn(), pl = G.pl;
  if (s.grab) return true;
  if (s.void > 0) { if (slot === 0) castTip(); else G.ui.toast('ร่าง Void ใช้ได้แค่สกิล "ทิพ" (ปุ่ม Q)', 'warn'); return true; }
  if (slot === 0 && active?.slot === 0 && pl.wcast === active.cast) {
    if (pl.u > 0.3) { active.move.stop?.(); G.ui.toast('ยกเลิก SOLAR BEAM'); }
    return true;
  }
  if (slot === 3 && s.shield > 0) { G.ui.toast(`โล่อมตะยังทำงานอยู่ (${Math.ceil(s.shield)} วิ)`); return true; }
  return false;
}

export function castSentry(slot: number) {
  initClips();
  const pl = G.pl, key = 'sn_' + slot;
  if (pl.cds[key] > 0) return;
  // X / G: เล่นคัตซีนก่อน (โลกหยุด)
  if (slot === 4 || slot === 5) playCinema(slot === 4 ? 'awaken' : 'void', { pos: pl.pos.clone(), yaw: pl.yaw, scale: 1, actor: pl.rig.root, onEnd: () => (slot === 4 ? release(4) : enterVoid()) });
  else release(slot);
}

function enterVoid() {
  const pl = G.pl, s = sn();
  active?.move.cancel(); finish();
  s.void = snVoidSec(VOID_SEC.player); s.tipCd = 0.3; pl.state = 'free'; pl.wcast = null; pl.skill = '';
  wearForm(true, s.void + 1);
  G.ui.bossCast?.(MOVE_NAMES[5], true);
  G.ui.toast('ร่าง Void — ไม่มีใครโจมตีได้ · เล็งเป้าแล้วกด Q "ทิพ"', 'good');
}
function exitVoid() {
  sn().void = 0; endForm(); G.pl.cds.sn_5 = powerCd(5);
  G.ui.toast('กลับสู่ร่างเดิม — สกิลปกติใช้ได้แล้ว');
}

/** สกิล "ทิพ": ลบเป้าหมายที่ชี้อยู่ */
function castTip() {
  const s = sn(), pl = G.pl;
  if (s.tipCd > 0 || pl.dead) return;
  const e = screenTarget(60, 0.55);
  if (!e) { G.ui.toast('ไม่มีเป้าหมาย — หันกล้องไปที่เป้า', 'warn'); return; }
  if (bossIsInvulnerable(e)) { G.ui.toast('เป้าหมายอมตะอยู่ รอให้เปิดช่องก่อน', 'warn'); s.tipCd = 0.5; return; }
  s.tipCd = snTipCd();
  initClips();
  if (pl.state === 'free' || pl.state === 'block') {
    pl.yaw = yawOf(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z);
    pl.wcast = { clip: 'sn_q', dur: 0.45, armor: true, sample: (u: number) => 0.8 + u * 0.6 };
    pl.state = 'skill'; pl.skill = 'sn_tip'; pl.t = 0; pl.u = 0; pl.skillFired = false;
  }
  const p = e.pos.clone(), r = clamp(e.def.radius * 3.2, 2.2, 5), h = e.height;
  G.fx.float(new V3(p.x, p.y + h + 0.8, p.z), 'ทิพ', 'tag');
  eraseEnemy(e);
  if (pl.lock === e) pl.lock = null;
  tipErase(p, h, r, 'player');
}

function release(slot: number) {
  const pl = G.pl, key = 'sn_' + slot, s = sn();
  const aim = acquire(slot === 0); const t = aim(); const yaw = yawOf(t.x - pl.pos.x, t.z - pl.pos.z);
  let lift = 0;
  const caster: Caster = {
    boss: false, dark: false, get rig() { return formRig() ?? pl.rig; }, pos: pl.pos, height: 1.86,
    get lift() { return lift; }, set lift(v: number) { lift = v; pl.hopY = v; },
    yaw: () => pl.yaw, setYaw: (y) => (pl.yaw = y), aim,
    move: (dx, dz) => G.world.move(pl.pos, dx, dz, 0.4, 1.8, 0.5),
    hit: (test, mult, kb, from, except) => {
      const out: unknown[] = [];
      for (const e of targets()) {
        if (except?.has(e) || Math.abs(e.pos.y - pl.pos.y) > 4 || !test(e.pos, e.def.radius)) continue;
        const dir = new V3(e.pos.x - from.x, 0, e.pos.z - from.z).normalize();
        damageEnemy(e, mult * snMul(slot) * bossCut(e), { skill: true, kb, stg: kb * 4, dir }); out.push(e);
      }
      return out;
    },
    shield: (base) => { const sec = snShieldSec(base); s.shield = sec; G.ui.toast(`โล่อมตะ ${sec} วินาที`, 'good'); },
    grab: (test) => {
      for (const e of targets()) if (e.rig.root.visible && !bossIsInvulnerable(e) && Math.abs(e.pos.y - pl.pos.y) < 3 && test(e.pos, e.def.radius)) return gripEnemy(e, snMul(slot));
      return null;
    },
    alt: () => s.alt,
  };
  wearForm(false, slot === 0 ? 16.5 : slot === 4 ? 3.2 : slot === 2 ? 3 : slot === 3 ? 1.4 : 2.4);
  active?.move.cancel(); finish();
  const move = sentryMove(slot, caster);
  const cast = {
    clip: move.clip, get dur() { return move.dur; }, armor: true, move: slot === 0 ? 9 : 0,
    sample: (u: number) => (move.sample ? move.sample(u) : u),
    update: (dt: number, u: number) => { if (slot === 1 || slot === 2) pl.invuln = Math.max(pl.invuln, 0.1); move.update(u, dt); if (u >= move.dur && active?.cast === cast) finish(); },
  };
  active = { slot, move, cast };
  if (slot === 0) { s.fly = true; s.alt = 2.2; G.ui.toast(G.input.touch ? 'บินยิง — กด Q อีกครั้งเพื่อยกเลิก · ปุ่มกระโดด = ปรับความสูง' : 'บินยิง — WASD บิน · Space ขึ้น · Shift ลง · กด Q เพื่อยกเลิก'); }
  if (slot === 4) s.nova = true;
  pl.yaw = yaw; pl.state = 'skill'; pl.skill = key; pl.wcast = cast; pl.t = 0; pl.u = 0; pl.skillFired = false; pl.hitSet = new Set();
  if (slot !== 0 && slot !== 3) pl.cds[key] = powerCd(slot); // Q เริ่มคูลดาวน์เมื่อหยุดยิง, V เมื่อโล่หมด
  G.ui.bossCast?.(MOVE_NAMES[slot], true);
}

/** ท่าจบ/ถูกยกเลิก: คืนสถานะบิน/อัลติ */
function finish() {
  const a = active; if (!a) return; active = null;
  const s = sn();
  if (a.slot === 0) { s.fly = false; G.pl.cds.sn_0 = powerCd(0); }
  if (a.slot === 4) s.nova = false;
}

/** ข้อมูลช่องสกิลบน HUD */
export function sentryHud(i: number) {
  const s = sn(), pl = G.pl;
  let name = MOVE_NAMES[i], icon = MOVE_ICONS[i], desc = DESC[i];
  let cd = pl.cds['sn_' + i] || 0, frac = cd > 0 ? cd / powerCd(i) : 0, left = 0;
  if (i === 0 && s.fly && active) { left = Math.max(0, active.move.dur - (pl.u || 0)); name = 'หยุดยิง'; }
  if (i === 3 && s.shield > 0) left = s.shield;
  if (s.void > 0) {
    if (i === 0) { name = 'ทิพ'; icon = '🕳️'; desc = 'ชี้ไปที่เป้าหมาย แล้วลบมันหายไป'; cd = s.tipCd; frac = cd / snTipCd(); left = 0; }
    else { name = '-'; icon = '🔒'; desc = 'ใช้ไม่ได้ในร่าง Void'; cd = 0; frac = 0; left = i === 5 ? s.void : 0; }
  }
  return { name, icon, desc: `${desc} (Lv.${snLv(i)})`, cd, frac: clamp(frac, 0, 1), left };
}
/** ข้อมูลสกิลพลังเซนทรีสำหรับหน้าอัปเกรด */
export function sentrySkillList() {
  return MOVE_NAMES.map((name, i) => ({ name, icon: MOVE_ICONS[i], desc: DESC[i], lv: snLv(i), effect: snEffect(i, PLAYER_CD[i], SHIELD_SEC.player, VOID_SEC.player) }));
}
const DESC = [
  `บินและยิงลำแสงต่อเนื่อง 15 วิ ไม่โดนโจมตี (กดซ้ำเพื่อยกเลิก)`,
  'บินขึ้นแล้วพุ่งกระแทกพื้น',
  'พุ่งจับเป้าหมายข้างหน้า ต่อยลอยฟ้าแล้วทุบลงพื้น',
  'โล่อมตะ ไม่รับดาเมจ 30 วิ',
  'อัลติเมท: ระเบิดพลังดวงอาทิตย์หนึ่งล้านดวง',
  'ร่าง Void 60 วิ ไม่มีใครโจมตีได้ เหลือสกิลเดียวคือ "ทิพ"',
];

function updateVisuals(dt: number) {
  const s = sn(), pl = G.pl;
  // ฟองโล่
  if (s.shield > 0) {
    if (!bubble) { bubble = makeBubble(1.35); G.scene.add(bubble); }
    bubble.position.set(pl.pos.x, pl.pos.y + pl.hopY + formLift() + 1.0, pl.pos.z); bubble.userData.tick(G.time);
    bubble.visible = !cinemaActive() && (s.shield > 5 || Math.sin(s.shield * 14) > -0.3); // กะพริบก่อนหมด
  } else if (bubble) { freeBubble(bubble); bubble = null; }
  // วงเล็งของ "ทิพ"
  const t = s.void > 0 ? screenTarget(60, 0.55) : null;
  if (t) {
    if (!reticle) { reticle = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xc070ff).multiplyScalar(2), transparent: true, depthTest: false, side: THREE.DoubleSide })); reticle.renderOrder = 20; G.scene.add(reticle); }
    reticle.position.set(t.pos.x, t.pos.y + t.height * 0.55, t.pos.z); reticle.quaternion.copy(G.camera.quaternion); reticle.rotateZ(G.time * 2);
    reticle.scale.setScalar(Math.max(0.6, t.height * 0.45)); reticle.visible = true;
  } else if (reticle) reticle.visible = false;
  // แถบเวลา
  const lines: string[] = [];
  if (s.fly && active) lines.push(`☀️ บินยิง ${Math.max(0, Math.ceil(active.move.dur - (pl.u || 0)))} วิ (กด Q ยกเลิก)`);
  if (s.shield > 0) lines.push(`🛡️ โล่อมตะ ${Math.ceil(s.shield)} วิ`);
  if (s.void > 0) lines.push(`🕳️ ร่าง Void ${Math.ceil(s.void)} วิ`);
  if (lines.length) {
    if (!status || !status.isConnected) { status = document.createElement('div'); status.id = 'snStatus'; status.style.cssText = 'position:absolute;left:50%;bottom:118px;transform:translateX(-50%);white-space:nowrap;font:700 13px system-ui;color:#ffe9a0;text-shadow:0 2px 4px #000;text-align:center;pointer-events:none;background:rgba(6,10,20,.6);border-radius:8px;padding:4px 12px'; document.getElementById('ui')?.appendChild(status); }
    const html = lines.join('<br>'); if (status.innerHTML !== html) status.innerHTML = html;
  } else if (status) { status.remove(); status = null; }
  // กล้องตามความสูงตอนลอย
  const high = active && (active.slot !== 1) ? (pl.hopY || 0) : 0;
  pl.camLift = damp(pl.camLift || 0, s.grab ? s.grab.y : high, 8, dt);
}

/** เรียกทุกเฟรมจาก updatePlayer: นับเวลา และยกเลิกท่าเมื่อถูกขัดจังหวะ */
export function updatePlayerPower(dt: number) {
  const pl = G.pl, s = sn();
  if (sentryOn() && G.mode !== 'menu') preloadMusic(); // โหลดไว้ก่อน คัตซีนจะได้มีเพลงทันที
  if (active && (pl.state !== 'skill' || pl.wcast !== active.cast)) { active.move.cancel(); finish(); }
  s.tipCd = Math.max(0, s.tipCd - dt);
  if (pl.dead) { s.shield = 0; s.grab = null; if (s.void > 0) { s.void = 0; endForm(false); } }
  else if (!sentryOn()) { s.shield = 0; s.void = 0; if (formRig()) endForm(); }
  if (s.shield > 0) { s.shield -= dt; if (s.shield <= 0) { s.shield = 0; pl.cds.sn_3 = powerCd(3); G.ui.toast('โล่อมตะหมดเวลา', 'warn'); } }
  if (s.void > 0) {
    s.void -= dt;
    if (s.void <= 0) exitVoid();
    else { if (!formRig() && !cinemaActive()) wearForm(true, s.void + 1); setFormLift(0.3); } // คัตซีนของบอสอาจถอดร่างชั่วคราว
  }
  // เปิดพลังเซนทรี = เปลี่ยนเป็นตัวเซนทรีทันที (อุปกรณ์ถูกเก็บ ใช้หมัดเปล่า) ตลอดที่เปิดพลังอยู่
  if (sentryOn() && !pl.dead && s.void <= 0 && G.mode !== 'menu' && !formRig() && !cinemaActive()) wearForm(false, 1e9);
  if (s.fly) {
    const k: Set<string> = G.input.keys;
    s.alt = clamp(s.alt + ((k.has('Space') ? 1 : 0) - (k.has('ShiftLeft') || k.has('ShiftRight') ? 1 : 0)) * 6 * dt, 0.8, 6);
  }
  updateVisuals(dt);
}
export function resetPlayerPower() {
  abortCinema(); resetView(); endForm(false); active?.move.cancel(); active = null;
  if (bubble) { freeBubble(bubble); bubble = null; }
  if (reticle) { reticle.parent?.remove(reticle); reticle.geometry.dispose(); (reticle.material as THREE.Material).dispose(); reticle = null; }
  status?.remove(); status = null;
  clearCraters();
  if (G.pl) { G.pl.sn = freshSn(); G.pl.camLift = 0; G.pl.hopY = 0; }
  clearVfx();
}
