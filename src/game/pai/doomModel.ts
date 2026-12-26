// ด็อกเตอร์ดูมนั่งบัลลังก์ (โมเดลนิ่ง หันหน้า +Z) — งบ ≤ 30,000 สามเหลี่ยมรวมบัลลังก์
import * as THREE from 'three';
import { Sec, loft, patch, strand, canvasTex, add, surf, v3, Mod } from './geo';
import { rimLight } from './heroModels';

const bump = (d: number, w: number) => Math.exp(-(d * d) / (w * w));
const std = (color: string | number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0.1, side: THREE.DoubleSide, ...o });

export function buildDoom(): THREE.Group {
  const root = new THREE.Group();
  const green = std('#1e3a2a', { roughness: 0.85 }), hoodM = std('#1E2A24', { roughness: 0.92 }), cloth = std('#16281f', { roughness: 0.9 });
  const iron = std('#4b5058', { roughness: 0.38, metalness: 0.85 }), silver = std('#b9bfc8', { roughness: 0.3, metalness: 0.9 });
  const leather = std('#14110f', { roughness: 0.8 }), stone = std('#6d6e72', { roughness: 0.95 }), stone2 = std('#55565b', { roughness: 0.95 });
  const stoneT = canvasTex(256, 256, (c) => { c.fillStyle = '#c9c9c9'; c.fillRect(0, 0, 256, 256); let k = 3; const r = () => ((k = (k * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 2600; i++) { const v = r() < 0.5 ? '40,40,45' : '255,255,255'; c.fillStyle = `rgba(${v},${r() * 0.22})`; c.fillRect(r() * 256, r() * 256, 1 + r() * 6, 1 + r() * 4); } });
  stone.map = stoneT; stone2.map = stoneT;
  const gold = std('#c9a23c', { roughness: 0.35, metalness: 0.8, emissive: '#3a2a05' }), dark = std('#050505', { roughness: 1 });
  const mailT = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#3b4046'; c.fillRect(0, 0, w, h); c.strokeStyle = '#a7adb6'; c.lineWidth = 2; for (let y = 0; y <= h; y += 8) for (let x = 0; x <= w; x += 10) { c.beginPath(); c.arc(x + ((y / 8) % 2) * 5, y, 4.4, 0, 6.3); c.stroke(); } });
  mailT.wrapS = mailT.wrapT = THREE.RepeatWrapping; mailT.repeat.set(3, 3);
  const mail = std(0xffffff, { map: mailT, metalness: 0.6, roughness: 0.45 });
  const checkT = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#1f3d2b'; c.fillRect(0, 0, w, h); c.strokeStyle = '#0c1b12'; c.lineWidth = 7; for (let i = 0; i <= 512; i += 42.6) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); } c.strokeStyle = 'rgba(110,160,120,0.25)'; c.lineWidth = 2; for (let x = 5; x < 512; x += 42.6) for (let y = 5; y < 512; y += 42.6) c.strokeRect(x, y, 32, 32); });
  const check = std(0xffffff, { map: checkT, roughness: 0.7, metalness: 0.2 });
  const G = (p: THREE.Object3D, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
  const box = (p: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => add(p, new THREE.BoxGeometry(w, h, d), m, x, y, z);
  const ball = (p: THREE.Object3D, r: number, m: THREE.Material, x: number, y: number, z: number, s: [number, number, number] = [1, 1, 1], n = 12) => { const me = add(p, new THREE.SphereGeometry(r, n, Math.round(n * 0.7)), m, x, y, z); me.scale.set(...s); return me; };
  /** ท่อนแขนขา: loft ตามแนวจากจุด a ไป b */
  const limb = (p: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r: [number, number, number], m: THREE.Material, nu = 16) => {
    const L = a.distanceTo(b);
    const me = add(p, loft([{ y: 0, rx: r[0], rz: r[0] }, { y: L * 0.45, rx: r[1], rz: r[1] }, { y: L, rx: r[2], rz: r[2] }], nu, 6), m);
    me.position.copy(a); me.quaternion.setFromUnitVectors(v3(0, 1, 0), b.clone().sub(a).normalize()); return me;
  };

  // ================= ฐานบันได + บัลลังก์ =================
  box(root, 3.4, 0.16, 2.6, stone2, 0, 0.08, 0.1); box(root, 2.9, 0.16, 2.2, stone, 0, 0.24, 0); box(root, 2.4, 0.16, 1.8, stone2, 0, 0.4, -0.05);
  const runeT = (w: number, h: number, vert: boolean) => canvasTex(w, h, (c) => {
    c.strokeStyle = '#e8bd4a'; c.lineWidth = 3; let s = 11; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const n = Math.floor((vert ? h : w) / 42);
    for (let i = 0; i < n; i++) { const x = vert ? w / 2 - 14 : 10 + i * 42, y = vert ? 12 + i * 42 : h / 2 - 14; c.beginPath(); c.moveTo(x + r() * 26, y); for (let k = 0; k < 5; k++) c.lineTo(x + Math.round(r() * 2) * 13, y + Math.round(r() * 2) * 14); c.stroke(); }
  });
  const runeMat = (w: number, h: number, vert: boolean) => new THREE.MeshBasicMaterial({ map: runeT(w, h, vert), transparent: true });
  add(root, new THREE.PlaneGeometry(2.6, 0.13), runeMat(1024, 56, false), 0, 0.09, 1.405);
  // ที่นั่ง
  box(root, 1.25, 0.46, 0.85, stone, 0, 0.71, -0.22); box(root, 1.35, 0.08, 0.92, stone2, 0, 0.98, -0.2);
  // พนักสูงเลยหัว
  box(root, 1.3, 2.35, 0.22, stone, 0, 2.15, -0.66); box(root, 1.0, 0.22, 0.24, stone2, 0, 3.42, -0.66); box(root, 0.6, 0.16, 0.24, stone, 0, 3.6, -0.66);
  for (const s of [-1, 1]) { box(root, 0.18, 2.6, 0.3, stone2, s * 0.72, 2.22, -0.64); box(root, 0.24, 0.12, 0.34, stone, s * 0.72, 3.56, -0.64); add(root, new THREE.PlaneGeometry(0.13, 1.9), runeMat(56, 800, true), s * 0.72, 2.3, -0.485); }
  const geoT = canvasTex(512, 320, (c) => {
    c.strokeStyle = '#e3b646'; c.lineWidth = 7; const cx = 256, cy = 160;
    for (const r of [140, 96, 52]) { c.beginPath(); c.moveTo(cx, cy - r); c.lineTo(cx + r * 1.4, cy); c.lineTo(cx, cy + r); c.lineTo(cx - r * 1.4, cy); c.closePath(); c.stroke(); }
    c.beginPath(); c.arc(cx, cy, 30, 0, 6.3); c.moveTo(16, cy); c.lineTo(496, cy); c.moveTo(cx, 8); c.lineTo(cx, 312); c.moveTo(60, 40); c.lineTo(452, 280); c.moveTo(452, 40); c.lineTo(60, 280); c.stroke();
  });
  add(root, new THREE.PlaneGeometry(0.95, 0.6), new THREE.MeshBasicMaterial({ map: geoT, transparent: true }), 0, 2.95, -0.545);
  for (const s of [-1, 1]) {
    box(root, 0.75, 0.16, 0.24, stone2, s * 0.98, 0.78, -0.3); box(root, 0.16, 0.24, 0.3, stone, s * 1.36, 0.8, -0.3); // คานหินยื่น
    box(root, 0.18, 0.12, 0.72, stone2, s * 0.56, 1.36, -0.18); box(root, 0.16, 0.34, 0.16, stone, s * 0.56, 1.16, 0.08); // ที่พักแขน
    // เสาเตี้ย + ตราทอง
    add(root, new THREE.CylinderGeometry(0.15, 0.18, 0.72, 8), stone, s * 1.3, 0.68, 0.85);
    box(root, 0.38, 0.09, 0.38, stone2, s * 1.3, 1.08, 0.85);
    add(root, new THREE.TorusGeometry(0.085, 0.015, 6, 20), gold, s * 1.3, 0.75, 1.025); add(root, new THREE.OctahedronGeometry(0.05), gold, s * 1.3, 0.75, 1.03);
  }
  // แผงกระจกเขียวเรือง
  const glass = new THREE.MeshBasicMaterial({ color: new THREE.Color('#10c460').multiplyScalar(1.7), transparent: true, opacity: 0.75, depthWrite: false });
  box(root, 1.1, 0.3, 0.02, glass, 0, 0.33, 1.13); box(root, 1.18, 0.035, 0.05, iron, 0, 0.495, 1.13); box(root, 1.18, 0.035, 0.05, iron, 0, 0.17, 1.13);
  for (const s of [-0.57, -0.19, 0.19, 0.57]) box(root, 0.03, 0.34, 0.05, iron, s, 0.33, 1.13);

  // ================= ร่างนั่ง (สะโพกที่ y=1.12) =================
  const man = G(root, 0, 1.12, -0.24); man.scale.setScalar(1.08);
  const torso: Sec[] = [{ y: -0.06, rx: 0.17, rz: 0.12 }, { y: 0.1, rx: 0.15, rz: 0.11 }, { y: 0.26, rx: 0.2, rz: 0.14 }, { y: 0.42, rx: 0.245, rz: 0.14 }, { y: 0.52, rx: 0.17, rz: 0.1 }, { y: 0.57, rx: 0.07, rz: 0.07 }];
  add(man, loft(torso, 32, 16), check);
  for (const [y, h] of [[0.2, 0.05], [0.29, 0.06], [0.385, 0.05]]) for (const a of [-0.5, -0.17, 0.17, 0.5]) add(man, patch(torso, y, y + h, () => a - 0.12, () => a + 0.12, 0.012, 3, 2), green); // ช่องสี่เหลี่ยมนูน
  // เข็มขัดหนังมีหมุด หัวสี่เหลี่ยมเงินสลักลาย
  add(man, loft([{ y: 0.0, rx: 0.17, rz: 0.125 }, { y: 0.1, rx: 0.162, rz: 0.12 }], 32, 2, undefined, false), leather);
  for (let i = -6; i <= 6; i++) if (Math.abs(i) > 1) { const p = surf([{ y: 0, rx: 0.175, rz: 0.13 }, { y: 0.1, rx: 0.167, rz: 0.125 }], i * 0.24, 0.05); ball(man, 0.012, silver, p.x, p.y, p.z, [1, 1, 1], 6); }
  box(man, 0.13, 0.11, 0.03, silver, 0, 0.05, 0.135);
  for (const [w, h] of [[0.09, 0.012], [0.012, 0.075]]) box(man, w, h, 0.008, iron, 0, 0.05, 0.153);
  add(man, new THREE.TorusGeometry(0.028, 0.006, 6, 4), iron, 0, 0.05, 0.154);
  // เหรียญกลมสองข้างอก + โซ่
  for (const s of [-1, 1]) { const m = add(man, new THREE.CylinderGeometry(0.055, 0.055, 0.028, 24), silver, s * 0.135, 0.42, 0.15); m.rotation.x = Math.PI / 2; add(man, new THREE.TorusGeometry(0.038, 0.007, 8, 24), iron, s * 0.135, 0.42, 0.167); ball(man, 0.016, silver, s * 0.135, 0.42, 0.168); }
  const chain = new THREE.CatmullRomCurve3([v3(-0.135, 0.395, 0.168), v3(-0.07, 0.31, 0.175), v3(0, 0.285, 0.178), v3(0.07, 0.31, 0.175), v3(0.135, 0.395, 0.168)]);
  for (let i = 0; i <= 17; i++) { const p = chain.getPointAt(i / 17); const t = chain.getTangentAt(i / 17); const l = add(man, new THREE.TorusGeometry(0.014, 0.004, 5, 10), silver, p.x, p.y, p.z); l.rotation.z = Math.atan2(t.y, t.x); l.rotation.x = i % 2 ? 1.2 : 0; }
  // ผ้าพันคอเขียวหนาเป็นชั้น
  for (const [y, r, th, dip] of [[0.56, 0.11, 0.045, 0.03], [0.515, 0.14, 0.042, 0.07], [0.475, 0.17, 0.035, 0.12]]) {
    const pts: THREE.Vector3[] = []; for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI * 2; const f = Math.max(0, Math.cos(a)); pts.push(v3(Math.sin(a) * r * 1.15, y - f * f * dip, Math.cos(a) * r * 0.85 + f * 0.035)); }
    add(man, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 32, th, 8, true), green);
  }
  // เกราะไหล่เงินซ้อนชั้น + แขนเกราะโซ่ + ถุงมือแยกข้อนิ้ว
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) { const p = add(man, new THREE.SphereGeometry(0.14 - k * 0.012, 20, 8, 0, Math.PI * 2, 0, 1.35), silver, s * (0.27 + k * 0.035), 0.47 - k * 0.055, 0); p.rotation.z = -s * (0.35 + k * 0.22); p.scale.set(1, 0.8, 1.1); const t = add(p, new THREE.TorusGeometry(Math.sin(1.35) * (0.14 - k * 0.012), 0.007, 5, 24), iron, 0, Math.cos(1.35) * (0.14 - k * 0.012), 0); t.rotation.x = Math.PI / 2; }
    const sh = v3(s * 0.28, 0.42, 0);
    const el = s < 0 ? v3(-0.42, 0.17, 0.08) : v3(0.47, 0.22, 0.02);
    const wr = s < 0 ? v3(-0.26, 0.2, 0.32) : v3(0.52, 0.19, 0.29); // ขวา (−X) ถือหนังสือ, ซ้าย (+X) วางที่พักแขน
    limb(man, sh, el, [0.07, 0.068, 0.052], mail); limb(man, el, wr, [0.055, 0.06, 0.04], mail);
    limb(man, el.clone().lerp(wr, 0.55), wr, [0.05, 0.052, 0.046], iron);
    const hand = G(man, wr.x, wr.y, wr.z);
    if (s > 0) { // กำที่พักแขน
      ball(hand, 0.045, iron, 0, -0.01, 0.04, [1.05, 0.65, 1.15]);
      for (let f = 0; f < 4; f++) { const x = -0.033 + f * 0.022; const pts = [v3(x, 0.005, 0.07), v3(x, -0.005, 0.11), v3(x, -0.055, 0.115), v3(x, -0.085, 0.085)]; add(hand, strand(pts, 0.012, 0.009, 9, 6), iron); for (const p of pts.slice(1, 3)) ball(hand, 0.0125, silver, p.x, p.y + 0.004, p.z, [1, 0.8, 0.8], 6); }
      add(hand, strand([v3(-0.04, -0.01, 0.04), v3(-0.065, -0.045, 0.07), v3(-0.05, -0.08, 0.08)], 0.015, 0.01, 6, 6), iron);
    } else { // หงายรับหนังสือ
      ball(hand, 0.045, iron, 0.02, -0.005, 0.035, [1.05, 0.55, 1.15]);
      for (let f = 0; f < 4; f++) { const x = -0.012 + f * 0.022; add(hand, strand([v3(x, -0.01, 0.06), v3(x + 0.01, -0.015, 0.11), v3(x + 0.015, 0.005, 0.15)], 0.012, 0.009, 7, 6), iron); ball(hand, 0.012, silver, x + 0.01, -0.02, 0.105, [1, 0.8, 0.9], 6); }
      // หนังสือเก่าเปิดอยู่
      const book = G(hand, 0.06, 0.045, 0.1); book.rotation.set(-0.55, 0.15, 0);
      const pageT = canvasTex(256, 256, (c) => { c.fillStyle = '#d8c495'; c.fillRect(0, 0, 256, 256); c.fillStyle = 'rgba(70,45,20,0.75)'; for (let y = 28; y < 230; y += 15) for (let x = 22; x < 225; x += 7) if (Math.sin(x * 7.3 + y) > -0.55) c.fillRect(x, y, 5, 3); c.strokeStyle = '#7a5a2a'; c.strokeRect(10, 10, 236, 236); });
      const page = std(0xffffff, { map: pageT, roughness: 0.95 });
      for (const k of [-1, 1]) { const half = G(book); half.rotation.z = k * 0.22; box(half, 0.15, 0.016, 0.215, leather, k * 0.076, -0.016, 0); box(half, 0.138, 0.018, 0.2, page, k * 0.071, 0.001, 0); }
    }
    // ขา: เข่าแยก
    const hip = v3(s * 0.11, -0.02, 0.02), knee = v3(s * 0.29, 0.03, 0.47), ankle = v3(s * 0.31, -0.49, 0.56);
    limb(man, hip, knee, [0.11, 0.095, 0.072], cloth); limb(man, knee, ankle, [0.068, 0.072, 0.05], mail);
    // สนับแข้งเงินคลุมเข่า
    const greave: Sec[] = [{ y: -0.5, rx: 0.062, rz: 0.062 }, { y: -0.3, rx: 0.084, rz: 0.084 }, { y: -0.04, rx: 0.082, rz: 0.086 }, { y: 0.06, rx: 0.052, rz: 0.06 }];
    const gp = G(man, knee.x, knee.y, knee.z); gp.rotation.x = -Math.atan2(ankle.z - knee.z, knee.y - ankle.y);
    add(gp, patch(greave, -0.47, 0.05, () => -1.7, () => 1.7, 0.004, 14, 10), silver);
    ball(gp, 0.075, silver, 0, 0.0, 0.045, [1.05, 1.15, 0.75], 14); add(gp, new THREE.TorusGeometry(0.06, 0.008, 6, 20), iron, 0, 0.0, 0.1);
    add(gp, strand([v3(0, -0.07, 0.092), v3(0, -0.27, 0.095), v3(0, -0.45, 0.066)], 0.008, 0.006, 10, 5), iron);
    // รองเท้าเกราะ
    const ft = G(man, ankle.x, ankle.y - 0.04, ankle.z);
    ball(ft, 0.07, iron, 0, 0, 0.02, [1, 0.75, 1.1]); for (let k = 0; k < 3; k++) ball(ft, 0.064 - k * 0.006, silver, 0, -0.012 - k * 0.008, 0.075 + k * 0.042, [1, 0.62, 0.62]);
  }
  // ผ้าเขียวทิ้งระหว่างขา
  const drape = new THREE.PlaneGeometry(0.3, 0.86, 12, 18); const dp = drape.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < dp.count; i++) { const x = dp.getX(i), t = 0.5 - dp.getY(i) / 0.86; const y = t < 0.4 ? 0.02 - t * 0.05 : 0 - (t - 0.4) / 0.6 * 0.6; const z = t < 0.4 ? 0.13 + (t / 0.4) * 0.34 : 0.48 + (t - 0.4) * 0.06; dp.setXYZ(i, x * (1 + t * 0.25), y, z + Math.sin(x * 48) * 0.014 * t); }
  drape.computeVertexNormals(); add(man, drape, cloth);
  // ผ้าคลุมหลังพาดลงที่นั่ง
  add(man, strand([v3(-0.2, 0.5, -0.1), v3(-0.33, 0.15, -0.14), v3(-0.36, -0.08, 0.02), v3(-0.42, -0.35, 0.2), v3(-0.44, -0.62, 0.25)], 0.09, 0.07, 16, 8, 0.35), cloth);
  add(man, strand([v3(0.2, 0.5, -0.1), v3(0.33, 0.15, -0.14), v3(0.36, -0.08, 0.02), v3(0.42, -0.35, 0.2), v3(0.44, -0.62, 0.25)], 0.09, 0.07, 16, 8, 0.35), cloth);

  // ================= หัว: ฮู้ด + หน้ากาก =================
  const head = G(man, 0, 0.69, 0.03);
  const HD: Sec[] = [{ y: -0.11, rx: 0.045, rz: 0.04, z: 0.04 }, { y: -0.075, rx: 0.078, rz: 0.078, z: 0.015 }, { y: 0, rx: 0.092, rz: 0.102 }, { y: 0.07, rx: 0.09, rz: 0.104 }, { y: 0.12, rx: 0.062, rz: 0.076 }, { y: 0.14, rx: 0.02, rz: 0.03 }];
  const mod: Mod = (a, y) => 1 + 0.12 * bump(a, 0.75) * bump(y - 0.035, 0.014) - 0.09 * bump(Math.abs(a) - 0.4, 0.2) * bump(y - 0.01, 0.016) + 0.1 * bump(Math.abs(a) - 0.85, 0.25) * bump(y + 0.025, 0.025);
  add(head, loft(HD, 40, 26, mod), iron);
  const f = (a: number, y: number, off = 0) => surf(HD, a, y, off, mod);
  for (const s of [-1, 1]) {
    add(head, strand([f(s * 0.05, 0.028, 0.006), f(s * 0.35, 0.047, 0.01), f(s * 0.82, 0.045, 0.005)], 0.011, 0.007, 10, 6), iron); // คิ้วขมวด
    const e = f(s * 0.39, 0.011, 0.002); box(head, 0.034, 0.015, 0.008, dark, e.x, e.y, e.z); ball(head, 0.0065, new THREE.MeshBasicMaterial({ color: new THREE.Color('#8a3018').multiplyScalar(2.2) }), e.x, e.y, e.z + 0.005, [1.3, 0.9, 0.6], 8);
    for (const [a, y] of [[0.2, 0.082], [0.62, 0.072], [1.0, 0.03], [0.98, -0.035], [0.55, -0.085]]) { const p = f(s * a, y, 0.002); ball(head, 0.0075, silver, p.x, p.y, p.z, [1, 1, 0.7], 8); }
  }
  add(head, strand([f(0, 0.028, 0), f(0, -0.002, 0.012), f(0, -0.028, 0.019), f(0, -0.033, 0.003)], 0.008, 0.012, 10, 8), iron); // สันจมูก
  const mz = f(0, -0.064).z;
  box(head, 0.07, 0.034, 0.01, dark, 0, -0.064, mz - 0.001); for (let i = -2; i <= 2; i++) box(head, 0.006, 0.034, 0.006, silver, i * 0.0135, -0.064, mz + 0.006);
  for (const [w, h, y, x] of [[0.084, 0.007, -0.044, 0], [0.084, 0.007, -0.084, 0]]) box(head, w, h, 0.008, iron, x, y, mz + 0.004);
  // ฮู้ดลึก (เปิดด้านหน้า)
  const HOOD: Sec[] = [{ y: -0.18, rx: 0.19, rz: 0.13, z: -0.04 }, { y: -0.08, rx: 0.14, rz: 0.13, z: -0.02 }, { y: 0.03, rx: 0.142, rz: 0.15 }, { y: 0.12, rx: 0.132, rz: 0.146, z: -0.004 }, { y: 0.18, rx: 0.088, rz: 0.11, z: -0.022 }, { y: 0.205, rx: 0.012, rz: 0.03, z: -0.035 }];
  const open = (t: number) => 0.3 + 0.85 * Math.sin(Math.min(1, t * 1.12) * Math.PI * 0.8);
  const hoodG = patch(HOOD, -0.18, 0.2, (t) => open(t) * (1 - Math.max(0, t - 0.8) * 4.6), (t) => Math.PI * 2 - open(t) * (1 - Math.max(0, t - 0.8) * 4.6), 0.006, 30, 22);
  add(head, hoodG, hoodM);
  const rimPts = (s: number) => [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => surf(HOOD, s * open(t) * (1 - Math.max(0, t - 0.8) * 4.6), -0.18 + t * 0.38, 0.01).add(v3(0, 0, 0.012)));
  for (const s of [-1, 1]) add(head, strand(rimPts(s), 0.018, 0.016, 24, 7, 0.7), hoodM);
  // ชายฮู้ดด้านบนยื่นทำเงาหน้าผาก
  add(head, strand([v3(-0.09, 0.115, 0.115), v3(-0.045, 0.142, 0.14), v3(0, 0.15, 0.147), v3(0.045, 0.142, 0.14), v3(0.09, 0.115, 0.115)], 0.018, 0.018, 16, 8, 0.6), hoodM);
  // แสงขอบเขียวอ่อน ให้อ่านรูปทรงในล็อบบี้
  rimLight(hoodM, 0x2f8a58, 3.0, 0.25);
  root.traverse((o: any) => { if (o.isMesh) o.receiveShadow = true; });
  return root;
}
