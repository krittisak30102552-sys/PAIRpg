// ===================== LOBBY: โรงแรมหรู 5 ดาว =====================
// คง id / ป้าย / anchor ของจุดโต้ตอบเดิมทั้งหมด (portal, forge, chest, rack, alchemy, bed, orb, mirror, dummy, trophy, doom)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { metal, glow, M, G3, box, cyl, sph, cone, tor, octa, plane } from './rig';
import { World, buildPortal, makeSky } from './world';
import { buildDoom } from './pai/doomModel';
import { batchStatic, markDynamic } from './optimize';

const rr = (a: number, b: number) => a + Math.random() * (b - a);
function ctex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, rx = 1, ry = 1) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** ลายหินอ่อน: เส้นแร่แตกแขนง + หมอกสี */
function veins(c: CanvasRenderingContext2D, x0: number, y0: number, s: number, rgb: string, n: number) {
  c.save(); c.beginPath(); c.rect(x0, y0, s, s); c.clip();
  for (let i = 0; i < 14; i++) {
    const x = x0 + rr(0, s), y = y0 + rr(0, s), r = rr(s * 0.15, s * 0.45);
    const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${rr(0.03, 0.09)})`); g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < n; i++) {
    let x = x0 + rr(0, s), y = y0, a = rr(0.6, 2.5);
    c.lineWidth = rr(0.5, i === 0 ? 3.4 : 1.6); c.strokeStyle = `rgba(${rgb},${rr(0.14, 0.4)})`;
    c.beginPath(); c.moveTo(x, y);
    for (let k = 0; k < 26; k++) { a += rr(-0.5, 0.5); a = Math.max(0.3, Math.min(2.8, a)); x += Math.cos(a) * s * 0.055; y += Math.sin(a) * s * 0.055; c.lineTo(x, y); }
    c.stroke();
  }
  c.restore();
}
function marbleTex(base: string, vein: string, tiles: number, rx: number, ry: number, size = 1024) {
  return ctex(size, size, (c) => {
    const s = size / tiles;
    for (let i = 0; i < tiles; i++) for (let j = 0; j < tiles; j++) {
      c.fillStyle = base; c.fillRect(i * s, j * s, s, s);
      veins(c, i * s, j * s, s, vein, 5);
      if (tiles > 1) { c.strokeStyle = 'rgba(70,52,30,0.38)'; c.lineWidth = 2; c.strokeRect(i * s + 1, j * s + 1, s - 2, s - 2); }
    }
  }, rx, ry);
}

const HW = 22, NZ = -24.5, SZ = 20.5, H = 13; // ครึ่งความกว้าง, ผนังเหนือ/ใต้, ความสูงเพดาน

export function buildLobby(): World {
  const w = new World(); w.kind = 'lobby'; w.fogColor = 0x3a2c20; w.fogDensity = 0.0048;
  w.bounds = { x0: -HW + 0.4, x1: HW - 0.4, z0: NZ + 0.9, z1: SZ - 0.5 };
  w.spawn.set(0, 0, 14.5); w.spawnYaw = Math.PI;
  const G = w.group;
  const midZ = (NZ + SZ) / 2, len = SZ - NZ;
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

  // ---------- วัสดุ ----------
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
  const ts = coarse ? 512 : 1024;
  const floorM = std({ map: marbleTex('#d9ccb4', '112,88,60', 2, 11, 11, ts), roughness: 0.27, metalness: 0.06, envMapIntensity: 0.85, color: 0xcfc6b6 });
  const blackM = std({ map: marbleTex('#17130f', '214,180,120', 1, 2, 2, 512), roughness: 0.14, metalness: 0.25, envMapIntensity: 1.4 });
  const whiteM = std({ map: marbleTex('#e9e0cd', '130,108,80', 1, 1, 2, 512), roughness: 0.22, metalness: 0.05 });
  const greenM = std({ map: marbleTex('#123328', '200,225,200', 1, 2, 1, 512), roughness: 0.16, metalness: 0.15 });
  const wallM = std({ color: 0xcbb695, roughness: 0.82 });
  const panelM = std({ color: 0xe0d0b0, roughness: 0.7 });
  const walnut = std({ color: 0x3d2416, roughness: 0.42, metalness: 0.08 });
  const ceilM = std({ color: 0x8c7658, roughness: 0.9, emissive: 0x241a0e });
  const beamM = std({ color: 0xd8c6a2, roughness: 0.6, emissive: 0x2a2012 });
  const gold = metal(0xd9b264, 0.24, 1), goldB = metal(0xf0d18a, 0.16, 1), steel = metal(0xd5dde8, 0.18, 0.95), iron = metal(0x2a2a30, 0.45, 0.85);
  const velvetG = std({ color: 0x12453a, roughness: 0.92 }), velvetN = std({ color: 0x1c2a4e, roughness: 0.92 }), cream = std({ color: 0xe6d9bf, roughness: 0.95 });
  const leather = std({ color: 0x6b3a22, roughness: 0.55 });
  const cove = glow(0xffd79a, 1.25), bulb = glow(0xffd9a0, 1.9);

  const B = (wd: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, p: THREE.Object3D = G, cast = false) => {
    const me = M(box(wd, h, d), m, p, x, y, z, { cast }); me.receiveShadow = true; return me;
  };
  const rbCache = new Map<string, THREE.BufferGeometry>();
  const RB = (wd: number, h: number, d: number, r: number, m: THREE.Material, p: THREE.Object3D, x: number, y: number, z: number) => {
    const k = `${wd},${h},${d},${r}`; let g = rbCache.get(k); if (!g) { g = new RoundedBoxGeometry(wd, h, d, coarse ? 1 : 2, r); rbCache.set(k, g); }
    const me = M(g, m, p, x, y, z); me.receiveShadow = true; return me;
  };
  const flat = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rz = 0) => {
    const me = new THREE.Mesh(geo, m); me.rotation.set(-Math.PI / 2, 0, rz); me.position.set(x, y, z); me.receiveShadow = true; G.add(me); return me;
  };

  // ---------- พื้นหินอ่อน + เงาสะท้อนจริง (เฉพาะคุณภาพสูงบนคอมพิวเตอร์) ----------
  const floorGeo = new THREE.PlaneGeometry(HW * 2, len);
  const floor = flat(floorGeo, floorM, 0, 0, midZ); floor.userData.noMerge = true;
  if (!coarse) {
    const mirror = new Reflector(floorGeo, { textureWidth: 768, textureHeight: 432, color: 0x9a9288, multisample: 0 });
    mirror.rotation.x = -Math.PI / 2; mirror.position.set(0, -0.012, midZ); mirror.userData.noMerge = true; mirror.visible = false; G.add(mirror);
    w.setReflect = (on: boolean) => {
      if (mirror.visible === on) return;
      mirror.visible = on; floorM.transparent = on; floorM.opacity = on ? 0.8 : 1; floorM.needsUpdate = true;
    };
  }
  // ขอบหินดำ + เส้นทองฝังพื้น
  const band = (x: number, z: number, wd: number, d: number, m: THREE.Material, y = 0.006) => flat(new THREE.PlaneGeometry(wd, d), m, x, y, z);
  for (const s of [-1, 1]) {
    band(s * (HW - 1.1), midZ, 2.2, len, blackM); band(s * (HW - 2.4), midZ, 0.09, len - 4.6, goldB, 0.01);
    band(s * 3.6, -1, 0.34, 32, blackM); band(s * 3.98, -1, 0.07, 32, goldB, 0.01); band(s * 3.22, -1, 0.07, 32, goldB, 0.01);
    band(s * 12.9, midZ, 0.5, len - 4.6, blackM, 0.008);
  }
  band(0, NZ + 1.1, HW * 2 - 4.4, 2.2, blackM, 0.007); band(0, SZ - 1.1, HW * 2 - 4.4, 2.2, blackM, 0.007);
  // เหรียญตรากลางโถง
  const ring = (r0: number, r1: number, m: THREE.Material, y: number, z = -1) => flat(new THREE.RingGeometry(r0, r1, 96), m, 0, y, z);
  ring(0, 5.4, whiteM, 0.012); ring(5.4, 6.1, blackM, 0.013); ring(6.1, 6.24, goldB, 0.015); ring(5.28, 5.4, goldB, 0.016);
  ring(2.6, 3.0, greenM, 0.017); ring(2.5, 2.6, goldB, 0.018); ring(3.0, 3.1, goldB, 0.018); ring(0.55, 0.7, goldB, 0.02);
  const star = (n: number, r0: number, r1: number, m: THREE.Material, y: number, rot: number) => {
    const s = new THREE.Shape();
    for (let i = 0; i <= n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 + rot, r = i % 2 ? r0 : r1; if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    flat(new THREE.ShapeGeometry(s), m, 0, y, -1);
  };
  star(8, 1.1, 5.2, goldB, 0.019, 0); star(8, 0.85, 4.6, blackM, 0.022, 0); star(8, 0.7, 2.4, goldB, 0.024, Math.PI / 8);

  // ---------- ท้องฟ้า + สวนเมืองนอกหน้าต่าง ----------
  w.sky = makeSky(0x35558a, 0xf6bd84); G.add(w.sky);
  const viewT = ctex(512, 1024, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 1024); g.addColorStop(0, '#466aa6'); g.addColorStop(0.55, '#f2c08c'); g.addColorStop(0.78, '#ffe4b8'); g.addColorStop(1, '#6a5a44');
    c.fillStyle = g; c.fillRect(0, 0, 512, 1024);
    for (let i = 0; i < 26; i++) { const x = rr(-30, 500), h = rr(80, 300); c.fillStyle = `rgba(${rr(60, 100)},${rr(60, 90)},${rr(90, 120)},0.6)`; c.fillRect(x, 860 - h, rr(24, 60), h); c.fillStyle = 'rgba(255,220,150,0.8)'; for (let k = 0; k < 14; k++) c.fillRect(x + rr(3, 22), 860 - rr(8, h - 6), 3, 4); }
    for (let i = 0; i < 70; i++) { c.fillStyle = `rgb(${rr(20, 50)},${rr(55, 90)},${rr(35, 55)})`; c.beginPath(); c.arc(rr(0, 512), rr(860, 960), rr(18, 55), 0, 7); c.fill(); }
  });
  const viewM = new THREE.MeshBasicMaterial({ map: viewT, color: new THREE.Color(1.15, 1.12, 1.08) });
  const shaftT = ctex(64, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 256);
    c.globalCompositeOperation = 'destination-in'; const h = c.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(0.5, '#000'); h.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = h; c.fillRect(0, 0, 64, 256);
  });
  const shaftM = new THREE.MeshBasicMaterial({ map: shaftT, color: 0xffd9a0, transparent: true, opacity: 0.075, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });

  // หน้าต่างโค้งบานสูง (หันหน้าเข้าห้องตาม rotY)
  const archWindow = (x: number, z: number, rotY: number, wd: number, h: number, shaft = false) => {
    const g = G3(G, x, 0, z); g.rotation.y = rotY; const r = wd / 2;
    const s = new THREE.Shape(); s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, Math.PI, false); s.lineTo(-r, 0);
    const geo = new THREE.ShapeGeometry(s, 24); const uv = geo.attributes.uv, pos = geo.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / wd + 0.5, pos.getY(i) / h);
    M(geo, viewM, g, 0, 0.5, 0.06, { cast: false });
    for (const sx of [-r, -r / 3, r / 3, r]) B(Math.abs(sx) === r ? 0.16 : 0.06, h - r, 0.12, gold, sx, 0.5 + (h - r) / 2, 0.12, g);
    for (let k = 0; k <= 4; k++) B(wd, 0.06, 0.1, gold, 0, 0.5 + (k * (h - r)) / 4, 0.12, g);
    M(tor(r, 0.1, 8, 40, Math.PI), gold, g, 0, 0.5 + h - r, 0.12, { cast: false });
    for (let k = 1; k < 4; k++) B(0.05, r, 0.08, gold, Math.cos((k * Math.PI) / 4) * r / 2, 0.5 + h - r + Math.sin((k * Math.PI) / 4) * r / 2, 0.12, g).rotation.z = (k * Math.PI) / 4 - Math.PI / 2;
    B(wd + 0.6, 0.22, 0.45, blackM, 0, 0.4, 0.2, g);
    if (shaft) { const sh = new THREE.Mesh(new THREE.PlaneGeometry(wd * 1.1, 11), shaftM); sh.position.set(0, h * 0.4, 4); sh.rotation.x = -0.85; sh.userData.noMerge = true; g.add(sh); }
  };
  // ผ้าม่านกำมะหยี่
  const drape = (x: number, z: number, rotY: number, h: number) => {
    const g = G3(G, x, 0, z); g.rotation.y = rotY;
    for (let i = 0; i < 5; i++) M(cyl(0.11, 0.17, h, 8), velvetN, g, (i - 2) * 0.19, h / 2, 0.3 + (i % 2) * 0.07, { cast: false });
    M(tor(0.5, 0.05, 6, 16), gold, g, 0, h * 0.32, 0.38, { r: [Math.PI / 2, 0, 0], s: [1, 0.45, 1], cast: false });
    B(1.25, 0.25, 0.4, gold, 0, h + 0.1, 0.3, g);
  };

  // ---------- ผนัง ----------
  const T = 0.8;
  B(HW * 2 + T * 2, H, T, wallM, 0, H / 2, NZ - T / 2); B(HW * 2 + T * 2, H, T, wallM, 0, H / 2, SZ + T / 2);
  for (const s of [-1, 1]) B(T, H, len, wallM, s * (HW + T / 2), H / 2, midZ);
  w.addBox(-HW - 1, HW + 1, 0, H, NZ - 1, NZ); w.addBox(-HW - 1, HW + 1, 0, H, SZ, SZ + 1);
  w.addBox(-HW - 1, -HW, 0, H, NZ, SZ); w.addBox(HW, HW + 1, 0, H, NZ, SZ);
  // บัวพื้น / คิ้วทอง / กรอบแผงผนัง
  const trimRun = (axis: 'x' | 'z', at: number, inward: number) => {
    const L = axis === 'x' ? HW * 2 : len;
    const put = (y: number, h: number, d: number, m: THREE.Material) => axis === 'x' ? B(L, h, d, m, 0, y, at + inward * d / 2) : B(d, h, L, m, at + inward * d / 2, y, midZ);
    put(0.22, 0.44, 0.14, blackM); put(1.25, 0.1, 0.12, gold); put(6.7, 0.28, 0.3, blackM); put(6.9, 0.07, 0.36, goldB); put(11.6, 0.5, 0.35, panelM); put(11.28, 0.07, 0.4, goldB);
    // ไฟซ่อนฝ้า
    put(12.0, 0.08, 0.16, cove);
  };
  trimRun('x', NZ, 1); trimRun('x', SZ, -1); trimRun('z', -HW, 1); trimRun('z', HW, -1);
  const panel = (x: number, y: number, z: number, rotY: number, wd: number, h: number) => {
    const g = G3(G, x, y, z); g.rotation.y = rotY;
    B(wd, h, 0.05, panelM, 0, 0, 0, g);
    for (const sy of [-1, 1]) B(wd + 0.08, 0.06, 0.09, gold, 0, sy * h / 2, 0, g);
    for (const sx of [-1, 1]) B(0.06, h, 0.09, gold, sx * wd / 2, 0, 0, g);
    M(octa(0.16), gold, g, 0, 0, 0.06, { s: [1, 1.8, 0.35], cast: false });
  };
  for (const s of [-1, 1]) {
    const x = s * (HW - 0.04), ry = -s * Math.PI / 2;
    for (const z of [-20, -12, -3, 6, 15]) { panel(x, 9.1, z, ry, 3.4, 3.4); }
    for (const z of [-19, 14.5]) panel(x, 3.9, z, ry, 2.8, 4.4);
    // เสาอิงผนัง
    for (const z of [-16, -7.5, 1.5, 10.5]) {
      B(0.35, 11.2, 0.9, whiteM, s * (HW - 0.17), 5.6, z); B(0.5, 0.35, 1.15, gold, s * (HW - 0.22), 11.1, z); B(0.5, 0.5, 1.15, blackM, s * (HW - 0.22), 0.25, z);
    }
  }
  // หน้าต่างผนังข้าง (ชั้นบน) + บานใหญ่จรดพื้นด้านใต้
  for (const z of [-16.5, -7.8, 1.2, 10.4]) { /* จังหวะเสา */ void z; }
  for (const s of [-1, 1]) for (const z of [-3, 10.5 + 4.6]) {
    const g = G3(G, s * (HW - 0.12), 6.8, z); g.rotation.y = -s * Math.PI / 2;
    M(plane(3.2, 4.2), viewM, g, 0, 2.3, 0.08, { cast: false });
    for (const sx of [-1.6, -0.53, 0.53, 1.6]) B(0.08, 4.3, 0.1, gold, sx, 2.3, 0.12, g);
    for (const y of [0.2, 2.3, 4.4]) B(3.3, 0.08, 0.1, gold, 0, y, 0.12, g);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 12), shaftM); sh.position.set(-s * 0, -0.6, 3.6); sh.rotation.x = -0.6; sh.userData.noMerge = true; g.add(sh);
  }
  for (const x of [-16.5, -9.5, 9.5, 16.5]) { archWindow(x, SZ - 0.02, Math.PI, 4.2, 9.6, Math.abs(x) < 10); drape(x - 2.8, SZ - 0.1, Math.PI, 8.4); drape(x + 2.8, SZ - 0.1, Math.PI, 8.4); }
  // ประตูทางเข้าหมุน + ซุ้ม
  archWindow(0, SZ - 0.05, Math.PI, 5.4, 8.6);
  for (const s of [-1, 1]) { B(0.7, 8.2, 0.7, blackM, s * 3.4, 4.1, SZ - 0.35); B(0.9, 0.4, 0.9, goldB, s * 3.4, 8.3, SZ - 0.4); B(0.06, 1.1, 0.06, goldB, s * 0.35, 2.0, SZ - 0.35); }
  B(8.2, 0.55, 0.9, blackM, 0, 8.75, SZ - 0.45); B(8.4, 0.08, 1.0, goldB, 0, 9.05, SZ - 0.45);

  // ---------- ผนังเด่นด้านเหนือ: ซุ้มประตูมิติ ----------
  B(11.6, 11.2, 0.25, blackM, 0, 5.6, NZ + 0.13);
  for (const s of [-1, 1]) {
    B(0.14, 11.2, 0.1, goldB, s * 5.8, 5.6, NZ + 0.3);
    for (let i = 0; i < 7; i++) B(0.08, 10.4, 0.08, gold, s * (4.3 + i * 0.2), 5.4, NZ + 0.28);
    // เสาซุ้มคู่
    M(cyl(0.38, 0.42, 7.2, 20), greenM, G, s * 3.9, 4.0, NZ + 1.15).receiveShadow = true;
    B(1.1, 0.4, 1.1, blackM, s * 3.9, 0.2, NZ + 1.15); M(cyl(0.55, 0.44, 0.4, 20), goldB, G, s * 3.9, 7.75, NZ + 1.15); B(1.1, 0.2, 1.1, gold, s * 3.9, 8.05, NZ + 1.15);
    w.addCyl(s * 3.9, NZ + 1.15, 0.5, 0, 8);
    archWindow(s * 10, NZ + 0.02, 0, 4.4, 9.6); drape(s * 12.9, NZ + 0.1, 0, 8.4);
    panel(s * 16.8, 4.1, NZ + 0.06, 0, 4, 4.6); panel(s * 16.8, 9.1, NZ + 0.06, 0, 4, 3.4);
  }
  M(tor(3.9, 0.2, 10, 48, Math.PI), goldB, G, 0, 8.1, NZ + 1.0, { cast: false });
  M(tor(4.35, 0.07, 6, 48, Math.PI), gold, G, 0, 8.1, NZ + 0.5, { cast: false });
  for (let i = 0; i < 17; i++) { const a = (i / 16) * Math.PI; B(0.07, 0.8, 0.06, gold, Math.cos(a) * 4.95, 8.1 + Math.sin(a) * 2.9, NZ + 0.35).rotation.z = a - Math.PI / 2; }

  // ---------- เพดาน: ฝ้าหลุม + โดมช่องแสง ----------
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, len), ceilM); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, midZ); G.add(ceil);
  for (let x = -HW; x <= HW; x += 7.333) { B(0.5, 0.6, len, beamM, x, H - 0.3, midZ); B(0.1, 0.06, len, gold, x, H - 0.63, midZ); }
  for (let z = NZ; z <= SZ; z += 7.5) { B(HW * 2, 0.5, 0.5, beamM, 0, H - 0.26, z); B(HW * 2, 0.06, 0.1, gold, 0, H - 0.54, z); }
  for (let x = -HW + 3.666; x < HW; x += 7.333) for (let z = NZ + 3.75; z < SZ; z += 7.5) {
    if (Math.hypot(x, z + 1) < 8) continue;
    for (const s of [-1, 1]) { B(4.6, 0.07, 0.12, cove, x, H - 0.05, z + s * 2.4); B(0.12, 0.07, 4.6, cove, x + s * 2.3, H - 0.05, z); }
  }
  const skyT = ctex(512, 512, (c) => {
    const g = c.createRadialGradient(256, 256, 10, 256, 256, 256); g.addColorStop(0, '#fff6dc'); g.addColorStop(0.5, '#c9d8f2'); g.addColorStop(1, '#6a86bd'); c.fillStyle = g; c.fillRect(0, 0, 512, 512);
    c.strokeStyle = '#8a6a34'; c.lineWidth = 7; for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; c.beginPath(); c.moveTo(256, 256); c.lineTo(256 + Math.cos(a) * 260, 256 + Math.sin(a) * 260); c.stroke(); }
    for (const r of [80, 160, 245]) { c.beginPath(); c.arc(256, 256, r, 0, 7); c.stroke(); }
  });
  const sky = new THREE.Mesh(new THREE.CircleGeometry(6.4, 64), new THREE.MeshBasicMaterial({ map: skyT, fog: false })); sky.rotation.x = Math.PI / 2; sky.position.set(0, H - 0.66, -1); G.add(sky);
  for (const [r, t, y] of [[6.5, 0.3, H - 0.6], [7.4, 0.14, H - 0.5], [5.9, 0.08, H - 0.8]]) M(tor(r, t, 8, 72), goldB, G, 0, y, -1, { r: [Math.PI / 2, 0, 0], cast: false });
  M(tor(6.95, 0.07, 6, 72), cove, G, 0, H - 0.52, -1, { r: [Math.PI / 2, 0, 0], cast: false });

  // ---------- เสาหินอ่อน + ระเบียงชั้นลอย (ตกแต่ง) ----------
  const column = (x: number, z: number) => {
    const g = G3(G, x, 0, z);
    B(1.7, 0.3, 1.7, blackM, 0, 0.15, 0, g, true); M(cyl(0.72, 0.8, 0.35, 28), goldB, g, 0, 0.47, 0);
    M(cyl(0.56, 0.62, 11, 28), whiteM, g, 0, 6.1, 0).receiveShadow = true;
    for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.283; B(0.045, 10.6, 0.045, gold, Math.cos(a) * 0.6, 6.1, Math.sin(a) * 0.6, g); }
    for (const y of [1.0, 6.7, 11.4]) M(tor(0.65, 0.07, 8, 28), goldB, g, 0, y, 0, { r: [Math.PI / 2, 0, 0] });
    M(cyl(0.95, 0.6, 0.7, 28), goldB, g, 0, 11.95, 0); B(2.0, 0.28, 2.0, blackM, 0, 12.45, 0, g);
    w.addCyl(x, z, 0.82, 0, H);
  };
  for (const z of [-15, -5.5, 4.5, 14]) for (const s of [-1, 1]) column(s * 12.9, z);
  const railGlass = std({ color: 0xbfd8ee, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.4, depthWrite: false });
  for (const s of [-1, 1]) {
    B(2.2, 0.35, len - 2, walnut, s * (HW - 1.1), 6.55, midZ); B(0.1, 0.12, len - 2, cove, s * (HW - 2.15), 6.36, midZ);
    B(0.05, 0.95, len - 2, railGlass, s * (HW - 2.15), 7.22, midZ); B(0.12, 0.09, len - 2, goldB, s * (HW - 2.15), 7.72, midZ);
    for (let z = NZ + 1.5; z < SZ; z += 2.4) B(0.08, 1.0, 0.08, gold, s * (HW - 2.15), 7.22, z);
  }

  // ---------- โคมระย้าคริสตัล ----------
  const crystalM = std({ color: 0xfff4dc, emissive: 0xffc46a, emissiveIntensity: 0.75, roughness: 0.05, metalness: 0.5, envMapIntensity: 2 });
  const chandelier = (x: number, y: number, z: number, sc: number, rings: number[][]) => {
    const g = markDynamic(G3(G, x, y, z)); g.scale.setScalar(sc);
    M(cyl(0.05, 0.05, (H - y) / sc, 8), gold, g, 0, (H - y) / sc / 2, 0, { cast: false });
    const pts: number[][] = [];
    for (const [r, h, n, drops] of rings) {
      M(tor(r, 0.06, 8, 64), goldB, g, 0, h, 0, { r: [Math.PI / 2, 0, 0], cast: false });
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283, cx = Math.cos(a) * r, cz = Math.sin(a) * r;
        for (let k = 0; k < (coarse ? Math.ceil(drops / 2) : drops); k++) if (!coarse || i % 2 === 0) pts.push([cx, h - 0.2 - k * 0.24 - (i % 2) * 0.12, cz, 1 - k * 0.12]);
        if (i % 4 === 0) { M(sph(0.08, 8, 6), bulb, g, cx, h + 0.22, cz, { cast: false }); M(cyl(0.035, 0.06, 0.14, 8), gold, g, cx, h + 0.1, cz, { cast: false }); }
        if (i % 6 === 0) B(0.035, 0.035, r, gold, cx / 2, h + 0.03, cz / 2, g).rotation.y = Math.atan2(cx, cz);
      }
    }
    for (let k = 0; k < 14; k++) pts.push([0, -1.9 + k * 0.17, 0, 1.6 - Math.abs(k - 5) * 0.09]);
    const inst = new THREE.InstancedMesh(octa(0.07), crystalM, pts.length); const d = new THREE.Object3D();
    pts.forEach(([px, py, pz, s], i) => { d.position.set(px, py, pz); d.scale.set(s * 0.75, s * 1.7, s * 0.75); d.rotation.y = i; d.updateMatrix(); inst.setMatrixAt(i, d.matrix); });
    inst.computeBoundingSphere(); g.add(inst);
    return g;
  };
  const chandMain = chandelier(0, 9.4, -1, 1.2, [[2.7, 0, 48, 3], [1.9, 0.75, 32, 4], [1.1, 1.5, 20, 4], [3.3, -0.35, 56, 1]]);
  const chandS = [chandelier(-9, 9.2, 10, 0.8, [[1.5, 0, 28, 3], [0.8, 0.6, 14, 3]]), chandelier(9, 9.2, 10, 0.8, [[1.5, 0, 28, 3], [0.8, 0.6, 14, 3]]), chandelier(-9, 9.2, -12, 0.8, [[1.5, 0, 28, 3], [0.8, 0.6, 14, 3]]), chandelier(9, 9.2, -12, 0.8, [[1.5, 0, 28, 3], [0.8, 0.6, 14, 3]])];
  w.updates.push((t, dt, fx) => {
    chandMain.rotation.y = t * 0.035; chandS.forEach((c, i) => (c.rotation.y = -t * 0.03 + i));
    crystalM.emissiveIntensity = 0.72 + Math.sin(t * 2.3) * 0.1;
    if (Math.random() < dt * 9) { const a = rr(0, 6.28), r = rr(0.5, 3.9); fx.add.emit(Math.cos(a) * r, rr(8.4, 10.2), -1 + Math.sin(a) * r, 0, -0.04, 0, rr(0.5, 1.1), rr(0.12, 0.24), 1, 0.9, 0.65, 0.9, 0, 0); }
  });

  // ---------- ต้นไม้ประดับ ----------
  const leafGeo = (() => {
    const g = new THREE.PlaneGeometry(0.34, 1.5, 2, 8); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const v = (p.getY(i) + 0.75) / 1.5; p.setXYZ(i, p.getX(i) * Math.max(0.05, Math.sin(Math.PI * Math.min(0.98, v * 0.9 + 0.08))), v * 1.25 - v * v * 0.55, v * 1.2 + Math.abs(p.getX(i)) * 0.5); }
    g.computeVertexNormals(); return g;
  })();
  const leafA = std({ color: 0x2e6b3a, roughness: 0.65, side: THREE.DoubleSide }), leafB = std({ color: 0x418a46, roughness: 0.65, side: THREE.DoubleSide });
  const palm = (x: number, z: number, s = 1) => {
    const g = G3(G, x, 0, z); g.scale.setScalar(s);
    M(cyl(0.52, 0.36, 0.9, 20), blackM, g, 0, 0.45, 0).receiveShadow = true; M(tor(0.52, 0.045, 8, 28), goldB, g, 0, 0.9, 0, { r: [Math.PI / 2, 0, 0] }); M(cyl(0.47, 0.47, 0.06, 16), walnut, g, 0, 0.9, 0);
    M(cyl(0.07, 0.12, 1.6, 8), leather, g, 0, 1.7, 0);
    for (let i = 0; i < 16; i++) { const tier = i % 3; M(leafGeo, i % 2 ? leafA : leafB, g, 0, 2.3 + tier * 0.18, 0, { r: [-0.55 + tier * -0.28 + 0.4, i * 2.4, 0], s: [1, 1, 1 - tier * 0.14] }); }
    w.addCyl(x, z, 0.55 * s, 0, 1.6 * s);
  };
  for (const [x, z, s] of [[-5.9, 17.6, 1.15], [5.9, 17.6, 1.15], [-6.2, -21.6, 1.2], [6, -21.9, 1.2], [-20, 18.6, 1.3], [20, 18.6, 1.3], [-20, -22.4, 1.3], [20, -22.4, 1.3], [-13, 18.6, 1], [13, 18.6, 1], [15.6, -17, 1], [-15.4, -8.8, 0.9], [15.8, 7.6, 0.9]]) palm(x, z, s);

  // ---------- ชุดรับแขก ----------
  const sofa = (x: number, z: number, rot: number, wd: number, m: THREE.Material) => {
    const g = G3(G, x, 0, z); g.rotation.y = rot;
    RB(wd, 0.34, 1.05, 0.1, m, g, 0, 0.34, 0); RB(wd, 0.72, 0.3, 0.13, m, g, 0, 0.82, -0.42);
    for (const s of [-1, 1]) RB(0.28, 0.62, 1.08, 0.12, m, g, s * (wd / 2), 0.55, 0);
    const n = Math.max(1, Math.round(wd / 1.0)), cw = (wd - 0.3) / n;
    for (let i = 0; i < n; i++) RB(cw - 0.04, 0.2, 0.78, 0.09, m, g, -(wd - 0.3) / 2 + cw * (i + 0.5), 0.6, 0.08);
    RB(0.44, 0.4, 0.14, 0.06, cream, g, -wd / 2 + 0.45, 0.9, -0.2).rotation.set(-0.25, 0.3, 0.12);
    if (n > 1) RB(0.44, 0.4, 0.14, 0.06, cream, g, wd / 2 - 0.45, 0.9, -0.2).rotation.set(-0.25, -0.3, -0.12);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) M(cyl(0.035, 0.025, 0.18, 8), goldB, g, sx * (wd / 2 - 0.1), 0.09, sz * 0.4);
    const c = Math.abs(Math.cos(rot)), sn = Math.abs(Math.sin(rot)); const ex = ((wd + 0.3) * c + 1.1 * sn) / 2, ez = ((wd + 0.3) * sn + 1.1 * c) / 2;
    w.addBox(x - ex, x + ex, 0, 1.1, z - ez, z + ez);
  };
  const coffee = (x: number, z: number) => {
    M(cyl(0.72, 0.72, 0.08, 36), blackM, G, x, 0.5, z).receiveShadow = true; M(tor(0.72, 0.03, 8, 36), goldB, G, x, 0.5, z, { r: [Math.PI / 2, 0, 0] });
    M(cyl(0.1, 0.16, 0.46, 12), gold, G, x, 0.24, z); M(cyl(0.38, 0.42, 0.04, 24), gold, G, x, 0.03, z);
    M(cyl(0.09, 0.14, 0.32, 16), whiteM, G, x + 0.15, 0.7, z - 0.1);
    for (let i = 0; i < 9; i++) M(sph(0.07, 8, 6), i % 2 ? cream : leafB, G, x + 0.15 + rr(-0.14, 0.14), 0.92 + rr(0, 0.14), z - 0.1 + rr(-0.14, 0.14));
    B(0.34, 0.05, 0.26, leather, x - 0.28, 0.57, z + 0.2);
    w.addCyl(x, z, 0.72, 0, 0.6);
  };
  const rugT = (base: string, line: string) => ctex(512, 512, (c) => {
    c.fillStyle = base; c.fillRect(0, 0, 512, 512); c.strokeStyle = line;
    for (const [m, lw] of [[14, 10], [34, 3], [70, 2]]) { c.lineWidth = lw; c.strokeRect(m, m, 512 - m * 2, 512 - m * 2); }
    c.lineWidth = 2; for (let i = 0; i < 12; i++) { c.save(); c.translate(256, 256); c.rotate((i / 12) * 6.283); c.beginPath(); c.ellipse(0, 92, 30, 92, 0, 0, 7); c.stroke(); c.restore(); }
    for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},0.06)`; c.fillRect(rr(0, 512), rr(0, 512), 2, 2); }
  });
  const rugG = std({ map: rugT('#14362e', '#c9a45a'), roughness: 1 }), rugN = std({ map: rugT('#1a2444', '#c9a45a'), roughness: 1 });
  const lamp = (x: number, z: number) => {
    M(cyl(0.22, 0.26, 0.06, 20), blackM, G, x, 0.03, z); M(cyl(0.025, 0.025, 1.8, 8), goldB, G, x, 0.93, z);
    M(cyl(0.2, 0.34, 0.42, 20), glow(0xffc987, 0.95), G, x, 2.0, z, { cast: false }); M(tor(0.34, 0.015, 6, 24), goldB, G, x, 1.79, z, { r: [Math.PI / 2, 0, 0] });
    w.addCyl(x, z, 0.22, 0, 2.2);
  };
  const lounge = (x: number, z: number, m: THREE.Material, rug: THREE.Material, side: number) => {
    flat(new THREE.PlaneGeometry(6.4, 6.4), rug, x, 0.026, z);
    sofa(x + side * 2.2, z, -side * Math.PI / 2, 2.8, m); sofa(x, z - 2.3, 0, 1.1, m); sofa(x, z + 2.3, Math.PI, 1.1, m); coffee(x, z); lamp(x + side * 2.3, z + 2.4);
  };
  lounge(-8.4, 9.6, velvetG, rugG, -1); lounge(8.4, 9.6, velvetN, rugN, 1); lounge(-8.4, -10.6, velvetN, rugN, -1);

  // ---------- เคาน์เตอร์ Reception ขนาดใหญ่ (ฝั่งตะวันออก) ----------
  const onyxT = ctex(512, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#6b3a14'); g.addColorStop(0.55, '#e8a34a'); g.addColorStop(1, '#7a431a'); c.fillStyle = g; c.fillRect(0, 0, 512, 256);
    veins(c, 0, 0, 512, '255,236,190', 16); veins(c, 0, 0, 512, '70,30,8', 9);
  });
  const onyxM = new THREE.MeshBasicMaterial({ map: onyxT, color: new THREE.Color(0.82, 0.8, 0.76) });
  B(0.2, 5.6, 11.4, walnut, HW - 0.12, 3.2, -8); const onyx = M(plane(8.6, 3.6), onyxM, G, HW - 0.24, 3.6, -8, { r: [0, -Math.PI / 2, 0], cast: false }); void onyx;
  for (const y of [1.75, 5.45]) B(0.16, 0.1, 8.8, goldB, HW - 0.28, y, -8);
  for (let z = -12.3; z <= -3.7; z += 1.43) B(0.14, 3.6, 0.06, gold, HW - 0.3, 3.6, z);
  const signT = ctex(1024, 192, (c) => {
    c.clearRect(0, 0, 1024, 192); c.fillStyle = '#ffe3a4'; c.textAlign = 'center'; c.font = '700 92px Georgia, serif'; c.fillText('PAI B  GRAND', 512, 102);
    c.font = '34px Georgia, serif'; c.fillText('★ ★ ★ ★ ★   RECEPTION', 512, 164);
  });
  M(plane(6.4, 1.2), new THREE.MeshBasicMaterial({ map: signT, transparent: true, depthWrite: false, toneMapped: false }), G, HW - 0.4, 6.05, -8, { r: [0, -Math.PI / 2, 0], cast: false }).userData.noMerge = true;
  // ตัวเคาน์เตอร์
  B(1.25, 1.12, 9.2, blackM, 18, 0.62, -8, G, true); B(1.65, 0.12, 9.6, whiteM, 17.9, 1.24, -8, G, true);
  B(0.06, 0.08, 9.2, cove, 17.36, 0.12, -8); B(0.07, 0.07, 9.2, goldB, 17.34, 1.08, -8);
  for (let z = -12.2; z <= -3.8; z += 0.42) B(0.08, 0.86, 0.14, gold, 17.35, 0.6, z);
  for (const z of [-11, -8, -5]) {
    B(0.06, 0.36, 0.6, iron, 18.1, 1.62, z); M(plane(0.54, 0.3), glow(0x6ab8ff, 0.7), G, 18.14, 1.62, z, { r: [0, Math.PI / 2, 0], cast: false });
    M(cyl(0.07, 0.09, 0.05, 16), goldB, G, 17.5, 1.33, z + 0.7); M(sph(0.06, 10, 8), goldB, G, 17.5, 1.37, z + 0.7);
  }
  w.addBox(17.1, 18.8, 0, 1.35, -12.8, -3.2);
  // โคมแขวนเหนือเคาน์เตอร์
  for (const z of [-11, -8, -5]) { M(cyl(0.012, 0.012, 6.5, 6), gold, G, 17.9, 6.8, z, { cast: false }); M(cyl(0.12, 0.3, 0.42, 20), goldB, G, 17.9, 3.45, z, { cast: false }); M(sph(0.13, 12, 8), bulb, G, 17.9, 3.22, z, { cast: false }); }
  // รถเข็นกระเป๋า
  const cart = (x: number, z: number) => {
    B(1.4, 0.08, 0.8, walnut, x, 0.3, z, G, true);
    for (const s of [-1, 1]) { M(cyl(0.025, 0.025, 1.6, 8), goldB, G, x + s * 0.68, 1.1, z); M(tor(0.1, 0.035, 8, 16), iron, G, x + s * 0.55, 0.12, z + 0.3); }
    M(tor(0.68, 0.025, 8, 32, Math.PI), goldB, G, x, 1.9, z);
    RB(0.8, 0.46, 0.55, 0.08, leather, G, x - 0.2, 0.58, z); RB(0.5, 0.7, 0.4, 0.07, velvetN, G, x + 0.4, 0.7, z); RB(0.55, 0.3, 0.45, 0.06, velvetG, G, x - 0.22, 0.97, z);
    w.addBox(x - 0.75, x + 0.75, 0, 1.9, z - 0.45, z + 0.45);
  };
  cart(17.6, -15);

  // ---------- จุดใช้งานเดิม (จัดเป็นโซนในโรงแรม) ----------
  // แท่นบอกตำแหน่ง: วงทองบนพื้น + เพชรลอยเหนือจุด ให้หาเจอง่ายในโถงกว้าง
  const markers: THREE.Mesh[] = []; const markM = glow(0xffd27a, 1.5);
  const marker = (x: number, z: number, y = 3) => {
    ringAt(x, z); const m = markDynamic(M(octa(0.15), markM, G, x, y, z, { s: [1, 1.6, 1], cast: false })); m.userData.y = y; markers.push(m);
  };
  const ringAt = (x: number, z: number) => { flat(new THREE.RingGeometry(0.82, 0.9, 48), goldB, x, 0.03, z); };
  w.updates.push((t) => markers.forEach((m, i) => { m.rotation.y = t * 1.4 + i; m.position.y = m.userData.y + Math.sin(t * 2 + i) * 0.1; }));

  // ช่างตีเหล็ก (ตะวันออกเฉียงใต้)
  B(1.8, 2.6, 3.4, blackM, 20.9, 1.3, 13, G, true); B(2.0, 0.14, 3.6, goldB, 20.85, 2.67, 13); B(0.9, 5.4, 1.5, gold, 21.3, 5.4, 13);
  B(0.1, 1.2, 1.8, std({ color: 0x0a0603, roughness: 1 }), 19.98, 0.95, 13);
  const flames: THREE.Mesh[] = []; const flameA = glow(0xff8a2a, 1.8), flameB = glow(0xffd060, 2.2);
  for (let i = 0; i < 5; i++) flames.push(markDynamic(M(cone(0.18, 0.8, 7), i % 2 ? flameA : flameB, G, 19.9, 0.75, 12.4 + i * 0.3, { cast: false })));
  w.addBox(19.9, 21.8, 0, 2.8, 11.2, 14.8);
  B(0.5, 0.65, 0.7, walnut, 18.7, 0.33, 10.6, G, true); B(0.42, 0.22, 1.0, iron, 18.7, 0.78, 10.6, G, true); M(cone(0.13, 0.5, 8), iron, G, 18.7, 0.8, 9.9, { r: [-Math.PI / 2, 0, 0] });
  B(0.06, 0.06, 0.55, walnut, 18.7, 0.93, 10.7); B(0.22, 0.14, 0.14, steel, 18.7, 0.94, 10.42);
  w.addBox(18.3, 19.1, 0, 0.95, 9.9, 11.2);
  w.updates.push((t, dt, fx) => {
    flames.forEach((f, i) => { f.scale.set(1, 0.75 + Math.sin(t * 9 + i * 2) * 0.22 + Math.sin(t * 17 + i) * 0.1, 1); });
    if (Math.random() < dt * 10) fx.add.emit(19.7, 1.0, 13 + rr(-0.8, 0.8), rr(-0.7, -0.2), rr(0.8, 2), rr(-0.3, 0.3), rr(0.8, 1.6), rr(0.05, 0.1), 1, 0.55, 0.15, 1, -0.5, 0.2);
  });
  marker(17.5, 12);

  // ชั้นอุปกรณ์ (บูติกอาวุธ)
  B(0.35, 3.4, 4.6, walnut, 21.6, 1.7, 3, G, true); B(0.1, 2.6, 4.0, greenM, 21.38, 1.9, 3);
  B(1.1, 0.5, 4.6, blackM, 20.9, 0.25, 3, G, true); B(1.2, 0.07, 4.7, goldB, 20.9, 0.53, 3);
  for (let i = 0; i < 5; i++) {
    const z = 1.4 + i * 0.8; const g = G3(G, 21.1, 1.75, z);
    B(0.04, 1.6, 0.11, steel, 0, 0.25, 0, g); M(cone(0.055, 0.22, 4), steel, g, 0, 1.16, 0); B(0.1, 0.08, 0.4, goldB, 0, -0.58, 0, g); B(0.07, 0.38, 0.07, leather, 0, -0.8, 0, g); M(sph(0.06, 8, 6), goldB, g, 0, -1.02, 0);
  }
  B(0.12, 0.06, 4.2, cove, 21.25, 3.25, 3);
  w.addBox(20.3, 22, 0, 3.5, 0.6, 5.4);
  marker(18.4, 3);

  // คลังเก็บของ: หีบนิรภัยทอง
  B(3.2, 0.25, 1.8, blackM, -10, 0.13, -19.6, G, true);
  RB(2.2, 0.9, 1.15, 0.09, walnut, G, -10, 0.7, -19.6); M(new THREE.CylinderGeometry(0.575, 0.575, 2.2, 24, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), walnut, G, -10, 1.15, -19.6);
  for (const dx of [-1.0, -0.4, 0.4, 1.0]) { B(0.1, 0.92, 1.2, goldB, -10 + dx, 0.7, -19.6); M(tor(0.585, 0.04, 8, 24, Math.PI), goldB, G, -10 + dx, 1.15, -19.6, { r: [0, Math.PI / 2, 0] }); }
  M(octa(0.16), glow(0x59d6ff, 1.8), G, -10, 0.95, -18.98, { s: [1, 1.3, 0.5], cast: false });
  w.addBox(-11.6, -8.4, 0, 1.75, -20.5, -18.7);
  marker(-10, -17.4);

  // โต๊ะปรุงยา: บาร์เครื่องหอมผนังตะวันตก
  B(1.2, 1.05, 4.4, greenM, -19.8, 0.53, -5, G, true); B(1.45, 0.1, 4.6, whiteM, -19.75, 1.1, -5); B(0.06, 0.06, 4.4, goldB, -19.18, 0.9, -5); B(0.05, 0.06, 4.4, cove, -19.18, 0.1, -5);
  B(0.3, 4.2, 4.8, walnut, -21.6, 2.1, -5);
  const potCols = [0xff4a6a, 0x4ad2ff, 0x6aff8a, 0xc07aff, 0xffb040].map((c) => glow(c, 0.95));
  for (const y of [1.7, 2.65, 3.6]) {
    B(0.55, 0.06, 4.5, goldB, -21.25, y, -5);
    for (let i = 0; i < 11; i++) { const z = -7 + i * 0.4 + rr(-0.04, 0.04), m = potCols[(i + Math.round(y * 3)) % 5], h = rr(0.24, 0.4); M(cyl(0.07, 0.11, h, 10), m, G, -21.2, y + h / 2 + 0.03, z, { cast: false }); M(cyl(0.035, 0.035, 0.12, 8), gold, G, -21.2, y + h + 0.09, z, { cast: false }); }
  }
  for (let i = 0; i < 4; i++) { M(sph(0.17, 16, 12), potCols[i], G, -19.75, 1.31, -6.5 + i * 0.95); M(cyl(0.05, 0.06, 0.2, 10), whiteM, G, -19.75, 1.52, -6.5 + i * 0.95); }
  w.addBox(-21.8, -19.1, 0, 2.2, -7.4, -2.6);
  w.updates.push((_t, dt, fx) => { if (Math.random() < dt * 6) fx.add.emit(-19.75, 1.65, -6.5 + Math.floor(Math.random() * 4) * 0.95, rr(-0.05, 0.05), rr(0.25, 0.6), rr(-0.05, 0.05), rr(1, 1.8), rr(0.06, 0.12), 0.55, 0.9, 1, 0.8, 0, 0.4); });
  marker(-18, -5);

  // ตู้โชว์ถ้วยรางวัล (anchor.trophy ใช้วางถ้วยตามแนวแกน z)
  const glassM = std({ color: 0xcfe6ff, transparent: true, opacity: 0.12, roughness: 0, metalness: 0.5, depthWrite: false });
  B(1.0, 0.9, 2.8, walnut, -20.6, 0.45, -12.6, G, true); B(0.92, 1.9, 2.7, glassM, -20.6, 1.85, -12.6); B(1.08, 0.12, 2.9, goldB, -20.6, 2.86, -12.6); B(1.08, 0.07, 2.9, goldB, -20.6, 0.93, -12.6);
  for (const sz of [-1.38, 1.38]) for (const sx of [-0.47, 0.47]) B(0.06, 1.9, 0.06, goldB, -20.6 + sx, 1.85, -12.6 + sz);
  B(0.8, 0.05, 2.5, velvetG, -20.6, 1.52, -12.6); B(0.7, 0.04, 2.5, cove, -20.6, 2.76, -12.6);
  w.anchors.trophy = new THREE.Vector3(-20.6, 1.55, -12.6);
  w.addBox(-21.2, -20, 0, 2.9, -14.1, -11.1);
  marker(-18.8, -12.6, 3.5);

  // ลูกแก้วเวทมนตร์บนแท่นหินอ่อน
  M(cyl(0.55, 0.75, 0.25, 28), blackM, G, -15.6, 0.13, 1.4); M(cyl(0.22, 0.34, 0.95, 24), whiteM, G, -15.6, 0.72, 1.4); M(cyl(0.44, 0.26, 0.16, 28), goldB, G, -15.6, 1.27, 1.4);
  const orbMat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec3 vP; varying vec3 vN; void main(){ vP=position; vN=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'uniform float t; varying vec3 vP; varying vec3 vN; void main(){ float s=sin(vP.x*18.+t*2.)*sin(vP.y*15.-t*1.4)*sin(vP.z*17.+t); float rim=pow(1.-abs(vN.z),2.); vec3 c=mix(vec3(.18,.1,.55),vec3(.5,.55,1.),smoothstep(-.2,.7,s)); gl_FragColor=vec4(c*1.25+rim*vec3(.6,.8,1.4),1.);}',
  });
  const orbM = markDynamic(M(sph(0.36, 28, 20), orbMat, G, -15.6, 1.75, 1.4, { cast: false }));
  const r1 = markDynamic(M(tor(0.55, 0.018, 6, 48), goldB, G, -15.6, 1.75, 1.4)), r2 = markDynamic(M(tor(0.65, 0.014, 6, 48), goldB, G, -15.6, 1.75, 1.4));
  w.updates.push((t, dt, fx) => {
    orbMat.uniforms.t.value = t; orbM.position.y = 1.75 + Math.sin(t * 1.5) * 0.06; r1.rotation.set(t, t * 0.7, 0); r2.rotation.set(t * 0.5, 0, t * 0.9);
    if (Math.random() < dt * 7) fx.add.emit(-15.6 + rr(-0.5, 0.5), rr(1.3, 2.1), 1.4 + rr(-0.5, 0.5), 0, 0.35, 0, rr(0.8, 1.4), 0.08, 0.6, 0.5, 1, 1, 0, 0);
  });
  w.addCyl(-15.6, 1.4, 0.7, 0, 1.4);
  marker(-14.4, 1.4);

  // กระจกบานใหญ่ (สะท้อนจริงเมื่อคุณภาพสูง)
  const mirM = metal(0xc8dcf0, 0.03, 1, { envMapIntensity: 1.8 });
  for (const z of [4.6, 7, 9.4]) {
    const g = G3(G, -21.7, 0, z); g.rotation.y = Math.PI / 2;
    M(plane(1.9, 4.4), mirM, g, 0, 2.6, 0.08, { cast: false });
    for (const s of [-1, 1]) B(0.14, 4.5, 0.14, goldB, s * 1.0, 2.6, 0.1, g);
    B(2.15, 0.16, 0.16, goldB, 0, 4.85, 0.1, g); B(2.15, 0.16, 0.16, goldB, 0, 0.36, 0.1, g);
    M(tor(1.0, 0.07, 8, 32, Math.PI), goldB, g, 0, 4.9, 0.1, { s: [1, 0.55, 1] });
  }
  M(octa(0.16), glow(0x59d6ff, 2), G, -21.5, 5.75, 7, { s: [0.5, 1.5, 1], cast: false });
  marker(-20.6, 7);

  // มุมพักผ่อน (นอนพัก/บันทึกเกม): เตียงเดย์เบดใต้ซุ้มม่าน
  flat(new THREE.PlaneGeometry(6, 5), rugG, -18.2, 0.026, 15);
  RB(2.6, 0.45, 3.4, 0.1, walnut, G, -19.6, 0.25, 15); RB(2.45, 0.34, 3.25, 0.15, cream, G, -19.6, 0.62, 15); RB(2.5, 0.1, 1.9, 0.05, velvetN, G, -19.6, 0.81, 15.6);
  for (const s of [-1, 1]) RB(0.9, 0.24, 0.55, 0.12, cream, G, -19.6 + s * 0.55, 0.9, 13.75);
  RB(2.7, 1.7, 0.2, 0.1, velvetG, G, -19.6, 1.15, 13.2);
  for (const sx of [-1.35, 1.35]) for (const sz of [-1.75, 1.75]) M(cyl(0.04, 0.04, 3.4, 10), goldB, G, -19.6 + sx, 1.7, 15 + sz);
  for (const sz of [-1.75, 1.75]) B(2.8, 0.08, 0.08, goldB, -19.6, 3.4, 15 + sz);
  for (const sx of [-1.35, 1.35]) B(0.08, 0.08, 3.55, goldB, -19.6 + sx, 3.4, 15);
  w.addBox(-21.1, -18.1, 0, 1.1, 13, 16.9); lamp(-17.8, 12.7);
  marker(-17, 15);

  // ---------- โต๊ะกลมดอกไม้ข้างโถง + ราวเชือกกั้น ----------
  const flowers = (x: number, z: number) => {
    M(cyl(0.85, 0.85, 0.09, 36), whiteM, G, x, 0.95, z); M(cyl(0.16, 0.4, 0.92, 20), gold, G, x, 0.46, z); M(cyl(0.3, 0.16, 0.65, 24), blackM, G, x, 1.32, z);
    const petal = [std({ color: 0xf6efe2, roughness: 0.8 }), std({ color: 0xc23a52, roughness: 0.8 }), leafA];
    for (let i = 0; i < 44; i++) { const a = rr(0, 6.28), r = Math.sqrt(Math.random()) * 0.55; M(sph(0.11, 7, 5), petal[i % 3], G, x + Math.cos(a) * r, 1.8 + rr(-0.12, 0.3) - r * 0.4, z + Math.sin(a) * r); }
    w.addCyl(x, z, 0.88, 0, 2);
  };
  flowers(-9, -1); flowers(9, -17.6 + 16.6);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const z = -15 - i * 1.9; M(cyl(0.18, 0.22, 0.07, 16), goldB, G, s * 4.9, 0.04, z); M(cyl(0.035, 0.035, 1.0, 10), goldB, G, s * 4.9, 0.55, z); M(sph(0.08, 10, 8), goldB, G, s * 4.9, 1.1, z);
    if (i < 2) M(tor(0.95, 0.035, 8, 20, Math.PI), velvetG, G, s * 4.9, 1.02, z - 0.95, { r: [Math.PI, Math.PI / 2, 0], s: [1, 0.28, 1] });
    w.addCyl(s * 4.9, z, 0.16, 0, 1.1);
  }

  // ---------- ประตูมิติ ----------
  buildPortal(w, 0, -20.4, 0, blackM);
  for (const [wd, y, d] of [[7.6, 0.205, 3.3], [6.4, 0.405, 2.5]]) { B(wd, 0.02, 0.09, goldB, 0, y, -20.4 + d); }
  w.anchors.portal = new THREE.Vector3(0, 0, -17.6);

  // ---------- แสง ----------
  const hemi = new THREE.HemisphereLight(0xfff0d8, 0x5a4230, 0.62); G.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe2b4, 1.4); sun.position.set(-9, 24, 20); sun.target.position.set(1, 0, -3); G.add(sun); G.add(sun.target); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -32; sc.right = 32; sc.top = 32; sc.bottom = -32; sc.near = 1; sc.far = 72; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; sun.shadow.radius = 4;
  w.sun = sun;
  const pl = (c: number, i: number, d: number, x: number, y: number, z: number) => { const l = new THREE.PointLight(c, i, d, 1.4); l.position.set(x, y, z); G.add(l); return l; };
  pl(0xffcd8a, coarse ? 40 : 30, coarse ? 34 : 26, 0, 8.2, -1);
  if (!coarse) { // มือถือ: ใช้ไฟกลางดวงเดียว + วัสดุเรืองแสง (ไฟจุดคิดต่อพิกเซลจึงแพง)
    pl(0xffb96a, 20, 13, 16.2, 3.2, -8); pl(0xffc27a, 18, 16, -12, 5, 11);
    const fire = pl(0xff8a3a, 14, 10, 19.2, 1.3, 13);
    w.updates.push((t) => { fire.intensity = 13 + Math.sin(t * 11) * 2 + Math.sin(t * 23); });
  } else hemi.intensity = 0.8;
  w.pool = []; // ไฟทั้งหมดเป็นไฟคงที่

  if (coarse) { const drop: THREE.Object3D[] = []; G.traverse((o) => { if ((o as THREE.Mesh).material === shaftM) drop.push(o); }); drop.forEach((o) => o.removeFromParent()); }

  // ---------- จุดโต้ตอบ (id และข้อความเดิม) ----------
  const I = (id: string, x: number, y: number, z: number, label: string, r = 2.0) => w.inter.push({ id, pos: new THREE.Vector3(x, y, z), r, label });
  I('portal', 0, 0, -17.6, 'เปิดประตูมิติ', 3.4); I('forge', 17.5, 0, 12, 'ตีบวกอุปกรณ์ (โต๊ะช่างตีเหล็ก)', 2.0); I('chest', -10, 0, -17.4, 'เปิดคลังเก็บของ', 2.2); I('rack', 18.4, 0, 3, 'ชั้นอุปกรณ์ — เปลี่ยนอุปกรณ์', 2.0);
  I('alchemy', -18, 0, -5, 'โต๊ะปรุงยา — คราฟต์ยา', 2.0); I('bed', -17, 0, 15, 'นอนพักและบันทึกเกม', 1.8); I('orb', -14.4, 0, 1.4, 'ลูกแก้วเวทมนตร์ — อัปเกรดสกิล', 1.8); I('mirror', -20.4, 0, 7, 'กระจก — เปลี่ยนรูปลักษณ์', 1.8);
  I('dummy', 7.6, 0, -8.4, 'หุ่นฝึก — ทดสอบดาเมจ', 0.01); I('trophy', -18.8, 0, -12.6, 'ตู้โชว์ — ถ้วยรางวัลบอส', 2.0);
  // ด็อกเตอร์ดูม (NPC): นั่งบนบัลลังก์ โจมตีไม่ได้
  const doom = buildDoom(); doom.position.set(9, 0, -19.4); doom.rotation.y = -0.3; G.add(doom);
  flat(new THREE.RingGeometry(2.0, 2.25, 56), greenM, 9, 0.03, -19.4);
  w.addBox(7.4, 10.6, 0, 3.6, -20.8, -18.2);
  const dl = new THREE.PointLight(0x8affb0, 9, 9, 1.6); dl.position.set(9, 3, -17); G.add(dl);
  I('doom', 8.4, 0, -17.2, 'คุยกับด็อกเตอร์ดูม — สลับพลัง', 2.6);
  // ลานหุ่นฝึก
  flat(new THREE.RingGeometry(1.5, 1.66, 56), goldB, 7.6, 0.03, -9); flat(new THREE.CircleGeometry(1.5, 56), blackM, 7.6, 0.027, -9);
  w.anchors.dummy = new THREE.Vector3(7.6, 0, -9); w.anchors.hero = new THREE.Vector3(2.2, 0, 2.5);

  // ชิ้นเล็กไม่ต้องทอดเงา (ประหยัด draw call รอบเงาโดยมองไม่ต่าง)
  w.group.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh || !m.castShadow || (m as THREE.InstancedMesh).isInstancedMesh) return;
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    if (m.geometry.boundingSphere!.radius < 0.3) m.castShadow = false;
  });
  batchStatic(w.group);
  return w;
}
