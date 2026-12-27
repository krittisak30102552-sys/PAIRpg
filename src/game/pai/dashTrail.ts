// เงาตามตัว + เส้นความเร็วของท่า C (พุ่งจับ) แบบเบา: ใช้ InstancedMesh รวม 2 draw call
// (ของเดิมโคลนโมเดลทั้งตัวทุกเงา และสร้างเมชใหม่ 3 ชิ้นทุกเฟรม จึงกินเฟรมเรทมาก)
import * as THREE from 'three';
import { V3 } from '../core';
import type { Rig } from '../rig';
import { task } from './vfx';

/** ท่อนร่างกายของเงา: [ข้อต่อต้น, ข้อต่อปลาย, รัศมี] */
const BONES: [string, string, number][] = [
  ['pelvis', 'chest', 0.15], ['chest', 'neck', 0.19], ['neck', 'head', 0.1],
  ['armL', 'foreL', 0.075], ['foreL', 'handL', 0.06], ['armR', 'foreR', 0.075], ['foreR', 'handR', 0.06],
  ['thighL', 'shinL', 0.1], ['shinL', 'footL', 0.07], ['thighR', 'shinR', 0.1], ['shinR', 'footR', 0.07],
];
const SHADOWS = 6, SHADOW_GAP = 0.07, SHADOW_LIFE = 0.4;
const STREAKS = 96, STREAK_LIFE = 0.7;
/** [ความสูงเทียบตัว, ความหนา, สี] */
const LINES: [number, number, number][] = [[0.85, 0.035, 0xffe890], [0.55, 0.09, 0xffb020], [0.3, 0.025, 0xffe890]];

export const trailMaterial = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });

function instanced(geo: THREE.BufferGeometry, n: number) {
  const m = new THREE.InstancedMesh(geo, trailMaterial(), n);
  m.setColorAt(0, new THREE.Color()); // สร้าง instanceColor ก่อนคอมไพล์
  m.count = 0; m.frustumCulled = false;
  return m;
}

export function dashTrail(owner: 'boss' | 'player', color: number) {
  const body = instanced(new THREE.CylinderGeometry(1, 0.8, 1, 6, 1), SHADOWS * BONES.length);
  const lines = instanced(new THREE.BoxGeometry(1, 1, 1), STREAKS);
  const tint = new THREE.Color(color).multiplyScalar(1.2 * 0.35), c = new THREE.Color();
  let shadows: { at: number; parts: THREE.Matrix4[] }[] = [];
  let streaks: { at: number; m: THREE.Matrix4; color: THREE.Color }[] = [];
  let now = 0, last = -1, open = true;
  const o = new THREE.Object3D(), a = new V3(), b = new V3(), dir = new V3(), Y = new V3(0, 1, 0);

  function draw() {
    let n = 0;
    for (const s of shadows) {
      c.copy(tint).multiplyScalar(1 - (now - s.at) / SHADOW_LIFE);
      for (const m of s.parts) { body.setMatrixAt(n, m); body.setColorAt(n, c); n++; }
    }
    body.count = n; body.instanceMatrix.needsUpdate = true; body.instanceColor!.needsUpdate = true;
    streaks.forEach((s, i) => { lines.setMatrixAt(i, s.m); lines.setColorAt(i, c.copy(s.color).multiplyScalar(1 - (now - s.at) / STREAK_LIFE)); });
    lines.count = streaks.length; lines.instanceMatrix.needsUpdate = true; lines.instanceColor!.needsUpdate = true;
  }

  task(owner, (dt) => {
    now += dt;
    shadows = shadows.filter((s) => now - s.at < SHADOW_LIFE);
    streaks = streaks.filter((s) => now - s.at < STREAK_LIFE);
    draw();
    return !open && !shadows.length && !streaks.length;
  }, body, lines);

  return {
    /** เก็บท่าปัจจุบันของร่างเป็นเงาหนึ่งร่าง (จำกัดความถี่) */
    ghost(rig: Rig) {
      if (last >= 0 && now - last < SHADOW_GAP) return;
      last = now;
      const k = rig.root.scale.x, parts: THREE.Matrix4[] = [];
      for (const [from, to, r] of BONES) {
        const j0 = rig.j[from], j1 = rig.j[to]; if (!j0 || !j1) continue;
        j0.getWorldPosition(a); j1.getWorldPosition(b);
        dir.subVectors(b, a); const len = dir.length(); if (len < 0.01) continue;
        o.position.addVectors(a, b).multiplyScalar(0.5);
        o.quaternion.setFromUnitVectors(Y, dir.divideScalar(len));
        o.scale.set(r * k, len + r * k, r * k); o.updateMatrix(); parts.push(o.matrix.clone());
      }
      shadows.push({ at: now, parts });
      if (shadows.length > SHADOWS) shadows.shift();
      draw();
    },
    /** เส้นแสงจากจุด from ไป to (h = ความสูงตัวละคร) */
    streak(from: THREE.Vector3, to: THREE.Vector3, h: number) {
      const d = from.distanceTo(to); if (d < 0.05) return;
      for (const [y, w, col] of LINES) {
        o.position.addVectors(from, to).multiplyScalar(0.5); o.position.y += h * y;
        o.lookAt(to.x, to.y + h * y, to.z); o.scale.set(w, w * 0.6, d); o.updateMatrix();
        streaks.push({ at: now, m: o.matrix.clone(), color: new THREE.Color(col).multiplyScalar(1.8 * 0.9) });
      }
      if (streaks.length > STREAKS) streaks.splice(0, streaks.length - STREAKS);
      draw();
    },
    /** ท่าจบ: ให้เงาที่เหลือจางหมดแล้วลบตัวเอง */
    close() { open = false; },
  };
}
