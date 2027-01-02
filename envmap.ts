// แผนที่สภาพแวดล้อมสำหรับเงาสะท้อนบนหินอ่อน / ทอง / โลหะ — สร้างครั้งเดียวด้วย PMREM
import * as THREE from 'three';

function bake(pm: THREE.PMREMGenerator, sky: number, ground: number, panels: [number, number, number, number, number, number][]) {
  const s = new THREE.Scene(); const geos: THREE.BufferGeometry[] = []; const mats: THREE.Material[] = [];
  const dome = new THREE.SphereGeometry(30, 32, 16); const a = new THREE.Color(sky), b = new THREE.Color(ground), c = new THREE.Color();
  const p = dome.attributes.position, col: number[] = [];
  for (let i = 0; i < p.count; i++) { c.copy(b).lerp(a, THREE.MathUtils.smoothstep(p.getY(i) / 30, -0.4, 0.7)); col.push(c.r, c.g, c.b); }
  dome.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const dm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }); s.add(new THREE.Mesh(dome, dm)); geos.push(dome); mats.push(dm);
  for (const [color, k, x, y, z, size] of panels) {
    const g = new THREE.PlaneGeometry(size, size * 0.6); const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide });
    const me = new THREE.Mesh(g, m); me.position.set(x, y, z); me.lookAt(0, 0, 0); s.add(me); geos.push(g); mats.push(m);
  }
  const tex = pm.fromScene(s, 0.03).texture;
  geos.forEach((g) => g.dispose()); mats.forEach((m) => m.dispose());
  return tex;
}

export function makeEnvironments(pm: THREE.PMREMGenerator) {
  return {
    hotel: bake(pm, 0x9a825e, 0x2a1c10, [[0xfff2d8, 5, 0, 18, 0, 12], [0xffc47a, 3, 18, 4, -6, 9], [0xbcd8ff, 2.5, -8, 6, 19, 10], [0xffd9a0, 2, -19, 3, -4, 7], [0xffe6bc, 2, 6, 5, -19, 6]]),
    abyss: bake(pm, 0x2c4a7a, 0x10131f, [[0x59d6ff, 3.5, -16, 5, -8, 7], [0x8a6aff, 3, 16, 4, 8, 7], [0xbfe0ff, 2, 0, 18, 0, 8], [0xffb060, 1.5, 5, -2, 18, 5]]),
  };
}
