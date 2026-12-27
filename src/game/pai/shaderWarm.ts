// กันกระตุกตอนร่ายสกิล: เอฟเฟกต์สร้างวัสดุใหม่แล้ว dispose ทุกครั้ง พอไม่มีใครใช้ Three.js จะลบ shader program ทิ้ง
// และต้องคอมไพล์ใหม่ตอนร่ายครั้งถัดไป จึงคอมไพล์ "ตัวแทน" ของวัสดุแต่ละชนิดไว้ล่วงหน้าและถือไว้ตลอด (ไม่ถูกเพิ่มเข้าฉาก)
import * as THREE from 'three';
import { trailMaterial } from './dashTrail';

let keepers: THREE.Group | null = null;

function build() {
  const g = new THREE.Group(); const geo = new THREE.PlaneGeometry(1, 1);
  const map = new THREE.CanvasTexture(document.createElement('canvas')); map.colorSpace = THREE.SRGBColorSpace;
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const;
  const mats: THREE.Material[] = [
    new THREE.MeshBasicMaterial({ ...add, side: THREE.DoubleSide }),
    new THREE.MeshBasicMaterial({ ...add, side: THREE.BackSide }),
    new THREE.MeshBasicMaterial({ ...add }),
    new THREE.MeshBasicMaterial({ ...add, wireframe: true }),
    new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide }),
    new THREE.MeshBasicMaterial({ transparent: true }),
    new THREE.MeshBasicMaterial({ transparent: true, map }),
    new THREE.MeshBasicMaterial({}),
    new THREE.MeshStandardMaterial({ flatShading: true }),
    new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }),
  ];
  for (const m of mats) g.add(new THREE.Mesh(geo, m));
  g.add(new THREE.Sprite(new THREE.SpriteMaterial({ ...add, map })));
  g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ transparent: true })));
  // เงาตามท่า C (InstancedMesh + สีต่อชิ้น เป็น shader คนละโปรแกรม)
  const trail = new THREE.InstancedMesh(geo, trailMaterial(), 1); trail.setColorAt(0, new THREE.Color()); g.add(trail);
  return g;
}

/** เรียกตอนจอดำ (เข้าล็อบบี้/ด่าน) หลังตั้ง render target ให้ตรงกับที่เกมวาดจริงแล้ว */
export function warmSkillShaders(renderer: THREE.WebGLRenderer, camera: THREE.Camera, scene: THREE.Scene) {
  keepers ||= build();
  try { renderer.compile(keepers, camera, scene); } catch { /* คอมไพล์ตอนใช้จริงแทน */ }
}
