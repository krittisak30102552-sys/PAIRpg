// ============ สนับมือ (ส้มแดง) · คัมภีร์ (ฟ้าขาว) · โล่ (เหลือง) ============
import {
  Kit, sk, act, G, V3, THREE, rnd, ppos, at, yawTo, chest, nearest, aimPoint, inRadius, inCone, strike, blast, shake, later, every, during, dash, leap, stepIn,
  temp, mesh, solid, group, place, show, crescentShape, warnCircle, shock, pillarOfLight, burst, shards, beamLine, crack, vortex, spin, chainLinks, fall, shoot, explode, boomerang, hexShield, domeShape, setGuard, screenFlash, screenDim, zoomOut, smoke, stun, sfx, budget, glowDust, targets, dist2,
} from './skillkit';

const EMBER = '#ff5a22', SKY = '#8fd4ff', SUN = '#ffd21a';

function fistShape(s = 1, color = EMBER) {
  const palm = mesh(new THREE.SphereGeometry(0.42 * s, 12, 10), color, 0.92); palm.scale.set(1.1, 0.95, 0.9);
  const g = group(palm); for (let i = 0; i < 4; i++) { const f = mesh(new THREE.CapsuleGeometry(0.11 * s, 0.14 * s, 3, 6), color, 0.95); f.rotation.x = Math.PI / 2; f.position.set((i - 1.5) * 0.23 * s, 0.1 * s, 0.38 * s); g.add(f); }
  const glowM = mesh(new THREE.SphereGeometry(0.2 * s, 8, 6), '#ffe0b0', 0.9, 2); g.add(glowM); return g;
}
export const knuckle: Kit = {
  color: EMBER,
  skills: [
    sk(0, 'หมัดรัว', '👊', 'ปล่อยหมัด 8 ครั้งรัว ๆ', ({ yaw, m, col }) => {
      let n = 0; stepIn(yaw);
      return { clip: 'punchR', dur: 1.05, armor: true, sample: (u) => (u * 3) % 0.34, update: (_dt, u) => { if (n < 8 && u >= 0.1 + n * 0.11) { n++; const side = n % 2 ? 0.45 : -0.45, h = rnd(0.8, 1.7); const f = fistShape(0.8, col); place(f, at(yaw, 1, h, side), yaw); show(f, 0.16, (k) => f.position.copy(at(yaw, 0.9 + k * 2, h, side * (1 - k)))); burst(at(yaw, 2.4, h), col, 5); strike(inCone(yaw, 3, 120), m / 8, { kb: n === 8 ? 8 : 0.2, stg: 7 }); sfx('swing'); } } };
    }),
    sk(1, 'อัปเปอร์คัต', '⤴️', 'เสยขึ้น ศัตรูกระเด็นและมึน', ({ yaw, m, col }) => act('punchL', 0.65, 0.18, () => {
      stepIn(yaw);
      const f = fistShape(1.8, col); f.rotation.x = -Math.PI / 2; const h = group(f); show(h, 0.45, (k) => { h.position.copy(at(yaw, 1.8, 0.3 + k * 3.6)); }); pillarOfLight(at(yaw, 1.8), 0.6, 5, col, 0.45); for (const e of inCone(yaw, 3.2, 150)) { stun(e, 1.5); shock(e.pos, 2, col, 0.3); } strike(inCone(yaw, 3.2, 150), m, { kb: 3, stg: 60, heavy: true }); sfx('crit'); shake(0.45);
    }, { armor: true })),
    sk(2, 'พุ่งต่อย', '💥', 'พุ่งตัวต่อยทะลวง', ({ yaw, m, col }) => {
      const done = new Set<any>(); let on = false; const f = fistShape(1.6, col); sfx('rush');
      return dash('punchR', yaw, 8, 0.28, 0.55, () => { if (!on) { on = true; show(f, 0.42, () => place(f, at(yaw, 1.3, 1.2), yaw)); } G.fx.add.emit(ppos().x, ppos().y + 1, ppos().z, 0, 0, 0, 0.3, 1, 1, 0.35, 0.1, 1, 0, 0); for (const e of inRadius(at(yaw, 1), 1.7)) if (!done.has(e)) { done.add(e); strike([e], m, { kb: 8, stg: 45, heavy: true }); shock(e.pos, 2.4, col, 0.35); burst(chest(e), col, 24, 9); shake(0.4); } });
    }),
    sk(3, 'คลื่นหมัด', '🌊', 'ซัดหมัดพลังยักษ์พุ่งไกล', ({ yaw, m, col }) => act('punchR', 0.6, 0.14, () => {
      const wave = group(fistShape(2.2, col)); for (let i = 1; i <= 3; i++) { const r = mesh(new THREE.TorusGeometry(0.9 + i * 0.22, 0.07, 6, 24), col, 0.75 - i * 0.17); r.position.z = -i * 0.55; wave.add(r); }
      shoot({ yaw, shape: wave, speed: 22, range: 18, radius: 1.5, mult: m, pierce: true, color: col, kb: 7 }); shock(at(yaw, 1), 2, col, 0.3); sfx('boom'); shake(0.3);
    })),
    sk(4, 'ทุ่มพื้น', '💢', 'กระโดดทุ่มหมัดลงพื้น', ({ m, col }) => leap('jumpatk', ppos().clone(), 2.4, 0.45, 0.9, () => {
      const o = ppos().clone(); shock(o, 5.5, col, 0.5); shock(o, 3.5, '#ffe0b0', 0.35); for (let i = 0; i < 8; i++) crack(o, (i / 8) * 6.28, 5, col, 1.2, 0.5, false); shards(o, col, 14, 0.22, 0x5a3426); smoke(o, 14); blast(o, 5, m, { kb: 8, stg: 70, heavy: true }); sfx('boom'); shake(0.8);
    })),
    sk(5, 'หมัดดาวตก', '🌠', 'ท่าไม้ตาย: ห่าหมัดจากฟ้า จบด้วยหมัดยักษ์', ({ yaw, m, col }) => act('cast', 1.7, 0.2, () => {
      const c = aimPoint(yaw, 18, 8); screenDim(2.8, 0.5); zoomOut(2.8, 6); warnCircle(c, 6.5, col, 2.5); sfx('ult');
      const meteor = (p: THREE.Vector3, s: number, dmg: number, big: boolean) => {
        const f = fistShape(s, col); f.rotation.x = Math.PI / 2; const tail = mesh(new THREE.ConeGeometry(0.5 * s, 3 * s, 10, 1, true), '#ffb060', 0.55); tail.position.y = 1.7 * s; const h = group(f, tail);
        fall(h, new V3(p.x, p.y + 0.3 * s, p.z), 15, big ? 0.55 : 0.32, () => { explode(p, big ? 7 : 2, 0, col); blast(c, 6.5, dmg, { kb: big ? 12 : 0.5, stg: big ? 140 : 12, heavy: big }); if (big) { G.shake = 1.5; G.hitstop = 0.12; screenFlash('#ffb080', 0.65, 0.4); for (let i = 0; i < 8; i++) crack(c, (i / 8) * 6.28, 7, col, 1.6, 0.8, false); pillarOfLight(c, 2, 10, col, 0.7); } }, big ? 0.5 : 0.05, big ? 0 : 4);
      };
      every(10, 0.09, () => meteor(new V3(c.x + rnd(-3.5, 3.5), c.y, c.z + rnd(-3.5, 3.5)), 1.1, m * 0.05, false), 0.2);
      later(1.4, () => meteor(c.clone(), 6, m * 0.5, true));
    }, { armor: true })),
  ],
};

function pageShape() { const a = mesh(new THREE.PlaneGeometry(0.42, 0.56), '#f4f8ff', 0.95); const l = mesh(new THREE.PlaneGeometry(0.3, 0.04), SKY, 1); l.position.z = 0.01; const l2 = l.clone(); l2.position.y = 0.13; const l3 = l.clone(); l3.position.y = -0.13; return group(a, l, l2, l3); }
const mote = () => group(mesh(new THREE.OctahedronGeometry(0.2), SKY, 0.95), mesh(new THREE.TorusGeometry(0.28, 0.025, 5, 14), '#ffffff', 0.8, 2));
function dragonBody(color: string) {
  const g = group(); const head = group(mesh(new THREE.ConeGeometry(0.8, 2, 8), color, 0.95), mesh(new THREE.SphereGeometry(0.18, 6, 6), '#ffffff', 1, 3), mesh(new THREE.SphereGeometry(0.18, 6, 6), '#ffffff', 1, 3)); head.children[0].rotation.x = Math.PI / 2; head.children[1].position.set(0.4, 0.35, 0.2); head.children[2].position.set(-0.4, 0.35, 0.2); g.add(head);
  for (let i = 1; i < 16; i++) { const s = mesh(new THREE.DodecahedronGeometry(0.7 * (1 - i / 20), 0), i % 2 ? color : '#e8f6ff', 0.85); s.position.z = -i * 0.75; g.add(s); }
  for (const side of [-1, 1]) { const shp = new THREE.Shape(); shp.moveTo(0, 0); shp.lineTo(side * 4, 1.6); shp.lineTo(side * 3, -0.2); shp.lineTo(side * 1.8, 0.2); shp.lineTo(side * 1, -0.8); shp.closePath(); const w = mesh(new THREE.ShapeGeometry(shp), color, 0.55); w.position.set(0, 0.2, -2.2); w.rotation.x = -1.1; g.add(w); }
  return g;
}
export const tome: Kit = {
  color: SKY,
  skills: [
    sk(0, 'กระสุนเวท', '✨', 'กระสุนเวท 5 ลูกติดตามเป้า', ({ yaw, m, col }) => act('cast', 0.6, 0.2, () => { const t = nearest(20, yaw, 0.8); for (let i = -2; i <= 2; i++) shoot({ yaw: yaw + i * 0.4, shape: mote(), speed: 19, homing: t, mult: m / 5, color: col }); sfx('skill'); })),
    sk(1, 'อัญเชิญภูต', '🧚', 'ภูตแสงบินตาม ยิง 6 นัด', ({ m, col }) => act('cast', 0.6, 0.2, () => {
      const f = group(mesh(new THREE.SphereGeometry(0.2, 10, 8), '#ffffff', 1, 2), mesh(new THREE.SphereGeometry(0.34, 10, 8), col, 0.45)); const wings = [-1, 1].map((s) => { const w = mesh(new THREE.CircleGeometry(0.4, 12), col, 0.7); w.scale.set(1, 0.55, 1); w.position.x = s * 0.45; f.add(w); return w; });
      let n = 0; G.scene.add(f); f.position.copy(at(0, 0, 2.4)); sfx('pickup');
      during(6.4, (_dt, t) => { const want = at(G.pl.yaw, -0.3, 2.2 + Math.sin(t * 4) * 0.15, 1); f.position.lerp(want, 0.15); wings.forEach((w, i) => (w.rotation.y = Math.sin(t * 25) * (i ? -0.8 : 0.8)));
        if (n < 6 && t >= 0.5 + n) { const e = nearest(18); if (e) { n++; const from = f.position.clone(); const to = chest(e); beamLine(from, to, 0.06, col, 0.25, 0.95); burst(to, col, 12); strike([e], m / 6, { kb: 0.3, stg: 6 }); sfx('skill'); } } }, () => { burst(f.position, col, 14); G.scene.remove(f); f.traverse((o: any) => { o.geometry?.dispose(); o.material?.dispose(); }); });
    })),
    sk(2, 'วงฮีล', '💚', 'วงเวทรักษา ฟื้น HP รวม 30% ใน 6 วิ (ไม่ทำดาเมจ)', () => act('cast', 0.7, 0.2, () => {
      const c = ppos().clone(); warnCircle(c, 4, '#7dffc0', 6.2); pillarOfLight(c, 0.8, 4, '#baffdd', 0.7); sfx('potion');
      every(6, 1, () => { if (dist2(ppos(), c) < 4.2) { const v = Math.round(G.pl.maxHp * 0.05); G.pl.hp = Math.min(G.pl.maxHp, G.pl.hp + v); G.fx.float(at(0, 0, 2.3), '+' + v, 'gold'); } for (let i = 0; i < budget(14); i++) G.fx.add.emit(c.x + rnd(-3, 3), c.y + 0.2, c.z + rnd(-3, 3), 0, rnd(1, 2.2), 0, 0.9, 0.22, 0.4, 1, 0.7, 1, 0, 0); shock(c, 4, '#7dffc0', 0.6); }, 0.3);
    }, { armor: true }), 14, 0),
    sk(3, 'โซ่พันธนาการ', '🔗', 'โซ่ผุดจากพื้น ตรึงศัตรู', ({ yaw, m, col }) => act('cast', 0.7, 0.22, () => {
      const c = aimPoint(yaw, 14); warnCircle(c, 5, col, 1.6); sfx('parry'); const list = inRadius(c, 5);
      for (const e of list) { stun(e, 3); const p = e.pos; for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.7; chainLinks(new V3(p.x + Math.cos(a) * 2, p.y, p.z + Math.sin(a) * 2), chest(e), col, 2); } }
      for (let i = 0; i < 6; i++) { const a = i * 1.05; chainLinks(new V3(c.x + Math.cos(a) * 4.6, c.y, c.z + Math.sin(a) * 4.6), new V3(c.x, c.y + 0.4, c.z), col, 1.6); }
      every(4, 0.35, () => { blast(c, 5, m / 4, { kb: 0, stg: 15 }); shock(c, 5, col, 0.3); sfx('hit'); }, 0.15);
    })),
    sk(4, 'พายุหน้ากระดาษ', '📄', 'พายุหน้าคัมภีร์หมุนเฉือน', ({ yaw, m, col }) => act('cast', 0.7, 0.22, () => {
      const c = aimPoint(yaw); const g = group(); const n = Math.max(14, budget(40)); for (let i = 0; i < n; i++) { const p = pageShape(); const r = rnd(0.8, 4.2), a = rnd(0, 6.28); p.userData = { r, a, h: rnd(0.3, 3.6), s: rnd(4, 8) }; g.add(p); }
      place(g, c); sfx('tempest'); show(g, 2.8, (k) => g.children.forEach((p) => { const d = p.userData; const a = d.a + k * d.s * 2.5; p.position.set(Math.cos(a) * d.r, d.h + Math.sin(a * 2) * 0.2, Math.sin(a) * d.r); p.rotation.set(a, -a, a * 0.5); })); warnCircle(c, 4.6, col, 2.8);
      every(10, 0.25, () => { blast(c, 4.6, m / 10, { kb: 0.2, stg: 7 }); sfx('swing'); }, 0.2);
    })),
    sk(5, 'อัญเชิญมังกร', '🐲', 'ท่าไม้ตาย: มังกรเวทลงมาพ่นลมหายใจ', ({ yaw, m, col }) => act('cast', 1.8, 0.2, () => {
      const c = aimPoint(yaw, 18, 9); screenDim(3.6, 0.5); zoomOut(3.6, 8); warnCircle(c, 6.5, col, 3.3); sfx('ult');
      const d = dragonBody(col); const home = new V3(c.x - Math.sin(yaw) * 5, c.y + 6.5, c.z - Math.cos(yaw) * 5); place(d, home, yaw); d.rotation.order = 'YXZ';
      show(d, 3.4, (k) => { const inK = Math.min(1, k * 4); d.position.set(home.x, home.y + (1 - inK) * 9 + Math.sin(k * 14) * 0.3, home.z); d.rotation.x = 0.45 * inK; d.children.forEach((s, i) => { if (i > 0 && i < 16) s.position.x = Math.sin(k * 22 - i * 0.5) * 0.6; }); if (i0 < 10 && k > 0.3 + i0 * 0.055) breathe(); });
      let i0 = 0; const breathe = () => { i0++; const mouth = d.position.clone().add(new V3(Math.sin(yaw) * 1.2, -0.6, Math.cos(yaw) * 1.2)); beamLine(mouth, new V3(c.x + rnd(-1.5, 1.5), c.y, c.z + rnd(-1.5, 1.5)), 0.55, i0 % 2 ? col : '#ffffff', 0.28, 0.75); blast(c, 6.5, m / 10, { kb: 1, stg: 20 }); shock(c, 6.5, col, 0.35); burst(new V3(c.x, c.y + 0.5, c.z), col, 20, 9); shake(0.5); sfx('thunder'); };
    }, { armor: true })),
  ],
};

function shieldShape(s = 1) { const body = mesh(new THREE.CircleGeometry(0.75 * s, 24), SUN, 0.85); const rim = mesh(new THREE.TorusGeometry(0.75 * s, 0.09 * s, 8, 28), '#fff0a0', 1); const boss = mesh(new THREE.SphereGeometry(0.2 * s, 10, 8), '#ffffff', 0.95, 2); const cr = mesh(new THREE.RingGeometry(0.34 * s, 0.46 * s, 4), '#fff6c0', 0.95); cr.position.z = 0.02; return group(body, rim, boss, cr); }
export const shield: Kit = {
  color: SUN,
  skills: [
    sk(0, 'กระแทกโล่', '🛡️', 'กระแทกด้วยโล่แสง ทำให้มึน', ({ yaw, m, col }) => act('punchL', 0.6, 0.18, () => {
      stepIn(yaw);
      const s = shieldShape(2); show(s, 0.32, (k) => place(s, at(yaw, 0.8 + Math.min(1, k * 2.5) * 1.6, 1.1), yaw)); shock(at(yaw, 2), 2.8, col, 0.35); for (const e of inCone(yaw, 3.2, 140)) stun(e, 1.2); strike(inCone(yaw, 3.2, 140), m, { kb: 6, stg: 55, heavy: true }); sfx('block'); shake(0.45);
    }, { armor: true })),
    sk(1, 'ขว้างโล่', '🥏', 'ขว้างโล่หมุนไปกลับ', ({ yaw, m, col }) => act('cast', 0.5, 0.2, () => { const s = shieldShape(1.15); s.rotation.x = -Math.PI / 2; boomerang(group(s), yaw, 12, 1.15, 1.2, 1.4, m / 2, col); sfx('swing2'); })),
    sk(2, 'ตั้งการ์ดสะท้อน', '🪞', 'การ์ด 5 วิ ลดดาเมจ 70% สะท้อน 50% (ไม่ทำดาเมจ)', () => act('cast', 0.4, 0.1, () => {
      const g = group(hexShield(SUN, 0.9), hexShield(SUN, 0.9), hexShield(SUN, 0.9)); G.scene.add(g); sfx('block');
      setGuard(5, 0.7, 0.5, () => true, () => { g.position.copy(ppos()); g.rotation.y += 0.03; g.children.forEach((h, i) => { const a = (i * 6.28) / 3; h.position.set(Math.sin(a) * 1.2, 1.1, Math.cos(a) * 1.2); h.rotation.y = a; }); }, () => { G.scene.remove(g); g.traverse((o: any) => { o.geometry?.dispose(); o.material?.dispose(); }); });
    }), 10, 0),
    sk(3, 'พุ่งชน', '🐏', 'พุ่งชนด้วยโล่แสง', ({ yaw, m, col }) => {
      const done = new Set<any>(); let on = false; const s = shieldShape(1.8); sfx('rush');
      return dash('dashatk', yaw, 9, 0.35, 0.6, () => { if (!on) { on = true; show(s, 0.48, () => place(s, at(yaw, 1.1, 1.1), yaw)); } shock(ppos(), 1.1, col, 0.2); for (const e of inRadius(at(yaw, 0.9), 1.8)) if (!done.has(e)) { done.add(e); strike([e], m, { kb: 10, stg: 60, heavy: true }); stun(e, 1); burst(chest(e), col, 22); shake(0.45); } });
    }),
    sk(4, 'โดมป้องกัน', '🔆', 'โดม 6 วิ อยู่ในโดมลดดาเมจ 60% (ไม่ทำดาเมจ)', () => act('cast', 0.6, 0.2, () => {
      const c = ppos().clone(); const d = domeShape(SUN, 3.8); place(d, c); G.scene.add(d); sfx('parry'); shock(c, 4.2, SUN);
      let t0 = 0; setGuard(6, 0.6, 0, () => dist2(ppos(), c) < 3.9, (dt) => { t0 += dt; d.rotation.y += dt * 0.4; d.scale.setScalar(Math.min(1, t0 * 5)); }, () => { G.scene.remove(d); d.traverse((o: any) => { o.geometry?.dispose(); o.material?.dispose(); }); shards(new V3(c.x, c.y + 2, c.z), SUN, 14, 0.2); });
    }), 18, 0),
    sk(5, 'ป้อมปราการแสง', '🏰', 'ท่าไม้ตาย: กำแพงแสง 8 วิ กันดาเมจ 80% และทำลายศัตรู', ({ m, col }) => act('cast', 1, 0.2, () => {
      const c = ppos().clone(); screenDim(1.8, 0.4); zoomOut(2.6, 7); screenFlash('#fff4b0', 0.6, 0.4); sfx('ult'); warnCircle(c, 7.5, col, 8);
      const fort = group(); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.28; const tower = group(mesh(new THREE.BoxGeometry(1, 4, 0.7), col, 0.32), mesh(new THREE.ConeGeometry(0.75, 1.3, 4), '#fff0a0', 0.85), mesh(new THREE.BoxGeometry(3.6, 2.2, 0.15), col, 0.12)); tower.children[0].position.y = 2; tower.children[1].position.y = 4.6; tower.children[2].position.set(2.2, 1.1, 0); tower.position.set(Math.sin(a) * 6.5, 0, Math.cos(a) * 6.5); tower.rotation.y = a; fort.add(tower); }
      const dome = domeShape(SUN, 6.8); fort.add(dome); place(fort, c); G.scene.add(fort); let t0 = 0;
      setGuard(8, 0.8, 0.3, () => dist2(ppos(), c) < 7, (dt) => { t0 += dt; fort.scale.y = Math.min(1, t0 * 2.5); dome.rotation.y += dt * 0.3; }, () => { G.scene.remove(fort); fort.traverse((o: any) => { o.geometry?.dispose(); o.material?.dispose(); }); });
      every(12, 0.6, (i) => { blast(c, 7.5, m / 12, { kb: i % 4 === 0 ? 3 : 0.3, stg: 16 }); shock(c, 7.5, i % 2 ? '#fff6c0' : col, 0.5); for (const e of targets()) if (dist2(e.pos, c) < 7.5) pillarOfLight(e.pos, 0.35, 6, col, 0.35); shake(0.2); sfx('parry'); }, 0.4);
    }, { armor: true })),
  ],
};
void crescentShape; void temp; void solid; void glowDust; void during; void vortex; void spin; void yawTo; void burst;
