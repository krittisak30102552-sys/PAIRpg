// Model Viewer: หมุน 360° พื้นหลังเทา — /viewer?m=sentry|void|doom&a=มุมองศา&face=1
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildHero } from './heroModels';
import { buildDoom } from './doomModel';
import { triCount } from './geo';

export function startViewer(host: HTMLElement) {
  const q = new URLSearchParams(location.search);
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x808080);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.45;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 0.8));
  const key = new THREE.DirectionalLight(0xfff2e0, 2.0); key.position.set(2, 3, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0xdde6ff, 1.0); rim.position.set(-3, 2, -4); scene.add(rim);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 50); const orbit = new OrbitControls(cam, renderer.domElement);
  const bar = document.createElement('div'); bar.style.cssText = 'position:absolute;left:8px;top:8px;display:flex;flex-wrap:wrap;gap:6px;font:14px sans-serif;z-index:2;color:#fff'; host.appendChild(bar);
  const info = document.createElement('div'); info.style.cssText = 'position:absolute;left:8px;bottom:8px;font:14px sans-serif;color:#fff;text-shadow:0 1px 2px #000'; host.appendChild(info);
  let cur: THREE.Object3D | null = null, name = q.get('m') || 'sentry', angle = +(q.get('a') || 0), spin = false;
  const face = q.get('face') === '1';
  const view = () => {
    const doom = name === 'doom'; const h = name === 'void' ? 2.42 : doom ? 3.75 : 1.88;
    const target = new THREE.Vector3(0, face ? (doom ? 2.0 : h * 0.91) : h * 0.5, 0);
    const d = face ? (doom ? 2.0 : 1.25) : h / (2 * Math.tan((15 * Math.PI) / 180)) * 1.14;
    const a = (angle * Math.PI) / 180; cam.position.set(Math.sin(a) * d, target.y + (doom && !face ? 0.5 : 0), Math.cos(a) * d); orbit.target.copy(target); orbit.update();
  };
  const show = (n: string) => {
    name = n; if (cur) scene.remove(cur);
    if (n === 'doom') cur = buildDoom(); else { const r = buildHero(n === 'void'); if (n === 'void') r.root.scale.setScalar(1.3); else r.eyes.opacity = 0; cur = r.root; }
    scene.add(cur); info.textContent = `${n === 'doom' ? 'ด็อกเตอร์ดูม + บัลลังก์' : n === 'void' ? 'The Void' : 'เซนทรี'} · สามเหลี่ยม ${triCount(cur).toLocaleString()} · ลากเพื่อหมุน 360°`; view();
  };
  const btn = (label: string, fn: () => void) => { const b = document.createElement('button'); b.textContent = label; b.style.cssText = 'padding:6px 12px;border-radius:6px;border:1px solid #fff8;background:#222a;color:#fff'; b.onclick = fn; bar.appendChild(b); };
  if (!q.get('clean')) {
    btn('เซนทรี', () => show('sentry')); btn('The Void', () => show('void')); btn('ด็อกเตอร์ดูม', () => show('doom'));
    for (const [l, a] of [['หน้า', 0], ['ข้าง', 90], ['หลัง', 180]] as const) btn(l, () => { angle = a; spin = false; view(); });
    btn('หมุนอัตโนมัติ', () => (spin = !spin));
    const back = document.createElement('a'); back.href = (process.env.NEXT_PUBLIC_BASE_PATH ?? '') + '/'; back.textContent = '← กลับเกม'; back.style.cssText = 'color:#fff;padding:6px'; bar.appendChild(back);
  } else info.style.display = 'none';
  const resize = () => { const w = host.clientWidth, h = host.clientHeight; renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize(); show(name);
  let raf = 0; const loop = () => { raf = requestAnimationFrame(loop); if (spin && cur) cur.rotation.y += 0.01; orbit.update(); renderer.render(scene, cam); }; loop();
  return () => { cancelAnimationFrame(raf); removeEventListener('resize', resize); renderer.dispose(); host.innerHTML = ''; };
}
