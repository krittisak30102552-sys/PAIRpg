// โมเดลเซนทรี และ The Void (ฐานร่างเดียวกัน) — สูง ~1.86 ม. ≈ 7.6 หัว, ใช้ลำดับข้อต่อเดียวกับ rig เดิม
import * as THREE from 'three';
import { JN, NP, G3 } from '../rig';
import type { Rig } from '../rig';
import { Sec, loft, patch, strand, canvasTex, add, secAt, surf, v3, Mod, setDetail } from './geo';

export const SUIT = '#C99A2E', NAVY = '#1F2A44', HAIR = '#B89A62', VOIDC = '#0D0D0F';
const bump = (d: number, w: number) => Math.exp(-(d * d) / (w * w));

// ---------- หน้าตัดร่างกาย (พิกัดของข้อต่อแต่ละชิ้น) ----------
const PELVIS: Sec[] = [{ y: -0.11, rx: 0.1, rz: 0.075 }, { y: -0.04, rx: 0.15, rz: 0.106 }, { y: 0.04, rx: 0.15, rz: 0.101 }, { y: 0.11, rx: 0.14, rz: 0.092 }];
const ABDOMEN: Sec[] = [{ y: -0.02, rx: 0.14, rz: 0.094 }, { y: 0.07, rx: 0.138, rz: 0.092 }, { y: 0.14, rx: 0.147, rz: 0.1 }, { y: 0.21, rx: 0.162, rz: 0.106 }];
const CHEST: Sec[] = [{ y: -0.01, rx: 0.158, rz: 0.103 }, { y: 0.08, rx: 0.183, rz: 0.12, z: 0.004 }, { y: 0.17, rx: 0.214, rz: 0.134, z: 0.008 }, { y: 0.25, rx: 0.228, rz: 0.122 }, { y: 0.31, rx: 0.17, rz: 0.095, z: -0.006 }, { y: 0.355, rx: 0.07, rz: 0.065, z: -0.008 }];
const chestMod: Mod = (a, y) => 1 + 0.065 * bump(Math.abs(a) - 0.5, 0.36) * bump(y - 0.19, 0.055) - 0.06 * bump(a, 0.09) * bump(y - 0.14, 0.1) + 0.07 * bump(Math.abs(a) - 2.4, 0.5) * bump(y - 0.2, 0.09) - 0.045 * bump(Math.abs(a) - Math.PI, 0.14) * bump(y - 0.15, 0.15);
const absMod: Mod = (a, y) => 1 + 0.035 * bump(Math.abs(a) - 0.22, 0.2) * Math.max(0, Math.sin(y * 62)) - 0.04 * bump(a, 0.07);
const THIGH: Sec[] = [{ y: -0.45, rx: 0.056, rz: 0.058 }, { y: -0.36, rx: 0.066, rz: 0.07 }, { y: -0.2, rx: 0.087, rz: 0.091 }, { y: -0.07, rx: 0.095, rz: 0.098 }, { y: 0.03, rx: 0.075, rz: 0.085 }];
const thighMod: Mod = (a, y) => 1 + 0.07 * bump(a, 0.6) * bump(y + 0.2, 0.09) + 0.05 * bump(Math.abs(a) - 1.6, 0.5) * bump(y + 0.15, 0.1);
const SHIN: Sec[] = [{ y: -0.43, rx: 0.042, rz: 0.048 }, { y: -0.32, rx: 0.046, rz: 0.052 }, { y: -0.18, rx: 0.065, rz: 0.072, z: -0.01 }, { y: -0.08, rx: 0.062, rz: 0.066, z: -0.006 }, { y: 0.01, rx: 0.056, rz: 0.06 }];
const UPPER: Sec[] = [{ y: -0.31, rx: 0.042, rz: 0.045 }, { y: -0.22, rx: 0.051, rz: 0.057 }, { y: -0.13, rx: 0.058, rz: 0.063 }, { y: -0.04, rx: 0.069, rz: 0.07 }, { y: 0.035, rx: 0.062, rz: 0.066 }, { y: 0.07, rx: 0.028, rz: 0.035 }];
const FORE: Sec[] = [{ y: -0.27, rx: 0.028, rz: 0.033 }, { y: -0.18, rx: 0.039, rz: 0.042 }, { y: -0.07, rx: 0.051, rz: 0.052 }, { y: 0.0, rx: 0.042, rz: 0.044 }];
const HEAD: Sec[] = [{ y: -0.02, rx: 0.038, rz: 0.038, z: 0.038 }, { y: 0.008, rx: 0.064, rz: 0.066, z: 0.02 }, { y: 0.05, rx: 0.079, rz: 0.089, z: 0.008 }, { y: 0.1, rx: 0.086, rz: 0.101 }, { y: 0.15, rx: 0.087, rz: 0.104, z: -0.004 }, { y: 0.19, rx: 0.072, rz: 0.086, z: -0.008 }, { y: 0.213, rx: 0.035, rz: 0.045, z: -0.01 }];

// ---------- ลายเส้นบนชุด (วาดเอง) : u=0.5 คือด้านหน้า ----------
type Line = [number, number][]; // [มุม (เรเดียน), ความสูง 0..1]
function suitTex(lines: Line[], detailSide?: 'thigh') {
  return canvasTex(1024, 512, (c, w, h) => {
    c.fillStyle = SUIT; c.fillRect(0, 0, w, h);
    if (detailSide) { // ผิวลายละเอียดต้นขาด้านข้าง
      c.strokeStyle = 'rgba(70,45,5,0.45)'; c.lineWidth = 1.5;
      for (const u of [0.25, 0.75]) { c.save(); c.beginPath(); c.rect(u * w - 75, 30, 150, h - 110); c.clip(); for (let k = -600; k < 600; k += 11) { c.beginPath(); c.moveTo(u * w - 150, k); c.lineTo(u * w + 150, k + 220); c.moveTo(u * w + 150, k); c.lineTo(u * w - 150, k + 220); c.stroke(); } c.restore(); }
    }
    const pt = ([a, t]: [number, number]) => [(a / (Math.PI * 2) + 0.5) * w, (1 - t) * h] as const;
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const l of lines) {
      const path = () => { c.beginPath(); l.forEach((p, i) => { const [x, y] = pt(p); if (!i) c.moveTo(x, y); else if (i < l.length - 1) { const [nx, ny] = pt(l[i + 1]); c.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2); } else c.lineTo(x, y); }); };
      // เส้นคู่ขนาน: ทาเส้นหนากรมท่าแล้วเจาะกลางด้วยสีชุด
      path(); c.strokeStyle = NAVY; c.lineWidth = 17; c.stroke(); path(); c.strokeStyle = SUIT; c.lineWidth = 6; c.stroke();
    }
  });
}
const both = (l: Line): Line[] => [l, l.map(([a, t]) => [-a, t] as [number, number])];
const std = (color: string | number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.08, side: THREE.DoubleSide, ...o });

/** เพิ่มแสงขอบ (rim) — ใช้กับ The Void เพื่อให้อ่านรูปร่างได้บนฉากมืด */
export function rimLight(m: THREE.MeshStandardMaterial, color = 0x8a3cff, power = 2.4, k = 0.9) {
  m.onBeforeCompile = (s) => {
    s.uniforms.rimC = { value: new THREE.Color(color).multiplyScalar(k) };
    s.fragmentShader = 'uniform vec3 rimC;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += rimC * pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), ${power.toFixed(2)});`);
  };
  m.customProgramCacheKey = () => 'rim' + power;
  return m;
}

export interface HeroRig extends Rig { eyes: THREE.MeshBasicMaterial; hands: THREE.Object3D[]; cape: THREE.Mesh; lod: (far: boolean) => void }

export function buildHero(isVoid: boolean): HeroRig {
  setDetail(0.68);
  const root = new THREE.Group(); const body = G3(root, 0, 0.9, 0);
  const kind = isVoid ? 'void' : 'boss_sentry';
  const rig = { root, body, j: {}, pose: new Float32Array(NP), weapon: null, mountR: null, mountL: null, sheath: null, tip: null, base: null, chains: [], flashMats: [], mats: {}, eyeMats: [], kind, scale: 1, glowCol: isVoid ? 0x8a3cff : 0xffc83a, weaponGlow: [], dual: false, vis: body, swordInHand: false } as unknown as HeroRig;
  const flash = <T extends THREE.Material>(m: T) => { rig.flashMats.push(m); return m; };
  const dark = () => flash(rimLight(std(VOIDC, { roughness: 0.95, metalness: 0 }), 0x8a3cff, 3.2, 0.5));
  const suit = (lines: Line[], d?: 'thigh') => (isVoid ? dark() : flash(std(0xffffff, { map: suitTex(lines, d), roughness: 0.55, metalness: 0.12 })));
  const navy = isVoid ? dark() : flash(std(NAVY, { roughness: 0.5, metalness: 0.25 }));
  const boot = isVoid ? navy : flash(std('#141c33', { roughness: 0.45, metalness: 0.3 }));
  const gold = isVoid ? navy : flash(std('#d9b04a', { roughness: 0.3, metalness: 0.75 }));
  const skin = isVoid ? dark() : flash(std('#d9a987', { roughness: 0.7, metalness: 0 }));
  const hair = isVoid ? flash(rimLight(std('#08080a', { roughness: 0.8 }), 0x6a2ad0, 2.0, 0.7)) : flash(std(HAIR, { roughness: 0.42, metalness: 0.25 }));
  rig.mats = { armor: navy, trim: gold, cloth: navy, skin };

  const mk = (n: string, p: THREE.Object3D, x = 0, y = 0, z = 0) => { const g = G3(p, x, y, z); g.rotation.order = /arm|sh|fore|hand|thigh|shin|foot/.test(n) ? 'XYZ' : 'YXZ'; rig.j[n] = g; return g; };
  // ทุกชิ้นมีรุ่นรายละเอียดต่ำสำหรับระยะไกล
  const lods: { m: THREE.Mesh; hi: THREE.BufferGeometry; lo: THREE.BufferGeometry }[] = [];
  const part = (p: THREE.Object3D, s: Sec[], m: THREE.Material, nu: number, nv: number, mod?: Mod) => { const me = add(p, loft(s, nu, nv, mod), m); lods.push({ m: me, hi: me.geometry, lo: loft(s, 9, 4, mod) }); return me; };
  const small: THREE.Object3D[] = []; // ซ่อนเมื่อไกล

  // ---------- สะโพก / เข็มขัด ----------
  const pelvis = mk('pelvis', body, 0, 0.06, 0);
  part(pelvis, PELVIS, suit([...both([[0.95, 1], [0.6, 0.5], [0.95, 0]]), ...both([[2.4, 1], [2.1, 0]])]), 28, 10);
  if (!isVoid) {
    add(pelvis, loft([{ y: 0.045, rx: 0.156, rz: 0.108 }, { y: 0.11, rx: 0.14, rz: 0.099 }], 32, 2, undefined, false), navy);
    for (const [y, rx, rz] of [[0.046, 0.157, 0.109], [0.11, 0.141, 0.1]]) { const t = add(pelvis, new THREE.TorusGeometry(1, 0.045, 4, 26), navy, 0, y, 0); t.rotation.x = Math.PI / 2; t.scale.set(rx, rz, 0.13); }
    const buckle = G3(pelvis, 0, 0.076, 0.113);
    const disc = add(buckle, new THREE.CylinderGeometry(0.052, 0.052, 0.018, 28), navy); disc.rotation.x = Math.PI / 2;
    add(buckle, new THREE.TorusGeometry(0.052, 0.008, 5, 22), gold, 0, 0, 0.009);
    add(buckle, new THREE.BoxGeometry(0.098, 0.014, 0.008), gold, 0, 0, 0.012);
  }
  // ---------- หน้าท้อง / อก ----------
  const spine = mk('spine', pelvis, 0, 0.08, 0);
  part(spine, ABDOMEN, suit([
    ...both([[0.62, 1], [0.34, 0.62], [0.16, 0.3], [0.2, 0]]), ...both([[1.25, 1], [0.95, 0.55], [1.05, 0]]), ...both([[2.0, 1], [2.3, 0.5], [2.35, 0]]),
  ]), 36, 16, absMod);
  const chest = mk('chest', spine, 0, 0.18, 0);
  part(chest, CHEST, suit([
    ...both([[0.1, 0.36], [0.45, 0.33], [0.95, 0.46], [1.3, 0.72], [1.5, 0.9]]), // โค้งใต้กล้ามอก
    ...both([[1.3, 0], [1.12, 0.25], [1.45, 0.55], [1.9, 0.75]]),            // สีข้าง
    ...both([[0.62, 0], [0.5, 0.14], [0.2, 0.25]]),
  ]), 44, 22, chestMod);
  // แผ่นบ่ารูปตัว V แหลมลงกลางอก + คอตั้ง
  if (!isVoid) {
    const vw = (t: number) => Math.max(0.02, Math.pow(t, 1.35) * 1.45);
    add(chest, patch(CHEST, 0.14, 0.338, (t) => -vw(t), (t) => vw(t), 0.006, 24, 14, chestMod), navy);
    add(chest, patch(CHEST, 0.27, 0.338, () => 1.4, () => Math.PI * 2 - 1.4, 0.005, 24, 6, chestMod), navy);
    for (const s of [-1, 1]) add(chest, strand([0, 0.25, 0.5, 0.75, 1].map((t) => surf(CHEST, s * vw(t), 0.14 + t * 0.198, 0.008, chestMod)), 0.0035, 0.0035, 16, 5), gold);
  }
  add(chest, loft([{ y: 0.31, rx: 0.098, rz: 0.084, z: -0.006 }, { y: 0.395, rx: 0.062, rz: 0.064, z: -0.008 }], 24, 3, undefined, false), navy);
  const neck = mk('neck', chest, 0, 0.34, 0);
  part(neck, [{ y: -0.01, rx: 0.056, rz: 0.058 }, { y: 0.1, rx: 0.05, rz: 0.052, z: 0.004 }], skin, 16, 4);

  // ---------- หัว ----------
  const head = mk('head', neck, 0, 0.07, 0);
  const jaw: Mod = (a, y) => 1 + 0.13 * bump(Math.abs(a) - 0.95, 0.3) * bump(y - 0.015, 0.03) + 0.05 * bump(a, 0.2) * bump(y - 0.005, 0.02) - 0.07 * bump(Math.abs(a) - 0.4, 0.2) * bump(y - 0.115, 0.016);
  setDetail(0.85); part(head, HEAD, skin, 36, 26, jaw); setDetail(0.68);
  const face = (a: number, y: number, off = 0) => surf(HEAD, a, y, off, jaw);
  const nose = strand([face(0, 0.125, -0.002), face(0, 0.1, 0.005), face(0, 0.078, 0.011), face(0, 0.071, 0.001)], 0.0055, 0.0095, 8, 8);
  add(head, nose, skin);
  for (const s of [-1, 1]) {
    add(head, strand([face(s * 0.1, 0.131, 0.004), face(s * 0.36, 0.136, 0.006), face(s * 0.66, 0.132, 0.003)], 0.0046, 0.003, 6, 6), isVoid ? skin : hair); // คิ้วตรง
    const ear = add(head, new THREE.SphereGeometry(0.02, 10, 8), skin, s * 0.085, 0.095, -0.008); ear.scale.set(0.45, 1.35, 0.9); small.push(ear);
  }
  if (!isVoid) {
    const white = std('#e8e4dc', { roughness: 0.3 }), iris = std('#3b5d80', { roughness: 0.2 }), lip = std('#a8685c');
    for (const s of [-1, 1]) {
      const p = face(s * 0.36, 0.114, -0.0045); const e = add(head, new THREE.SphereGeometry(0.01, 12, 8), white, p.x, p.y, p.z); e.scale.set(1.3, 0.6, 0.6);
      const q = face(s * 0.36, 0.114, 0.0012); const i = add(head, new THREE.SphereGeometry(0.0045, 10, 8), iris, q.x, q.y, q.z); small.push(i);
      add(head, strand([face(s * 0.2, 0.118, 0.002), face(s * 0.36, 0.123, 0.004), face(s * 0.53, 0.117, 0.002)], 0.0022, 0.0018, 6, 4), skin);
    }
    add(head, strand([face(-0.3, 0.042, 0.001), face(0, 0.043, 0.002), face(0.3, 0.042, 0.001)], 0.0033, 0.0033, 8, 5), lip);
  }
  // ตาเรืองแสง (เซนทรี: ปิดไว้จนใช้พลัง / Void: ขาว เล็ก คม)
  rig.eyes = new THREE.MeshBasicMaterial({ color: new THREE.Color(isVoid ? 0xffffff : 0xffd24a).multiplyScalar(isVoid ? 3.2 : 3), transparent: true, opacity: isVoid ? 1 : 0 });
  rig.eyeMats.push(rig.eyes);
  for (const s of [-1, 1]) {
    const p = face(s * 0.36, 0.114, 0.0045); const e = add(head, new THREE.OctahedronGeometry(0.01, 1), rig.eyes, p.x, p.y, p.z); e.scale.set(isVoid ? 1.7 : 1.3, isVoid ? 0.42 : 0.5, 0.3); e.rotation.z = isVoid ? s * 0.28 : 0; e.castShadow = false;
  }
  buildHair(head, hair, isVoid, lods);

  // ---------- แขน ----------
  rig.hands = [];
  for (const [side, s] of [['L', 1], ['R', -1]] as const) {
    const sh = mk('sh' + side, chest, s * 0.228, 0.248, -0.004);
    const arm = mk('arm' + side, sh);
    const tilt = G3(arm); tilt.rotation.z = s * 0.11; // แขนกางจากตัวเล็กน้อย
    part(tilt, UPPER, suit([[[s * 1.1, 1], [s * 1.5, 0.55], [s * 1.2, 0]], [[s * -2.4, 1], [s * -1.9, 0.4], [s * -2.2, 0]]]), 22, 14, (a, y) => 1 + 0.08 * bump(a, 0.8) * bump(y + 0.14, 0.05) + 0.07 * bump(Math.abs(a) - Math.PI, 0.8) * bump(y + 0.11, 0.06));
    const fore = mk('fore' + side, tilt, 0, -0.3, 0);
    part(fore, FORE, suit([]), 20, 10);
    if (!isVoid) { // ปลอกแขนจากข้อมือถึงกลางท่อนแขน ขอบทอง
      const cuff: Sec[] = FORE.map((c) => ({ ...c, rx: c.rx + 0.006, rz: c.rz + 0.006 }));
      add(fore, loft([-0.255, -0.2, -0.155, -0.12].map((y) => secAt(cuff, y)), 24, 8, undefined, false), navy);
      for (const y of [-0.12, -0.253]) { const c = secAt(cuff, y); const t = add(fore, new THREE.TorusGeometry(1, 0.1, 4, 18), gold, 0, y, 0); t.rotation.x = Math.PI / 2; t.scale.set(c.rx, c.rz, 0.045); }
    }
    const hand = mk('hand' + side, fore, 0, -0.265, 0);
    part(hand, [{ y: -0.095, rx: 0.017, rz: 0.036 }, { y: -0.055, rx: 0.022, rz: 0.043 }, { y: 0.008, rx: 0.022, rz: 0.03 }], skin, 14, 6);
    for (let f = 0; f < 4; f++) { const z = 0.027 - f * 0.018; small.push(add(hand, strand([v3(0, -0.085, z), v3(-s * 0.006, -0.135, z), v3(-s * 0.022, -0.158 + (f === 3 ? 0.012 : 0), z)], 0.0095, 0.007, 6, 6), skin)); }
    small.push(add(hand, strand([v3(-s * 0.008, -0.02, 0.03), v3(-s * 0.016, -0.065, 0.052), v3(-s * 0.02, -0.098, 0.052)], 0.012, 0.008, 6, 6), skin));
    rig.hands.push(hand);
    if (side === 'R') rig.mountR = G3(hand, 0, -0.07, 0); else rig.mountL = G3(hand, 0, -0.07, 0);
    // ---------- ขา ----------
    const thigh = mk('thigh' + side, pelvis, s * 0.094, -0.045, 0);
    part(thigh, THIGH, suit([[[s * 0.6, 1], [s * 0.2, 0.55], [s * 0.45, 0]], [[s * 2.2, 1], [s * 2.5, 0.45], [s * 1.9, 0]]], 'thigh'), 28, 18, thighMod);
    const shin = mk('shin' + side, thigh, 0, -0.44, 0);
    part(shin, SHIN, suit([[[s * 0.45, 1], [s * 0.2, 0.6], [s * 0.3, 0]]]), 22, 12);
    // บูตสูงใต้เข่า ขอบบนแหลม มีเส้นทอง
    if (!isVoid) {
      const bs: Sec[] = SHIN.map((c) => ({ ...c, rx: c.rx + 0.012, rz: c.rz + 0.012 }));
      const top = (a: number) => -0.12 + 0.075 * bump(a, 0.55);
      const gb = loft([-0.43, -0.37, -0.3, -0.24, -0.18, -0.12].map((y) => secAt(bs, y)), 28, 16, undefined, false);
      const pa = gb.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pa.count; i++) { const y = pa.getY(i); if (y > -0.2) { const a = Math.atan2(pa.getX(i), pa.getZ(i)); const t = (y + 0.2) / 0.08; const ny = y + (top(a) + 0.12) * t; const c = secAt(bs, ny), o = secAt(bs, y); pa.setXYZ(i, pa.getX(i) * (c.rx / o.rx), ny, c.z + (pa.getZ(i) - o.z) * (c.rz / o.rz)); } }
      gb.computeVertexNormals(); add(shin, gb, boot);
      const rim: THREE.Vector3[] = []; for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI * 2 - Math.PI; rim.push(surf(bs, a, top(a), 0.003)); }
      add(shin, strand(rim, 0.0055, 0.0055, 40, 5), gold);
    }
    const foot = mk('foot' + side, shin, 0, -0.42, 0);
    const shoe = G3(foot); // รองเท้า: loft แนวนอน (หมุน 90°)
    const up = add(shoe, loft([{ y: -0.065, rx: 0.045, rz: 0.04 }, { y: 0.02, rx: 0.056, rz: 0.048 }, { y: 0.11, rx: 0.05, rz: 0.032, z: 0.012 }, { y: 0.17, rx: 0.028, rz: 0.018, z: 0.022 }], 18, 10), boot, 0, -0.022, 0); up.rotation.x = Math.PI / 2;
    const sole = add(shoe, loft([{ y: -0.072, rx: 0.048, rz: 0.018 }, { y: 0.03, rx: 0.062, rz: 0.018 }, { y: 0.18, rx: 0.032, rz: 0.015 }], 16, 8), isVoid ? boot : std('#0c101c', { roughness: 0.8 }), 0, -0.068, 0); sole.rotation.x = Math.PI / 2;
  }

  // ---------- ผ้าคลุม ----------
  const capeM = isVoid ? flash(rimLight(std('#0a0a0d', { roughness: 0.95 }), 0x7a2ce0, 3.0, 0.8)) : flash(std(0xffffff, { map: capeTex(), roughness: 0.75, metalness: 0.06 }));
  const NU = 22, NV = 18, len = isVoid ? 1.18 : 1.34; // Void ยาวถึงน่อง / เซนทรีเกือบถึงข้อเท้า
  const cg = new THREE.PlaneGeometry(1, 1, NU, NV); rig.cape = add(chest, cg, capeM);
  rig.cape.frustumCulled = false;
  const cp = cg.attributes.position as THREE.BufferAttribute;
  let sway = 0, lift = 0;
  const shape = (t: number) => {
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
      const u = i / NU - 0.5, v = j / NV; // v=0 บ่า
      const w = THREE.MathUtils.lerp(0.46, isVoid ? 0.78 : 0.86, Math.pow(v, 0.85));
      const fold = Math.sin(u * (isVoid ? 34 : 24) + v * 1.5) * (isVoid ? 0.052 : 0.028) * Math.min(1, v * 2.2);
      const wrap = Math.pow(Math.abs(u) * 2, 4) * 0.13 * (1 - v); // โอบขึ้นบ่า
      const ripple = Math.sin(t * 2.3 + v * 5 + u * 7) * 0.02 * v + Math.sin(t * 4.1 + v * 9) * 0.05 * v * sway;
      const hem = isVoid && j === NV ? Math.sin(i * 2.4) * 0.05 : 0;
      cp.setXYZ(j * (NU + 1) + i, u * w, 0.318 - v * len * (1 - lift * 0.35 * v) + hem + wrap * 0.1, -0.128 - 0.085 * Math.min(1, v * 2.5) - v * 0.05 + wrap + fold + ripple - v * v * (sway * 0.45 + lift * 0.9));
    }
    cp.needsUpdate = true; cg.computeVertexNormals();
  };
  shape(0);
  for (const s of [-1, 1]) add(chest, strand([v3(s * 0.12, 0.29, 0.088), v3(s * 0.175, 0.318, 0.035), v3(s * 0.19, 0.318, -0.07), v3(s * 0.19, 0.305, -0.128)], 0.011, 0.016, 12, 7, 0.45), capeM); // ผ้าคลุมเกาะบ่า
  rig.extra = (dt, vx, vz, _turn, t) => {
    const sp = Math.min(1, Math.hypot(vx, vz) / 8);
    sway += (sp - sway) * Math.min(1, dt * 4);
    lift += ((rig.root.position.y > 0.3 ? 0.35 : 0) + sp * 0.3 - lift) * Math.min(1, dt * 3);
    shape(t);
  };
  let far = false;
  rig.lod = (f) => { if (f === far) return; far = f; for (const l of lods) l.m.geometry = f ? l.lo : l.hi; for (const o of small) o.visible = !f; };
  for (const n of JN) if (!rig.j[n]) rig.j[n] = G3(body);
  setDetail(1);
  return rig;
}

/** ผ้าคลุมกรมท่า + แผ่นบ่าด้านหลังรูปตัว V พร้อมเส้นตะเข็บ */
function capeTex() {
  return canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = NAVY; c.fillRect(0, 0, w, h);
    const v = (dy: number) => { c.beginPath(); c.moveTo(0, 10 + dy); c.quadraticCurveTo(w * 0.34, 34 + dy, w / 2, 112 + dy); c.quadraticCurveTo(w * 0.66, 34 + dy, w, 10 + dy); };
    v(0); c.lineTo(w, 0); c.lineTo(0, 0); c.closePath(); c.fillStyle = '#222e4b'; c.fill();
    c.strokeStyle = '#45598a'; c.lineWidth = 3; v(0); c.stroke(); c.lineWidth = 1.5; v(-9); c.stroke();
  });
}

function buildHair(head: THREE.Object3D, m: THREE.Material, isVoid: boolean, lods: { m: THREE.Mesh; hi: THREE.BufferGeometry; lo: THREE.BufferGeometry }[]) {
  let seed = 7; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
  const add1 = (pts: THREE.Vector3[], r0: number, flat = 0.55) => { const me = add(head, strand(pts, r0, 0.0015, 9, 6, flat), m); lods.push({ m: me, hi: me.geometry, lo: strand(pts, r0 * 1.3, 0.002, 3, 3, flat) }); };
  // ฐานผมคลุมหนังศีรษะ (เว้นใบหน้า)
  const cap: Sec[] = HEAD.map((c) => ({ ...c, rx: c.rx + 0.007, rz: c.rz + 0.007 }));
  const edge = (a: number) => { const x = Math.abs(a); return x < 0.9 ? 0.178 - x * 0.012 : x < 1.7 ? 0.125 : 0.02; };
  const g = loft([{ y: 0, rx: 1, rz: 1 }, { y: 1, rx: 1, rz: 1 }], 36, 10, undefined, false); const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), t = p.getY(i); const u = g.attributes.uv.getX(i); const aa = (u - 0.5) * Math.PI * 2; void a; const y = THREE.MathUtils.lerp(edge(aa), 0.221, t); const q = surf(cap, aa, Math.min(y, 0.212), t > 0.95 ? -0.035 : 0); p.setXYZ(i, q.x, y, q.z); }
  g.computeVertexNormals(); add(head, g, m);
  const sc = (a: number, y: number, off: number) => surf(cap, a, Math.min(0.212, y), off);
  if (!isVoid) {
    // ปัดไปหลังเป็นลอนอ่อน ปลายงอนที่ท้ายทอย (ปอยแบนซ้อนกันหนาแน่น)
    for (let i = -11; i <= 11; i++) {
      const a = i * 0.092, wav = Math.sin(i * 1.7) * 0.11, lift = 0.022 - Math.abs(i) * 0.001 + r() * 0.006 + (i > 2 && i < 8 ? 0.008 : 0);
      add1([sc(a, 0.176 + Math.abs(r()) * 0.006, -0.004), sc(a * 1.2 - 0.2 + wav, 0.212, lift).add(v3(0, 0.012, 0)), sc(a > 0 ? 1.9 - a * 0.6 + wav : -1.9 - a * 0.6 + wav, 0.212, lift * 0.7), sc(Math.PI - a * 1.1 - wav, 0.12, 0.012), sc(Math.PI - a * 0.95 + wav, 0.04, 0.009), sc(Math.PI - a, 0.006, 0.03).add(v3(0, 0.008 + r() * 0.012, 0))], 0.014, 0.32);
    }
    for (const s of [-1, 1]) for (let k = 0; k < 8; k++) {
      const y = 0.178 - k * 0.011;
      add1([sc(s * (0.8 + k * 0.09), y, -0.003), sc(s * 1.45, y + 0.01 + r() * 0.01, 0.012), sc(s * 2.2, 0.11 - k * 0.007, 0.009 + r() * 0.01), sc(s * 2.75, 0.038, 0.01), sc(s * 2.85, 0.012, 0.034).add(v3(0, k * 0.003, 0))], 0.012, 0.34);
    }
  } else {
    // ช่อหยักยุ่ง ฟูรอบหัว ยาวถึงต้นคอ
    for (let k = 0; k < 60; k++) {
      const a = (k * 2.39996) % (Math.PI * 2) - Math.PI; const front = Math.abs(a) < 1.0; const y0 = front ? 0.19 + r() * 0.03 : 0.14 + (k % 5) * 0.018;
      const p0 = sc(a, y0, -0.004); const out = 0.034 + (r() + 0.5) * 0.034;
      const drop = front ? 0.0 : 0.09 + r() * 0.06;
      add1([p0, sc(a + r() * 0.5, y0 + 0.012, out).add(v3(0, front ? 0.03 : 0.012, 0)), sc(a + r() * 0.8, y0 - drop * 0.6, out * (0.6 + r())), sc(a + r() * 0.9, Math.max(0.0, y0 - drop - 0.02), out + r() * 0.03).add(v3(r() * 0.03, r() * 0.03, 0))], 0.015, 0.7);
    }
  }
}
