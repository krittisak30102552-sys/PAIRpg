// ============ ธนู (เขียว) · ค้อน (น้ำตาล) · มีดคู่ (ม่วงดำ) ============
import {
  Kit, sk, act, G, V3, THREE, rnd, ppos, dirOf, at, yawTo, chest, nearest, aimPoint, inRadius, inCone, strike, blast, shake, later, every, during, slide, teleport, dash, leap,
  temp, mesh, solid, group, place, show, crescentShape, warnCircle, shock, pillarOfLight, burst, shards, slash, beamLine, crack, vortex, spin, shoot, explode, boomerang, powerBuff, screenFlash, screenDim, zoomOut, smoke, stun, sfx, budget, glowDust, targets, dist2, run,
} from './skillkit';

const GREEN = '#35e06a', BROWN = '#c07a38', DARK = '#7b2fd0';

export function arrowShape(color: string, s = 1) {
  const shaft = mesh(new THREE.CylinderGeometry(0.03 * s, 0.03 * s, 1.1 * s, 6), '#e8ffe8', 1, 2); shaft.rotation.x = Math.PI / 2;
  const head = mesh(new THREE.ConeGeometry(0.12 * s, 0.32 * s, 6), color, 1); head.rotation.x = Math.PI / 2; head.position.z = 0.65 * s;
  const f1 = mesh(new THREE.PlaneGeometry(0.22 * s, 0.3 * s), color, 0.8); f1.rotation.x = Math.PI / 2; f1.position.z = -0.45 * s; const f2 = f1.clone(); f2.rotation.y = Math.PI / 2;
  return group(shaft, head, f1, f2);
}
function dragonShape(color: string, n = 16) {
  const g = group(); const head = group(mesh(new THREE.ConeGeometry(0.55, 1.4, 8), color, 0.95), mesh(new THREE.SphereGeometry(0.12, 6, 6), '#ffffff', 1, 3), mesh(new THREE.SphereGeometry(0.12, 6, 6), '#ffffff', 1, 3));
  head.children[0].rotation.x = Math.PI / 2; head.children[1].position.set(0.25, 0.25, 0.15); head.children[2].position.set(-0.25, 0.25, 0.15);
  for (const x of [-0.3, 0.3]) { const horn = mesh(new THREE.ConeGeometry(0.1, 0.9, 5), '#f4ffd8', 0.95); horn.position.set(x, 0.5, -0.5); horn.rotation.x = -1; head.add(horn); }
  g.add(head);
  for (let i = 1; i < n; i++) { const s = mesh(new THREE.DodecahedronGeometry(0.46 * (1 - (i / n) * 0.75), 0), color, 0.8); const fin = mesh(new THREE.ConeGeometry(0.1, 0.5 * (1 - i / n) + 0.15, 4), '#eaffea', 0.8); fin.position.y = 0.42 * (1 - (i / n) * 0.7); s.add(fin); s.position.z = -i * 0.55; g.add(s); }
  return g;
}
const wiggle = (g: THREE.Object3D, t: number) => g.children.forEach((c, i) => { c.position.x = Math.sin(t * 12 - i * 0.55) * 0.5 * Math.min(1, i / 4); c.position.y = Math.cos(t * 9 - i * 0.45) * 0.22 * Math.min(1, i / 4); });

export const bow: Kit = {
  color: GREEN,
  skills: [
    sk(0, 'ธนูทะลุ', '➶', 'ลูกธนูแสงดอกใหญ่ ทะลุทุกตัว', ({ yaw, m, col }) => act('bowshot', 0.55, 0.16, () => {
      shoot({ yaw, shape: arrowShape(col, 2.1), speed: 38, range: 22, radius: 0.7, mult: m, pierce: true, color: col }); shock(at(yaw, 1), 1.6, col, 0.3); sfx('swing2'); shake(0.2);
    })),
    sk(1, 'ยิงสามดอก', '🔱', 'ธนู 3 ดอกกระจายแล้วโค้งเข้าเป้า', ({ yaw, m, col }) => act('bowshot', 0.55, 0.16, () => {
      const t = nearest(20, yaw, 0.7); for (const o of [-0.45, 0, 0.45]) shoot({ yaw: yaw + o, shape: arrowShape(col, 1.2), speed: 25, range: 22, homing: t, mult: m / 3, color: col }); sfx('swing2');
    })),
    sk(2, 'กระโดดถอยยิง', '🦘', 'กระโดดถอยหลังพร้อมยิงสวน', ({ yaw, m, col }) => {
      const t = nearest(20, yaw, 0.7); let shot = false;
      const c = leap('bowshot', at(yaw, -5), 1.8, 0.45, 0.7, () => { smoke(ppos(), 8); });
      const u0 = c.update!; c.update = (dt, u) => { u0(dt, u); if (!shot && u >= 0.22) { shot = true; shoot({ yaw, shape: arrowShape(col, 1.7), speed: 34, homing: t, mult: m, color: col, y: 1.6 }); shock(ppos(), 2, col); sfx('rush'); } };
      return c;
    }),
    sk(3, 'กับดักเถาวัลย์', '🌿', 'วางกับดัก เถาวัลย์รัดและทำให้ติดกับ', ({ yaw, m, col }) => act('cast', 0.6, 0.2, () => {
      const c = aimPoint(yaw, 12, 5); const seed = group(mesh(new THREE.TorusKnotGeometry(0.55, 0.07, 40, 5, 2, 5), col, 0.9), mesh(new THREE.RingGeometry(2.6, 2.8, 36), col, 0.7)); seed.children.forEach((x) => (x.rotation.x = -Math.PI / 2)); place(seed, new V3(c.x, c.y + 0.15, c.z));
      let sprung = false; temp(seed, 6, (_k, dt) => { seed.children[0].rotation.z += dt * 2; seed.visible = !sprung; });
      sfx('windup');
      run((_dt, t) => {
        const list = inRadius(c, 2.8); if (!list.length || t < 0.3) return t >= 6;
        sprung = true; for (const e of list) stun(e, 2);
        const vines = group(); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28; const pts = [0, 0.33, 0.66, 1].map((k) => new V3(Math.cos(a + k * 3) * (1.7 - k * 1.1), k * 2.4, Math.sin(a + k * 3) * (1.7 - k * 1.1))); vines.add(solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.09, 5), i % 2 ? 0x2f8a3a : 0x55d060)); }
        place(vines, c); show(vines, 1.9, (k) => { vines.scale.y = Math.min(1, k * 7); vines.rotation.y = k * 1.5; });
        every(5, 0.3, () => { blast(c, 3, m / 5, { kb: 0, stg: 12 }); burst(new V3(c.x, c.y + 1, c.z), col, 8); }); sfx('hit'); return true;
      });
    })),
    sk(4, 'ฝนธนู', '🌧️', 'ห่าธนูตกเป็นวง 10 ระลอก', ({ yaw, m, col }) => act('bowshot', 0.8, 0.2, () => {
      const c = aimPoint(yaw); warnCircle(c, 4.2, col, 2.6); beamLine(at(yaw, 0.6, 1.6), new V3(c.x, c.y + 12, c.z), 0.06, col, 0.4); sfx('skill');
      every(10, 0.2, () => {
        for (let i = 0; i < budget(9); i++) { const a = rnd(0, 6.28), r = Math.sqrt(Math.random()) * 4; const p = new V3(c.x + Math.cos(a) * r, c.y, c.z + Math.sin(a) * r); const ar = arrowShape(col, 1); ar.rotation.x = Math.PI / 2; ar.position.set(p.x, p.y + 9, p.z); temp(ar, 0.55, (k) => { ar.position.y = p.y + 0.5 + Math.max(0, 9 * (1 - k * 2.4)); if (k > 0.8) ar.visible = false; }); }
        later(0.22, () => { blast(c, 4.2, m / 10, { kb: 0.3, stg: 8 }); sfx('hit'); });
      }, 0.4);
    })),
    sk(5, 'ธนูมังกร', '🐉', 'ท่าไม้ตาย: มังกรแสงพุ่งกวาดทั้งแนว', ({ yaw, m, col }) => { let intro = false; return act('bowshot', 1.5, 0.75, () => {
      const d = dragonShape(col, 20); d.scale.setScalar(1.8); const from = at(yaw, 1.5, 1.6); place(d, from, yaw); const done = new Set<any>(); sfx('boom'); screenFlash('#c8ffd8', 0.5, 0.3); G.shake = 0.9;
      show(d, 1.4, (k) => {
        const dist = k * 32; d.position.set(from.x + Math.sin(yaw) * dist, from.y, from.z + Math.cos(yaw) * dist); wiggle(d, k * 1.4); G.shake = Math.max(G.shake, 0.3);
        glowDust(d.position, [0.3, 1, 0.5], 8, 1.1, 0.6, 0.35); if (Math.random() < 0.5) shock(new V3(d.position.x, ppos().y, d.position.z), 3, col, 0.35);
        for (const e of targets()) if (!done.has(e) && dist2(e.pos, d.position) < 3 + e.def.radius) { done.add(e); strike([e], m, { kb: 12, stg: 120, heavy: true }); explode(e.pos.clone(), 3, 0, col); }
      });
    }, { armor: true, speed: 0.3, update: () => { if (!intro) { intro = true; screenDim(2.4, 0.45); zoomOut(2.3, 4); warnCircle(ppos(), 2.6, col, 0.8); pillarOfLight(ppos(), 1, 6, col, 0.8); sfx('ult'); } } }); }),
  ],
};

function hammerShape(s = 1) { const h = solid(new THREE.BoxGeometry(1.1 * s, 0.65 * s, 0.65 * s), 0x9a8470); const band = mesh(new THREE.BoxGeometry(0.3 * s, 0.72 * s, 0.72 * s), BROWN, 1); const grip = solid(new THREE.CylinderGeometry(0.09 * s, 0.09 * s, 1.2 * s, 8), 0x5a3820); grip.position.y = -0.8 * s; return group(h, band, grip); }
const rocks = (p: THREE.Vector3, n: number, size = 0.24) => { shards(p, BROWN, n, size, 0x7a5a3c); smoke(p, n, 0.5, 0.4, 0.3); };
export const hammer: Kit = {
  color: BROWN,
  skills: [
    sk(0, 'ทุบพื้น', '💢', 'ทุบพื้นด้านหน้าให้แตก', ({ yaw, m, col }) => act('heavy', 0.85, 0.42, () => {
      const c = at(yaw, 2); shock(c, 3.8, col); rocks(c, 16); for (let i = -2; i <= 2; i++) crack(at(yaw, 1.2), yaw + i * 0.45, 3.6, '#ffb060', 1.2, 0.35, false); blast(c, 3.4, m, { kb: 5, stg: 45 }); sfx('boom'); shake(0.7);
    }, { armor: true })),
    sk(1, 'ขว้างค้อน', '🔨', 'ขว้างค้อนหมุนไปแล้ววนกลับ', ({ yaw, m, col }) => act('cast', 0.5, 0.2, () => { const h = hammerShape(1.2); h.rotation.z = Math.PI / 2; boomerang(group(h), yaw, 11, 1.1, 0.8, 1.3, m / 2, col); sfx('swing2'); })),
    sk(2, 'พุ่งชน', '🐂', 'พุ่งชนพร้อมหัวหินนำ ทำให้มึน', ({ yaw, m, col }) => {
      const ram = group(); for (let i = 0; i < 5; i++) { const c = solid(new THREE.ConeGeometry(0.35, 1.1, 5), i % 2 ? 0x8a6a48 : 0xa8865c); c.rotation.x = Math.PI / 2; const a = (i / 5) * 6.28; c.position.set(Math.cos(a) * 0.6, Math.sin(a) * 0.6, i ? 0 : 0.3); ram.add(c); } ram.add(mesh(new THREE.TorusGeometry(1.1, 0.08, 6, 24), col, 0.9));
      const done = new Set<any>(); let on = false; sfx('rush');
      return dash('dashatk', yaw, 9, 0.4, 0.65, () => { if (!on) { on = true; place(ram, ppos(), yaw); show(ram, 0.5, () => ram.position.copy(at(yaw, 1.1, 1))); } smoke(ppos(), 2, 0.5, 0.4, 0.3); for (const e of inRadius(at(yaw, 0.8), 1.8)) if (!done.has(e)) { done.add(e); strike([e], m, { kb: 9, stg: 60, heavy: true }); stun(e, 1.2); rocks(chest(e), 8, 0.18); shake(0.5); } });
    }),
    sk(3, 'คำรามเพิ่มพลัง', '🦁', 'บัฟพลังโจมตี +30% นาน 8 วิ (ไม่ทำดาเมจ)', () => act('cast', 0.7, 0.15, () => {
      sfx('bossroar'); powerBuff(1.3, 8, '#ffb060'); every(3, 0.14, () => shock(ppos(), 5, '#ffb060', 0.5)); pillarOfLight(ppos(), 0.9, 4, BROWN, 0.8); burst(at(0, 0, 1.2), '#ffb060', 40, 8); shake(0.5); G.ui.toast('พลังโจมตี +30% (8 วิ)', 'good');
    }, { armor: true }), 14, 0),
    sk(4, 'เสาหินผุด', '🪨', 'เสาหินผุดเรียงเป็นแนว', ({ yaw, m, col }) => act('heavy', 0.95, 0.42, () => {
      const done = new Set<any>(); sfx('boom');
      every(6, 0.11, (i) => { const p = at(yaw, 2 + i * 1.9); const h = 2.2 + i * 0.25; const col3 = group(solid(new THREE.CylinderGeometry(0.45, 0.75, h, 6), 0x8a6c4e), solid(new THREE.ConeGeometry(0.45, 0.7, 6), 0xb8966c), mesh(new THREE.TorusGeometry(0.85, 0.07, 5, 20), col, 0.9)); col3.children[1].position.y = h / 2 + 0.35; col3.children[2].rotation.x = Math.PI / 2; col3.children[2].position.y = -h / 2 + 0.1; place(col3, p, rnd(0, 6));
        show(col3, 1.3, (k) => { col3.position.y = p.y + h / 2 - h * (1 - Math.min(1, k * 9)) - Math.max(0, k - 0.75) * h * 3; }); rocks(p, 6); shake(0.3); for (const e of inRadius(p, 1.5)) if (!done.has(e)) { done.add(e); strike([e], m, { kb: 6, stg: 50, heavy: true }); } });
    }, { armor: true })),
    sk(5, 'แผ่นดินถล่ม', '🌋', 'ท่าไม้ตาย: กระโดดทุบ พื้นถล่ม 3 ระลอก', ({ yaw, m, col }) => {
      screenDim(2.6, 0.4); zoomOut(2.6, 6); sfx('ult'); warnCircle(at(yaw, 2), 10, col, 1.2);
      const to = at(yaw, 2); const c = leap('heavy', to, 4.5, 0.85, 1.7, () => {
        const o = ppos().clone(); G.shake = 1.6; G.hitstop = 0.12; screenFlash('#ffd8a8', 0.55, 0.35); for (let i = 0; i < 9; i++) crack(o, (i / 9) * 6.28, 10, '#ff9a3a', 2, 0.8, false);
        every(3, 0.28, (w) => { const r = 3.5 + w * 3; shock(o, r, w % 2 ? '#ffd8a8' : col, 0.6); for (let i = 0; i < 8 + w * 3; i++) { const a = (i / (8 + w * 3)) * 6.28; const p = new V3(o.x + Math.cos(a) * r * 0.85, o.y, o.z + Math.sin(a) * r * 0.85); const s = solid(new THREE.ConeGeometry(0.55, rnd(1.6, 3), 5), 0x7a5c40); place(s, p, rnd(0, 6)); show(s, 1.1, (k) => { s.position.y = p.y - 1.4 + Math.min(1, k * 7) * 2.2 - Math.max(0, k - 0.7) * 5; }); if (i % 3 === 0) rocks(p, 3, 0.35); } blast(o, r, m / 3, { kb: 6, stg: 100, heavy: true }); sfx('boom'); G.shake = Math.max(G.shake, 0.9); });
      });
      c.sample = (u) => (u < 0.8 ? Math.min(u * 0.4, 0.3) : 0.3 + (u - 0.8)); return c;
    }),
  ],
};

const knife = (col: string) => { const b = mesh(new THREE.ConeGeometry(0.08, 0.55, 4), '#eadcff', 1, 2); b.rotation.x = Math.PI / 2; const h = mesh(new THREE.BoxGeometry(0.06, 0.06, 0.25), col, 1); h.position.z = -0.4; return group(b, h); };
/** ร่างเงา: สำเนาโมเดลผู้เล่นโปร่งแสงสีเข้ม */
function shade(color: number, opacity: number) {
  const g = G.pl.rig.root.clone(true); const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }); const rm: THREE.Object3D[] = [];
  g.traverse((o: any) => { if (o.isMesh) { if (o.userData.outline || o.userData.blob) rm.push(o); else o.material = m; } }); rm.forEach((o) => o.parent?.remove(o)); G.scene.add(g); return { g, m, dispose: () => { G.scene.remove(g); m.dispose(); } };
}
export const dagger: Kit = {
  color: DARK,
  skills: [
    sk(0, 'วาร์ปหลัง', '🌘', 'วาร์ปไปหลังศัตรูแล้วฟันกากบาท', ({ yaw, m, col }) => {
      const t = nearest(14, yaw, 1.4); if (!t) return 'ไม่มีเป้าหมายในระยะ';
      return act('a1', 0.55, 0.12, () => { G.spawnGhost(0x6a20b0); const y = yawTo(ppos(), t.pos); const d = dist2(ppos(), t.pos); teleport(at(y, d + 1.3)); G.pl.yaw = yawTo(ppos(), t.pos); G.pl.invuln = 0.5; const p = chest(t); slash(p, G.pl.yaw, 0.8, col, 3); slash(p, G.pl.yaw, -0.8, col, 3); smoke(ppos(), 8, 0.15, 0.05, 0.25); strike([t], m, { kb: 2, stg: 30 }); sfx('crit'); });
    }),
    sk(1, 'ปามีด', '🔪', 'ปามีด 5 เล่มโค้งเข้าเป้า', ({ yaw, m, col }) => act('cast', 0.5, 0.18, () => { const t = nearest(18, yaw, 0.7); for (let i = -2; i <= 2; i++) shoot({ yaw: yaw + i * 0.28, shape: knife(col), speed: 27, homing: t, mult: m / 5, color: col }); sfx('swing'); })),
    sk(2, 'ร่างแยก', '👥', 'สร้างร่างแยก 2 ร่าง ช่วยโจมตี 4 วิ', ({ m, col }) => act('cast', 0.5, 0.15, () => {
      sfx('rush');
      for (const side of [-1, 1]) {
        const s = shade(0x5a1f9a, 0.72); let n = 0; s.g.position.copy(at(G.pl.yaw, 0.5, 0, side * 2)); smoke(s.g.position, 8, 0.2, 0.1, 0.3);
        during(4.4, (_dt, t) => {
          const e = nearest(14); if (e) { const tx = e.pos.x + side * 1.3, tz = e.pos.z + 0.7; s.g.position.x += (tx - s.g.position.x) * 0.15; s.g.position.z += (tz - s.g.position.z) * 0.15; s.g.rotation.y = yawTo(s.g.position, e.pos); }
          if (n < 5 && t >= 0.6 + n * 0.75 + (side > 0 ? 0.3 : 0)) { n++; const v = nearest(14); if (v) { strike([v], m / 10, { kb: 0.5, stg: 6 }); slash(chest(v), s.g.rotation.y, side * rnd(0.4, 1.1), col, 2.4); sfx('swing'); } }
        }, () => { burst(new V3(s.g.position.x, s.g.position.y + 1, s.g.position.z), col, 16); s.dispose(); });
      }
    })),
    sk(3, 'ล่องหน', '🫥', 'หายตัว 4 วิ ศัตรูไม่เล็ง และพลังโจมตี +40%', () => act('cast', 0.4, 0.12, () => {
      sfx('rush'); smoke(ppos(), 24, 0.18, 0.08, 0.3); G.pl.stealth = true; G.pl.dmgBuff = 1.4; const s = shade(0x9a60ff, 0.22);
      during(4, () => { G.pl.rig.root.visible = false; s.g.position.copy(G.pl.rig.root.position); s.g.rotation.copy(G.pl.rig.root.rotation); if (Math.random() < 0.3) glowDust(at(0, 0, 1), [0.5, 0.2, 0.8], 1, 0.6, 0.5, 0.2); }, () => { G.pl.stealth = false; G.pl.dmgBuff = 1; G.pl.rig.root.visible = true; s.dispose(); smoke(ppos(), 10, 0.18, 0.08, 0.3); });
    }), 14, 0),
    sk(4, 'ฟันรัว', '⚔️', 'ฟันรัว 12 ครั้งด้านหน้า', ({ yaw, m, col }) => {
      let n = 0;
      return { clip: 'a1', dur: 1.35, armor: true, sample: (u) => (u * 4) % 0.45 + 0.1, update: (_dt, u) => { if (n < 12 && u >= 0.1 + n * 0.095) { n++; const p = at(yaw, 2, rnd(0.6, 1.8), rnd(-0.8, 0.8)); slash(p, yaw, rnd(-1.4, 1.4), n % 3 ? col : '#d8b0ff', 3.2, 0.2); burst(p, col, 6); strike(inCone(yaw, 3.8, 150), m / 12, { kb: n === 12 ? 6 : 0.2, stg: 6 }); sfx('swing'); } } };
    }),
    sk(5, 'เงาสังหารทั้งสนาม', '🌑', 'ท่าไม้ตาย: เงาฟันศัตรูทุกตัวในสนาม', ({ m, col }) => act('cast', 1.9, 0.25, () => {
      sfx('ult'); screenDim(2.3, 0.72); zoomOut(2.3, 6); warnCircle(ppos(), 12, col, 1.8); G.pl.invuln = 2;
      every(6, 0.2, (i) => {
        const list = targets().filter((e) => dist2(e.pos, ppos()) < 24);
        list.forEach((e) => { const a = i * 2.1; const s = shade(0x12001f, 0.85); s.g.position.set(e.pos.x + Math.cos(a) * 1.8, e.pos.y, e.pos.z + Math.sin(a) * 1.8); s.g.rotation.y = yawTo(s.g.position, e.pos); during(0.3, (_d, t) => { s.m.opacity = 0.85 * (1 - t / 0.3); }, s.dispose); slash(chest(e), s.g.rotation.y, rnd(-1.3, 1.3), col, 4.5, 0.4); burst(chest(e), col, 10); });
        strike(list, m / 6, { kb: 0.3, stg: 20 }); sfx('crit'); shake(0.35); if (i === 5) { screenFlash('#c080ff', 0.6, 0.3); list.forEach((e) => { shock(e.pos, 3.5, col); slash(chest(e), 0, 0.78, '#e0c0ff', 6, 0.6); slash(chest(e), 0, -0.78, '#e0c0ff', 6, 0.6); }); G.shake = 1; }
      }, 0.3);
    }, { armor: true })),
  ],
};
void dirOf; void slide; void crescentShape; void spin; void vortex; void pillarOfLight;
