// ร่างแสดงผล: ยืมโมเดลเซนทรี/Void เดิมของเกมมาสวมทับผู้เล่นชั่วคราว (ภาพล้วน)
import * as THREE from 'three';
import { G, V3 } from '../../core';
import { applyPose, flashRig } from '../../rig';
import { buildHero, HeroRig, HAIR } from '../heroModels';
import { smoke } from '../vfx';
import { sprite } from './fx';

const cache = new Map<string, HeroRig>();
/** สร้างครั้งเดียวแล้วใช้ซ้ำ (แยกชุดสำหรับคัตซีน ไม่ให้ชนกับร่างที่สวมอยู่) */
export function standIn(isVoid: boolean, slot: 'form' | 'cine'): HeroRig {
  const key = slot + isVoid; let r = cache.get(key);
  if (!r) { r = buildHero(isVoid); cache.set(key, r); }
  if (!isVoid) r.eyes.opacity = 0;
  return r;
}

// ---------- ผมปลิวตามแรงพลังงาน (ขยับเส้นผมเดิม ไม่เปลี่ยนทรง) ----------
type Strand = { g: THREE.BufferGeometry; base: Float32Array };
const hairCache = new WeakMap<HeroRig, Strand[]>();
export function swayHair(rig: HeroRig, t: number, power: number) {
  let list = hairCache.get(rig);
  if (!list) {
    const want = new THREE.Color(rig.kind === 'void' ? '#08080a' : HAIR).getHex();
    list = rig.j.head.children
      .filter((o): o is THREE.Mesh => (o as THREE.Mesh).isMesh && ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).color?.getHex() === want)
      .slice(1) // ชิ้นแรกคือฐานผมติดหนังศีรษะ ต้องอยู่กับที่
      .map((m) => ({ g: m.geometry, base: Float32Array.from(m.geometry.attributes.position.array) }));
    hairCache.set(rig, list);
  }
  list.forEach(({ g, base }, n) => {
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2];
      const w = Math.min(1, Math.max(0, (0.19 - y) * 5) + Math.max(0, -z * 6)) * power; // ปลายผมขยับมากกว่าโคน
      const a = Math.sin(t * 6.5 + n * 0.7 + y * 24), b = Math.sin(t * 9 + n * 1.3 + z * 30);
      p.setXYZ(i, x + (a * 0.018 + (x >= 0 ? 0.012 : -0.012)) * w, y + (0.025 + b * 0.014) * w, z - (0.022 + a * 0.012) * w);
    }
    p.needsUpdate = true;
  });
}

// ---------- สวมร่างระหว่างใช้สกิล ----------
let form: { rig: HeroRig; isVoid: boolean; left: number; lift: number; liftTo: number; hidden: THREE.Object3D; last: THREE.Vector3; t: number } | null = null;
export const formRig = () => form?.rig ?? null;
/** ความสูงลอยเพิ่มเชิงภาพ (ไม่กระทบ hopY/การชน) */
export const formLift = () => form?.lift ?? 0;
export function setFormLift(v: number) { if (form) form.liftTo = v; }

function puff(isVoid: boolean) {
  const p = G.pl.pos;
  if (isVoid) { smoke(new V3(p.x, p.y + 1, p.z), 24, 0.7, 0.9); return; }
  const s = sprite(0xffd45a, 1.5, 0.9); s.position.set(p.x, p.y + 1.1, p.z); G.scene.add(s);
  G.fx.spawn(s, 0.35, (k: number) => { s.scale.setScalar(1 + k * 4); s.material.opacity = 0.9 * (1 - k); });
}
export function wearForm(isVoid: boolean, seconds: number) {
  if (form && form.isVoid === isVoid) { form.left = Math.max(form.left, seconds); return; }
  endForm(false);
  const rig = standIn(isVoid, 'form');
  rig.root.scale.setScalar(isVoid ? 1.08 : 1); G.scene.add(rig.root);
  form = { rig, isVoid, left: seconds, lift: 0, liftTo: 0, hidden: G.pl.rig.root, last: G.pl.pos.clone(), t: 0 };
  puff(isVoid); updateForm(0);
}
export function endForm(fx = true) {
  if (!form) return;
  G.scene.remove(form.rig.root); form.hidden.visible = true; G.pl.rig.root.visible = true;
  if (fx) puff(form.isVoid);
  form = null;
}
/** เรียกหลัง updatePlayer: คัดลอกท่าจากร่างผู้เล่น */
export function updateForm(dt: number) {
  if (!form) return;
  const pl = G.pl;
  form.left -= dt; form.t += dt;
  if (form.left <= 0 || pl.dead || G.mode === 'menu') { endForm(!pl.dead); return; }
  const { rig } = form;
  form.hidden = pl.rig.root; pl.rig.root.visible = false;
  applyPose(rig, pl.anim.cur);
  form.lift += (form.liftTo - form.lift) * Math.min(1, dt * 7);
  rig.root.position.copy(pl.rig.root.position); rig.root.position.y += form.lift; rig.root.rotation.y = pl.yaw; rig.body.rotation.x += pl.rollA || 0;
  const k = dt > 0 ? 1 / dt : 0;
  rig.extra?.(dt, (pl.pos.x - form.last.x) * k, (pl.pos.z - form.last.z) * k, 0, form.t);
  form.last.copy(pl.pos);
  swayHair(rig, form.t, form.isVoid ? 0.5 : 0.7);
  flashRig(rig, pl.flash ? pl.flash * 0.7 : form.isVoid ? 0 : 0.05, pl.flash ? 0xff3030 : 0xffb030);
  if (form.isVoid && Math.random() < dt * 18) smoke(rig.root.position, 1, 0.5, 0.7);
}
