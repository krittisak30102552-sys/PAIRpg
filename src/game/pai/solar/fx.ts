// เอฟเฟกต์ภาพชุด Solar — ภาพล้วน ไม่มีดาเมจ/กลไกการต่อสู้
import * as THREE from 'three';
import { G, rnd } from '../../core';
import { task, glowMat, up } from '../vfx';

type Owner = 'boss' | 'player';
const lite = () => !!G.input.touch || (G.quality ?? 1) === 0;
const basic = (o: THREE.Object3D) => (o as THREE.Mesh).material as THREE.MeshBasicMaterial;

// ---------- เท็กซ์เจอร์ (สร้างครั้งเดียว) ----------
let glowT: THREE.Texture | null = null, rayT: THREE.Texture | null = null;
function canvas(size: number, draw: (c: CanvasRenderingContext2D, r: number) => void) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size; draw(cv.getContext('2d')!, size / 2);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const glowTex = () => (glowT ||= canvas(128, (c, r) => {
  const g = c.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, 'rgba(255,255,255,.7)'); g.addColorStop(0.55, 'rgba(255,255,255,.18)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, r * 2, r * 2);
}));
const rayTex = () => (rayT ||= canvas(256, (c, r) => {
  c.translate(r, r);
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2 + Math.sin(i * 7) * 0.05, len = r * (0.5 + 0.5 * Math.abs(Math.sin(i * 12.9))), w = 0.012 + 0.025 * Math.abs(Math.sin(i * 3.7));
    const g = c.createRadialGradient(0, 0, 0, 0, 0, len); g.addColorStop(0, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, len, a - w, a + w); c.closePath(); c.fill();
  }
}));

export function sprite(color: number, k = 1.4, opacity = 1, rays = false) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: rays ? rayTex() : glowTex(), color: new THREE.Color(color).multiplyScalar(k), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.userData.shared = false; return s;
}

// ---------- แสงสะท้อนเต็มฉาก (อยู่ใต้ HUD เสมอ) ----------
export function wash(css: string) {
  const d = document.createElement('div');
  d.style.cssText = `position:absolute;inset:0;pointer-events:none;opacity:0;mix-blend-mode:screen;background:${css}`;
  document.getElementById('ui')?.prepend(d); return d;
}
export const SUN_WASH = 'radial-gradient(ellipse at 50% 55%, rgba(255,232,150,.55) 0%, rgba(255,160,30,.28) 45%, rgba(255,110,0,.42) 100%)';
/** ออบเจกต์เปล่าที่ลบ DOM ให้เมื่องานเอฟเฟกต์ถูกล้าง */
export function domGuard(el: HTMLElement) { const o = new THREE.Object3D(); o.addEventListener('removed', () => el.remove()); return o; }

/** ดูดพลังเข้าหาจุด (แสงสะสม) */
export function gather(p: THREE.Vector3, radius: number, n: number, size = 0.13) {
  n = Math.ceil(n * (lite() ? 0.5 : 1));
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.283), b = rnd(-1.2, 1.2), d = rnd(0.5, 1) * radius;
    const x = Math.cos(a) * Math.cos(b) * d, y = Math.sin(b) * d, z = Math.sin(a) * Math.cos(b) * d;
    G.fx.add.emit(p.x + x, p.y + y, p.z + z, -x * 3, -y * 3, -z * 3, 0.32, size, 1, rnd(0.6, 0.95), rnd(0.1, 0.5), 1, 0, 0);
  }
}

// ---------- ออร่าดวงอาทิตย์หลายชั้น ----------
export interface Aura { group: THREE.Group; tick: (dt: number, t: number, power: number) => void }
/** กลุ่มออร่าที่วางกลางลำตัว; h = ความสูงตัวละคร */
export function makeAura(h: number, dark = false): Aura {
  const group = new THREE.Group();
  const C = dark ? [0x7a2cff, 0x4a10a0, 0x2a0660] : [0xfff6d8, 0xffc22e, 0xff6a0a];
  const core = sprite(C[0], 1.1, 0.5), mid = sprite(C[1], 1.1, 0.42), outer = sprite(C[2], 1, 0.28);
  const r1 = sprite(C[1], 1.3, 0.4, true), r2 = sprite(C[0], 1.1, 0.25, true);
  group.add(outer, mid, r1, r2, core);
  const rings = [0, 1, 2].map((i) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(h * (0.55 + i * 0.16), h * 0.008 + i * 0.002, 5, 64), glowMat(C[i], 0.8, 1.5));
    group.add(m); return m;
  });
  const tick = (dt: number, t: number, power: number) => {
    const s = h * (1 + Math.sin(t * 11) * 0.04);
    core.scale.set(s * 0.8, s * 1.15, 1); mid.scale.set(s * 1.5, s * 1.9, 1); outer.scale.setScalar(s * 3.3);
    r1.scale.setScalar(s * 3); r1.material.rotation += dt * 0.35; r2.scale.setScalar(s * 2.1); r2.material.rotation -= dt * 0.55;
    core.material.opacity = 0.4 * power; mid.material.opacity = 0.42 * power; outer.material.opacity = 0.3 * power; r1.material.opacity = 0.42 * power; r2.material.opacity = 0.3 * power;
    rings.forEach((m, i) => { m.rotation.set(Math.PI / 2 + Math.sin(t * (1.1 + i * 0.4) + i * 2) * 0.55, t * (0.9 + i * 0.5), 0); m.position.y = Math.sin(t * 2 + i * 2.1) * h * 0.12; basic(m).opacity = 0.75 * power; });
    // ประกายพุ่งออกจากร่าง
    if (dt > 0 && power > 0.3) for (let i = 0; i < (lite() ? 1 : 3); i++) {
      const p = group.position, a = rnd(0, 6.283), v = rnd(1, 3.2);
      G.fx.add.emit(p.x + Math.cos(a) * h * 0.18, p.y + rnd(-0.5, 0.45) * h, p.z + Math.sin(a) * h * 0.18, Math.cos(a) * v, rnd(0.2, 2.2), Math.sin(a) * v, rnd(0.4, 0.9), rnd(0.07, 0.17), dark ? 0.5 : 1, dark ? 0.15 : rnd(0.65, 1), dark ? 1 : rnd(0.2, 0.7), 1, -0.3, 0.6);
    }
  };
  return { group, tick };
}
/** ออร่าตามตัว (จบเอง) */
export function solarAura(owner: Owner, center: () => THREE.Vector3, h: number, life: number, dark = false) {
  const a = makeAura(h, dark);
  a.group.position.copy(center()); a.tick(0, 0, 0);
  return task(owner, (dt, t) => { a.group.position.copy(center()); a.tick(dt, t, Math.min(1, t * 2.5) * Math.max(0, Math.min(1, (life - t) / 0.6))); return t >= life; }, a.group);
}

// ---------- เสาแสง / วงแหวน ----------
export function pillar(owner: Owner, p: THREE.Vector3, height: number, r: number, life = 0.8, dark = false) {
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.3, r * 0.45, height, 20, 1, true), glowMat(dark ? 0x9a50ff : 0xfff3c0, 0.9, 1.6));
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.7, r, height, 24, 1, true), glowMat(dark ? 0x3a0a80 : 0xff9a14, 0.5, 1.3));
  const g = new THREE.Group(); g.add(inner, outer); g.position.set(p.x, p.y + height / 2, p.z);
  task(owner, (_d, t) => { const k = t / life; g.scale.set(1 + k * 0.8, 1, 1 + k * 0.8); basic(inner).opacity = 0.9 * Math.max(0, 1 - k); basic(outer).opacity = 0.5 * Math.max(0, 1 - k); return k >= 1; }, g);
}
/** เครื่องหมายสีแดงบนพื้น (ภาพประกอบตำแหน่ง) */
export function redSigil(owner: Owner, p: THREE.Vector3, r: number, life: number) {
  const g = new THREE.Group(); g.position.set(p.x, p.y + 0.11, p.z);
  const mat = () => new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff1606).multiplyScalar(1.5), transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
  const ring = (a: number, b: number, seg = 64, start = 0, len = Math.PI * 2) => { const m = new THREE.Mesh(new THREE.RingGeometry(a * r, b * r, seg, 1, start, len), mat()); m.rotation.x = -Math.PI / 2; return m; };
  const spin = new THREE.Group(); for (let i = 0; i < 8; i++) spin.add(ring(0.72, 0.84, 8, (i / 8) * Math.PI * 2, 0.45));
  const ticks = new THREE.Group(); for (let i = 0; i < 4; i++) ticks.add(ring(0.12, 0.55, 2, (i / 4) * Math.PI * 2 - 0.04, 0.08));
  g.add(ring(0.95, 1), spin, ring(0.55, 0.585), ticks, ring(0, 0.07, 24));
  return task(owner, (_d, t) => {
    spin.rotation.y = t * 1.8; ticks.rotation.y = -t * 1.2; g.scale.setScalar(1 + Math.max(0, 1 - t * 4) * 0.5);
    const o = Math.min(1, t * 5) * Math.max(0, Math.min(1, (life - t) / 0.3)) * (0.7 + 0.3 * Math.abs(Math.sin(t * 9)));
    g.traverse((x) => { if ((x as THREE.Mesh).isMesh) basic(x).opacity = o; }); return t >= life;
  }, g);
}

// ---------- ลำแสงพลังงานดวงอาทิตย์ ----------
function plasmaMat(a: number, b: number, strength: number) {
  return new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, ca: { value: new THREE.Color(a) }, cb: { value: new THREE.Color(b) }, k: { value: strength }, len: { value: 1 } },
    vertexShader: 'varying vec2 vUv; varying float vF; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.0); vec3 n=normalize(normalMatrix*normal); vF=abs(dot(n,normalize(-mv.xyz))); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform float t,k,len; uniform vec3 ca,cb; varying vec2 vUv; varying float vF; void main(){ float y=vUv.y*len; float a=vUv.x*6.28318; float n=sin(a*3.0+y*2.1-t*31.0)*0.5+sin(a*5.0-y*3.7-t*43.0)*0.3+sin(a*9.0+y*7.0-t*57.0)*0.2; float e=0.3+0.7*smoothstep(0.0,0.75,vF); vec3 c=mix(cb,ca,clamp(n+vF*0.6,0.0,1.0)); float al=k*e*(0.75+0.35*n)*smoothstep(0.0,0.6,y); gl_FragColor=vec4(c*1.5,al); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}
export function solarBeam(wid: number, big: boolean, dark: boolean) {
  const group = new THREE.Group(); const body = new THREE.Group(); group.add(body);
  const R = big ? wid * 0.55 : wid * 1.05; // ขนาดภาพ (ระยะโจมตีเท่าเดิม)
  const cyl = (r0: number, r1: number) => new THREE.CylinderGeometry(r1, r0, 1, 24, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const layers = [
    new THREE.Mesh(cyl(R * 0.14, R * 0.3), glowMat(dark ? 0xd0a0ff : 0xffffff, 0.95, 1.6)),
    new THREE.Mesh(cyl(R * 0.3, R * 0.7), plasmaMat(dark ? 0xa060ff : 0xfff2a8, dark ? 0x30086a : 0xff8a00, 0.85)),
    new THREE.Mesh(cyl(R * 0.45, R * 1.1), plasmaMat(dark ? 0x6a20c0 : 0xffb028, dark ? 0x18023a : 0xd83c00, 0.45)),
  ];
  body.add(...layers);
  const muzzle = sprite(dark ? 0x9a50ff : 0xffe6a0, 1.3), flare = sprite(dark ? 0x7a30e0 : 0xffb83a, 1.2, 0.8, true), hit = sprite(dark ? 0x8a40ff : 0xffc040, 1.3), hitRays = sprite(dark ? 0xb070ff : 0xfff0b0, 1.1, 0.8, true);
  group.add(muzzle, flare, hit, hitRays);
  const trail = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), glowMat(dark ? 0x3a0a80 : 0xff8c10, 0.3, 1.1));
  group.add(trail);
  group.visible = false;
  let t = 0;
  return {
    group,
    set(on: boolean, from: THREE.Vector3, end: THREE.Vector3, dt: number) {
      group.visible = on; if (!on) return; t += dt;
      const len = Math.max(0.1, from.distanceTo(end)), pulse = 1 + Math.sin(t * 47) * 0.07;
      body.position.copy(from); body.lookAt(end); body.scale.set(pulse, pulse, len);
      for (const i of [1, 2]) { const u = (layers[i].material as THREE.ShaderMaterial).uniforms; u.t.value = t; u.len.value = len; }
      muzzle.position.copy(from); muzzle.scale.setScalar(R * 2.6 * pulse); flare.position.copy(from); flare.scale.setScalar(R * 4); flare.material.rotation = t * 2;
      hit.position.copy(end); hit.scale.setScalar(R * 3.6 * pulse); hitRays.position.copy(end); hitRays.scale.setScalar(R * 6); hitRays.material.rotation = -t * 3;
      trail.position.set(from.x, 0.08, from.z); trail.rotation.y = Math.atan2(end.x - from.x, end.z - from.z); trail.scale.set(R * 2.2, 1, len);
      for (let i = 0; i < (lite() ? 2 : 6); i++) { const k = Math.random(); G.fx.add.emit(from.x + (end.x - from.x) * k + rnd(-R, R) * 0.6, from.y + (end.y - from.y) * k + rnd(-R, R) * 0.6, from.z + (end.z - from.z) * k + rnd(-R, R) * 0.6, rnd(-2, 2), rnd(0.5, 3), rnd(-2, 2), rnd(0.2, 0.6), rnd(0.08, 0.2), dark ? 0.5 : 1, dark ? 0.2 : rnd(0.6, 0.95), dark ? 1 : 0.25, 1, -0.2, 0.5); }
    },
  };
}

// ---------- ความเร็ว: เส้นแสง / เส้นภาพความเร็ว ----------
export function ribbon(owner: Owner, a: THREE.Vector3, b: THREE.Vector3, h: number, life = 0.7) {
  const d = a.distanceTo(b); if (d < 0.05) return;
  const g = new THREE.Group();
  for (const [y, w] of [[0.85, 0.035], [0.55, 0.09], [0.3, 0.025]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, w * 0.6, d), glowMat(y === 0.55 ? 0xffb020 : 0xffe890, 0.9, 1.8));
    m.position.copy(up(a, h * y)).lerp(up(b, h * y), 0.5); m.lookAt(up(b, h * y)); g.add(m);
  }
  task(owner, (_d, t) => { const o = 0.9 * (1 - t / life); g.children.forEach((c) => { basic(c).opacity = o; }); return t >= life; }, g);
}
export function speedLines(owner: Owner, life: number) {
  const d = wash('repeating-conic-gradient(from 0deg at 50% 52%, rgba(255,236,160,0) 0deg, rgba(255,236,160,0) 5deg, rgba(255,220,110,.75) 5.6deg, rgba(255,236,160,0) 6.4deg, rgba(255,236,160,0) 11deg)');
  d.style.maskImage = d.style.webkitMaskImage = 'radial-gradient(ellipse at 50% 52%, transparent 34%, #000 85%)';
  task(owner, (_d, t) => { d.style.opacity = String(Math.min(1, t * 8) * Math.max(0, 1 - t / life)); d.style.transform = `scale(${1.02 + (Math.floor(t * 24) % 3) * 0.03})`; return t >= life; }, domGuard(d));
}
