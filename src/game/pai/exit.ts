// หลังชนะบอส: อยู่ในห้องต่อ ประตูเรืองแสง ปุ่ม "กลับ" ปุ่ม "ขโมย" และรางวัลที่บันทึกครั้งเดียว
import * as THREE from 'three';
import { G, V3, fmtTime, fmtNum } from '../core';
import { sfx } from '../audio';
import * as S from '../state';
import type { Enemy } from '../enemy';
import { task, glowMat, clearVfx, spray, up } from './vfx';
import { confirmBox, hudButton } from './overlay';

let portal: { pos: THREE.Vector3; stop: () => void } | null = null;
let backBtn: HTMLButtonElement | null = null, stealBtn: HTMLButtonElement | null = null;
let boss: Enemy | null = null, spawnIn = 0, stealing = false;

export const needsSteal = () => !!G.run?.done && G.run.bossId === 'boss_sentry' && !G.save.powers?.sentry;

export function resetExit() {
  portal?.stop(); portal = null; backBtn?.remove(); backBtn = null; stealBtn?.remove(); stealBtn = null; boss = null; spawnIn = 0; stealing = false;
  document.getElementById('paiResult')?.remove();
  if (G.world?.inter) G.world.inter = G.world.inter.filter((i: any) => i.id !== 'exit');
}

/** เรียกครั้งเดียวตอนบอสตาย */
export function onVictory(e: Enemy) {
  boss = e; spawnIn = 1.8; const run = G.run;
  clearVfx(); G.resetWeaponFx?.();
  for (const p of G.projs) G.scene.remove(p.mesh); G.projs.length = 0; G.rings.length = 0; G.zones.length = 0;
  // ลูกน้องที่เหลือหายไปโดยไม่ให้รางวัล
  for (const m of [...G.enemies] as Enemy[]) if (m !== e && !m.dead && !m.dummy) { m.dead = true; G.scene.remove(m.rig.root); m.bar?.remove(); G.enemies.splice(G.enemies.indexOf(m), 1); }
  const pl = G.pl; pl.kbv?.set(0, 0, 0); pl.lock = null;
  // บันทึกรางวัลทันที: ของที่ยังอยู่บนพื้นเก็บไว้ใน pending จนกว่าจะเก็บ (หรือส่งเข้ากระเป๋าตอนกลับ)
  G.save.pending = {
    gold: G.loot.filter((l: any) => l.special === 'gold').reduce((a: number, l: any) => a + (l.amount || 0), 0),
    items: G.loot.filter((l: any) => !l.special).map((l: any) => ({ ...l.item })),
  };
  G.saveGame();
  const d = document.createElement('div'); d.id = 'paiResult';
  d.style.cssText = 'position:absolute;left:50%;top:92px;transform:translateX(-50%);padding:10px 20px;border:1px solid #e0b040;border-radius:8px;background:rgba(6,10,20,.82);text-align:center;pointer-events:none;white-space:nowrap';
  d.innerHTML = `<b style="font-size:20px;color:#ffd978">ภารกิจสำเร็จ!</b><br><small>⏱ ${fmtTime(run.time)} · 🗡 ${run.kills} · เลเวล ${run.lvl0} ➜ ${G.save.lvl} · ทอง ${fmtNum(run.gold + G.save.pending.gold)}${run.newBest ? ' · 🏅 สถิติใหม่' : ''}<br>เก็บของได้ตามสบาย แล้วเดินไปที่ประตูแสงเพื่อกลับ</small>`;
  document.getElementById('ui')!.appendChild(d); setTimeout(() => d.remove(), 7000);
}

/** เมื่อเก็บของบนพื้น: ตัดออกจาก pending แล้วเซฟพร้อมกัน (ได้ครั้งเดียว) */
export function claimPending(L: any) {
  const p = G.save.pending; if (!p) return;
  if (L.special === 'gold') p.gold = Math.max(0, p.gold - (L.amount || 0));
  else if (L.item) { const i = p.items.findIndex((x: any) => x.id === L.item.id); if (i >= 0) p.items.splice(i, 1); }
  G.saveGame();
}
/** ส่งรางวัลที่ยังไม่ได้เก็บเข้าตัว (ตอนกลับล็อบบี้ หรือเปิดเกมใหม่หลังรีเฟรช) */
export function flushPending() {
  const p = G.save.pending; if (!p) return;
  G.save.gold += p.gold || 0;
  for (const it of p.items || []) if (!S.addToInv(G.save, it)) G.save.storage.push(it);
  const n = (p.items || []).length; delete G.save.pending; G.saveGame();
  if (n || p.gold) G.ui.toast(`รับรางวัลบอสที่ค้างไว้ (ไอเทม ${n} ชิ้น, ทอง ${p.gold})`, 'good');
}

function findSpot(): THREE.Vector3 {
  const w = G.world, pl = G.pl, e = boss!.pos; const room = G.curRoom || w.rooms[w.rooms.length - 1];
  let best: THREE.Vector3 | null = null, score = 1e9;
  for (let r = 6; r <= 14; r += 2) for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2; const p = new V3(e.x + Math.cos(a) * r, 0, e.z + Math.sin(a) * r);
    if (room && (Math.abs(p.x) > 11 && !w.arena || p.z < room.z0 + 3 || p.z > room.z1 - 8 && !w.arena)) continue;
    if (w.blockedAt(p.x, p.z, 0, 2.0, 2.5, 0.3)) continue;
    if (G.loot.some((l: any) => Math.hypot(l.pos.x - p.x, l.pos.z - p.z) < 3.5)) continue;
    if (!w.rayClear(new V3(pl.pos.x, 1.2, pl.pos.z), new V3(p.x, 1.2, p.z))) continue;
    const s = Math.abs(Math.hypot(p.x - pl.pos.x, p.z - pl.pos.z) - 8); if (s < score) { score = s; best = p; }
  }
  return best || new V3(0, 0, room ? room.zc + 4 : pl.pos.z + 6);
}

function spawnPortal() {
  const pos = findSpot(); const g = new THREE.Group(); g.position.copy(pos);
  g.rotation.y = Math.atan2(G.pl.pos.x - pos.x, G.pl.pos.z - pos.z);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.16, 10, 40), glowMat(0x50d8ff, 1, 2.4)); arch.position.y = 1.75; arch.scale.y = 1.15; g.add(arch);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.4, 40), glowMat(0x2a7aff, 0.55, 1.6)); disc.position.y = 1.75; disc.scale.y = 1.15; g.add(disc);
  const swirl = new THREE.Mesh(new THREE.RingGeometry(0.3, 1.2, 6, 3), glowMat(0x9ff0ff, 0.35, 1.5)); swirl.position.set(0, 1.75, 0.02); g.add(swirl);
  const floor = new THREE.Mesh(new THREE.RingGeometry(1.7, 2.1, 40), glowMat(0x50d8ff, 0.7)); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.09; g.add(floor);
  const stop = task('player', (dt, t) => { swirl.rotation.z -= dt * 2; disc.scale.x = 1 + Math.sin(t * 3) * 0.03; g.scale.setScalar(Math.min(1, t * 2)); if (Math.random() < dt * 20) spray(up(pos, 0.2 + Math.random() * 2.5), [0.3, 0.8, 1], 1, 0.6, 0.14, 0.7); return false; }, g);
  portal = { pos, stop };
  G.world.inter.push({ id: 'exit', pos, r: 3.6, label: 'กลับ' }); sfx('portal');
  G.ui.toast('ประตูแสงเปิดแล้ว — เดินเข้าไปใกล้แล้วกด "กลับ"', 'good');
}

function steal() {
  if (stealing || !boss || !needsSteal()) return;
  stealing = true; stealBtn?.remove(); stealBtn = null;
  G.save.powers = { ...(G.save.powers || {}), sentry: true }; G.saveGame(); // บันทึกทันที
  sfx('levelup');
  const src = boss; const curveMat = glowMat(0xffc83a, 0.9, 2.4);
  const lines = [0, 1, 2].map(() => new THREE.Mesh(new THREE.BufferGeometry(), curveMat));
  let tick = 0;
  task('player', (dt, t) => {
    const a = up(src.pos, src.height * 0.5), b = up(G.pl.pos, 1.25);
    tick -= dt;
    if (tick <= 0) {
      tick = 0.05;
      lines.forEach((m, i) => {
        const mid = a.clone().lerp(b, 0.5).add(new V3(Math.sin(t * 7 + i * 2.1) * 1.4, 1.6 + Math.cos(t * 9 + i * 2) * 0.8, Math.cos(t * 6 + i * 4) * 1.4));
        m.geometry.dispose(); m.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 24, 0.045 * (1 - t / 2.8) + 0.01, 6); m.frustumCulled = false;
      });
    }
    const k = (t * 1.6) % 1; spray(a.clone().lerp(b, k).add(new V3(0, Math.sin(k * Math.PI) * 0.8, 0)), [1, 0.8, 0.25], 3, 0.5, 0.2, 0.4); spray(b, [1, 0.9, 0.5], 1, 2, 0.14, 0.4);
    if (t < 2.6) return false;
    spray(b, [1, 0.8, 0.25], 60, 6, 0.24, 0.8); G.fx.ring(G.pl.pos, 4, 0.8, 0xffc83a); stealing = false;
    G.ui.toast('ปลดล็อกพลังเซนทรีแล้ว! ไปสวมที่ด็อกเตอร์ดูมในล็อบบี้', 'good'); return true;
  }, ...lines);
}

/** ทุกทางที่กลับล็อบบี้ต้องผ่านตรงนี้ */
export function requestReturn(go: () => void) {
  if (!needsSteal()) return go();
  confirmBox('ยังไม่ได้ขโมยพลังนะ จะกลับจริงดิ?', 'อยู่ต่อ', 'กลับเลย', go);
}

export function updateExit(dt: number) {
  if (G.mode !== 'dungeon' || !G.run?.done || !boss) return;
  if (spawnIn > 0) { spawnIn -= dt; if (spawnIn <= 0) spawnPortal(); return; }
  const near = !!portal && Math.hypot(G.pl.pos.x - portal.pos.x, G.pl.pos.z - portal.pos.z) < 3.8 && !G.uiOpen && !G.paused && !G.fading;
  if (near && !backBtn) { backBtn = hudButton('กลับ <kbd>F</kbd>', 'left:50%;bottom:150px;color:#aef0ff;border-color:#50d8ff', () => G.returnToLobby()); if (!G.input.touch && document.pointerLockElement) document.exitPointerLock(); }
  if (!near && backBtn) { backBtn.remove(); backBtn = null; }
  const canSteal = needsSteal() && !stealing && !G.uiOpen && !G.paused;
  if (canSteal && !stealBtn) { stealBtn = hudButton('ขโมย <kbd>H</kbd>', 'left:50%;bottom:215px;color:#3dff6a;border-color:#3dff6a;font-size:26px', steal); if (!G.input.touch && document.pointerLockElement) document.exitPointerLock(); }
  if (!canSteal && stealBtn) { stealBtn.remove(); stealBtn = null; }
  if (canSteal && G.input.keys.has('KeyH')) steal();
}
