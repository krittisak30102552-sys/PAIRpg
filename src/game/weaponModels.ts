// โมเดลอุปกรณ์ — กรอบพิกัดเดียวกับดาบเดิม: ด้ามอยู่จุดกำเนิด ตัวอุปกรณ์ชี้ +Y
import * as THREE from 'three';
import { M, G3, toon, metal, glow, box, cyl, cone, sph, tor, octa, Rig } from './rig';
import type { WeaponType } from './weapons';

interface Mats { steel: THREE.Material; dark: THREE.Material; gold: THREE.Material; wood: THREE.Material; gl: THREE.MeshBasicMaterial }
interface Built { r?: (g: THREE.Group, m: Mats) => void; l?: (g: THREE.Group, m: Mats) => void; tip: number; base: number; sheath: [number, number] /* scale, offsetY */; rot?: number /* ปรับมุมขณะถือ */ }

const BUILD = {
  gun: { rot: 0.45, tip: 0.6, base: 0.1, sheath: [1, 0.1], r: (g: THREE.Group, m: Mats) => {
    M(box(0.06, 0.16, 0.08), m.wood, g, 0, -0.02, -0.05, { r: [0.5, 0, 0] });
    M(box(0.08, 0.3, 0.1), m.dark, g, 0, 0.14, 0);
    M(cyl(0.028, 0.032, 0.34, 8), m.steel, g, 0, 0.44, 0.015);
    M(tor(0.036, 0.009, 4, 10), m.gold, g, 0, 0.6, 0.015, { r: [Math.PI / 2, 0, 0] });
    M(box(0.084, 0.04, 0.03), m.gl, g, 0, 0.18, 0.045, { cast: false });
  } },
  staff: { tip: 1.0, base: 0.2, sheath: [0.85, -0.25], r: (g: THREE.Group, m: Mats) => {
    M(cyl(0.022, 0.028, 1.45, 8), m.wood, g, 0, 0.2, 0);
    M(tor(0.13, 0.018, 6, 18), m.gold, g, 0, 1.02, 0);
    M(octa(0.09), m.gl, g, 0, 1.02, 0, { cast: false });
    M(sph(0.045, 8, 6), m.gold, g, 0, -0.53, 0);
  } },
} as unknown as Record<Exclude<WeaponType, 'sword'>, Built>;

BUILD.bow = { rot: 0.45, tip: 0.3, base: 0, sheath: [0.9, 0.2], l: (g: THREE.Group, m: Mats) => {
  M(tor(0.55, 0.025, 6, 20, Math.PI), m.wood, g, 0, -0.55, 0, { r: [0, Math.PI / 2, 0] });
  M(cyl(0.006, 0.006, 1.1, 4), m.gl, g, 0, -0.55, 0, { r: [Math.PI / 2, 0, 0], cast: false });
  M(box(0.05, 0.06, 0.16), m.gold, g, 0, 0, 0);
  for (const z of [-0.55, 0.55]) M(octa(0.045), m.gl, g, 0, -0.55, z, { cast: false });
} };
BUILD.hammer = { tip: 1.15, base: 0.7, sheath: [0.75, -0.2], r: (g: THREE.Group, m: Mats) => {
  M(cyl(0.028, 0.03, 1.2, 8), m.wood, g, 0, 0.32, 0);
  M(box(0.52, 0.28, 0.28), m.dark, g, 0, 0.98, 0);
  for (const x of [-0.27, 0.27]) M(box(0.06, 0.32, 0.32), m.gold, g, x, 0.98, 0);
  M(box(0.1, 0.1, 0.3), m.gl, g, 0, 0.98, 0, { cast: false });
} };
const knife = (g: THREE.Group, m: Mats) => {
  M(cyl(0.022, 0.022, 0.18, 8), m.dark, g, 0, -0.02, 0);
  M(box(0.14, 0.025, 0.05), m.gold, g, 0, 0.08, 0);
  M(box(0.05, 0.38, 0.014), m.steel, g, 0, 0.28, 0);
  M(cone(0.028, 0.1, 4), m.steel, g, 0, 0.52, 0);
  M(box(0.01, 0.32, 0.022), m.gl, g, 0, 0.27, 0, { cast: false });
};
BUILD.dagger = { tip: 0.55, base: 0.1, sheath: [1, 0], r: knife, l: knife };
BUILD.spear = { rot: 0.45, tip: 1.75, base: 1.1, sheath: [0.8, -0.35], r: (g: THREE.Group, m: Mats) => {
  M(cyl(0.022, 0.024, 2.0, 8), m.wood, g, 0, 0.45, 0);
  M(cone(0.07, 0.36, 4), m.steel, g, 0, 1.63, 0);
  M(tor(0.04, 0.014, 4, 10), m.gold, g, 0, 1.43, 0, { r: [Math.PI / 2, 0, 0] });
  M(box(0.012, 0.22, 0.035), m.gl, g, 0, 1.58, 0, { cast: false });
} };

BUILD.axe = { tip: 0.95, base: 0.4, sheath: [0.8, -0.1], r: (g: THREE.Group, m: Mats) => {
  g = G3(g, 0, 0, 0); g.rotation.y = Math.PI / 2; // ใบมีดอยู่ในระนาบฟัน
  M(cyl(0.026, 0.028, 1.05, 8), m.wood, g, 0, 0.3, 0);
  for (const s of [-1, 1]) { M(cyl(0.22, 0.22, 0.03, 3), m.steel, g, s * 0.14, 0.72, 0, { r: [Math.PI / 2, s * -Math.PI / 6, 0] }); M(box(0.012, 0.3, 0.036), m.gl, g, s * 0.25, 0.72, 0, { cast: false }); }
  M(cone(0.04, 0.16, 4), m.gold, g, 0, 0.9, 0);
} };
BUILD.scythe = { tip: 1.45, base: 0.9, sheath: [0.75, -0.3], r: (g: THREE.Group, m: Mats) => {
  g = G3(g, 0, 0, 0); g.rotation.y = Math.PI / 2; // ใบมีดอยู่ในระนาบฟัน
  M(cyl(0.022, 0.026, 1.7, 8), m.dark, g, 0, 0.45, 0);
  M(tor(0.5, 0.035, 4, 18, Math.PI * 0.6), m.steel, g, 0.45, 0.85, 0, { r: [0, 0, Math.PI * 0.4] });
  M(tor(0.47, 0.01, 4, 18, Math.PI * 0.55), m.gl, g, 0.45, 0.85, 0, { r: [0, 0, Math.PI * 0.42], cast: false });
  M(sph(0.06, 8, 6), m.gold, g, 0, 1.3, 0);
} };
const fist = (g: THREE.Group, m: Mats) => {
  M(box(0.13, 0.12, 0.13), m.dark, g, 0, 0.02, 0);
  M(box(0.14, 0.035, 0.14), m.gold, g, 0, -0.04, 0);
  for (const x of [-0.04, 0, 0.04]) M(cone(0.018, 0.08, 4), m.steel, g, x, 0.11, 0);
  M(box(0.145, 0.02, 0.05), m.gl, g, 0, 0.05, 0, { cast: false });
};
BUILD.knuckle = { tip: 0.15, base: 0, sheath: [0.8, 0], r: fist, l: fist };
BUILD.tome = { tip: 0.2, base: 0, sheath: [0.8, 0], l: (g: THREE.Group, m: Mats) => {
  M(box(0.3, 0.09, 0.38), m.wood, g, 0, 0.08, 0);
  M(box(0.27, 0.1, 0.35), m.steel, g, 0.02, 0.08, 0);
  M(box(0.31, 0.02, 0.39), m.gold, g, 0, 0.025, 0);
  M(octa(0.05), m.gl, g, 0, 0.2, 0, { cast: false });
} };
BUILD.shield = { tip: 0.4, base: 0, sheath: [0.85, 0], l: (g: THREE.Group, m: Mats) => {
  M(cyl(0.34, 0.34, 0.05, 6), m.steel, g, 0, 0.06, 0.08, { r: [Math.PI / 2, 0, 0] });
  M(tor(0.33, 0.028, 5, 6), m.gold, g, 0, 0.06, 0.1, { r: [0, 0, Math.PI / 2] });
  M(box(0.07, 0.44, 0.03), m.gold, g, 0, 0.06, 0.115); M(box(0.34, 0.07, 0.03), m.gold, g, 0, 0.1, 0.115);
  M(octa(0.07), m.gl, g, 0, 0.1, 0.14, { cast: false });
} };

interface Slot { r: THREE.Group; l: THREE.Group }
const cache = new WeakMap<Rig, { sword: THREE.Object3D[]; tipY: number; baseY: number; slots: Map<string, Slot> }>();

/** เปลี่ยนโมเดลบนตัวละคร เรียกซ้ำได้ทุกเฟรม (สร้างครั้งเดียวต่อประเภท) */
export function syncWeaponModel(rig: Rig, type: WeaponType, equipped: boolean) {
  if (!rig.weapon) return;
  let c = cache.get(rig);
  if (!c) { c = { sword: rig.weapon.children.filter((o) => o !== rig.tip && o !== rig.base), tipY: rig.tip.position.y, baseY: rig.base.position.y, slots: new Map() }; cache.set(rig, c); }
  const isSword = type === 'sword';
  rig.weapon.visible = equipped;
  for (const o of c.sword) o.visible = isSword;
  if (!isSword && !c.slots.has(type)) {
    const def = BUILD[type];
    const gl = glow(0x59d6ff, 2.4); rig.weaponGlow.push(gl);
    const m: Mats = { steel: metal(0xdde6f0, 0.22, 0.95), dark: metal(0x252835, 0.4, 0.8), gold: metal(0xe3b449, 0.3, 1), wood: toon(0x5a3820), gl };
    const r = G3(rig.weapon, 0, 0, 0), l = G3(rig.mountL, 0, 0, 0);
    (def.r ?? def.l)!(r, m); def.l?.(l, m); l.rotation.set(Math.PI - 0.45 + (def.rot ?? 0), 0, 0);
    c.slots.set(type, { r, l });
  }
  for (const [k, s] of c.slots) {
    const on = k === type, def = BUILD[k as Exclude<WeaponType, 'sword'>];
    const armed = rig.swordInHand;
    s.r.visible = on && (!!def.r || !armed); s.l.visible = on && equipped && armed && !!def.l;
    s.r.scale.setScalar(armed ? 1 : def.sheath[0]); s.r.position.y = armed ? 0 : def.sheath[1]; s.r.rotation.x = armed ? def.rot ?? 0 : 0;
  }
  rig.tip.position.y = isSword ? c.tipY : BUILD[type].tip;
  rig.base.position.y = isSword ? c.baseY : BUILD[type].base;
}
