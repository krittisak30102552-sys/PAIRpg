// เอฟเฟกต์สกิล "ทิพ" (ลบเป้าหมาย + หลุมสีดำ) และฟองโล่อมตะ
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { G, V3, rnd } from '../core';
import { sfx } from '../audio';
import { task, glowMat, smoke, spray, shockwave } from './vfx';

// ---------- หลุมสีดำ: ค้างอยู่จนกว่าจะออกจากด่าน (ไม่อยู่ในรายการ vfx จึงไม่ถูก clearVfx) ----------
let craters: THREE.Object3D[] = [];
const MAX = 16;
let tex: THREE.Texture | null = null;
function craterTex() {
  if (tex) return tex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(128, 128, 0, 128, 128, 126);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.55, 'rgba(2,0,4,1)'); g.addColorStop(0.72, 'rgba(22,14,18,0.95)'); g.addColorStop(0.86, 'rgba(30,22,18,0.6)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  c.strokeStyle = 'rgba(0,0,0,0.85)'; c.lineCap = 'round';
  for (let i = 0; i < 17; i++) { // รอยแตกรอบหลุม
    let a = (i / 17) * Math.PI * 2 + rnd(-0.1, 0.1), r = 80; let x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r; c.beginPath(); c.moveTo(x, y);
    for (let k = 0; k < 4; k++) { a += rnd(-0.3, 0.3); r += rnd(6, 13); x = 128 + Math.cos(a) * r; y = 128 + Math.sin(a) * r; c.lineTo(x, y); }
    c.lineWidth = rnd(2, 5); c.stroke();
  }
  tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}
export function addCrater(p: THREE.Vector3, r: number) {
  const g = new THREE.Group(); g.position.set(p.x, G.world.groundAt(p.x, p.z, p.y + 1, 3, 0.2), p.z);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r * 1.35, 40), new THREE.MeshBasicMaterial({ map: craterTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  disc.rotation.x = -Math.PI / 2; disc.position.y = 0.05 + Math.random() * 0.01; g.add(disc);
  const rock = new THREE.MeshStandardMaterial({ color: 0x141014, roughness: 1, flatShading: true });
  const geo = new THREE.DodecahedronGeometry(1, 0); const stones: THREE.BufferGeometry[] = []; const m = new THREE.Object3D();
  for (let i = 0; i < 22; i++) { // ขอบหลุมเป็นเศษหิน
    const a = (i / 22) * Math.PI * 2 + rnd(-0.12, 0.12), d = r * rnd(0.82, 1.05), s = r * rnd(0.05, 0.13);
    m.position.set(Math.cos(a) * d, s * 0.3, Math.sin(a) * d); m.scale.set(s, s * rnd(0.5, 0.9), s); m.rotation.set(rnd(0, 3), rnd(0, 3), rnd(0, 3)); m.updateMatrix();
    stones.push(geo.clone().applyMatrix4(m.matrix));
  }
  // รวมหินทั้งวงเป็นเมชเดียว (หลุมสะสมได้ 16 หลุม: เดิม 23 draw call ต่อหลุม เหลือ 2)
  g.add(new THREE.Mesh(mergeGeometries(stones, false)!, rock)); geo.dispose(); stones.forEach((x) => x.dispose());
  G.scene.add(g); craters.push(g);
  if (craters.length > MAX) drop(craters.shift()!);
}
function drop(o: THREE.Object3D) {
  o.parent?.remove(o);
  const seen = new Set<any>();
  o.traverse((x: any) => { for (const k of [x.geometry, x.material]) if (k && !seen.has(k)) { seen.add(k); k.dispose(); } });
}
export function clearCraters() { craters.forEach(drop); craters = []; }
export const craterCount = () => craters.length;

/** เป้าหมายถูกลบ: ทรงกลมมืดยุบตัว + เสาความว่างเปล่า + หลุม */
export function tipErase(p: THREE.Vector3, height: number, r: number, owner: 'boss' | 'player') {
  const at = new V3(p.x, p.y + height * 0.55, p.z);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(1.12, 24, 18), glowMat(0x8a2be2, 0.6, 1.8));
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 30, 10, 1, true), glowMat(0xb070ff, 0.9, 2)); col.position.set(p.x, p.y + 15, p.z);
  ball.position.copy(at); halo.position.copy(at);
  task(owner, (_d, t) => {
    const k = t < 0.18 ? t / 0.18 : Math.max(0, 1 - (t - 0.18) / 0.3);
    const s = Math.max(0.01, Math.max(height * 0.65, r * 0.6) * k);
    ball.scale.setScalar(s); halo.scale.setScalar(s);
    col.scale.x = col.scale.z = Math.max(0.01, 1 - t / 0.55) * r;
    return t > 0.55;
  }, ball, halo, col);
  addCrater(p, r);
  shockwave(owner, p, r * 1.8, true, 0.45); smoke(at, 30, r * 0.6, 0.9); spray(at, [0.55, 0.15, 1], 34, 7, 0.2, 0.6);
  sfx('boom'); sfx('portal'); G.shake = Math.max(G.shake, 0.6);
}

/** ฟองโล่อมตะสีทอง */
export function makeBubble(radius: number) {
  const g = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(radius, 28, 20), glowMat(0xffb21e, 0.12, 1.3));
  const wire = new THREE.Mesh(new THREE.IcosahedronGeometry(radius * 1.02, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe08a).multiplyScalar(1.6), wireframe: true, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.08, 0.025, 6, 56), glowMat(0xfff0b0, 0.8, 1.6));
  g.add(shell, wire, ring);
  g.userData.tick = (t: number) => { wire.rotation.set(t * 0.3, t * 0.6, 0); ring.rotation.set(Math.PI / 2 + Math.sin(t * 1.4) * 0.5, t, 0); g.scale.setScalar(1 + Math.sin(t * 5) * 0.015); };
  return g;
}
export function freeBubble(g: THREE.Object3D) { g.parent?.remove(g); g.traverse((x: any) => { x.geometry?.dispose(); x.material?.dispose?.(); }); }
