// ============ ดาบ (ฟ้า) · เครื่องยิง (ส้ม) · คทาเวท (ม่วง) ============
import {
  Kit, sk, act, G, V3, THREE, rnd, ppos, dirOf, at, yawTo, chest, nearest, aimPoint, inRadius, inCone, inLine, strike, blast, shake, later, every, during, slide, teleport, dash,
  temp, mesh, solid, group, place, show, crescentShape, swordShape, warnCircle, shock, pillarOfLight, burst, shards, slash, beamLine, crack, vortex, spin, hexShield, fall, shoot, explode, screenFlash, screenDim, zoomOut, smoke, stun, sfx, budget, glowDust, targets, dist2, clamp,
} from './skillkit';

const BLUE = '#3fb8ff', ORANGE = '#ff8a1e', PURPLE = '#a45cff';

export const sword: Kit = {
  color: BLUE,
  skills: [
    sk(0, 'คลื่นดาบ', '🌊', 'ฟันแนวขวาง ส่งคลื่นจันทร์เสี้ยวทะลุศัตรู', ({ yaw, m, col }) => act('skillslash', 0.6, 0.3, () => {
      slash(at(yaw, 1.1, 1.1), yaw, 0.05, col, 3.2);
      const wave = crescentShape(col, 2.1); for (let i = 1; i <= 3; i++) { const t = crescentShape(col, 2.1 - i * 0.22); t.position.z = -i * 0.5; t.traverse((o: any) => { if (o.material) o.material.opacity *= 0.32 / i; }); wave.add(t); }
      shoot({ yaw, shape: wave, speed: 20, range: 17, radius: 1.6, mult: m, pierce: true, color: col, y: 0.95, onHit: (_e, p) => { shards(p, col, 7, 0.13); } });
      sfx('skill'); shake(0.2);
    })),
    sk(1, 'พุ่งฟัน', '💨', 'พุ่งเร็วทิ้งเงา 3 ร่าง รอยฟันระเบิดตามหลัง 0.5 วิ', ({ yaw, m, col }) => {
      let g = 0; sfx('rush');
      return dash('dashatk', yaw, 8, 0.2, 0.45, (u) => { if (g < 3 && u >= g * 0.06) { g++; G.spawnGhost(0x2fa8ff); } }, (start) => {
        const end = ppos().clone(); const len = dist2(start, end); const lift = new V3(0, 1, 0);
        beamLine(start.clone().add(lift), end.clone().add(lift), 0.05, '#cfefff', 0.6, 1);
        later(0.5, () => {
          for (let i = 0; i < 5; i++) { const p = start.clone().lerp(end, (i + 0.5) / 5).add(lift); slash(p, yaw + Math.PI / 2, i % 2 ? 0.8 : -0.8, col, 2.6); burst(p, col, 8); }
          strike(inLine(start, yaw, len + 0.5, 1.5), m, { kb: 4, stg: 30 }); sfx('crit'); shake(0.3);
        });
      });
    }),
    sk(2, 'หมุนฟัน', '🌀', 'หมุนตัว 2 รอบ วงแหวนคมดาบ ลมและฝุ่น', ({ yaw, m, col }) => {
      const ring = group(); let ready = false, n = 0;
      for (let i = 0; i < 4; i++) { const c = crescentShape(col, 3.3, 1.2); c.rotation.y = (i * Math.PI) / 2; ring.add(c); }
      return { clip: 'a4', dur: 1.0, armor: true, move: 2.2, update: (dt, u) => {
        if (!ready) { ready = true; sfx('tempest'); const wind = vortex('#bfe8ff', 2.6, 1.7, 5); show(ring, 1.0, () => { ring.position.copy(ppos()).y += 1; }); show(wind, 1.0, (_k, d) => { wind.position.copy(ppos()); spin(wind, d, 12); }); }
        ring.rotation.y += dt * Math.PI * 4; G.pl.yaw = yaw + Math.min(u, 0.9) / 0.9 * Math.PI * 4;
        if (Math.random() < 0.7) smoke(at(rnd(0, 6.28), rnd(1.5, 3)), 1, 0.45, 0.42, 0.38);
        if ((n === 0 && u >= 0.2) || (n === 1 && u >= 0.65)) { n++; blast(ppos(), 3.6, m / 2, { kb: 2.5, stg: 20 }); shock(ppos(), 3.8, col, 0.35); sfx('swing2'); }
      } };
    }),
    sk(3, 'สวนกลับ', '🛡️', 'ตั้งดาบรอ 1.4 วิ ถ้าถูกโจมตีจะฟันกากบาทสวน', ({ yaw, m, col }) => {
      const shield = hexShield(col, 1.15); let done = false, triggered = false;
      return { clip: 'counter', dur: 1.4, speed: 0.12, armor: true, fire: () => {
        sfx('windup'); place(shield, at(yaw, 0.95, 1.15), yaw); temp(shield, 1.4, (k) => { shield.visible = !triggered; shield.scale.setScalar(Math.min(1, 0.4 + k * 8)); });
        G.pl.counterFn = (e: any) => {
          triggered = true; G.pl.invuln = 0.8; G.pl.yaw = yawTo(ppos(), e.pos); sfx('parry'); screenFlash('#ffffff', 0.85, 0.22);
          later(0.12, () => { const p = chest(e); const y = yawTo(ppos(), e.pos); slash(p, y, 0.75, col, 5, 0.45); slash(p, y, -0.75, col, 5, 0.45); burst(p, col, 30, 9); blast(e.pos, 2.4, m, { kb: 7, stg: 60 }); sfx('crit'); shake(0.55); });
        };
      }, update: (_dt, u) => { if (!done && u >= 1.38) { done = true; G.pl.counterFn = null; if (!triggered) G.pl.cds.sword_3 *= 0.5; } } };
    }),
    sk(4, 'ดาบตกจากฟ้า', '🗡️', 'วงเวทเตือน แล้วดาบแสง 7 เล่มตกปักพื้น', ({ yaw, m, col }) => act('cast', 0.7, 0.2, () => {
      const c = aimPoint(yaw); warnCircle(c, 3.6, col, 1.9); sfx('skill');
      every(7, 0.09, (i) => {
        const a = (i / 6) * Math.PI * 2, r = i === 6 ? 0 : 1.9; const p = new V3(c.x + Math.cos(a) * r, c.y, c.z + Math.sin(a) * r);
        const s = swordShape(col, 3); const holder = group(s); s.position.y = 2.6;
        fall(holder, p, 11, 0.22, () => { shock(p, 1.5, col, 0.3); burst(p, col, 14); blast(c, 3.6, m / 7, { kb: 0.5, stg: 12 }); sfx('hit'); shake(0.25); later(0.55, () => { shards(new V3(p.x, p.y + 1, p.z), col, 9, 0.18); holder.visible = false; }); }, 0.75);
      }, 0.55);
    })),
    sk(5, 'ดาบยักษ์ผ่าสนาม', '⚔️', 'ท่าไม้ตาย: ดาบแสงสูง 5 เท่าตัว ฟาดแยกพื้น', ({ yaw, m, col }) => {
      const blade = swordShape(col, 9, 0.75); blade.rotation.x = Math.PI; // ปลายชี้ขึ้น
      const halo = swordShape('#ffffff', 9.4, 0.3); halo.rotation.x = Math.PI; const pivot = group(blade, halo); let phase = 0;
      return { clip: 'heavy', dur: 2.1, sample: (u) => (u < 1.25 ? Math.min(u * 0.6, 0.27) : 0.27 + (u - 1.25)), armor: true, update: (dt, u) => {
        G.pl.invuln = 0.2;
        if (phase === 0) { phase = 1; sfx('ult'); screenDim(2.3, 0.45); zoomOut(2.4, 7); pillarOfLight(ppos(), 1.1, 9, col, 1.3); place(pivot, at(yaw, 0.2, 2.1), yaw); show(pivot, 2.1); warnCircle(ppos(), 2.4, col, 1.3); }
        if (u < 1.25) { pivot.scale.setScalar(clamp((u - 0.1) / 0.8, 0.02, 1)); pivot.rotation.x = -0.22 * clamp((u - 0.9) / 0.35, 0, 1); if (Math.random() < 0.9) glowDust(at(rnd(0, 6.28), rnd(0.3, 1.8), rnd(0, 3)), [0.3, 0.75, 1], 3, 0.2, 0.6, 0.3); }
        else { const k = clamp((u - 1.25) / 0.22, 0, 1); pivot.rotation.x = -0.22 + (Math.PI / 2 + 0.22) * k * k; pivot.position.y = ppos().y + 2.1 - 1.7 * k; }
        if (phase === 1 && u >= 1.47) {
          phase = 2; const from = at(yaw, 1); const end = at(yaw, 16);
          crack(from, yaw, 16, col, 1.6, 1.5);
          for (let i = 0; i < 7; i++) later(i * 0.035, () => { const p = from.clone().lerp(end, i / 6); shock(p, 2.6, i % 2 ? '#ffffff' : col, 0.5); pillarOfLight(p, 0.28, rnd(3, 6), col, 0.6); shards(p, col, 5, 0.22, 0x343c52); smoke(p, 6); });
          strike(inLine(from, yaw, 16, 2.8), m, { kb: 10, stg: 120, heavy: true }); screenFlash('#cfeaff', 0.6, 0.35); sfx('boom'); G.shake = 1.4; G.hitstop = 0.12;
        }
        void dt;
      } };
    }),
  ],
};

const tracer = (col: string, len = 0.6, r = 0.07) => { const m = mesh(new THREE.CapsuleGeometry(r, len, 3, 8), col, 1, 2); m.rotation.x = Math.PI / 2; return group(m); };
export const gun: Kit = {
  color: ORANGE,
  skills: [
    sk(0, 'พลังระเบิด', '💥', 'ลูกพลังหัวระเบิด ระเบิดเป็นวง', ({ yaw, m, col }) => act('gunshot', 0.55, 0.1, () => {
      const shell = tracer(col, 0.25, 0.2); shoot({ yaw, shape: shell, speed: 26, range: 18, mult: 0, homing: nearest(18, yaw, 0.45), color: col, onEnd: (p) => explode(p, 3.2, m, col) }); sfx('boom'); shake(0.2);
    }, { speed: 0.7 })),
    sk(1, 'ยิงกระจาย', '🔱', 'ลูกปราย 11 นัดเป็นกรวยด้านหน้า', ({ yaw, m, col }) => act('gunshot', 0.5, 0.1, () => {
      const from = at(yaw, 0.9, 1.15); burst(from, col, 24, 7);
      for (let i = 0; i < 11; i++) { const y = yaw + (i - 5) * 0.085; beamLine(from, at(y, rnd(5.5, 7.5), rnd(0.8, 1.4)), 0.035, col, 0.22, 1); }
      strike(inCone(yaw, 7, 60), m, { kb: 6, stg: 35 }); sfx('boom'); shake(0.45);
    }, { speed: 0.7 })),
    sk(2, 'กลิ้งยิง', '🤸', 'กลิ้งหลบด้านข้างแล้วยิง 4 นัด', ({ yaw, m, col }) => {
      const side = (G.input.keys.has('KeyA') ? 1 : -1); const ry = yaw + side * Math.PI / 2; let n = 0, started = false;
      return { clip: 'gunshot', dur: 0.85, speed: 2.2, armor: true, update: (dt, u) => {
        if (!started) { started = true; sfx('rush'); }
        if (u < 0.3) { slide(Math.sin(ry) * 15 * dt, Math.cos(ry) * 15 * dt); G.pl.invuln = 0.15; G.pl.rollA = (u / 0.3) * Math.PI * 2; smoke(ppos(), 1); }
        else { G.pl.rollA = 0; const t = nearest(18); const y = t ? yawTo(ppos(), t.pos) : yaw; G.pl.yaw = y; if (n < 4 && u >= 0.34 + n * 0.11) { n++; shoot({ yaw: y, shape: tracer(col), speed: 36, homing: t, mult: m / 4, color: col }); burst(at(y, 0.9, 1.2), col, 8, 4); sfx('swing2'); } }
      } };
    }),
    sk(3, 'ระเบิดมือ', '💣', 'ขว้างระเบิดโค้งลงเป้าหมาย', ({ yaw, m, col }) => act('cast', 0.55, 0.2, () => {
      const to = aimPoint(yaw, 14, 8); const from = at(yaw, 0.6, 1.5);
      const g = group(solid(new THREE.SphereGeometry(0.26, 12, 10), 0x3b4a2a), mesh(new THREE.TorusGeometry(0.28, 0.035, 6, 16), col, 1, 2), mesh(new THREE.SphereGeometry(0.08, 6, 6), col, 1, 3));
      g.children[2].position.y = 0.3; g.position.copy(from); warnCircle(to, 4, col, 1.05); let boom = false;
      temp(g, 1.05, (k, dt) => { const a = Math.min(1, k * 1.7); g.position.lerpVectors(from, to, a); g.position.y += Math.sin(a * Math.PI) * 3 + 0.25 * a; g.rotation.x += dt * 9; if (k >= 0.97 && !boom) { boom = true; explode(to, 4.2, m, col); shards(new V3(to.x, to.y + 0.4, to.z), col, 10, 0.14, 0x4a3a20); } });
    })),
    sk(4, 'สไนเปอร์ทะลุ', '🎯', 'เล็งเลเซอร์ แล้วยิงทะลุทุกตัวในแนว 32 ม.', ({ yaw, m, col }) => {
      const t = nearest(30, yaw, 0.35); const y = t ? yawTo(ppos(), t.pos) : yaw; G.pl.yaw = y;
      return act('gunshot', 1.0, 0.55, () => {
        const a = at(y, 0.9, 1.2), b = at(y, 32, 1.2); beamLine(a, b, 0.09, col, 0.45, 1); beamLine(a, b, 0.32, col, 0.3, 0.4);
        for (let i = 1; i < 7; i++) { const r = mesh(new THREE.TorusGeometry(0.35, 0.03, 5, 18), col, 0.9); place(r, at(y, i * 2.6, 1.2), y); show(r, 0.45, (k) => r.scale.setScalar(1 + k * 2)); }
        for (const e of inLine(ppos(), y, 32, 0.8)) burst(chest(e), col, 24, 10);
        strike(inLine(ppos(), y, 32, 0.8), m, { kb: 6, stg: 60, heavy: true }); sfx('boom'); shake(0.6); screenFlash(col, 0.25, 0.18);
      }, { speed: 0.4, armor: true, update: (_d, u) => { if (u < 0.5 && Math.random() < 0.5) beamLine(at(y, 0.9, 1.2), at(y, 32, 1.2), 0.012, '#ff3020', 0.08, 0.8); } });
    }),
    sk(5, 'เลเซอร์ยักษ์', '🔆', 'ท่าไม้ตาย: รวมพลังแล้วยิงลำแสงยักษ์ 10 จังหวะ', ({ yaw, m, col }) => {
      let phase = 0, n = 0; const orb = group(mesh(new THREE.SphereGeometry(0.55, 16, 12), col, 0.8), mesh(new THREE.SphereGeometry(0.3, 12, 8), '#ffffff', 1, 2), mesh(new THREE.TorusGeometry(0.85, 0.05, 6, 28), col, 1));
      const beam = group(); for (const [r, c, o] of [[1.6, col, 0.28], [0.95, col, 0.55], [0.45, '#fff4d0', 0.95]] as const) { const b = mesh(new THREE.CylinderGeometry(r, r, 26, 18, 1, true), c, o); b.rotation.x = Math.PI / 2; b.position.z = 13; beam.add(b); }
      return { clip: 'gunshot', dur: 2.4, speed: 0.04, armor: true, update: (dt, u) => {
        G.pl.invuln = 0.2;
        if (phase === 0) { phase = 1; sfx('ult'); screenDim(2.5, 0.4); zoomOut(2.5, 4); place(orb, at(yaw, 1.2, 1.3), yaw); show(orb, 0.95, (k) => { orb.scale.setScalar(0.1 + k * 1.3); orb.children[2].rotation.x += 0.3; }); warnCircle(ppos(), 2.2, col, 1); }
        if (u < 0.9 && Math.random() < 0.9) { const p = at(yaw, 1.2 + rnd(-1.5, 1.5), 1.3 + rnd(-1, 1), rnd(-1.5, 1.5)); beamLine(p, at(yaw, 1.2, 1.3), 0.02, col, 0.15, 1); }
        if (phase === 1 && u >= 0.95) { phase = 2; place(beam, at(yaw, 1.2, 1.3), yaw); show(beam, 1.4, (k) => { const s = Math.min(1, k * 10) * (1 + Math.sin(k * 80) * 0.08); beam.scale.set(s, s, 1); }); screenFlash('#ffd9a0', 0.55, 0.3); sfx('boom'); }
        if (phase === 2) { if (u < 2.25) { G.shake = Math.max(G.shake, 0.45); slide(-Math.sin(yaw) * dt, -Math.cos(yaw) * dt); shards(at(yaw, rnd(3, 24)), col, 1, 0.12); }
          if (n < 10 && u >= 1 + n * 0.12) { n++; strike(inLine(at(yaw, 0.5), yaw, 26, 1.9), m / 10, { kb: 1.5, stg: 14 }); } }
      } };
    }),
  ],
};

const fireball = (s: number) => group(mesh(new THREE.SphereGeometry(0.3 * s, 14, 10), '#ff5a1a', 0.9), mesh(new THREE.SphereGeometry(0.18 * s, 10, 8), '#ffe08a', 1, 2), mesh(new THREE.IcosahedronGeometry(0.46 * s, 0), PURPLE, 0.35));
function icicle(len: number) { const g = group(); const a = mesh(new THREE.ConeGeometry(len * 0.13, len, 6), '#9fe4ff', 0.85); a.rotation.x = Math.PI / 2; const b = mesh(new THREE.ConeGeometry(len * 0.07, len * 0.4, 6), '#ffffff', 0.9); b.rotation.x = -Math.PI / 2; b.position.z = -len * 0.6; g.add(a, b); return g; }
export const staff: Kit = {
  color: PURPLE,
  skills: [
    sk(0, 'ลูกไฟ', '🔥', 'ลูกไฟเวทระเบิดเมื่อกระทบ', ({ yaw, m, col }) => act('cast', 0.6, 0.24, () => {
      shoot({ yaw, shape: fireball(1.4), speed: 19, homing: nearest(18, yaw, 0.45), mult: 0, color: '#ff7a30', onEnd: (p) => { explode(p, 2.6, m, '#ff6a2a'); shock(new V3(p.x, ppos().y, p.z), 3, col, 0.5); } }); sfx('skill');
    })),
    sk(1, 'หอกน้ำแข็ง', '❄️', 'หอกน้ำแข็งพุ่งทะลุ ทำให้ศัตรูชะงัก', ({ yaw, m }) => act('cast', 0.6, 0.24, () => {
      shoot({ yaw, shape: icicle(2.2), speed: 27, range: 20, radius: 0.75, mult: m, pierce: true, color: '#8fdcff', onHit: (e, p) => { shards(p, '#bfefff', 10, 0.17); stun(e, 1.2); pillarOfLight(e.pos, 0.6, 1.8, '#9fe4ff', 0.6); } }); sfx('parry');
    })),
    sk(2, 'วาร์ป', '🌀', 'วาร์ปไปด้านหน้า ปล่อยคลื่นเวทที่จุดปลายทาง', ({ yaw, m, col }) => act('cast', 0.5, 0.15, () => {
      const portal = (p: THREE.Vector3) => { const g = vortex(col, 1.1, 2.2, 8); place(g, p); show(g, 0.6, (_k, dt) => spin(g, dt, 14)); burst(new V3(p.x, p.y + 1, p.z), col, 24); };
      portal(ppos().clone()); const t = nearest(11, yaw, 0.6); const far = t ? Math.max(1, dist2(ppos(), t.pos) - 1.6) : 9; for (let d = far; d >= 1; d -= 1) if (teleport(at(t ? yawTo(ppos(), t.pos) : yaw, d))) break; G.pl.invuln = 0.5;
      portal(ppos().clone()); shock(ppos(), 4, col); blast(ppos(), 3.6, m, { kb: 5, stg: 30 }); sfx('rush');
    })),
    sk(3, 'สายฟ้าชิ่ง', '⚡', 'สายฟ้าเด้งหาศัตรูสูงสุด 6 ตัว', ({ yaw, m, col }) => {
      if (!nearest(16)) return 'ไม่มีเป้าหมายในระยะ';
      return act('cast', 0.6, 0.22, () => {
        const done = new Set<any>(); let prev = at(yaw, 0.8, 1.4); let cur = nearest(16, yaw, 1.4) || nearest(16);
        const list: any[] = []; while (cur && list.length < 6) { list.push(cur); done.add(cur); const from = cur.pos; cur = targets().filter((e) => !done.has(e) && dist2(e.pos, from) < 9).sort((a, b) => dist2(a.pos, from) - dist2(b.pos, from))[0] || null; }
        list.forEach((e, i) => { const a = prev.clone(), b = chest(e); prev = b; later(i * 0.09, () => { if (e.dead) return; G.fx.lightning(a, b, 0xc9a0ff, 0.3); G.fx.lightning(a, b, 0xffffff, 0.18); beamLine(a, b, 0.05, col, 0.2, 0.7); strike([e], m, { kb: 1, stg: 25 }); burst(b, col, 16); sfx('thunder'); }); });
      });
    }),
    sk(4, 'หลุมดำ', '🕳️', 'หลุมดำดูดศัตรู 2.5 วิ', ({ yaw, m, col }) => act('cast', 0.7, 0.24, () => {
      const c = aimPoint(yaw); const core = solid(new THREE.SphereGeometry(0.85, 20, 14), 0x05010c); const g = group(core);
      for (let i = 0; i < 4; i++) { const t = mesh(new THREE.TorusGeometry(1.15 + i * 0.45, 0.09 - i * 0.015, 6, 40, Math.PI * 1.7), i % 2 ? '#ff7ae8' : col, 0.85 - i * 0.12); t.rotation.x = Math.PI / 2 - 0.25; g.add(t); }
      place(g, new V3(c.x, c.y + 1.5, c.z)); show(g, 2.6, (k, dt) => { for (let i = 1; i < 5; i++) g.children[i].rotation.z += dt * (9 - i); g.scale.setScalar(Math.min(1, k * 6)); }); warnCircle(c, 4.5, col, 2.6); sfx('windup');
      during(2.5, (dt) => { for (const e of inRadius(c, 6)) { if (e.isBoss || e.dummy) continue; const d = dist2(e.pos, c); if (d > 0.5) G.world.move(e.pos, ((c.x - e.pos.x) / d) * 4.5 * dt, ((c.z - e.pos.z) / d) * 4.5 * dt, 0.4, 1.8, 0.5); }
        for (let i = 0; i < budget(3); i++) { const a = rnd(0, 6.28), r = rnd(2, 4.5); G.fx.add.emit(c.x + Math.cos(a) * r, c.y + rnd(0.3, 2.6), c.z + Math.sin(a) * r, -Math.cos(a) * r * 2, 0, -Math.sin(a) * r * 2, 0.45, 0.18, 0.65, 0.35, 1, 1, 0, 0); } });
      every(10, 0.23, (i) => { blast(c, 4.5, m / 10, { kb: 0, stg: 6 }); if (i === 9) { shock(c, 6, '#ffffff'); burst(g.position, col, 50, 11, 0.25); shake(0.5); sfx('boom'); } }, 0.25);
    })),
    sk(5, 'ฝนอุกกาบาต', '☄️', 'ท่าไม้ตาย: อุกกาบาต 8 ลูก ลูกสุดท้ายยักษ์', ({ yaw, m, col }) => act('cast', 1.4, 0.3, () => {
      const c = aimPoint(yaw, 18, 9); screenDim(2.8, 0.5); zoomOut(2.8, 5); warnCircle(c, 6.5, col, 2.6); sfx('ult');
      const meteor = (p: THREE.Vector3, s: number, dmg: number, big = false) => {
        const rock = solid(new THREE.DodecahedronGeometry(0.6 * s, 1), 0x3a2430); const aura = mesh(new THREE.IcosahedronGeometry(0.85 * s, 1), '#ff6a2a', 0.55); const tail = mesh(new THREE.ConeGeometry(0.65 * s, 3.6 * s, 10, 1, true), col, 0.5); tail.position.set(0.9 * s, 1.9 * s, 0); tail.rotation.z = -0.43;
        fall(group(rock, aura, tail), p, 16, big ? 0.75 : 0.5, () => { explode(p, big ? 6.5 : 2.6, 0, big ? col : '#ff6a2a'); blast(c, 6.5, dmg, { kb: big ? 10 : 1, stg: big ? 100 : 15 }); crack(p, rnd(0, 6.28), 2.4 * s, col, 1.2, 0.35, false); shards(p, col, 6, 0.2 * s, 0x2a1a22); if (big) { G.shake = 1.4; screenFlash('#e0b8ff', 0.6, 0.35); pillarOfLight(p, 1.6, 9, col, 0.7); } }, 0.05, 7);
      };
      every(7, 0.19, (i) => { const a = i * 2.4, r = 1.2 + (i % 3) * 1.5; meteor(new V3(c.x + Math.cos(a) * r, c.y, c.z + Math.sin(a) * r), 1, m * 0.1); }, 0.3);
      later(1.7, () => meteor(c.clone(), 2.8, m * 0.3, true));
    }, { armor: true })),
  ],
};
void stun; void dirOf; void shards; void place; void temp; void glowDust;
