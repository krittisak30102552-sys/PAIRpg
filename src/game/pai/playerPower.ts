// พลังเซนทรีฝั่งผู้เล่น: เล็งตามกล้อง + ช่วยล็อกเป้า ไม่มีพื้นเตือน
import * as THREE from 'three';
import { G, V3, yawOf } from '../core';
import { damageEnemy } from '../enemy';
import type { Enemy } from '../enemy';
import { targets } from '../weaponSkills';
import { sentryMove, initClips, PLAYER_CD, MOVE_NAMES, Caster, Move } from './moves';
import { clearVfx } from './vfx';
import { wearForm, endForm, formRig } from './solar/form';
import { playCinema, abortCinema, resetView } from './solar/cinema';

export const sentryOn = () => G.save.power === 'sentry' && !!G.save.powers?.sentry;
export const powerCd = (i: number) => (PLAYER_CD[i] * (1 - (G.D?.cdr || 0))) / (i === 5 ? G.D?.ultGain || 1 : 1);
let active: { move: Move; cast: unknown } | null = null;

/** เป้าใกล้กลางจอที่สุด (ช่วยเล็ง) หรือจุดข้างหน้าตามทิศกล้อง */
function acquire(): { enemy: Enemy | null; point: () => THREE.Vector3 } {
  const pl = G.pl, cam = G.camera as THREE.PerspectiveCamera;
  let best: Enemy | null = null, bs = 0.45; const v = new V3();
  for (const e of targets()) {
    if (e.pos.distanceTo(pl.pos) > 45) continue;
    v.set(e.pos.x, e.pos.y + e.height * 0.5, e.pos.z).project(cam); if (v.z > 1) continue;
    const s = Math.hypot(v.x * cam.aspect, v.y * 0.6); if (s < bs) { bs = s; best = e; }
  }
  if (pl.lock && !pl.lock.dead) best = pl.lock;
  const dir = cam.getWorldDirection(new V3()).setY(0).normalize();
  const fallback = new V3(pl.pos.x + dir.x * 10, 0, pl.pos.z + dir.z * 10);
  return { enemy: best, point: () => (best && !best.dead ? best.pos.clone().setY(0) : fallback.clone()) };
}

export function castSentry(slot: number) {
  initClips();
  const pl = G.pl, key = 'sn_' + slot;
  if (pl.cds[key] > 0) return;
  // X / G: เล่นคัตซีนก่อน (โลกหยุด) แล้วจึงปล่อยท่าเดิม
  if (slot === 4 || slot === 5) playCinema(slot === 4 ? 'awaken' : 'void', { pos: pl.pos.clone(), yaw: pl.yaw, scale: 1, actor: pl.rig.root, onEnd: () => release(slot) });
  else release(slot);
}

function release(slot: number) {
  const pl = G.pl, key = 'sn_' + slot;
  const aim = acquire(); const t = aim.point(); const yaw = yawOf(t.x - pl.pos.x, t.z - pl.pos.z);
  let lift = 0;
  const caster: Caster = {
    boss: false, dark: slot === 5, get rig() { return formRig() ?? pl.rig; }, pos: pl.pos, height: 1.86,
    get lift() { return lift; }, set lift(v: number) { lift = v; pl.hopY = v; },
    yaw: () => pl.yaw, setYaw: (y) => (pl.yaw = y), aim: aim.point,
    move: (dx, dz) => G.world.move(pl.pos, dx, dz, 0.4, 1.8, 0.5),
    hit: (test, mult, kb, from, except) => {
      const out: unknown[] = [];
      for (const e of targets()) {
        if (except?.has(e) || Math.abs(e.pos.y - pl.pos.y) > 4 || !test(e.pos, e.def.radius)) continue;
        const dir = new V3(e.pos.x - from.x, 0, e.pos.z - from.z).normalize();
        damageEnemy(e, mult, { skill: true, kb, stg: kb * 4, dir }); out.push(e);
      }
      return out;
    },
    guard: (sec) => { pl.drT = sec; pl.dr = 0.6; },
  };
  wearForm(slot === 5, slot === 5 ? 8 : slot === 3 ? 5 : slot === 4 ? 3 : slot === 0 ? 3.6 : 2.4);
  const move = sentryMove(slot, caster) as Move & { sample?: (u: number) => number };
  const cast = { clip: move.clip, dur: move.dur, armor: true, sample: (u: number) => (move.sample ? move.sample(u) : u), update: (dt: number, u: number) => { pl.invuln = Math.max(pl.invuln, slot === 1 || slot === 2 ? 0.1 : 0); move.update(u, dt); if (u >= move.dur) active = null; } };
  active?.move.cancel();
  active = { move, cast };
  pl.yaw = yaw; pl.state = 'skill'; pl.skill = key; pl.wcast = cast; pl.t = 0; pl.u = 0; pl.skillFired = false; pl.hitSet = new Set();
  pl.cds[key] = powerCd(slot);
  G.ui.bossCast?.(MOVE_NAMES[slot], true);
}

/** ยกเลิกท่าเมื่อถูกขัดจังหวะ */
export function updatePlayerPower(dt: number) {
  const pl = G.pl;
  if (pl.drT > 0) { pl.drT -= dt; if (pl.drT <= 0) pl.dr = 0; }
  if (active && (pl.state !== 'skill' || pl.wcast !== active.cast)) { active.move.cancel(); active = null; }
}
export function resetPlayerPower() { abortCinema(); resetView(); endForm(false); active?.move.cancel(); active = null; if (G.pl) { G.pl.dr = 0; G.pl.drT = 0; } clearVfx(); }
