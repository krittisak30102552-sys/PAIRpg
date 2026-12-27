// คัตซีน SOLAR AWAKENING / VOID TRANSFORMATION และมุมกล้องจากด้านบน
// ระหว่างคัตซีน โลกของเกมถูกพักทั้งหมด จึงไม่กระทบดาเมจ คูลดาวน์ หรือ AI
import * as THREE from 'three';
import { G, V3, rnd } from '../../core';
import { CLIPS, mkClip, sampleClip, applyPose, flashRig, Animator } from '../../rig';
import type { Spec } from '../../rig';
import { sfx } from '../../audio';
import { standIn, swayHair, endForm } from './form';
import { playCutsceneMusic, pauseCutsceneMusic, stopCutsceneMusic } from './music';
import { CUTIN_ART } from './cutinArt';
import { makeAura, sprite, wash, SUN_WASH, gather, Aura } from './fx';

/** awaken = ท่า X, void = ท่า G ของผู้เล่น, abyss = บอสกลายเป็น Void ถาวรที่ 30% */
type CineKind = 'awaken' | 'void' | 'abyss';
interface Opts { pos: THREE.Vector3; yaw: number; scale: number; actor: THREE.Object3D; onEnd: () => void }
interface Cine {
  kind: CineKind; t: number; dur: number; o: Opts; mode: string; yaw: number;
  scene: THREE.Group; rig: ReturnType<typeof standIn>; anim: Animator; aura: Aura;
  ceil: number; step: (c: Cine, dt: number) => void; cleanup: (() => void)[]; once: Set<string>;
  camPos: THREE.Vector3; camLook: THREE.Vector3; fov: number;
}
let cur: Cine | null = null;
const AWAKEN_SEC = 10;
export const cinemaActive = () => !!cur;

const PREF = 'pai-b-cine-short';
const isShort = () => { try { return localStorage.getItem(PREF) === '1'; } catch { return false; } };

const sm = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const once = (c: Cine, k: string, cond: boolean) => cond && !c.once.has(k) && !!c.once.add(k);

function initPoses() {
  if (CLIPS.so_hover) return;
  const make = (n: string, s: Spec) => (CLIPS[n] = mkClip(1, {}, [[0, s], [1, s]]));
  const legs: Spec = { thighL: [4, 0, 3], shinL: [10, 0, 0], thighR: [-14, 0, -3], shinR: [32, 0, 0], footL: [25, 0, 0], footR: [30, 0, 0] };
  make('so_hover', { ...legs, chest: [-5, 0, 0], head: [4, 0, 0], armL: [-6, 0, 22], armR: [-6, 0, -22], foreL: [-22, 0, 0], foreR: [-22, 0, 0] });
  make('so_burst', { ...legs, chest: [-18, 0, 0], head: [-20, 0, 0], armL: [-12, 0, 84], armR: [-12, 0, -84], foreL: [-12, 0, 0], foreR: [-12, 0, 0] });
}

/** ความสูงเพดาน/คานเหนือจุดต่างๆ (ยิงรังสีครั้งเดียวตอนเริ่มช็อต ไม่ทำทุกเฟรม) */
function ceilingAt(points: THREE.Vector3[]) {
  const solid: THREE.Object3D[] = [];
  G.scene.traverseVisible((o: any) => { if (o.isMesh && !o.material?.transparent && !o.material?.isShaderMaterial) solid.push(o); });
  const ray = new THREE.Raycaster(); let top = G.world.kind === 'lobby' ? 8.5 : 15;
  for (const p of points) {
    ray.set(new V3(p.x, p.y + 3.2, p.z), new V3(0, 1, 0)); ray.far = top;
    const hit = ray.intersectObjects(solid, false)[0]; if (hit) top = Math.min(top, hit.point.y - 0.45);
  }
  return Math.max(3.6, top);
}

/** หันฉากไปด้านที่กล้องมีที่ว่าง เพื่อไม่ให้กล้องทะลุผนัง */
function openYaw(head: THREE.Vector3, want: number) {
  let best = want, score = -1e9;
  for (let i = 0; i < 16; i++) {
    const off = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8), y = want + off;
    const free = G.world.camClip(head, new V3(head.x + Math.sin(y) * 7, head.y - 0.5, head.z + Math.cos(y) * 7));
    const s = Math.min(free, 6) - Math.abs(off) * 0.15;
    if (s > score) { score = s; best = y; }
  }
  return best;
}

export function playCinema(kind: CineKind, o: Opts) {
  abortCinema(); initPoses(); endForm(false);
  const scene = new THREE.Group(); G.scene.add(scene);
  const rig = standIn(false, 'cine'); rig.root.scale.setScalar(o.scale); rig.root.position.copy(o.pos); scene.add(rig.root);
  const H = 1.86 * o.scale;
  const yaw = openYaw(new V3(o.pos.x, o.pos.y + H + 1.6, o.pos.z), o.yaw);
  rig.root.rotation.y = yaw;
  const aura = makeAura(H); scene.add(aura.group);
  o.actor.visible = false;
  rig.root.visible = false; // ไม่ให้ร่างของฉากเองถูกนับเป็นเพดาน
  const ceil = ceilingAt([0, 2, 4].map((d) => new V3(o.pos.x + Math.sin(yaw) * d, o.pos.y, o.pos.z + Math.cos(yaw) * d)));
  rig.root.visible = true;
  const c: Cine = { ceil, kind, t: 0, dur: kind === 'awaken' ? AWAKEN_SEC : kind === 'abyss' ? 7.6 : 7, o, mode: G.mode, yaw, scene, rig, anim: new Animator(), aura, step: kind === 'awaken' ? awaken : kind === 'abyss' ? abyss : voidShift, cleanup: [() => (o.actor.visible = true)], once: new Set(), camPos: G.camera.position.clone(), camLook: G.cam.look.clone(), fov: 50 };
  cur = c; G.cine = { kind: 'solar', t: 0 };
  G.input.keys.clear(); G.input.attackHeld = false; G.input.blockHeld = false;
  // ซ่อนศัตรูที่อาจบังกล้อง
  for (const e of G.enemies) if (e.rig?.root && e.rig.root !== o.actor && e.rig.root.visible) { e.rig.root.visible = false; c.cleanup.push(() => (e.rig.root.visible = true)); }
  overlay(c);
  sfx(kind === 'awaken' ? 'levelup' : 'bossroar');
  if (kind === 'awaken') playCutsceneMusic(); // หยุดเองเมื่อคัตซีนจบ/ข้าม/ยกเลิก
  stepCinema(0);
}

/** แถบภาพยนตร์ ชื่อฉาก ปุ่มข้าม และซ่อน HUD ชั่วคราว */
function overlay(c: Cine) {
  const style = document.createElement('style');
  style.textContent = '#ui > *:not(.solar-cine){visibility:hidden !important}';
  const root = document.createElement('div'); root.className = 'solar-cine';
  root.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:30;overflow:hidden';
  const bar = 'position:absolute;left:0;right:0;height:8%;background:#000';
  const title = c.kind === 'awaken' ? ['SENTRY', 'THE POWER OF ONE MILLION SUNS', '#ffe59a'] : c.kind === 'abyss' ? ['THE VOID', 'ไม่มีทางกลับอีกแล้ว', '#c9a4ff'] : ['THE VOID', 'VOID TRANSFORMATION', '#c9a4ff'];
  // ภาพคัตอินแบบคอมิก: พื้นหลังเบลอเต็มจอ + กรอบภาพกลางจอ
  const art = c.kind === 'awaken' ? `<div data-art style="position:absolute;inset:0;opacity:0;overflow:hidden;background:#1a0c00">
      <img src="${CUTIN_ART}" alt="" style="position:absolute;inset:-6%;width:112%;height:112%;object-fit:cover;filter:blur(22px) brightness(.55) saturate(1.3)">
      <img data-face src="${CUTIN_ART}" alt="SENTRY" style="position:absolute;left:50%;top:50%;height:100%;max-width:100%;object-fit:cover;object-position:50% 25%;transform:translate(-50%,-50%);box-shadow:0 0 60px 18px rgba(255,190,40,.65)"></div>` : '';
  root.innerHTML = `${art}<div style="${bar};top:0"></div><div style="${bar};bottom:0"></div>
    <div data-title style="position:absolute;left:12px;right:12px;bottom:12%;text-align:center;opacity:0;text-shadow:0 2px 12px #000,0 0 22px #000">
      <div style="font:900 clamp(28px,7vw,58px)/1 Georgia,serif;letter-spacing:.22em;color:${title[2]}">${title[0]}</div>
      <div style="font:700 clamp(10px,2.4vw,16px)/1.8 system-ui;letter-spacing:.3em;color:#fff">${title[1]}</div></div>`;
  const btn = (label: string, css: string, fn: (b: HTMLButtonElement) => void) => {
    const b = document.createElement('button'); b.textContent = label;
    b.style.cssText = `position:absolute;pointer-events:auto;touch-action:manipulation;top:calc(8% + 10px);${css};padding:8px 16px;border-radius:20px;border:1px solid rgba(255,255,255,.55);background:rgba(0,0,0,.55);color:#fff;font:700 13px system-ui`;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fn(b); });
    b.addEventListener('mousedown', (e) => e.stopPropagation()); b.addEventListener('touchstart', (e) => e.stopPropagation());
    root.appendChild(b);
  };
  btn('ข้าม ⏭', 'right:12px', () => finish());
  const label = () => (isShort() ? 'คัตซีน: เร็ว' : 'คัตซีน: เต็ม');
  btn(label(), 'left:12px', (b) => { try { localStorage.setItem(PREF, isShort() ? '0' : '1'); } catch { /* ไม่มี storage */ } b.textContent = label(); });
  const ui = document.getElementById('ui')!; style.className = 'solar-cine';
  const tint = wash(SUN_WASH), flash = wash('#fff'); tint.classList.add('solar-cine'); flash.classList.add('solar-cine'); flash.style.mixBlendMode = 'normal';
  ui.append(style, tint, flash, root);
  (c as any).ui = { title: root.querySelector('[data-title]') as HTMLElement, art: root.querySelector('[data-art]') as HTMLElement | null, face: root.querySelector('[data-face]') as HTMLElement | null, tint, flash };
  c.cleanup.push(() => { style.remove(); root.remove(); tint.remove(); flash.remove(); });
}
const uiOf = (c: Cine) => (c as any).ui as { title: HTMLElement; art: HTMLElement | null; face: HTMLElement | null; tint: HTMLElement; flash: HTMLElement };

function teardown(c: Cine) {
  stopCutsceneMusic();
  c.cleanup.forEach((f) => f());
  G.scene.remove(c.scene);
  c.scene.remove(c.rig.root); // ร่างถูกแคชไว้ใช้ซ้ำ
  c.scene.traverse((x: any) => { x.geometry?.dispose(); x.material?.dispose?.(); });
  if (G.cine?.kind === 'solar') G.cine = null;
  cur = null;
}
export function abortCinema() { if (cur) teardown(cur); }
function finish() {
  const c = cur; if (!c) return;
  const color = c.kind === 'awaken' ? '#ffe7a0' : '#14002a';
  returnBlend(c.camPos, c.camLook);
  teardown(c);
  // แสงค้างแล้วค่อยๆ จางกลับสู่เกม
  const d = wash(color); d.style.mixBlendMode = 'normal'; d.style.opacity = '.85'; d.style.transition = 'opacity .9s ease-out';
  requestAnimationFrame(() => requestAnimationFrame(() => (d.style.opacity = '0'))); setTimeout(() => d.remove(), 1100);
  c.o.onEnd();
}

export function stepCinema(rdt: number) {
  const c = cur; if (!c) return;
  if (G.mode !== c.mode || G.pl.dead) { abortCinema(); return; }
  if (G.paused !== !!(c as any).paused) { (c as any).paused = !!G.paused; pauseCutsceneMusic(!!G.paused); }
  const dt = G.paused ? 0 : Math.min(rdt, 1 / 20) * (isShort() ? 2.4 : 1);
  c.t += dt;
  c.step(c, dt);
  c.anim.update(dt); applyPose(c.rig, c.anim.cur);
  c.rig.extra?.(dt, Math.sin(c.t * 1.3) * 2, 3.5, 0, c.t);
  c.rig.root.updateMatrixWorld(true);
  if (c.t >= c.dur) finish();
}
/** วางกล้องตามคัตซีน (เรียกแทน updateCamera) */
export function cinemaCamera(camera: THREE.PerspectiveCamera) {
  const c = cur; if (!c) return;
  camera.position.copy(c.camPos); camera.lookAt(c.camLook); camera.fov = c.fov; camera.updateProjectionMatrix();
}

/** ตั้งช็อต: ระยะ/มุมรอบจุดมอง พร้อมกันทะลุผนัง พื้น และเพดาน */
function shot(c: Cine, look: THREE.Vector3, dist: number, angle: number, rise: number, fov: number) {
  const aspect = G.camera.aspect || 1.6; const d = dist * c.o.scale * Math.max(1, 0.85 / aspect);
  const a = c.yaw + angle;
  const want = new V3(look.x + Math.sin(a) * d, look.y + rise * c.o.scale, look.z + Math.cos(a) * d);
  const len = look.distanceTo(want), ok = G.world.camClip(look, want);
  if (ok < len) want.sub(look).setLength(Math.max(0.55, ok)).add(look);
  want.y = Math.min(c.ceil, Math.max(c.o.pos.y + 0.3, want.y));
  c.camPos.copy(want); c.camLook.copy(look); c.fov = fov;
}
const headPos = (c: Cine) => { const p = c.rig.j.head.getWorldPosition(new V3()); p.y += 0.11 * c.o.scale; return p; };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
function pose(c: Cine, name: string, fade: number) { c.anim.set(name, fade); sampleClip(CLIPS[name], 0, c.anim.tgt); }

// ---------- X : SOLAR AWAKENING ----------
function awaken(c: Cine, dt: number) {
  // ไทม์ไลน์เดิมออกแบบไว้ 7.4 วิ ยืดให้เต็ม 10 วิ
  const t = c.t * (7.4 / AWAKEN_SEC), s = c.o.scale, ui = uiOf(c);
  if (ui.art && ui.face) {
    ui.art.style.opacity = String(sm(2.7, 3.1, t) * (1 - sm(4.7, 5.1, t)));
    ui.face.style.transform = `translate(-50%,-50%) scale(${1 + sm(2.7, 5.1, t) * 0.14})`;
  }
  const hover = Math.max(0.2, Math.min(4.2 * s, c.ceil - 2.4 * s)) * sm(0, 2.4, t) + 0.4 * s + Math.sin(t * 2.4) * 0.04;
  c.rig.root.position.y = c.o.pos.y + hover;
  pose(c, t < 5.1 ? 'so_hover' : 'so_burst', t < 5.1 ? 0.01 : 0.28);
  swayHair(c.rig, t, 0.55 + sm(2, 4.4, t) * 0.75);
  flashRig(c.rig, 0.02 + sm(3, 5.3, t) * 0.08 + sm(4.8, 5.3, t) * 0.18, 0xff8a18);
  const chest = new V3(c.o.pos.x, c.rig.root.position.y + 1.2 * s, c.o.pos.z), head = headPos(c);
  c.aura.group.position.copy(chest); c.aura.tick(dt, t, 0.55 - sm(1.6, 2.6, t) * 0.43 + sm(4.5, 5.4, t) * 0.88);
  c.aura.group.visible = t < 2.4 || t > 4.3; // ช่วงโคลสอัปไม่ให้วงแหวน/แสงบังใบหน้า

  // แสงย้อนหลังศีรษะ (ทอง + ขาว) ค่อยๆ สว่าง
  if (once(c, 'halo', true)) {
    const gold = sprite(0xffa81e, 1.25, 0), white = sprite(0xfff4d0, 1.1, 0), rays = sprite(0xffd45a, 1.2, 0, true); c.scene.add(gold, white, rays);
    (c as any).halo = { gold, white, rays };
  }
  const h = (c as any).halo; const back = new V3(-Math.sin(c.yaw) * 0.45 * s, 0, -Math.cos(c.yaw) * 0.45 * s);
  const glow = sm(1.8, 4.4, t);
  h.gold.position.copy(head).add(back); h.gold.scale.setScalar((0.8 + glow * 1.3) * s); h.gold.material.opacity = 0.2 + glow * 0.45;
  h.white.position.copy(head).add(back).add(new V3(Math.cos(c.yaw) * 0.22 * s, 0.14 * s, -Math.sin(c.yaw) * 0.22 * s)); h.white.scale.setScalar((0.35 + glow * 0.8) * s); h.white.material.opacity = glow * 0.6;
  h.rays.position.copy(head).add(back); h.rays.scale.setScalar((1 + glow * 2.2) * s); h.rays.material.opacity = glow * 0.38; h.rays.material.rotation = t * 0.18;

  // กล้อง: เคลื่อนขึ้นหา → ซูมหน้าช้าๆ → ค้าง → ถอยออก
  if (t < 1.8) { const k = sm(0, 1.8, t); shot(c, chest, mix(6.2, 3.2, k), mix(0.7, 0.3, k), mix(-2.6, -0.3, k), mix(55, 45, k)); }
  else if (t < 3.3) { const k = sm(1.8, 3.3, t); shot(c, chest.clone().lerp(head, k), mix(3.2, 1.0, k), mix(0.3, -0.24, k), mix(-0.3, -0.02, k), mix(45, 29, k)); }
  else if (t < 4.5) { const k = sm(3.3, 4.5, t); shot(c, head, mix(1.0, 0.84, k), mix(-0.24, -0.14, k), -0.02, mix(29, 27, k)); }
  else { const k = sm(4.5, 5.6, t); shot(c, head.clone().lerp(chest, k), mix(0.84, 6.4, k), mix(-0.14, 0.05, k), mix(-0.02, 0.5, k), mix(27, 56, k)); }

  ui.title.style.opacity = String(sm(2.6, 3.3, t) * (1 - sm(4.6, 5.1, t)));
  if ((t > 1.2 && t < 2.2) || (t > 4.4 && t < 5.2)) gather(chest, 2.6 * s, 3);

  // ปลดปล่อยพลังดวงอาทิตย์เต็มจอ
  if (once(c, 'burst', t >= 5.3)) {
    sfx('boom'); G.shake = 1;
    const sun = sprite(0xffc02a, 1.7, 1), corona = sprite(0xffe08a, 1.4, 1, true), dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff9a10).multiplyScalar(1.2), transparent: true, opacity: 0.45, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    const waves = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 6, 72), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd860).multiplyScalar(1.8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); c.scene.add(m); return m; });
    c.scene.add(sun, corona, dome); (c as any).nova = { sun, corona, dome, waves };
    for (let i = 0; i < 140; i++) { const a = rnd(0, 6.283), b = rnd(-1, 1.3), v = rnd(5, 16); G.fx.add.emit(chest.x, chest.y, chest.z, Math.cos(a) * v, b * v * 0.6, Math.sin(a) * v, rnd(0.6, 1.4), rnd(0.12, 0.35), 1, rnd(0.6, 1), rnd(0.1, 0.6), 1, 0, 0.6); }
  }
  const n = (c as any).nova;
  if (n) {
    const k = sm(5.3, 6.9, t);
    n.sun.position.copy(chest); n.sun.scale.setScalar(1 + k * 22); n.sun.material.opacity = 1 - k * 0.45;
    n.corona.position.copy(chest); n.corona.scale.setScalar(2 + k * 34); n.corona.material.rotation = t * 0.6;
    n.dome.position.copy(chest); n.dome.scale.setScalar(0.5 + k * 30); n.dome.material.opacity = 0.5 * (1 - k * 0.6);
    n.waves.forEach((m: THREE.Mesh, i: number) => { const w = sm(5.3 + i * 0.22, 6.6 + i * 0.3, t); m.position.copy(chest); m.rotation.x = Math.PI / 2; m.scale.setScalar(0.1 + w * (14 + i * 5)); (m.material as THREE.MeshBasicMaterial).opacity = w > 0 ? 1 - w : 0; });
  }
  ui.tint.style.opacity = String(sm(2.2, 4.4, t) * 0.18 + sm(5.3, 6, t) * 0.7);
  ui.flash.style.background = 'radial-gradient(circle, #fff 0%, #fff0b0 45%, #ffb820 100%)';
  ui.flash.style.opacity = String(Math.max(sm(5.25, 5.35, t) * (1 - sm(5.35, 5.8, t)) * 0.9, sm(6.5, 7.35, t)));
}

// ---------- G : VOID TRANSFORMATION ----------
function voidShift(c: Cine, dt: number) {
  const t = c.t, s = c.o.scale, ui = uiOf(c);
  if (once(c, 'mats', true)) {
    const mats = new Set<THREE.MeshStandardMaterial>();
    c.rig.root.traverse((x: any) => { if (x.isMesh && x.material?.isMeshStandardMaterial) mats.add(x.material); });
    const saved = [...mats].map((m) => ({ m, col: m.color.clone(), metal: m.metalness, env: m.envMapIntensity }));
    const eyeCol = c.rig.eyes.color.clone(), eyeBlend = c.rig.eyes.blending;
    const eyeMeshes: THREE.Object3D[] = []; c.rig.j.head.children.forEach((o: any) => { if (o.material === c.rig.eyes) eyeMeshes.push(o); });
    const eyeScale = eyeMeshes.map((e) => e.scale.clone());
    (c as any).m = { saved, eyeMeshes, eyeScale };
    c.cleanup.push(() => {
      saved.forEach((v) => { v.m.color.copy(v.col); v.m.metalness = v.metal; v.m.envMapIntensity = v.env; });
      c.rig.eyes.color.copy(eyeCol); c.rig.eyes.blending = eyeBlend; c.rig.eyes.opacity = 0; c.rig.eyes.needsUpdate = true;
      eyeMeshes.forEach((e, i) => e.scale.copy(eyeScale[i])); flashRig(c.rig, 0);
    });
  }
  const m = (c as any).m;
  const swapped = c.once.has('swap');
  const baseY = c.o.pos.y + (0.5 + sm(4.6, 6.4, t) * 0.5) * s + Math.sin(t * 2) * 0.05;
  c.rig.root.position.y = baseY;
  pose(c, t < 4.5 ? 'so_hover' : 'so_burst', t < 4.5 ? 0.01 : 0.7);
  swayHair(c.rig, t, 0.8);
  const chest = new V3(c.o.pos.x, baseY + 1.2 * s, c.o.pos.z), head = headPos(c);
  const gold = 1 - sm(2.2, 3.5, t), dark = sm(2.8, 4.3, t);

  if (!swapped) {
    // ดวงตาเป็นสีดำสนิท
    const k = sm(1.4, 2.5, t);
    c.rig.eyes.blending = THREE.NormalBlending; c.rig.eyes.color.setRGB(0, 0, 0); c.rig.eyes.opacity = k;
    m.eyeMeshes.forEach((e: THREE.Object3D, i: number) => e.scale.set(m.eyeScale[i].x * (1 + k * 0.45), m.eyeScale[i].y * (1 + k), m.eyeScale[i].z * (1 + k * 0.6)));
    for (const v of m.saved) { v.m.color.copy(v.col).multiplyScalar(1 - dark * 0.975); v.m.metalness = v.metal * (1 - dark); v.m.envMapIntensity = v.env * (1 - dark * 0.9); }
    flashRig(c.rig, gold * 0.1, 0xffa828);
  }
  c.aura.group.position.copy(chest); c.aura.tick(swapped ? 0 : dt, t, gold * 0.85);
  c.aura.group.visible = gold > 0.01;

  // เงาและอนุภาคแห่งความว่างเปล่าคืบคลานจากด้านล่างขึ้นมา
  if (t > 2 && dt > 0) {
    const reach = sm(2, 4.4, t) * 1.95 * s;
    for (let i = 0; i < (G.input.touch ? 3 : 6); i++) {
      const a = rnd(0, 6.283), r = rnd(0.18, 0.6) * s;
      G.fx.norm.emit(chest.x + Math.cos(a) * r, baseY + rnd(0, reach), chest.z + Math.sin(a) * r, -Math.cos(a) * 0.3, rnd(0.4, 1.3), -Math.sin(a) * 0.3, rnd(0.4, 0.9), rnd(0.07, t < 4.4 ? 0.2 : 0.4) * s, 0.015, 0, 0.03, 0.8, -0.2, 0.8);
      if (i % 2) G.fx.add.emit(chest.x + Math.cos(a) * r * 2, baseY + rnd(0, reach), chest.z + Math.sin(a) * r * 2, -Math.cos(a) * 0.8, rnd(0.2, 1), -Math.sin(a) * 0.8, rnd(0.5, 1), 0.08 * s, 0.45, 0.1, 1, 1, 0, 0.5);
    }
  }

  // สลับเป็นร่าง Void เต็มตัว (โมเดลเดิมของเกม)
  if (once(c, 'swap', t >= 4.5)) {
    const v = standIn(true, 'cine'); v.root.scale.setScalar(s * 1.12); v.root.position.copy(c.rig.root.position); v.root.rotation.y = c.yaw;
    c.scene.remove(c.rig.root); c.scene.add(v.root);
    const golden = c.rig; c.cleanup.push(() => c.scene.remove(v.root), () => flashRig(golden, 0));
    c.rig = v; c.anim = new Animator(); c.anim.set('so_hover', 0.01); sampleClip(CLIPS.so_hover, 0, c.anim.tgt);
    const back = sprite(0x6a22d8, 1.4, 0.7), rays = sprite(0x8a40ff, 1.1, 0.4, true); c.scene.add(back, rays); (c as any).vg = { back, rays };
    sfx('boom'); G.shake = 0.8;
  }
  const vg = (c as any).vg;
  if (vg) {
    const b = new V3(-Math.sin(c.yaw) * 0.8 * s, 0, -Math.cos(c.yaw) * 0.8 * s);
    vg.back.position.copy(chest).add(b); vg.back.scale.setScalar((3 + Math.sin(t * 7) * 0.15) * s); vg.rays.position.copy(vg.back.position); vg.rays.scale.setScalar(5 * s); vg.rays.material.rotation = -t * 0.3;
  }

  if (t < 1.5) { const k = sm(0, 1.5, t); shot(c, chest.clone().lerp(head, k), mix(3.4, 0.95, k), mix(0.45, 0.18, k), mix(0.1, 0, k), mix(46, 28, k)); }
  else if (t < 4.5) { const k = sm(1.5, 4.5, t); shot(c, head, mix(0.95, 1.2, k), mix(0.18, -0.2, k), 0, mix(28, 31, k)); }
  else { const k = sm(4.5, 5.9, t); shot(c, head.clone().lerp(new V3(chest.x, chest.y - 0.2 * s, chest.z), sm(4.5, 5.4, t)), mix(1.5, 4.6, k), mix(-0.2, 0.12, k), mix(0, -0.35, k), mix(32, 48, k)); }

  ui.tint.style.background = 'radial-gradient(ellipse at center, rgba(0,0,0,0) 35%, rgba(28,0,55,.95) 100%)';
  ui.tint.style.mixBlendMode = 'normal'; ui.tint.style.opacity = String(sm(2.2, 3.8, t));
  ui.title.style.opacity = String(sm(5.3, 5.9, t));
  ui.flash.style.background = '#05000c';
  ui.flash.style.opacity = String(Math.max(sm(4.3, 4.5, t) * (1 - sm(4.5, 4.9, t)), sm(6.7, 7, t) * 0.85));
}

// ---------- 30% : ABYSS — ความมืดกลืนร่างถาวร ----------
function abyss(c: Cine, dt: number) {
  voidShift(c, dt); // ใช้ช็อตและการสลับร่างเดียวกับ Void เดิม แล้วเพิ่มการระเบิดความมืดหลังสลับร่าง
  const t = c.t, s = c.o.scale, ui = uiOf(c), p = c.o.pos;
  if (once(c, 'rings', t >= 4.5)) {
    const rings = [0, 1, 2, 3].map(() => {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x9a40ff).multiplyScalar(1.8), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.rotation.x = -Math.PI / 2; m.position.set(p.x, p.y + 0.12, p.z); c.scene.add(m); return m;
    });
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ color: 0x030008, transparent: true, opacity: 0.85, depthWrite: false }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(p.x, p.y + 0.08, p.z); c.scene.add(pool);
    (c as any).ab = { rings, pool }; G.world.setDark?.(true);
    c.cleanup.push(() => { if (c.t < 4.5) G.world.setDark?.(false); });
  }
  const ab = (c as any).ab;
  if (ab) {
    ab.pool.scale.setScalar(0.1 + sm(4.5, 6.2, t) * 7 * s);
    ab.rings.forEach((m: THREE.Mesh, i: number) => {
      const k = sm(4.6 + i * 0.45, 6.0 + i * 0.45, t); m.scale.setScalar(0.2 + k * (8 + i * 4));
      (m.material as THREE.MeshBasicMaterial).opacity = k > 0 ? 1 - k : 0;
    });
    if (dt > 0 && t < 7) G.shake = Math.max(G.shake, 0.3);
  }
  ui.flash.style.opacity = String(Math.max(sm(4.3, 4.5, t) * (1 - sm(4.5, 4.9, t)), sm(7.3, 7.6, t) * 0.85));
}

// ---------- มุมกล้องพิเศษระหว่างเล่น (ผสมกับกล้องปกติ) ----------
let view: { left: number; get: () => { pos: THREE.Vector3; look: THREE.Vector3 }; rate: number } | null = null;
let weight = 0; const vPos = new V3(), vLook = new V3();

function returnBlend(pos: THREE.Vector3, look: THREE.Vector3) { view = null; vPos.copy(pos); vLook.copy(look); weight = 1; }
/** มุมมองจากด้านบน ครอบตัวละครและเป้าหมาย */
export function topView(hero: THREE.Vector3, target: THREE.Vector3, seconds: number) {
  const pos = new V3(), look = new V3();
  const ceil = ceilingAt([0, 0.5, 1].map((k) => hero.clone().lerp(target, k)));
  view = {
    left: seconds, rate: 11,
    get: () => {
      look.copy(hero).lerp(target, 0.6); look.y = 0.4;
      const span = Math.hypot(target.x - hero.x, target.z - hero.z);
      const want = (9 + span * 0.45) * Math.max(1, 0.8 / (G.camera.aspect || 1));
      const h = Math.min(ceil, want), back = Math.max(h * 0.3, Math.min(8, Math.sqrt(Math.max(0, want * want - h * h)))); // เพดานต่ำ: ถอยหลังแทน
      const yaw = G.cam.yaw; pos.set(look.x + Math.sin(yaw) * back, h, look.z + Math.cos(yaw) * back);
      const from = new V3(look.x, 2, look.z), len = from.distanceTo(pos), ok = G.world.camClip(from, pos);
      if (ok < len) { pos.sub(from).setLength(ok).add(from); pos.y = Math.max(pos.y, Math.min(6, ceil)); }
      return { pos, look };
    },
  };
}
export function resetView() { view = null; weight = 0; }
export function applyView(camera: THREE.PerspectiveCamera, rdt: number) {
  if (G.mode === 'menu') { resetView(); return; }
  if (G.paused) rdt = 0;
  if (view) {
    view.left -= rdt; const v = view.get();
    if (weight < 0.01) { vPos.copy(v.pos); vLook.copy(v.look); } else { vPos.lerp(v.pos, Math.min(1, rdt * 8)); vLook.lerp(v.look, Math.min(1, rdt * 8)); }
    weight += (1 - weight) * Math.min(1, rdt * view.rate);
    if (view.left <= 0) view = null;
  } else weight = Math.max(0, weight - rdt * (0.35 + weight * 3));
  if (weight <= 0) return;
  const k = weight * weight * (3 - 2 * weight);
  camera.position.lerp(vPos, k);
  const look = G.cam.look.clone().lerp(vLook, k); camera.lookAt(look);
}
