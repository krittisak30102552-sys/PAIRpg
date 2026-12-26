// ============ ตัวละครใหม่: ชายสวมเสื้อคลุมอาบน้ำสีกรมท่า (ปั้นด้วยโค้ด ใช้โครงกระดูกเดิม) ============
// variant 'robe' = สัดส่วนคนจริงตามภาพอ้างอิง · 'robe_anime' = หัวและตาโตขึ้นเล็กน้อย
import * as THREE from 'three';
import { toon, M, G3, outlineMat, Rig } from './rig';

export type HeroModel = 'classic' | 'robe' | 'robe_anime';
type Mk = (n: string, p: THREE.Object3D, x?: number, y?: number, z?: number) => THREE.Group;

const lathe = (pts: [number, number][], seg = 16) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const sphere = (r: number, w = 12, h = 9) => new THREE.SphereGeometry(r, w, h);
const capsule = (r: number, l: number, s = 8) => new THREE.CapsuleGeometry(r, l, 3, s);
/** ท่อโค้งปลายเรียว ใช้ทำปอยผม */
function lock(pts: number[][], r: number) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))); const N = 8, S = 5;
  const g = new THREE.TubeGeometry(curve, N, r, S); const pos = g.attributes.position as THREE.BufferAttribute; const v = new THREE.Vector3();
  for (let i = 0; i <= N; i++) { const c = curve.getPointAt(i / N); const k = 1 - 0.82 * (i / N) ** 1.6; for (let j = 0; j <= S; j++) { const n = i * (S + 1) + j; v.fromBufferAttribute(pos, n).sub(c).multiplyScalar(k).add(c); pos.setXYZ(n, v.x, v.y, v.z); } }
  g.computeVertexNormals(); return g;
}

export function buildRobeHero(rig: Rig, mk: Mk, variant: HeroModel) {
  const anime = variant === 'robe_anime';
  const navy = toon(0x333a58, { side: THREE.DoubleSide }), navyHi = toon(0x414968), skin = toon(0xdca588), cream = toon(0xeadfc4), hair = toon(0x3f2a1c), hairHi = toon(0x553a26), slide = toon(0x41444c), dark = toon(0x2a1c18), white = toon(0xf4efe9), lip = toon(0xb06a5e);
  rig.flashMats.push(navy, navyHi, skin, cream, hair, hairHi, slide);
  rig.mats = { armor: navy, trim: navyHi, cloth: navy, skin };
  const o = true;

  // ---------- สะโพก + ลำตัว ----------
  const pelvis = mk('pelvis', rig.body, 0, 0.06, 0);
  M(lathe([[0.02, -0.1], [0.13, -0.07], [0.142, 0.03], [0.14, 0.11]]), navy, pelvis, 0, 0, 0, { s: [1, 1, 0.72] });
  const spine = mk('spine', pelvis, 0, 0.09, 0);
  M(lathe([[0.142, -0.03], [0.14, 0.08], [0.152, 0.22]]), navy, spine, 0, 0, 0, { s: [1, 1, 0.72], o });
  const chest = mk('chest', spine, 0, 0.2, 0);
  M(lathe([[0.15, -0.02], [0.172, 0.1], [0.188, 0.22], [0.172, 0.29], [0.11, 0.335], [0.055, 0.355]], 20), navy, chest, 0, 0, 0, { s: [1, 1, 0.68], o });
  // เสื้อยืดคอกลมสีครีมในช่องคอ V
  const v = new THREE.Shape(); v.moveTo(-0.072, 0.325); v.quadraticCurveTo(0, 0.285, 0.072, 0.325); v.lineTo(0.004, 0.1); v.lineTo(-0.004, 0.1); v.closePath();
  M(new THREE.ShapeGeometry(v, 8), cream, chest, 0, 0, 0.133, { cast: false });
  M(new THREE.TorusGeometry(0.058, 0.01, 5, 20), cream, chest, 0, 0.342, 0.008, { r: [Math.PI / 2 + 0.3, 0, 0] });
  // คอปกแบบผ้าคลุม (shawl)
  for (const s of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3([[0, 0.368, -0.066], [s * 0.074, 0.352, -0.01], [s * 0.083, 0.29, 0.104], [s * 0.052, 0.19, 0.138], [s * 0.008, 0.06, 0.128], [-s * 0.012, -0.03, 0.116]].map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    M(new THREE.TubeGeometry(c, 24, 0.028, 7), navyHi, chest, 0, 0, s * 0.002, { o });
  }
  const neck = mk('neck', chest, 0, 0.34, 0);
  M(lathe([[0.052, -0.02], [0.046, 0.05], [0.048, 0.13]], 12), skin, neck, 0, 0, 0);

  // ---------- หัว ----------
  const head = mk('head', neck, 0, 0.08, 0);
  const H = G3(head, 0, 0, 0); if (anime) { H.scale.setScalar(1.14); H.position.y = -0.008; }
  M(sphere(0.108, 20, 16), skin, H, 0, 0.128, 0, { s: [0.93, 1.1, 0.98], o });
  M(sphere(0.07), skin, H, 0, 0.072, 0.028, { s: [1.02, 0.78, 1] }); // กราม/คาง
  M(new THREE.ConeGeometry(0.017, 0.052, 7), skin, H, 0, 0.108, 0.108, { r: [-0.25, 0, 0], s: [1, 1, anime ? 0.6 : 0.9] });
  for (const s of [-1, 1]) {
    M(sphere(0.022, 8, 6), skin, H, s * 0.1, 0.12, -0.005, { s: [0.45, 1.1, 0.8] });
    const e = anime ? 1.55 : 1;
    M(sphere(0.0145 * e, 10, 7), white, H, s * 0.036, 0.134, 0.099, { s: [1.3, 0.75, 0.45], cast: false });
    M(sphere(0.0075 * e, 8, 6), dark, H, s * 0.035, 0.134, anime ? 0.109 : 0.105, { s: [1, 1.05, 0.55], cast: false });
    M(capsule(0.0055, 0.034, 5), hair, H, s * 0.039, 0.158 + (anime ? 0.006 : 0), 0.104, { r: [0, s * 0.25, Math.PI / 2 - s * 0.08], cast: false });
  }
  M(capsule(0.006, 0.028, 5), lip, H, 0, 0.076, 0.096, { r: [0, 0, Math.PI / 2], s: [1, 1, 0.6], cast: false });
  // ผมน้ำตาลหยักศก แสกข้าง ยาวคลุมหู
  M(new THREE.SphereGeometry(0.119, 20, 9, 0, Math.PI * 2, 0, Math.PI * 0.33), hair, H, 0, 0.14, -0.006, { s: [1, 1.1, 1.05], o });
  M(new THREE.SphereGeometry(0.118, 20, 10, Math.PI * 0.86, Math.PI * 1.28, Math.PI * 0.25, Math.PI * 0.45), hair, H, 0, 0.14, -0.008, { s: [1, 1.08, 1.05] });
  const P = 0.038; // แนวแสก
  const locks: [number[][], number][] = [];
  for (let i = 0; i < 4; i++) { // หน้าม้าปัดข้าง
    const y = 0.262 - i * 0.004, z = 0.075 - i * 0.032;
    locks.push([[[P, y, z], [-0.028, 0.258 - i * 0.008, z + 0.047], [-0.09 - i * 0.006, 0.212 - i * 0.01, z + 0.022], [-0.107 - i * 0.004, 0.14 - i * 0.012, z - 0.002], [-0.122, 0.092 - i * 0.008, z - 0.02]], 0.027]);
    locks.push([[[P, y, z], [0.078, 0.252 - i * 0.008, z + 0.02], [0.114, 0.2 - i * 0.012, z - 0.004], [0.108, 0.135 - i * 0.014, z - 0.022], [0.124, 0.09 - i * 0.008, z - 0.03]], 0.026]);
  }
  for (let i = 0; i < 9; i++) { // ด้านหลัง
    const a = Math.PI * (0.62 + (i / 8) * 0.76); const sx = Math.sin(a), cz = Math.cos(a); const w = i % 2 ? 1.06 : 0.97;
    locks.push([[[sx * 0.05, 0.263, cz * 0.06], [sx * 0.11, 0.215, cz * 0.115], [sx * 0.117 * w, 0.145, cz * 0.125 * w], [sx * 0.102, 0.092, cz * 0.108], [sx * 0.118, 0.055 + (i % 3) * 0.01, cz * 0.12]], 0.029]);
  }
  locks.forEach(([p, r], i) => M(lock(p, r), i % 3 === 1 ? hairHi : hair, H, 0, 0, 0));

  // ---------- แขน ----------
  for (const [side, s] of [['L', 1], ['R', -1]] as const) {
    const sh = mk('sh' + side, chest, s * 0.188, 0.27, 0);
    M(sphere(0.07), navy, sh, -s * 0.008, -0.004, 0, { s: [1.05, 0.95, 0.95], o });
    const ua = mk('arm' + side, sh);
    M(lathe([[0.046, -0.31], [0.052, -0.2], [0.064, -0.04], [0.052, 0.035], [0.01, 0.052]], 12), navy, ua, 0, 0, 0, { o });
    const fa = mk('fore' + side, ua, 0, -0.3, 0);
    M(sphere(0.047, 8, 6), navy, fa, 0, 0, 0);
    M(lathe([[0.047, -0.215], [0.045, -0.12], [0.047, 0.01]], 12), navy, fa, 0, 0, 0, { o });
    M(lathe([[0.049, -0.235], [0.053, -0.225], [0.053, -0.19], [0.048, -0.182]], 12), navyHi, fa, 0, 0, 0, { o }); // ปลายแขนพับ
    M(lathe([[0.024, -0.29], [0.031, -0.22]], 10), skin, fa, 0, 0, 0);
    const ha = mk('hand' + side, fa, 0, -0.28, 0);
    M(sphere(0.036, 10, 8), skin, ha, 0, -0.028, 0, { s: [0.72, 1.15, 1], o });
    for (let i = 0; i < 4; i++) M(capsule(0.0095, 0.034, 5), skin, ha, -s * 0.006, -0.072, (i - 1.5) * 0.019, { r: [0, 0, -s * 0.5] });
    M(capsule(0.011, 0.028, 5), skin, ha, -s * 0.012, -0.035, 0.034, { r: [0.6, 0, -s * 0.3] });
    const mount = new THREE.Object3D(); mount.position.set(0, -0.045, 0); ha.add(mount);
    if (side === 'R') rig.mountR = mount; else rig.mountL = mount;
  }

  // ---------- ขา + รองเท้าแตะ ----------
  for (const [side, s] of [['L', 1], ['R', -1]] as const) {
    const th = mk('thigh' + side, pelvis, s * 0.082, -0.03, 0);
    M(lathe([[0.052, -0.45], [0.066, -0.3], [0.072, -0.08], [0.05, 0.03]], 10), skin, th, 0, 0, 0);
    const sn = mk('shin' + side, th, 0, -0.45, 0);
    M(sphere(0.052, 10, 8), skin, sn, 0, 0, 0.002);
    M(lathe([[0.03, -0.43], [0.033, -0.36], [0.056, -0.17], [0.058, -0.1], [0.051, 0.005]], 12), skin, sn, 0, 0, 0, { o });
    const ft = mk('foot' + side, sn, 0, -0.43, 0);
    M(sphere(0.034, 8, 6), skin, ft, 0, -0.006, -0.004);
    M(capsule(0.04, 0.11, 10), skin, ft, 0, -0.03, 0.052, { r: [Math.PI / 2, 0, 0], s: [1.08, 1, 0.62], o });
    for (let i = 0; i < 4; i++) M(sphere(0.0125, 6, 5), skin, ft, s * (i - 1.6) * -0.022, -0.035, 0.15 - i * 0.006);
    M(capsule(0.06, 0.15, 12), slide, ft, 0, -0.058, 0.048, { r: [Math.PI / 2, 0, 0], s: [1.02, 1, 0.27], o });
    M(new THREE.TorusGeometry(0.047, 0.014, 6, 14, Math.PI), slide, ft, 0, -0.046, 0.082, { s: [1.08, 0.86, 3.6] });
  }

  // ---------- ชายเสื้อคลุม (ตาข่ายคำนวณทุกเฟรม ครอบขาเสมอ) ----------
  const SEG = 28, ROWS = 9, TOP = 0.085, LEN = 0.55;
  const geo = new THREE.CylinderGeometry(1, 1, 1, SEG, ROWS - 1, true);
  const skirt = new THREE.Mesh(geo, navy); skirt.castShadow = true; skirt.frustumCulled = false; skirt.userData.dyn = true; pelvis.add(skirt);
  const ol = new THREE.Mesh(geo, outlineMat); ol.userData.outline = true; ol.userData.dyn = true; ol.frustumCulled = false; skirt.add(ol);
  const rad: number[][] = Array.from({ length: ROWS }, () => new Array(SEG + 1).fill(0));
  const samples: THREE.Vector4[] = Array.from({ length: 32 }, () => new THREE.Vector4());
  const tmp = new THREE.Vector3(), mtx = new THREE.Matrix4();
  // สายคาดเอว ปม ชายห้อย กระเป๋า 2 ข้าง
  M(new THREE.TorusGeometry(0.148, 0.02, 6, 32), navyHi, pelvis, 0, 0.082, 0, { r: [Math.PI / 2, 0, 0], s: [1.02, 0.76, 1.7], o });
  M(sphere(0.033, 10, 8), navyHi, pelvis, 0.004, 0.08, 0.126, { s: [1.15, 0.9, 0.8], o });
  for (const s of [-1, 1]) M(capsule(0.014, 0.04, 6), navyHi, pelvis, s * 0.04, 0.083, 0.121, { r: [0, 0, s * 1.25], s: [1, 1, 0.6] });
  const ties = [-1, 1].map((s) => {
    const a = G3(pelvis, s * 0.02, 0.07, 0.13), b = G3(a, 0, -0.14, 0);
    M(new THREE.BoxGeometry(0.038, 0.15, 0.012), navyHi, a, s * 0.008, -0.07, 0, { r: [0, 0, s * 0.09] });
    M(new THREE.BoxGeometry(0.042, 0.14, 0.012), navyHi, b, s * 0.022, -0.065, 0, { r: [0, 0, s * 0.07] });
    return { a, b, s };
  });
  const pockets = [-1, 1].map((s) => { const g = G3(pelvis, 0, 0, 0); M(new THREE.BoxGeometry(0.095, 0.11, 0.012), navyHi, g, 0, 0, 0, { o }); M(new THREE.BoxGeometry(0.1, 0.018, 0.018), navyHi, g, 0, 0.055, 0.002); return { g, s }; });
  // ขอบสาบเสื้อด้านหน้า + ขอบชาย
  const hemGeo = () => new THREE.CylinderGeometry(0.009, 0.009, 1, 5);
  const placket = Array.from({ length: ROWS - 1 }, () => M(hemGeo(), navyHi, pelvis, 0, 0, 0)); placket.forEach((p) => (p.userData.dyn = true));
  const swing = { x: 0, z: 0, vx: 0, vz: 0 };
  const UP = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3();

  rig.extra = (dt, vx, vz, turn, t) => {
    // แกว่งตามการเคลื่อนไหว (สปริง)
    const h = Math.min(dt, 1 / 30); const tx = THREE.MathUtils.clamp(-vx * 0.008 - turn * 0.012, -0.05, 0.05), tz = THREE.MathUtils.clamp(-vz * 0.009, -0.07, 0.07);
    swing.vx += (-(swing.x - tx) * 70 - swing.vx * 7) * h; swing.x += swing.vx * h; swing.vz += (-(swing.z - tz) * 70 - swing.vz * 7) * h; swing.z += swing.vz * h;
    // จุดตัวอย่างตามขาทั้งสองในพิกัดสะโพก
    let n = 0;
    for (const side of ['L', 'R']) {
      const th = rig.j['thigh' + side], sn = rig.j['shin' + side]; th.updateMatrix(); sn.updateMatrix(); mtx.multiplyMatrices(th.matrix, sn.matrix);
      for (let i = 1; i <= 8; i++) { tmp.set(0, -0.45 * (i / 8), 0).applyMatrix4(th.matrix); samples[n++].set(tmp.x, tmp.y, tmp.z, 0.074 - i * 0.002); }
      for (let i = 1; i <= 8; i++) { tmp.set(0, -0.43 * (i / 8), 0).applyMatrix4(mtx); samples[n++].set(tmp.x, tmp.y, tmp.z, 0.06 - i * 0.003); }
    }
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let r = 0; r < ROWS; r++) {
      const k = r / (ROWS - 1); const y = TOP - k * LEN; const flare = k < 0.3 ? 0.146 + k * 0.1 : 0.176 + (k - 0.3) * 0.055;
      for (let i = 0; i <= SEG; i++) {
        const a = (i / SEG) * Math.PI * 2; const sa = Math.sin(a), ca = Math.cos(a);
        let want = flare * (1 + (k > 0.4 ? Math.sin(a * 7) * 0.018 * k : 0)); const depth = 0.74 + k * 0.08;
        let base = 1 / Math.hypot(sa / want, ca / (want * depth));
        for (let q = 0; q < n; q++) { const p = samples[q]; if (Math.abs(p.y - y) > 0.085) continue; const along = p.x * sa + p.z * ca, side = Math.abs(p.x * ca - p.z * sa); if (side < 0.13) { const need = along + (p.w + 0.016) * (side < p.w ? 1 : Math.max(0, 1 - (side - p.w) / 0.07)); if (need > base) base = need; } }
        want = base; const prev = rad[r][i] || want;
        rad[r][i] = want > prev ? want : prev + (want - prev) * Math.min(1, h * 9); // ดันออกทันที หุบกลับนุ่ม ๆ
        const R = rad[r][i] + (i < 1 || i >= SEG ? 0.006 * k : 0);
        pos.setXYZ(r * (SEG + 1) + i, sa * R + swing.x * k * k, y + (r === ROWS - 1 ? Math.sin(a * 3 + t) * 0.002 : 0), ca * R + swing.z * k * k);
      }
    }
    pos.needsUpdate = true; geo.computeVertexNormals();
    const at = (r: number, i: number, out: THREE.Vector3, lift = 0.006) => { out.fromBufferAttribute(pos, r * (SEG + 1) + i); const a = (i / SEG) * Math.PI * 2; out.x += Math.sin(a) * lift; out.z += Math.cos(a) * lift; return out; };
    placket.forEach((p, r) => { at(r, SEG - 1, A, 0.008); at(r + 1, SEG - 1, B, 0.008); p.position.copy(A).add(B).multiplyScalar(0.5); p.scale.y = A.distanceTo(B); p.quaternion.setFromUnitVectors(UP, B.sub(A).normalize()); });
    for (const tie of ties) {
      const i = tie.s > 0 ? 1 : SEG - 1; at(1, i, A); at(4, i, B); tie.a.position.z = Math.max(0.13, A.z + 0.012);
      const ang = -Math.atan2(B.z - tie.a.position.z + 0.012, 0.2); tie.a.rotation.x = Math.min(0.1, ang) + swing.z * 2 + Math.sin(t * 2.1 + tie.s) * 0.025; tie.a.rotation.z = swing.x * 3; tie.b.rotation.x = swing.z * 3;
    }
    for (const pk of pockets) { const i = pk.s > 0 ? 3 : SEG - 3; const a = (i / SEG) * Math.PI * 2; at(2, i, A, 0.008); at(4, i, B, 0.008); pk.g.position.copy(A).add(B).multiplyScalar(0.5); pk.g.rotation.set(-Math.atan2(Math.hypot(B.x, B.z) - Math.hypot(A.x, A.z), A.y - B.y), a, 0, 'YXZ'); }
  };
}
