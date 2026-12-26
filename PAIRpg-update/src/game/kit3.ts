// ============ หอก (ทอง) · ขวาน (แดง) · เคียว (เขียวเข้ม) ============
import {
  Kit, sk, act, G, V3, THREE, rnd, ppos, at, yawTo, chest, nearest, aimPoint, inRadius, inCone, inLine, strike, blast, shake, later, every, during, dash, leap,
  temp, mesh, solid, group, place, show, crescentShape, warnCircle, shock, pillarOfLight, burst, shards, slash, beamLine, crack, vortex, spin, chainLinks, fall, shoot, explode, boomerang, powerBuff, screenFlash, screenDim, zoomOut, smoke, stun, sfx, budget, glowDust, dist2, clamp,
} from './skillkit';

const GOLD = '#ffc61a', RED = '#f22a2a', SOUL = '#0e8f4c', SOULHI = '#5dffa8';

export function spearShape(color: string, len: number) {
  const shaft = mesh(new THREE.CylinderGeometry(len * 0.018, len * 0.018, len, 8), '#fff0b0', 0.95); shaft.rotation.x = Math.PI / 2;
  const tip = mesh(new THREE.ConeGeometry(len * 0.075, len * 0.28, 4), color, 1); tip.rotation.x = Math.PI / 2; tip.position.z = len * 0.62;
  const ring = mesh(new THREE.TorusGeometry(len * 0.055, len * 0.012, 6, 16), color, 1); ring.position.z = len * 0.44;
  return group(shaft, tip, ring);
}
export const spear: Kit = {
  color: GOLD,
  skills: [
    sk(0, 'พุ่งทะลวง', '⚡', 'พุ่งแทงเป็นเส้นตรง', ({ yaw, m, col }) => {
      const done = new Set<any>(); let on = false; sfx('rush'); const lance = spearShape(col, 3.4);
      return dash('thrust', yaw, 8, 0.3, 0.55, () => { if (!on) { on = true; show(lance, 0.45, () => place(lance, at(yaw, 1.4, 1.1), yaw)); beamLine(at(yaw, 0, 1.1), at(yaw, 9, 1.1), 0.12, col, 0.4); } shock(ppos(), 0.9, col, 0.2); for (const e of inRadius(at(yaw, 1), 1.8)) if (!done.has(e)) { done.add(e); strike([e], m, { kb: 5, stg: 35 }); burst(chest(e), col, 18); } });
    }),
    sk(1, 'แทงรัว', '✴️', 'แทง 6 ครั้งต่อเนื่อง', ({ yaw, m, col }) => {
      let n = 0;
      return { clip: 'thrust', dur: 1.05, armor: true, sample: (u) => 0.2 + ((u * 6) % 1) * 0.16, update: (_dt, u) => { if (n < 6 && u >= 0.12 + n * 0.14) { n++; const h = rnd(0.7, 1.6), side = rnd(-0.5, 0.5); const s = spearShape(col, 2.8); place(s, at(yaw, 1.4, h, side), yaw); show(s, 0.14, (k) => s.position.copy(at(yaw, 1.3 + k * 1.6, h, side))); beamLine(at(yaw, 0.8, h, side), at(yaw, 4.6, h, side), 0.04, col, 0.18); strike(inLine(ppos(), yaw, 4.6, 1), m / 6, { kb: n === 6 ? 6 : 0.3, stg: 8 }); sfx('swing'); } } };
    }),
    sk(2, 'กวาดหอก', '🌙', 'กวาดรอบตัว 360 องศา', ({ yaw, m, col }) => act('a3', 0.75, 0.3, () => {
      const g = group(crescentShape(col, 4.4, 3.4), spearShape(col, 4)); g.children[1].position.set(0, 0, 2.2); show(g, 0.35, (k) => { place(g, at(yaw, 0, 1), yaw - 2.5 + k * 6.6); }); shock(ppos(), 4.6, col); blast(ppos(), 4.4, m, { kb: 7, stg: 40 }); sfx('swing2'); shake(0.35);
    }, { armor: true })),
    sk(3, 'พุ่งหอก', '🔱', 'ซัดหอกแสงทะลุแนว', ({ yaw, m, col }) => act('cast', 0.6, 0.24, () => {
      shoot({ yaw, shape: spearShape(col, 3.2), speed: 34, range: 24, radius: 0.8, mult: m, pierce: true, color: col, kb: 4, onHit: (e) => shock(e.pos, 2, col, 0.3) }); shock(at(yaw, 1), 1.4, '#fff0b0', 0.3); sfx('swing2'); shake(0.25);
    })),
    sk(4, 'กระโดดปัก', '📌', 'กระโดดไปปักหอกกลางเป้าหมาย', ({ yaw, m, col }) => {
      const to = aimPoint(yaw, 13, 7); const land = to.clone(); const t = nearest(13, yaw); if (t) land.copy(at(yawTo(ppos(), t.pos), Math.max(0, dist2(ppos(), t.pos) - 1.2)));
      warnCircle(to, 4, col, 0.9); sfx('rush');
      const c = leap('jumpatk', land, 4, 0.55, 0.95, () => { const s = spearShape(col, 4); s.rotation.x = Math.PI / 2; const h = group(s); h.position.set(to.x, to.y + 1.5, to.z); show(h, 1); shock(to, 4.6, col); crack(to, yaw, 4, col, 1, 0.4, false); crack(to, yaw + 2.1, 4, col, 1, 0.4, false); crack(to, yaw - 2.1, 4, col, 1, 0.4, false); pillarOfLight(to, 0.5, 6, col, 0.6); burst(new V3(to.x, to.y + 1, to.z), col, 40, 9); blast(to, 4, m, { kb: 6, stg: 60, heavy: true }); sfx('boom'); shake(0.7); });
      return c;
    }),
    sk(5, 'หอกเทพจากฟ้า', '👼', 'ท่าไม้ตาย: หอกเทพยักษ์ปักลงจากสวรรค์', ({ yaw, m, col }) => act('cast', 1.9, 0.2, () => {
      const c = aimPoint(yaw, 18, 9); screenDim(2.8, 0.55); zoomOut(2.8, 7); warnCircle(c, 7.5, col, 2.4); pillarOfLight(c, 2.4, 22, col, 1.2); sfx('ult');
      for (let i = 0; i < 3; i++) { const halo = mesh(new THREE.TorusGeometry(2 + i * 0.9, 0.1, 8, 48), col, 0.9); halo.rotation.x = Math.PI / 2; halo.position.set(c.x, c.y + 9 + i * 1.6, c.z); show(halo, 1.3, (k) => { halo.rotation.z = k * (6 + i); halo.scale.setScalar(Math.min(1, k * 4)); }); }
      later(0.7, () => {
        const s = spearShape(col, 9); s.rotation.x = Math.PI / 2; const aura = spearShape('#fff6c8', 9.6); aura.rotation.x = Math.PI / 2; aura.scale.setScalar(1.05); const h = group(s, aura); h.scale.setScalar(1.15);
        fall(h, new V3(c.x, c.y + 4.5, c.z), 17, 0.4, () => { G.shake = 1.5; G.hitstop = 0.12; screenFlash('#fff2b0', 0.75, 0.45); for (let i = 0; i < 3; i++) later(i * 0.1, () => shock(c, 5 + i * 2.5, i % 2 ? '#fff6c8' : col, 0.6)); for (let i = 0; i < 8; i++) crack(c, (i / 8) * 6.28, 8, col, 1.6, 0.7, false); pillarOfLight(c, 3, 16, col, 0.8); burst(new V3(c.x, c.y + 1, c.z), col, 70, 14, 0.3); blast(c, 7.5, m, { kb: 12, stg: 140, heavy: true }); sfx('boom'); }, 1);
      });
    }, { armor: true })),
  ],
};

export function axeShape(s = 1) {
  const grip = solid(new THREE.CylinderGeometry(0.08 * s, 0.08 * s, 2 * s, 8), 0x3a2018);
  const shp = new THREE.Shape(); shp.moveTo(0, 0.2); shp.quadraticCurveTo(0.6, 0.35, 0.85, 0.8); shp.quadraticCurveTo(1.15, 0, 0.85, -0.8); shp.quadraticCurveTo(0.6, -0.35, 0, -0.2); shp.closePath();
  const geo = new THREE.ShapeGeometry(shp); const a = mesh(geo, RED, 0.95); a.scale.setScalar(s); a.position.y = 0.6 * s; const b = a.clone(); b.rotation.y = Math.PI;
  const edge = mesh(new THREE.TorusGeometry(0.82 * s, 0.03 * s, 4, 16, 1.8), '#ffd0c0', 1, 2); edge.rotation.z = -0.9; edge.position.set(0.15 * s, 0.6 * s, 0); const e2 = edge.clone(); e2.rotation.z = Math.PI - 0.9; e2.position.x = -0.15 * s;
  return group(grip, a, b, edge, e2);
}
export const axe: Kit = {
  color: RED,
  skills: [
    sk(0, 'จามแรง', '🪓', 'จามหนักด้านหน้า พื้นแตกเป็นรอย', ({ yaw, m, col }) => act('heavy', 0.8, 0.4, () => {
      const a = axeShape(1.6); a.rotation.y = Math.PI / 2; const piv = group(a); a.position.y = 1.8; place(piv, at(yaw, 0.4, 0.6), yaw); piv.rotation.order = 'YXZ'; show(piv, 0.4, (k) => { piv.rotation.x = Math.min(1, k * 3) * 1.9; }); slash(at(yaw, 2, 1.3), yaw + Math.PI / 2, Math.PI / 2, col, 3.4); crack(at(yaw, 1), yaw, 5, col, 1.2, 0.6, false); shards(at(yaw, 2.4), col, 8, 0.16, 0x5a2a22); strike(inCone(yaw, 3.8, 100), m, { kb: 5, stg: 45 }); sfx('boom'); shake(0.55);
    }, { armor: true })),
    sk(1, 'ขว้างขวานบูมเมอแรง', '🪃', 'ขวานหมุนโค้งออกไปแล้วกลับมา', ({ yaw, m, col }) => act('cast', 0.5, 0.2, () => { const a = axeShape(0.95); a.rotation.x = Math.PI / 2; boomerang(group(a), yaw, 11, 1.2, 3, 1.6, m / 2, col); sfx('swing2'); })),
    sk(2, 'พายุหมุน', '🌪️', 'หมุนควงขวาน 2 วิ เดินได้', ({ yaw, m, col }) => {
      let n = 0, on = false; const twister = vortex(col, 3.2, 3, 8); const a1 = axeShape(1), a2 = axeShape(1); a1.position.x = 2.4; a2.position.x = -2.4; a1.rotation.z = -Math.PI / 2; a2.rotation.z = Math.PI / 2; const blades = group(a1, a2);
      return { clip: 'tempest', dur: 2, armor: true, move: 3.2, sample: (u) => u % 1.1, update: (dt, u) => { if (!on) { on = true; sfx('tempest'); show(twister, 2, (_k, d) => { twister.position.copy(ppos()); spin(twister, d, 13); }); show(blades, 2, () => { blades.position.copy(ppos()).y += 1.1; }); } blades.rotation.y += dt * 15; G.pl.yaw = yaw + u * 15; if (Math.random() < 0.6) glowDust(at(rnd(0, 6.28), rnd(1, 3.3), rnd(0, 2.5)), [1, 0.25, 0.2], 2, 0.2, 0.4, 0.25);
        if (n < 8 && u >= 0.15 + n * 0.23) { n++; blast(ppos(), 3.8, m / 8, { kb: 0.6, stg: 9 }); shock(ppos(), 3.8, col, 0.22); sfx('swing'); } } };
    }),
    sk(3, 'โหมดคลั่ง', '😡', 'คลั่ง พลังโจมตี +35% นาน 8 วิ (ไม่ทำดาเมจ)', () => act('cast', 0.6, 0.15, () => {
      sfx('bossroar'); powerBuff(1.35, 8, RED); const aura = vortex(RED, 0.9, 2, 5); show(aura, 8, (_k, dt) => { aura.position.copy(ppos()); spin(aura, dt, 6); }); pillarOfLight(ppos(), 0.8, 5, RED, 0.6); shock(ppos(), 4, RED); screenFlash('#ff2000', 0.3, 0.4); shake(0.45); G.ui.toast('โหมดคลั่ง: พลังโจมตี +35% (8 วิ)', 'good');
    }, { armor: true }), 14, 0),
    sk(4, 'กระโดดจาม', '☄️', 'กระโดดสูงแล้วจามลง', ({ yaw, m, col }) => {
      const t = nearest(13, yaw); const to = t ? at(yawTo(ppos(), t.pos), Math.max(0, dist2(ppos(), t.pos) - 1.3)) : at(yaw, 7); const hitAt = aimPoint(yaw, 13, 8); warnCircle(hitAt, 4.5, col, 0.9);
      return leap('jumpatk', to, 5, 0.6, 1.05, () => { const a = axeShape(2.4); a.rotation.set(Math.PI * 0.8, yaw, 0); a.position.set(hitAt.x, hitAt.y + 1.7, hitAt.z); show(a, 0.8); shock(hitAt, 5, col); for (let i = 0; i < 6; i++) crack(hitAt, (i / 6) * 6.28, 4.6, col, 1.3, 0.55, false); shards(hitAt, col, 14, 0.25, 0x4a201c); burst(new V3(hitAt.x, hitAt.y + 1, hitAt.z), col, 40, 9); blast(hitAt, 4.5, m, { kb: 8, stg: 70, heavy: true }); sfx('boom'); shake(0.8); });
    }),
    sk(5, 'ขวานโลกันตร์', '🔥', 'ท่าไม้ตาย: ขวานนรกยักษ์ ฟาดพร้อมเสาเพลิง', ({ yaw, m, col }) => {
      const giant = axeShape(4.2); giant.rotation.y = Math.PI / 2; giant.position.y = 4.5; const piv = group(giant); let step = 0; const c = at(yaw, 7);
      return { clip: 'heavy', dur: 2.3, armor: true, sample: (u) => (u < 1.2 ? Math.min(u * 0.5, 0.27) : 0.27 + (u - 1.2)), update: (_dt, u) => {
        G.pl.invuln = 0.2;
        if (step === 0) { step = 1; sfx('ult'); screenDim(2.6, 0.55); zoomOut(2.6, 8); place(piv, at(yaw, 0.5, 0.8), yaw); piv.rotation.order = 'YXZ'; show(piv, 2.1); warnCircle(c, 8, col, 1.5); vortexAt(); }
        if (u < 1.2) { piv.scale.setScalar(clamp(u / 0.7, 0.05, 1)); piv.rotation.x = -0.5 * clamp((u - 0.7) / 0.4, 0, 1); if (Math.random() < 0.8) glowDust(at(rnd(-0.8, 0.8), rnd(0, 2), rnd(3, 8)), [1, 0.35, 0.1], 3, 0.6, 0.5, 0.4); } else piv.rotation.x = -0.5 + 2.2 * clamp((u - 1.2) / 0.22, 0, 1) ** 2;
        if (step === 1 && u >= 1.42) { step = 2; G.shake = 1.6; G.hitstop = 0.12; screenFlash('#ff5020', 0.6, 0.4); sfx('boom'); for (let i = 0; i < 10; i++) crack(c, (i / 10) * 6.28, 9, '#ff6a1a', 2, 0.9, false); blast(c, 8, m * 0.5, { kb: 6, stg: 100, heavy: true }); shock(c, 9, col, 0.7);
          every(2, 0.25, (w) => { for (let i = 0; i < 7; i++) { const a = i * 0.9 + w, r = i ? 3 + w * 2.6 : 0; const p = new V3(c.x + Math.cos(a) * r, c.y, c.z + Math.sin(a) * r); pillarOfLight(p, i ? 0.6 : 1.8, i ? 6 : 13, i % 2 ? '#ff7a1a' : col, 0.8); shards(p, col, 3, 0.2); } blast(c, 8, m * 0.25, { kb: 4, stg: 40 }); sfx('boom'); G.shake = Math.max(G.shake, 0.8); }, 0.22); }
      } };
      function vortexAt() { const v = vortex('#ff4a1a', 4, 4, 9); place(v, c); show(v, 2.2, (_k, dt) => spin(v, dt, 8)); }
    }),
  ],
};

function scytheShape(s = 1) {
  const grip = solid(new THREE.CylinderGeometry(0.07 * s, 0.07 * s, 3 * s, 8), 0x10241a);
  const blade = mesh(new THREE.RingGeometry(1.05 * s, 1.45 * s, 24, 1, 0.25, 1.9), SOUL, 0.95); blade.position.set(-0.2 * s, 0.2 * s, 0);
  const edge = mesh(new THREE.RingGeometry(1.0 * s, 1.08 * s, 24, 1, 0.25, 1.9), SOULHI, 1, 2); edge.position.copy(blade.position);
  return group(grip, blade, edge);
}
/** วิญญาณดวงเล็ก */
function wisp(p: THREE.Vector3, to: () => THREE.Vector3, sec = 0.5) { const o = group(mesh(new THREE.SphereGeometry(0.16, 8, 6), SOULHI, 0.95, 2), mesh(new THREE.ConeGeometry(0.13, 0.5, 6), SOUL, 0.7)); o.children[1].position.y = -0.3; const from = p.clone(); o.position.copy(from); temp(o, sec, (k) => { o.position.lerpVectors(from, to(), k * k); o.position.y += Math.sin(k * Math.PI) * 1.2; }); }
export const scythe: Kit = {
  color: SOUL,
  skills: [
    sk(0, 'กวาดวิญญาณ', '👻', 'กวาดเคียวเป็นโค้งกว้าง', ({ yaw, m, col }) => act('a1', 0.65, 0.22, () => {
      const c = group(crescentShape(col, 4.8, 3.6), crescentShape(SOULHI, 3.4, 3)); show(c, 0.35, (k) => place(c, at(yaw, 0, 1), yaw + 1.6 - k * 3.2)); for (const e of inCone(yaw, 4.8, 240)) wisp(chest(e), () => at(0, 0, 2.6)); strike(inCone(yaw, 4.8, 240), m, { kb: 4, stg: 30 }); sfx('swing2'); shake(0.3);
    })),
    sk(1, 'ดูดเลือด', '🩸', 'ดูดพลังชีวิต ฟื้น HP 25% ของดาเมจ', ({ yaw, m }) => {
      const t = nearest(9, yaw, 1.2); if (!t) return 'ไม่มีเป้าหมายในระยะ';
      return act('cast', 1.15, 0.2, () => { every(5, 0.17, () => { if (t.dead) return; const d = strike([t], m / 5, { kb: 0, stg: 8 }); G.pl.hp = Math.min(G.pl.maxHp, G.pl.hp + d * 0.25); beamLine(at(yaw, 0.6, 1.3), chest(t), 0.07, '#ff3050', 0.18, 0.9); wisp(chest(t), () => at(0, 0, 1.2), 0.4); glowDust(chest(t), [1, 0.2, 0.3], 6, 0.4); sfx('hit'); }); });
    }),
    sk(2, 'โซ่เกี่ยว', '⛓️', 'ซัดโซ่เกี่ยวศัตรูเข้าหาตัว', ({ yaw, m }) => {
      const t = nearest(14, yaw, 1.2); if (!t) return 'ไม่มีเป้าหมายในระยะ';
      return act('cast', 0.75, 0.2, () => { chainLinks(at(yaw, 0.6, 1.2), chest(t), SOULHI, 0.45); strike([t], m, { kb: 0, stg: 45 }); sfx('parry');
        if (!t.isBoss && !t.dummy) during(0.25, (dt) => { const d = dist2(t.pos, ppos()); if (d > 2.2) G.world.move(t.pos, ((ppos().x - t.pos.x) / d) * Math.min(d - 2, 40 * dt), ((ppos().z - t.pos.z) / d) * Math.min(d - 2, 40 * dt), 0.4, 1.8, 0.5); });
        later(0.3, () => { slash(chest(t), yaw, 0.6, SOUL, 3); burst(chest(t), SOULHI, 14); }); });
    }),
    sk(3, 'ร่างวิญญาณ', '🌫️', 'กลายเป็นวิญญาณ 4 วิ ไม่รับดาเมจ (ไม่ทำดาเมจ)', () => act('cast', 0.4, 0.12, () => {
      sfx('rush'); const veil = group(mesh(new THREE.CapsuleGeometry(0.55, 1.2, 4, 12), SOUL, 0.35), vortex(SOULHI, 0.8, 1.8, 5)); veil.children[0].position.y = 1; G.pl.stealth = true;
      G.scene.add(veil); during(4, (dt) => { veil.position.copy(ppos()); spin(veil.children[1], dt, 5); if (Math.random() < 0.5) glowDust(at(0, 0, rnd(0.2, 1.8)), [0.35, 1, 0.65], 1, 0.6, 0.6, 0.22);
        const k = G.input.keys; if (k.has('KeyW')) G.world.move(ppos(), -Math.sin(G.cam.yaw) * 2.5 * dt, -Math.cos(G.cam.yaw) * 2.5 * dt, 0.4, 1.8, 0.5); }, () => { G.pl.stealth = false; G.scene.remove(veil); veil.traverse((o: any) => { o.geometry?.dispose(); o.material?.dispose(); }); });
    }), 14, 0),
    sk(4, 'ทุ่งวิญญาณ', '🪦', 'ทุ่งวิญญาณกัดกินศัตรู 4 วิ', ({ yaw, m, col }) => act('cast', 0.7, 0.24, () => {
      const c = aimPoint(yaw); warnCircle(c, 5, col, 4.3); sfx('windup');
      for (let i = 0; i < 7; i++) { const a = i * 0.9, r = 1.5 + (i % 3) * 1.3; const tomb = solid(new THREE.CapsuleGeometry(0.22, 0.5, 3, 6), 0x2a4438); tomb.position.set(c.x + Math.cos(a) * r, c.y - 0.5, c.z + Math.sin(a) * r); show(tomb, 4.3, (k) => { tomb.position.y = c.y - 0.5 + Math.min(1, k * 8) * 0.8; }); }
      every(8, 0.48, () => { blast(c, 5, m / 8, { kb: 0, stg: 7 }); for (let i = 0; i < budget(5); i++) { const p = new V3(c.x + rnd(-4, 4), c.y + 0.2, c.z + rnd(-4, 4)); wisp(p, () => new V3(p.x, p.y + 2.4, p.z), 0.7); } shock(c, 5, SOUL, 0.45); }, 0.2);
    })),
    sk(5, 'ยมทูตพิพากษา', '💀', 'ท่าไม้ตาย: ยมทูตยักษ์ตวัดเคียว', ({ yaw, m, col }) => act('cast', 2, 0.15, () => {
      const c = at(yaw, 7); screenDim(2.7, 0.65); zoomOut(2.7, 8); warnCircle(c, 9, col, 2.1); sfx('ult');
      const robe = solid(new THREE.ConeGeometry(2.4, 6, 14, 1, true), 0x06140d, 0.96); robe.position.y = 3; const hood = solid(new THREE.SphereGeometry(1.15, 14, 10), 0x0a2016); hood.position.y = 6.2; const skull = solid(new THREE.SphereGeometry(0.65, 12, 10), 0xd8e8dc); skull.position.set(0, 6.1, 0.75);
      const eyes = [-0.25, 0.25].map((x) => { const e = mesh(new THREE.SphereGeometry(0.13, 6, 6), SOULHI, 1, 3); e.position.set(x, 6.2, 1.35); return e; });
      const sy = scytheShape(2.6); sy.position.y = 1.5; const arm = group(sy); arm.position.set(0, 4, 1); const reaper = group(robe, hood, skull, ...eyes, arm); place(reaper, at(yaw, 12), yaw + Math.PI);
      show(reaper, 2.4, (k) => { reaper.position.y = ppos().y - 6 * (1 - Math.min(1, k * 4)); arm.rotation.z = k < 0.55 ? 1.2 * Math.min(1, k * 3) : 1.2 - Math.min(1, (k - 0.55) * 9) * 3.2; });
      later(1.4, () => { const cr = crescentShape(col, 9, 3.6); show(cr, 0.55, (k) => place(cr, new V3(c.x, c.y + 1.2, c.z), yaw + 2 - k * 4)); slash(new V3(c.x, c.y + 2, c.z), yaw, 0.25, SOULHI, 16, 0.55); blast(c, 9, m, { kb: 9, stg: 140, heavy: true }); for (const e of inRadius(c, 9)) wisp(chest(e), () => new V3(c.x, c.y + 7, c.z), 0.8); shock(c, 10, col, 0.8); screenFlash('#80ffc0', 0.6, 0.4); G.shake = 1.4; G.hitstop = 0.12; sfx('boom'); });
    }, { armor: true })),
  ],
};
void explode; void smoke; void stun; void shoot;
