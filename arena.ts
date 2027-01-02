// ลานประลองเซนทรี: วงกลมเส้นผ่านศูนย์กลาง 100 ม. (≈54 เท่าของความสูงผู้เล่น) พื้นลายดวงอาทิตย์ กำแพงล่องหน
import * as THREE from 'three';
import { World } from '../world';
import { G } from '../core';
import { canvasTex } from './geo';

export const ARENA_R = 50;

export function buildArena(): World {
  const w = new World(); w.kind = 'dungeon'; w.arena = true; w.circle = ARENA_R;
  w.fogColor = 0x6f86b0; w.fogDensity = 0.0042;
  w.bounds = { x0: -ARENA_R, x1: ARENA_R, z0: -ARENA_R, z1: ARENA_R };
  w.spawn.set(0, 0, 26);
  w.rooms.push({ i: 0, kind: 'boss', zc: 0, x0: -ARENA_R, x1: ARENA_R, z0: -ARENA_R, z1: ARENA_R, spawn: [], door: null, cleared: false, started: false, entryZ: 26 });
  const sunTex = canvasTex(2048, 2048, (c, s) => {
    const m = s / 2;
    c.fillStyle = '#6e6a62'; c.fillRect(0, 0, s, s);
    let k = 5; const r = () => ((k = (k * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 5000; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '30,25,20' : '210,200,180'},${r() * 0.12})`; c.fillRect(r() * s, r() * s, 4 + r() * 22, 4 + r() * 22); }
    c.translate(m, m);
    c.fillStyle = 'rgba(214,170,70,0.5)';
    for (let i = 0; i < 16; i++) { c.save(); c.rotate((i / 16) * Math.PI * 2); c.beginPath(); c.moveTo(-70, -250); c.lineTo(0, i % 2 ? -690 : -930); c.lineTo(70, -250); c.fill(); c.restore(); }
    c.beginPath(); c.arc(0, 0, 230, 0, 6.3); c.fill();
    c.strokeStyle = 'rgba(70,48,12,0.75)'; c.lineWidth = 12;
    for (const rr of [150, 230, 280, 960, 1000]) { c.beginPath(); c.arc(0, 0, rr, 0, 6.3); c.stroke(); }
    c.lineWidth = 4; for (let i = 0; i < 64; i++) { const a = (i / 64) * Math.PI * 2; c.beginPath(); c.moveTo(Math.cos(a) * 962, Math.sin(a) * 962); c.lineTo(Math.cos(a) * 998, Math.sin(a) * 998); c.stroke(); }
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(ARENA_R, 96), new THREE.MeshStandardMaterial({ map: sunTex, roughness: 0.85, metalness: 0.05 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; w.group.add(floor);
  // ฐานลานและขอบ (กำแพงจริงล่องหน)
  const side = new THREE.Mesh(new THREE.CylinderGeometry(ARENA_R + 0.4, ARENA_R - 3, 9, 96, 1, true), new THREE.MeshStandardMaterial({ color: 0x3a3a44, roughness: 1 })); side.position.y = -4.55; w.group.add(side);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(ARENA_R + 0.2, 0.22, 6, 128), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc040).multiplyScalar(1.5) })); rim.rotation.x = Math.PI / 2; rim.position.y = 0.02; w.group.add(rim);
  // เสาหินไกลๆ นอกลาน
  const pm = new THREE.MeshStandardMaterial({ color: 0x585a68, roughness: 1, flatShading: true });
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, h = 14 + ((i * 7) % 5) * 4; const p = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.6, h, 7), pm); p.position.set(Math.cos(a) * (ARENA_R + 16), h / 2 - 8, Math.sin(a) * (ARENA_R + 16)); w.group.add(p); }
  // ระเบียงเสาหินอ่อนและซุ้มทองรอบนอกลาน (InstancedMesh, ไม่มีตัวชน — อยู่นอกเขตเดิน)
  {
    const N = 28, R = ARENA_R + 7, d = new THREE.Object3D();
    const marble = new THREE.MeshStandardMaterial({ color: 0xded3bd, roughness: 0.45 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xe0b45a, roughness: 0.25, metalness: 1 });
    const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number, half = 0) => {
      const m = new THREE.InstancedMesh(geo, mat, N);
      for (let i = 0; i < N; i++) { const t = ((i + half) / N) * Math.PI * 2; d.position.set(Math.cos(t) * R, y, Math.sin(t) * R); d.rotation.set(0, Math.PI / 2 - t, 0); d.updateMatrix(); m.setMatrixAt(i, d.matrix); }
      m.computeBoundingSphere(); w.group.add(m);
    };
    inst(new THREE.CylinderGeometry(0.75, 0.95, 16, 16), marble, 5);
    inst(new THREE.CylinderGeometry(1.5, 1.1, 1.1, 16), gold, 13.5);
    inst(new THREE.CylinderGeometry(1.15, 1.45, 1.2, 16), gold, -2.4);
    inst(new THREE.CylinderGeometry(1.6, 0.2, 5, 7), pm, -5.4);
    inst(new THREE.TorusGeometry(R * Math.PI / N, 0.35, 6, 20, Math.PI), marble, 14, 0.5);
    inst(new THREE.OctahedronGeometry(0.8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd27a).multiplyScalar(1.5) }), 16.2);
    // วงแหวนทองฝังพื้น
    for (const r of [ARENA_R - 1.4, ARENA_R - 3]) { const ring = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.18, 128), gold); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.015; w.group.add(ring); }
  }
  const hemi = new THREE.HemisphereLight(0xcfdcff, 0x5a4a38, 1.25); w.group.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe4b0, 2.2); sun.position.set(12, 26, 10); w.group.add(sun, sun.target); sun.castShadow = true;
  const sc = sun.shadow.camera; sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.far = 70; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05; w.sun = sun;
  // ฟ้ามืดเมื่อร่าง Void
  w.setDark = (on: boolean) => {
    const col = on ? 0x0a0514 : 0x6f86b0; w.fogColor = col;
    (G.scene.background as THREE.Color)?.set?.(col); (G.scene.fog as THREE.FogExp2)?.color.set(col);
    hemi.intensity = on ? 1.0 : 1.25; hemi.color.set(on ? 0xa89ad8 : 0xcfdcff); sun.intensity = on ? 1.25 : 2.2; sun.color.set(on ? 0xc0a8ff : 0xffe4b0);
  };
  return w;
}
