import { resetExit, onVictory, updateExit, requestReturn, flushPending, claimPending } from './pai/exit';
import { openDoomMenu } from './pai/overlay';
import { resetPlayerPower } from './pai/playerPower';
import { updateVfx } from './pai/vfx';
import { cinemaActive, stepCinema, cinemaCamera, applyView } from './pai/solar/cinema';
import { updateForm } from './pai/solar/form';
import { buildArena } from './pai/arena';
import { makeEnvironments } from './envmap';
import { initDebug } from './pai/debug';
import { warmSkillShaders } from './pai/shaderWarm';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { G, V3, clamp, damp, dampAng, rnd } from './core';
import { buildLobby, buildDungeon, World } from './world';
import { FX } from './fx';
import { createPlayer, updatePlayer, hurtPlayer, killPlayer, setWeaponLook, refreshPlayerAppearance, rebuildPlayerRig, attackPressed, attackReleased, startBlock, endBlock, dodgePressed, jumpPressed, useSkill, toggleLock, toggleWeapon, canControl } from './player';
import { updateWeaponFx, resetWeaponFx, activeTasks } from './weaponSkills';
import { syncWeaponModel } from './weaponModels';
import { weaponDef, weaponType } from './weapons';
import { spawnEnemy, updateEnemy, updateHazards, updateBars, damageEnemy, clearEnemies, bossPhase, reflectDamage, Enemy } from './enemy';
import { buildHumanoid, applyPose, Animator, locoPose, setOutlines, updateSecondary, setAppearance, setSwordHand, metal, toon, glow, JI } from './rig';
import * as S from './state';
import { DIFFS, CFG, RARITIES, BOONS, BOSSES, ENEMIES, ROOM_NAMES, APPEARANCE, PASSIVE_KEYS } from './data';
import { initAudio, sfx, setAmbient, setPortalHum } from './audio';
import { createUI } from './ui';

let renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, composer: EffectComposer, bloom: UnrealBloomPass, grade: ShaderPass, fxaa: ShaderPass;
let canvas: HTMLCanvasElement; let lobby: World;
let envs: ReturnType<typeof makeEnvironments>;
function showGraphicsError(title: string, detail: string) {
  let panel = document.getElementById('graphics-error');
  if (!panel) {
    panel = document.createElement('div');
    panel.id = 'graphics-error';
    panel.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;justify-content:center;gap:12px;padding:24px;background:#080d18;color:#fff;font:16px/1.5 system-ui;white-space:pre-wrap;overflow:auto';
    document.body.appendChild(panel);
  }
  panel.textContent = title + '\n\n' + detail + '\n\nลองเปิดด้วย Chrome เวอร์ชันล่าสุดและรีโหลดหน้าอีกครั้ง';
}
let W = 1280, H = 720; let fps = 60, fpsAcc = 0, fpsN = 0, lowT = 0;
const clock = new THREE.Clock();
const mobileRenderFallback = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
  || (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);

const GRADE = {
  uniforms: { tDiffuse: { value: null }, vig: { value: 0.38 }, tint: { value: new THREE.Vector3(1, 1, 1) }, sat: { value: 1.08 }, con: { value: 1.06 }, hurt: { value: 0 }, dim: { value: 0 }, flash: { value: new THREE.Vector4(1, 1, 1, 0) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float vig; uniform vec3 tint; uniform float sat; uniform float con; uniform float hurt; uniform float dim; uniform vec4 flash; varying vec2 vUv;
  void main(){ vec4 c=texture2D(tDiffuse,vUv); float l=dot(c.rgb,vec3(.299,.587,.114)); c.rgb=mix(vec3(l),c.rgb,sat); c.rgb=(c.rgb-.18)*con+.18; c.rgb*=tint;
    float hl=smoothstep(.15,.85,l); c.rgb*=mix(vec3(.95,.98,1.07),vec3(1.05,1.01,.95),hl); /* เงาอมน้ำเงิน ไฮไลต์อมทอง */
    c.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; /* ลดแถบสี */
    float d=distance(vUv,vec2(.5)); float v=smoothstep(.32,.9,d); c.rgb*=1.-v*vig; c.rgb=mix(c.rgb,vec3(.7,.02,.04)*max(l,.2)*2.,hurt*v*1.4); c.rgb*=1.-dim; c.rgb=mix(c.rgb,flash.rgb*1.5,flash.a); gl_FragColor=c; }`,
};

// ====================== Setup ======================
export function startGame(root: HTMLElement) {
  window.addEventListener('error', (event) => showGraphicsError('เกมพบข้อผิดพลาด', event.message || 'Unknown error'));
  window.addEventListener('unhandledrejection', (event) => showGraphicsError('เกมเริ่มทำงานไม่สำเร็จ', String(event.reason?.message || event.reason || 'Unknown rejection')));
  const ui = createUI(root); G.ui = ui;
  canvas = document.createElement('canvas'); canvas.id = 'gl'; root.prepend(canvas);
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: mobileRenderFallback, alpha: false, depth: true, stencil: false, powerPreference: mobileRenderFallback ? 'low-power' : 'high-performance' });
  } catch (error) {
    showGraphicsError('อุปกรณ์เริ่มระบบกราฟิก 3D ไม่สำเร็จ', String((error as Error)?.message || error));
    throw error;
  }
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    showGraphicsError('การ์ดจอหยุดทำงานชั่วคราว', 'WebGL context lost — กรุณารีโหลดหน้าเกม');
  }, false);
  renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene(); G.scene = scene; G.renderer = renderer;
  camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.1, 500); G.camera = camera;
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.3;
  envs = makeEnvironments(pm);
  G.fx = new FX(scene, ui.floatLayer);
  S.backupLegacySave(); S.backupV5Save();
  const sv = S.loadSave(); G.save = sv || S.defaultSave(); G.hasSave = !!sv;
  if (sv) {
    try {
      const migrationKey = 'pai_b_quality_migration_v1';
      if (!localStorage.getItem(migrationKey)) {
        if (G.save.settings.quality === 2) G.save.settings.quality = 1;
        localStorage.setItem(migrationKey, '1');
        S.writeSave(G.save);
      }
    } catch { /* storage may be unavailable */ }
  }
  G.cam = { yaw: 0, pitch: 0.28, zoom: 1, dist: 4.7, sh: 0, focus: new V3(), clip: 6, shakeOff: new V3(), pos: new V3(), look: new V3(), fov: 68 };
  G.input.sens = G.save.settings.sens;
  lobby = buildLobby(); G.lobby = lobby; setWorld(lobby);
  createPlayer(); G.recalc(true); setWeaponLook(); refreshPlayerAppearance();
  buildPreview();
  applyQuality(G.save.settings.quality);
  resize(); window.addEventListener('resize', resize);
  setupInput();
  G.mode = 'menu'; placeMenuHero(); ui.showMenu();
  // dummy ฝึกซ้อม
  spawnLobbyDummy();
  bindGlobals(); initDebug();
  setInterval(() => { if (G.mode === 'lobby' || (G.mode === 'dungeon' && false)) G.saveGame(); }, 20000);
  window.addEventListener('beforeunload', () => { if (G.mode === 'lobby') G.saveGame(); });
  clock.start(); requestAnimationFrame(loop);
  (window as any).__G = G; (window as any).__S = S;
}

// Free GPU memory of a finished dungeon (materials, textures, geometries). Three.js re-uploads on demand if
// something shared (e.g. a cached geometry) is used again, so this is safe and prevents leaks across runs.
function disposeWorld(w: World) {
  const seen = new Set<any>();
  w.group.traverse((o: any) => {
    if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); }
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      if (!m || seen.has(m)) continue; seen.add(m);
      for (const k in m) { const v = m[k]; if (v && v.isTexture && !seen.has(v)) { seen.add(v); v.dispose(); } }
      m.dispose();
    }
  });
}
// Compile shaders for the current scene while the screen is still black so the first visible frames don't hitch.
async function warmUp() {
  try {
    // shader ของฉากที่วาดผ่าน composer (render target แบบ linear) เป็นคนละโปรแกรมกับวาดลงจอตรง ต้องคอมไพล์ให้ตรงปลายทาง
    renderer.setRenderTarget(composer ? composer.readBuffer : null);
    warmSkillShaders(renderer, camera, scene);
    const job = renderer.compileAsync(scene, camera);
    renderer.setRenderTarget(null);
    await Promise.race([job, new Promise((r) => setTimeout(r, 2500))]);
  } catch { renderer.setRenderTarget(null); /* compile on first render instead */ }
}

// ---- Adaptive resolution: trade a little sharpness for steady frame time, and win it back when there is headroom ----
const SCALE_MIN = 0.7;
let renderScale = 1, scaleCap = 1, highT = 0, lastUpAt = -1e9;
function pixelRatioFor(level: number) {
  const dpr = window.devicePixelRatio || 1;
  const limit = mobileRenderFallback ? 1.25 : [1, 1.5, 2][level];
  return Math.min(dpr, limit) * renderScale;
}
function setRenderScale(v: number) {
  renderScale = clamp(v, SCALE_MIN, 1); G.renderScale = renderScale;
  const pr = pixelRatioFor(G.quality);
  renderer.setPixelRatio(pr); composer?.setPixelRatio(pr); resize();
}
function resetRenderScale() { renderScale = 1; scaleCap = 1; highT = 0; lastUpAt = -1e9; G.renderScale = 1; }

function buildComposer(samples: number) {
  composer?.dispose();
  if (mobileRenderFallback) {
    composer = undefined as any;
    bloom = { enabled: false, strength: 0, setSize: () => {} } as any;
    fxaa = { enabled: false, uniforms: { resolution: { value: new THREE.Vector2() } } } as any;
    grade = { uniforms: GRADE.uniforms } as any;
    return;
  }
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples, colorSpace: THREE.LinearSRGBColorSpace });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  // Soft, restrained bloom: high threshold (only truly emissive things glow), small radius, low strength.
  bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.28, 0.5, 1.08); composer.addPass(bloom);
  grade = new ShaderPass(GRADE); composer.addPass(grade);
  composer.addPass(new OutputPass());
  // FXAA runs after tone-mapping/sRGB output (display space) so edges stay crisp without paying for heavy MSAA.
  fxaa = new ShaderPass(FXAAShader); composer.addPass(fxaa);
  composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(W, H); syncPassSizes();
}
// Bloom is blurry by nature, so it renders at a quarter of the output pixels; FXAA needs the exact output size.
function syncPassSizes() {
  const pr = renderer.getPixelRatio();
  bloom?.setSize(Math.max(2, W * pr * 0.5), Math.max(2, H * pr * 0.5));
  if (fxaa?.uniforms?.resolution) fxaa.uniforms.resolution.value.set(1 / (W * pr), 1 / (H * pr));
}
function applyQuality(q: number) {
  const level = mobileRenderFallback ? 0 : clamp(Math.round(q), 0, 2);
  G.quality = level;
  renderer.setPixelRatio(pixelRatioFor(level));
  buildComposer(level >= 2 ? 2 : 0);
  bloom.enabled = level >= 1;
  bloom.strength = level >= 2 ? 0.36 : 0.26;
  fxaa.enabled = level < 2; // high quality uses MSAA instead
  setOutlines(level >= 1);
  G.fx.setQuality(level);
  const shadowSizes = [512, 1024, 1536];
  for (const w of [lobby, G.dungeon]) {
    if (w?.sun) {
      const size = shadowSizes[level];
      w.sun.shadow.mapSize.set(size, size);
      w.sun.shadow.map?.dispose();
      (w.sun.shadow as any).map = null;
    }
  }
  renderer.shadowMap.enabled = !mobileRenderFallback;
  syncReflect();
  resize();
}
G.applyQuality = (q: number) => { G.save.settings.quality = q; resetRenderScale(); applyQuality(q); };
function resize() {
  W = window.innerWidth; H = window.innerHeight; renderer.setSize(W, H, false); canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  camera.aspect = W / H; camera.updateProjectionMatrix(); composer?.setSize(W, H); syncPassSizes();
  document.body.classList.toggle('portrait', H > W);
}

function setWorld(w: World) {
  if (G.world && G.world !== w) { G.world.group.visible = false; if (G.world.kind === 'dungeon') { scene.remove(G.world.group); disposeWorld(G.world); } }
  G.world = w; if (!w.group.parent) scene.add(w.group); w.group.visible = true;
  scene.fog = new THREE.FogExp2(w.fogColor, w.fogDensity); scene.background = new THREE.Color(w.fogColor);
  setAmbient(w.kind === 'lobby' ? 'lobby' : 'dungeon');
  if (G.renderer) { const s = [512, 1024, 1536][G.quality ?? 1]; if (w.sun) { w.sun.shadow.mapSize.set(s, s); } }
  if (envs) { const L = w.kind === 'lobby' || !!w.arena; /* ลานสุริยะใช้แสงสะท้อนโทนอุ่น */ scene.environment = L ? envs.hotel : envs.abyss; scene.environmentIntensity = L ? 0.55 : 0.8; }
  syncReflect();
  grade && (grade.uniforms.tint.value = w.kind === 'lobby' ? new THREE.Vector3(1.04, 1.0, 0.95) : new THREE.Vector3(0.93, 0.99, 1.08));
}

// พื้นหินอ่อนสะท้อนจริง: เปิดเฉพาะคุณภาพสูง (วาดฉากซ้ำอีกรอบ — คุณภาพกลางใช้เงาสะท้อนจาก env map)
function syncReflect() { G.world?.setReflect?.((G.quality ?? 1) >= 2); }

// ====================== Preview (3D ในกระเป๋า) ======================
function buildPreview() {
  const ps = new THREE.Scene(); const pc = new THREE.PerspectiveCamera(28, 0.6, 0.1, 50); pc.position.set(0, 1.25, 5.2); pc.lookAt(0, 0.95, 0);
  ps.environment = scene.environment; ps.environmentIntensity = 0.6;
  ps.add(new THREE.HemisphereLight(0xaac8ff, 0x302418, 1.4)); const k = new THREE.DirectionalLight(0xffe6c0, 3); k.position.set(3, 4, 4); ps.add(k); const rim = new THREE.DirectionalLight(0x59d6ff, 3); rim.position.set(-4, 2, -3); ps.add(rim);
  const rig = buildHumanoid('player', { model: G.save.settings.model, hair: G.save.hair, cape: G.save.cape, hairColors: APPEARANCE.hair.map((h) => h.color), capeColors: APPEARANCE.cape.map((h) => h.color) });
  ps.add(rig.root); const base = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 0.08, 32), metal(0x1a2030, 0.4, 0.6)); base.position.y = -0.04; ps.add(base);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 0.95, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x59d6ff).multiplyScalar(2), side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.01; ps.add(ring);
  G.preview = { scene: ps, cam: pc, rig, anim: new Animator(), rot: 0.4, drag: false, armed: false };
}
G.setHeroModel = (m: 'classic' | 'robe' | 'robe_anime') => {
  G.save.settings.model = m; rebuildPlayerRig();
  const P = G.preview; P.scene.remove(P.rig.root); P.rig = buildHumanoid('player', { model: m, hair: G.save.hair, cape: G.save.cape, hairColors: APPEARANCE.hair.map((h) => h.color), capeColors: APPEARANCE.cape.map((h) => h.color) }); P.armed = false; setSwordHand(P.rig, false); P.scene.add(P.rig.root);
  if (G.hasSave) G.saveGame();
};
function renderPreview(dt: number) {
  const P = G.preview; const rect: DOMRect | null = G.ui.previewRect(); if (!rect || rect.width < 20) return;
  P.rot += dt * (P.drag ? 0 : 0.35); P.rig.root.rotation.y = P.rot;
  const tg = P.anim.tgt; locoPose(tg, { t: G.time, phase: 0, speed: 0, lx: 0, lz: 0, armed: P.armed, sprint: false, turn: 0, stance: weaponDef(weaponType(G.save.eq.weapon)).stance }); P.anim.set('i', 0.1); P.anim.update(dt); applyPose(P.rig, P.anim.cur); updateSecondary(P.rig, dt, 0, 0, 0, 0, 0, G.time);
  const hair = APPEARANCE.hair[G.save.hair].color, cape = APPEARANCE.cape[G.save.cape].color; setAppearance(P.rig, hair, cape);
  const w = G.save.eq.weapon; syncWeaponModel(P.rig, weaponType(w), !!w); const r = w ? RARITIES[w.rarity] : RARITIES[0]; const col = r.color === 'rainbow' ? '#ff9ad8' : r.color; for (const m of P.rig.weaponGlow) m.color.set(w && w.rarity >= 2 ? col : '#59d6ff').multiplyScalar(2.4);
  if (P.armed !== G.preview.wantArmed) { P.armed = !!G.preview.wantArmed; setSwordHand(P.rig, P.armed); }
  P.cam.aspect = rect.width / rect.height; P.cam.updateProjectionMatrix();
  const y = H - rect.bottom; const pr = renderer.getPixelRatio();
  renderer.autoClear = false; renderer.setScissorTest(true); renderer.setViewport(rect.left, y, rect.width, rect.height); renderer.setScissor(rect.left, y, rect.width, rect.height);
  renderer.setClearColor(0x0a1322, 1); renderer.clear(true, true, true);
  renderer.render(P.scene, P.cam); renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H); renderer.autoClear = true;
  const host = document.getElementById('pvhole'); if (host) {
    let cv = host.querySelector('canvas') as HTMLCanvasElement | null; if (!cv) { cv = document.createElement('canvas'); cv.style.cssText = 'width:100%;height:100%;display:block;border-radius:6px;pointer-events:none'; host.appendChild(cv); }
    const pw = Math.round(rect.width * pr), ph = Math.round(rect.height * pr); if (cv.width !== pw) cv.width = pw; if (cv.height !== ph) cv.height = ph;
    cv.getContext('2d')!.drawImage(renderer.domElement, Math.round(rect.left * pr), Math.round(rect.top * pr), pw, ph, 0, 0, pw, ph);
  }
}

// ====================== Menu / Lobby ======================
function placeMenuHero() {
  const pl = G.pl; const a = lobby.anchors.hero; pl.pos.copy(a); pl.yaw = 0.18; pl.armed = false; setSwordHand(pl.rig, false); pl.state = 'free'; pl.dead = false; pl.deadHandled = false; pl.hp = pl.maxHp;
}
function spawnLobbyDummy() {
  const a = lobby.anchors.dummy; const e = spawnEnemy('dummy', 1, a.clone(), {}); e.yaw = 0; e.maxHp = 1e9; e.hp = 1e9; G.dummy = e;
}
async function enterLobby(first: boolean) {
  const pl = G.pl;
  await G.ui.fade(1, 350);
  resetExit(); resetPlayerPower(); clearEnemies(); clearLoot(); if (G.dungeon) { G.dungeon = null; }
  G.mode = 'lobby'; setWorld(lobby); G.run = null; G.boons = {}; G.recalc(); flushPending(); G.cine = null; G.autoWish = null;
  spawnLobbyDummy();
  pl.pos.copy(lobby.spawn); pl.yaw = Math.PI; pl.vel.set(0, 0, 0); pl.vy = 0; pl.state = 'free'; pl.dead = false; pl.deadHandled = false; pl.hp = pl.maxHp; pl.mp = pl.maxMp; pl.st = pl.maxSt; pl.grounded = true; pl.lock = null; pl.ult = Math.min(pl.ult, 100); pl.t = 0; pl.victory = 0;
  pl.lastSafe.copy(pl.pos); pl.armed = false; setSwordHand(pl.rig, false); pl.anim.state = '';
  G.cam.yaw = 0; G.cam.pitch = 0.22; G.cam.sh = 0; G.cam.dist = 4.7; G.cam.clip = 8;
  G.ui.showHUD(true); G.ui.hideMenu(); document.body.classList.add('ingame');
  if (first) G.ui.toast('ยินดีต้อนรับสู่บ้านพักนักล่า — เดินไปที่ประตูมิติปลายโถงเพื่อเริ่มผจญภัย', '');
  G.saveGame();
  await warmUp();
  await G.ui.fade(0, 500); G.ui.requestLock();
}
G.startFromMenu = async (fresh: boolean) => {
  initAudio(); sfx('ui');
  if (fresh) { for (const k in G.pl.cds) G.pl.cds[k] = 0; const model = G.save.settings.model; G.save = S.defaultSave(); G.save.settings.model = model; S.writeSave(G.save); G.hasSave = true; refreshPlayerAppearance(); G.recalc(true); setWeaponLook(); }
  await enterLobby(true);
};
G.goMenu = () => requestReturn(goMenuNow);
const goMenuNow = () => {
  resetExit(); resetPlayerPower();
  if (G.returningToMenu) return;
  G.returningToMenu = true;
  G.fading = true;
  try {
    try { G.saveGame(); } catch (saveError) { console.warn('PAI B: save skipped', saveError); }
    if (document.pointerLockElement) {
      try { document.exitPointerLock(); } catch { /* browser may already have released it */ }
    }
    G.input.keys.clear();
    G.input.attackHeld = false;
    G.input.blockHeld = false;
    G.input.mx = 0;
    G.input.my = 0;
    clearEnemies();
    clearLoot();
    G.mode = 'menu';
    G.dungeon = null;
    G.run = null;
    G.cine = null;
    G.autoWish = null;
    G.curRoom = null;
    G.paused = false;
    G.uiOpen = false;
    G.slowT = 0;
    G.slowScale = 1;
    G.hitstop = 0;
    G.timeScale = 1;
    G.shake = 0;
    G.pl.vel.set(0, 0, 0);
    G.pl.vy = 0;
    G.pl.lock = null;
    G.pl.dead = false;
    G.pl.deadHandled = false;
    G.pl.rig.root.visible = true;
    G.pl.anim.state = '';
    setWorld(lobby);
    placeMenuHero();
    G.cam.yaw = 0;
    G.cam.pitch = 0.22;
    G.cam.zoom = 1;
    G.cam.sh = 0;
    G.cam.dist = 4.7;
    G.cam.clip = 8;
    G.cam.initFocus = false;
    G.ui.hideAll();
    G.ui.showHUD(false);
    G.ui.showMenu();
    document.body.classList.remove('ingame');
    try { spawnLobbyDummy(); } catch (dummyError) { console.warn('PAI B: training dummy skipped', dummyError); }
  } catch (error) {
    console.error('PAI B: return-to-menu transition failed', error);
    try {
      G.mode = 'menu';
      G.dungeon = null;
      G.run = null;
      G.paused = false;
      G.uiOpen = false;
      setWorld(lobby);
      placeMenuHero();
      G.cam.initFocus = false;
      G.ui.hideAll();
      G.ui.showHUD(false);
      G.ui.showMenu();
      document.body.classList.remove('ingame');
    } catch (fallbackError) {
      console.error('PAI B: menu fallback failed', fallbackError);
      showGraphicsError('กลับเมนูหลักไม่สำเร็จ', String((fallbackError as Error)?.message || fallbackError));
    }
  } finally {
    G.ui.clearFade?.();
    const fade = document.getElementById('fade');
    if (fade) {
      fade.style.transition = 'none';
      fade.style.opacity = '0';
      fade.style.pointerEvents = 'none';
      void fade.offsetHeight;
      fade.style.transition = '';
    }
    G.fading = false;
    G.returningToMenu = false;
  }
};
G.saveGame = () => { const sv = G.save; sv.hpFrac = 1; S.writeSave(sv); };

// ====================== คำนวณสถานะ ======================
G.recalc = (heal = false) => {
  const pl = G.pl; const D = S.derive(G.save, G.boons); G.D = D;
  const hpr = pl.maxHp > 0 ? pl.hp / pl.maxHp : 1; pl.maxHp = D.maxHp; pl.maxMp = D.maxMp; pl.maxSt = D.maxSt;
  if (heal) { pl.hp = pl.maxHp; pl.mp = pl.maxMp; pl.st = pl.maxSt; } else { pl.hp = Math.min(pl.maxHp, Math.max(1, Math.round(hpr * pl.maxHp))); pl.mp = Math.min(pl.mp, pl.maxMp); pl.st = Math.min(pl.st, pl.maxSt); }
  setWeaponLook();
};
G.gainExp = (n: number) => {
  const ups = S.addExp(G.save, Math.round(n)); G.expGained = (G.expGained || 0) + Math.round(n);
  if (ups) { G.recalc(true); sfx('levelup'); G.ui.levelUp(G.save.lvl); const pl = G.pl; G.fx.ring(pl.pos, 5, 0.9, 0xffd34a); G.fx.burst(new V3(pl.pos.x, 1, pl.pos.z), 60, [1, 0.85, 0.3], 2.5, 0.25); const b = G.fx.beam(pl.pos, 0xffd34a, 0.8); G.fx.spawn(b, 1.4, (k: number) => { b.scale.x = b.scale.z = 1 - k * 0.5; }); }
};
G.addGold = (n: number) => { G.save.gold += Math.round(n); if (G.run) G.run.gold += Math.round(n); };
G.hurtPlayer = hurtPlayer;
G.killPlayer = killPlayer;
G.resetWeaponFx = resetWeaponFx;
G.weaponFxCount = activeTasks;
G.hitEnemy = damageEnemy;
G.reflectDamage = reflectDamage;
G.refreshAppearance = refreshPlayerAppearance;
G.endToken = (e: Enemy) => { e.token = false; const i = G.tokens.indexOf(e); if (i >= 0) G.tokens.splice(i, 1); };
G.pushPlayer = (dx: number, dz: number) => { G.world.move(G.pl.pos, dx, dz, 0.4, 1.8, 0.5); };
G.usePotion = () => {
  const pl = G.pl; if (pl.dead || pl.potionCd > 0 || !canControl()) return; if (S.countOf(G.save, 'potion') <= 0) { G.ui.toast('ไม่มียาฟื้นฟู — คราฟต์ได้ที่โต๊ะปรุงยา'); return; }
  if (pl.hp >= pl.maxHp) { G.ui.toast('HP เต็มอยู่แล้ว'); return; }
  S.consume(G.save, 'potion', 1); const h = Math.round(pl.maxHp * CFG.potionHeal); pl.hp = Math.min(pl.maxHp, pl.hp + h); pl.potionCd = 1.5; sfx('potion');
  G.fx.float(new V3(pl.pos.x, pl.pos.y + 2.3, pl.pos.z), '+' + h, 'heal'); G.fx.burst(new V3(pl.pos.x, 1, pl.pos.z), 20, [0.4, 1, 0.6], 1.2, 0.18); G.ui.invDirty();
};
G.swapWeapon = (slot: number) => {
  const eq = G.save.eq; if (slot === 2 && G.activeSlot !== 2 && eq.weapon2) { [eq.weapon, eq.weapon2] = [eq.weapon2, eq.weapon]; G.activeSlot = 2; }
  else if (slot === 1 && G.activeSlot === 2) { [eq.weapon, eq.weapon2] = [eq.weapon2, eq.weapon]; G.activeSlot = 1; } else return;
  G.recalc(); sfx('draw'); G.ui.toast('สลับอุปกรณ์: ' + eq.weapon?.name); G.ui.invDirty();
};
G.onPlayerHit = (e: Enemy, dmg: number, crit: boolean) => {
  const pl = G.pl, D = G.D; if (G.inPassive) return;
  pl.ult = Math.min(100, pl.ult + (1.6 + (dmg / e.maxHp) * 28) * D.ultGain * (e.dummy ? 0.2 : 1)); pl.mp = Math.min(pl.maxMp, pl.mp + 1.2);
  if (D.life > 0 && !e.dummy) pl.hp = Math.min(pl.maxHp, pl.hp + dmg * D.life);
  if (crit && D.passives.cdrcrit) for (const k in pl.cds) pl.cds[k] = Math.max(0, pl.cds[k] - 0.6);
  if (D.thunder > 0 && Math.random() < D.thunder && !e.dead) { G.inPassive = true; const p = new V3(e.pos.x, e.pos.y, e.pos.z); G.fx.lightning(new V3(p.x, p.y + 9, p.z), new V3(p.x, p.y + 1, p.z), 0xaad8ff, 0.3); sfx('thunder'); damageEnemy(e, 0.7, { skill: true, noCrit: true, stg: 6 }); G.inPassive = false; }
  if (e.dummy) { G.dps = G.dps || []; G.dps.push({ t: G.time, d: dmg }); }
};
G.onEnemyKilled = (e: Enemy) => {
  const D = G.D; if (e.dummy) return;
  const dif = DIFFS[e.diff]; G.save.kills++;
  const expv = e.def.exp * (1 + (e.lvl - 1) * 0.25) * dif.exp; G.gainExp(expv);
  if (G.run) G.run.kills++;
  if (D.explode) { G.inPassive = true; G.fx.ring(e.pos, 3.6, 0.4, 0xff8a3a); G.fx.burst(new V3(e.pos.x, 1, e.pos.z), 30, [1, 0.5, 0.2], 1.6, 0.22); sfx('boom'); for (const o of G.enemies as Enemy[]) if (!o.dead && o !== e && o.pos.distanceTo(e.pos) < 3.6) damageEnemy(o, 0.8, { skill: true, noCrit: true, stg: 10 }); G.inPassive = false; }
  dropLoot(e);
  if (e.keyDrop || (e.def.elite && G.run?.mode === 'explore')) { dropItemEntity(null, new V3(e.pos.x, 0, e.pos.z), 'key'); }
  if (e.isBoss) { G.onBossDead(e); }
};

// ====================== Loot ======================
function lootMesh(it: any, special?: string) {
  const g = new THREE.Group(); const R = it ? RARITIES[it.rarity] : RARITIES[0];
  const col = special === 'gold' ? 0xffd34a : special === 'key' ? 0x7fe8ff : R.color === 'rainbow' ? 0xff9ad8 : new THREE.Color(R.color).getHex();
  const emissive = glow(col, 1.6);
  const m = metal(col, 0.3, 0.8);
  if (special === 'gold') { for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 12), metal(0xffc830, 0.25, 1)); c.position.set((i - 1) * 0.1, 0.05 + i * 0.04, (i % 2) * 0.08); c.rotation.x = 0.3 * i; g.add(c); } }
  else if (special === 'key') { const t = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 6, 14), metal(0xe0b040, 0.3, 1)); g.add(t); const sh = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 0.05), metal(0xe0b040, 0.3, 1)); sh.position.y = -0.3; g.add(sh); g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.1), emissive)); }
  else if (it.type === 'weapon') { const bl = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.8, 0.02), metal(0xdde6f0, 0.2, 0.95)); bl.position.y = 0.2; g.add(bl); const gd = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.06), metal(0xe0b040, 0.3, 1)); g.add(gd); g.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.08), toon(0x4a2e1c)).translateY(-0.14)); const gl = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.6, 0.03), emissive); gl.position.y = 0.2; g.add(gl); g.rotation.z = 0.4; }
  else if (it.type === 'potion') { const b = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), glow(0xff4a6a, 1.4)); g.add(b); const n = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.16, 6), toon(0xcad8e0)); n.position.y = 0.2; g.add(n); }
  else if (it.type === 'material') { const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), glow(it.sid === 'ore' ? 0xff9a4a : it.sid === 'herb' ? 0x5aff8a : it.sid === 'core' ? 0xc04aff : 0x6a9aff, 1.8)); c.scale.y = 1.5; g.add(c); }
  else if (it.type === 'essence' || it.type === 'charm' || it.type === 'necklace' || it.type === 'ring') { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), emissive); g.add(c); g.add(new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 5, 16), m)); }
  else { const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), m); body.scale.y = 0.8; g.add(body); g.add(new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.03, 5, 14), metal(0xe0b040, 0.3, 1)).rotateX(Math.PI / 2)); g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.08), emissive).translateZ(0.2)); }
  g.traverse((o: any) => { if (o.isMesh) o.castShadow = true; });
  return { g, col };
}
function dropItemEntity(it: any, pos: THREE.Vector3, special?: string, scatter = true) {
  const { g, col } = lootMesh(it, special);
  const p = pos.clone(); if (scatter) { const a = rnd(0, 6.28), r = rnd(0.4, 1.8); const nx = p.x + Math.cos(a) * r, nz = p.z + Math.sin(a) * r; if (!G.world.blockedAt(nx, nz, p.y, 0.3, 1, 0.4)) { p.x = nx; p.z = nz; } }
  p.y = G.world.groundAt(p.x, p.z, 3, 4, 0.2);
  g.position.set(p.x, p.y + 0.6, p.z); scene.add(g);
  const rar = it ? it.rarity : special === 'key' ? 4 : 1; const beamCol = special === 'gold' ? 0xffd34a : special === 'key' ? 0x7fe8ff : (RARITIES[rar].color === 'rainbow' ? 0xff9ad8 : new THREE.Color(RARITIES[rar].color).getHex());
  let beam: THREE.Object3D | null = null; if (rar >= 1 || special) { beam = G.fx.beam(p, beamCol, rar >= 4 ? 1.8 : rar >= 2 ? 1.1 : 0.7); scene.add(beam!); }
  const label = document.createElement('div'); label.className = 'lootlbl'; label.style.display = 'none';
  const lbl = special === 'gold' ? '🪙 ' : special === 'key' ? '🗝️ กุญแจโบราณ' : it.name + (it.qty > 1 ? ' ×' + it.qty : '');
  label.textContent = lbl; label.style.color = special ? '#ffe9a0' : RARITIES[it.rarity].color === 'rainbow' ? '#ff9ad8' : RARITIES[it.rarity].color; G.ui.floatLayer.appendChild(label);
  const L = { item: it, special, amount: 0, g, beam, pos: p, t: rnd(0, 6), label, col, vy: 3, age: 0, lbl };
  G.loot.push(L);
  if (rar >= 4 && !special) { sfx('legend'); G.fx.ring(p, 4, 0.7, col); G.fx.burst(new V3(p.x, p.y + 1, p.z), 40, [1, 0.85, 0.4], 2, 0.22); G.ui.toast(`ได้รับไอเทม ${RARITIES[rar].name}: ${it.name}`, 'rare'); }
  return L;
}
function clearLoot() { for (const l of G.loot) { scene.remove(l.g); if (l.beam) scene.remove(l.beam); l.label.remove(); } G.loot.length = 0; }
function dropLoot(e: Enemy) {
  const D = G.D, dif = DIFFS[e.diff]; const lvl = Math.max(1, e.lvl); const dm = D.drop * dif.drop * (G.boons.gold ? 1.3 : 1);
  const pos = new V3(e.pos.x, e.pos.y, e.pos.z);
  // บอสเซนทรีคุกเข่าอยู่กับที่: ของดรอปวางด้านข้าง ไม่บังตัว
  if (e.kind === 'boss_sentry') { const s = e.pos.x > 0 ? -1 : 1; pos.x += s * 7; pos.y = 0; }
  // ทอง
  const gold = Math.round(e.def.gold * (1 + lvl * 0.12) * rnd(0.7, 1.3) * D.goldMul * (0.5 + dif.drop * 0.5));
  const n = e.isBoss ? 6 : e.isElite ? 3 : 1; for (let i = 0; i < n; i++) { const l = dropItemEntity(null, pos, 'gold'); l.amount = Math.ceil(gold / n); }
  const boost = D.luk * 0.02 + e.diff * 0.35 + (e.isElite ? 0.8 : 0) + (e.isBoss ? 1.5 : 0) + (G.boons.gold ? 0.4 : 0);
  const baseLvl = Math.max(1, Math.round(lvl * 0.9));
  const types = ['weapon', 'helm', 'chest', 'gloves', 'pants', 'boots', 'cape', 'necklace', 'ring', 'charm'];
  const tryItem = (ch: number, minR = 0, type?: string) => { if (Math.random() < ch * dm) dropItemEntity(S.makeItem({ type: type || types[Math.floor(Math.random() * types.length)], lvl: baseLvl, boost, minR }), pos); };
  if (e.isBoss) {
    const b = BOSSES.find((q) => q.id === e.kind) || BOSSES[0]; const uniq = S.makeItem({ type: 'weapon', lvl: baseLvl + 2, rarity: Math.min(8, Math.max(4, S.rollRarity(boost + 1, 4))), name: b.weapon, boss: b.id }); uniq.passive = uniq.passive || S.pick(PASSIVE_KEYS); dropItemEntity(uniq, pos);
    const ess = S.makeItem({ type: 'essence', lvl: baseLvl, rarity: Math.min(8, Math.max(3, S.rollRarity(boost + 1, 3))), name: b.essence, boss: b.id }); dropItemEntity(ess, pos);
    tryItem(1, 3); tryItem(1, 2); tryItem(0.8, 2); dropItemEntity(S.matItem('core', S.rint(1, 3)), pos); dropItemEntity(S.matItem('ore', S.rint(3, 6)), pos); dropItemEntity(S.potionItem(2), pos);
    if (!G.save.trophies.includes(b.id)) { G.save.trophies.push(b.id); G.ui.toast('ได้รับถ้วยรางวัลบอส: ' + b.name, 'rare'); }
  } else if (e.def.mini) { tryItem(1, 2); tryItem(0.6, 2); dropItemEntity(S.matItem('ore', S.rint(2, 4)), pos); dropItemEntity(S.matItem('core', 1), pos); dropItemEntity(S.potionItem(1), pos); }
  else if (e.def.elite) { tryItem(1, 1); tryItem(0.5, 1); dropItemEntity(S.matItem('ore', S.rint(1, 3)), pos); if (Math.random() < 0.5) dropItemEntity(S.potionItem(1), pos); }
  else {
    tryItem(0.2); if (Math.random() < 0.15 * dm) dropItemEntity(S.potionItem(1), pos);
    if (Math.random() < 0.3 * dm) dropItemEntity(S.matItem('ore', 1), pos); else if (Math.random() < 0.25 * dm) dropItemEntity(S.matItem('herb', S.rint(1, 2)), pos); else if (Math.random() < 0.08 * dm) dropItemEntity(S.matItem('dust', 1), pos);
  }
}
G.dropItem = dropItemEntity;
function pickupLoot(L: any) {
  if (L.special === 'gold') { G.addGold(L.amount); G.fx.float(new V3(L.pos.x, L.pos.y + 1, L.pos.z), '+' + L.amount + ' ทอง', 'gold'); sfx('coin'); }
  else if (L.special === 'key') { G.run.keys++; G.ui.toast('ได้รับกุญแจโบราณ 🗝️', 'good'); sfx('pickup'); }
  else { if (!S.addToInv(G.save, L.item)) { G.ui.toast('กระเป๋าเต็ม!', 'bad'); return false; } sfx(L.item.rarity >= 4 ? 'legend' : 'pickup'); G.ui.toast('เก็บ: ' + L.item.name + (L.item.qty > 1 ? ' ×' + L.item.qty : ''), L.item.rarity >= 3 ? 'rare' : ''); if (G.run) G.run.items.push(L.item); G.ui.invDirty(); }
  scene.remove(L.g); if (L.beam) scene.remove(L.beam); L.label.remove(); G.loot.splice(G.loot.indexOf(L), 1); if (G.run?.done) claimPending(L); return true;
}
function updateLoot(dt: number) {
  const pl = G.pl; const v = new V3();
  for (let i = G.loot.length - 1; i >= 0; i--) {
    const L = G.loot[i]; L.t += dt; L.age += dt;
    if (L.vy !== 0) { L.vy -= 14 * dt; L.g.position.y += L.vy * dt; const gy = L.pos.y + 0.6; if (L.g.position.y < gy && L.vy < 0) { L.g.position.y = gy; L.vy = 0; } } else L.g.position.y = L.pos.y + 0.7 + Math.sin(L.t * 2.2) * 0.12;
    L.g.rotation.y += dt * 1.6;
    const dx = pl.pos.x - L.pos.x, dz = pl.pos.z - L.pos.z; const d = Math.hypot(dx, dz);
    if (L.special === 'gold' && L.age > 0.5 && d < 3.2 && !pl.dead) { L.pos.x += (dx / d) * Math.min(d, 11 * dt); L.pos.z += (dz / d) * Math.min(d, 11 * dt); L.g.position.x = L.pos.x; L.g.position.z = L.pos.z; if (d < 0.9) { pickupLoot(L); continue; } }
    if (L.beam) L.beam.position.copy(L.pos);
    const show = d < 6 && G.mode !== 'menu' && !G.uiOpen;
    if (show) { v.set(L.pos.x, L.pos.y + 1.5, L.pos.z).project(G.camera); if (v.z < 1) { L.label.style.display = 'block'; L.label.style.transform = `translate(-50%,-100%) translate(${((v.x + 1) / 2) * innerWidth}px,${((1 - v.y) / 2) * innerHeight}px)`; L.label.style.opacity = String(clamp(1 - (d - 2.5) / 3.5, 0.25, 1)); } else L.label.style.display = 'none'; } else L.label.style.display = 'none';
    if (Math.random() < dt * 6 && L.item && L.item.rarity >= 3) G.fx.add.emit(L.pos.x + rnd(-0.3, 0.3), L.pos.y + 0.4, L.pos.z + rnd(-0.3, 0.3), 0, 1.2, 0, 1.0, 0.1, ...(new THREE.Color(L.col).toArray() as [number, number, number]), 1, 0, 0.3);
  }
}

// ====================== ดันเจี้ยน ======================
function roster(kind: string, idx: number, mode: string, diff: number): string[] {
  if (kind === 'rest') return [];
  const r: string[] = []; const pk = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
  if (mode === 'rush') {
    if (kind === 'normal') { const n = 3 + Math.floor(Math.random() * 2) + (idx > 0 ? 1 : 0); const pool = idx === 0 ? ['knight', 'knight', 'assassin'] : ['knight', 'knight', 'archer', 'archer', 'assassin', 'guardian']; for (let i = 0; i < n; i++) r.push(pk(pool)); if (idx > 0 && !r.includes('archer')) r.push('archer'); }
    else if (kind === 'elite') { r.push('elite'); for (let i = 0; i < 3; i++) r.push(pk(['knight', 'assassin', 'archer'])); }
    else if (kind === 'mini') { r.push('mini', pk(['archer', 'knight']), pk(['assassin', 'knight'])); }
  } else {
    if (idx === 0) r.push('knight', 'knight', 'knight');
    else if (idx === 1) r.push('knight', 'knight', 'archer', 'archer');
    else if (kind === 'elite') r.push('elite', 'knight', 'knight');
    else if (kind === 'mini') r.push('mini', 'archer', 'archer');
    else r.push('knight', 'knight', 'archer', 'assassin', 'guardian');
  }
  if (kind === 'normal' || kind === 'elite') { if (diff >= 1 && idx > 0) r.push('assassin'); if (diff >= 3) r.push(pk(['knight', 'assassin'])); if (diff >= 2 && kind === 'elite') r.push('guardian'); if (diff >= 4 && kind === 'normal') r.push('guardian'); }
  if (kind === 'mini' && diff >= 3) r.push('guardian');
  return r;
}
G.startRun = async (mode: string, diff: number, bossId?: string) => {
  const pl = G.pl; G.ui.closeAll(); resetExit(); resetPlayerPower();
  // เดินเข้าประตู
  G.cine = { kind: 'enter', t: 0 }; if (lobby.portal) lobby.portal.boost = 1; sfx('portal'); G.world.portal && 0;
  if (pl.armed) { pl.armed = false; setSwordHand(pl.rig, false); }
  await new Promise<void>((res) => { const iv = setInterval(() => { const tgt = new V3(0, 0, lobby.anchors.portal.z - 2.6); const d = Math.hypot(tgt.x - pl.pos.x, tgt.z - pl.pos.z); G.autoWish = new V3(tgt.x - pl.pos.x, 0, tgt.z - pl.pos.z).normalize(); G.cine.t += 0.05; if (d < 1.6 || G.cine.t > 4) { clearInterval(iv); res(); } }, 50); });
  G.autoWish = null; G.fx.burst(new V3(pl.pos.x, 1.2, pl.pos.z), 70, [0.4, 0.8, 1], 2.5, 0.25); G.fx.ring(pl.pos, 3, 0.6, 0x59d6ff); pl.rig.root.visible = false; G.ui.flash('#bfe8ff');
  await G.ui.fade(1, 600, '#cfeaff'); pl.rig.root.visible = true;
  clearEnemies(); clearLoot(); G.cine = null;
  const kinds = mode === 'boss' ? ['boss'] : ['normal', 'normal', 'elite', 'mini', 'normal', 'rest', 'boss'];
  const w = mode === 'boss' && bossId === 'boss_sentry' ? buildArena() : buildDungeon({ roomKinds: kinds, mode }); G.dungeon = w; G.mode = 'dungeon'; setWorld(w);
  if (lobby.portal) lobby.portal.boost = 0;
  G.run = { mode, diff, bossId: bossId || 'boss_abyss', t0: G.time, kills: 0, exp0: G.save.exp, lvl0: G.save.lvl, gold: 0, items: [], keys: 0, boons: [], deaths: 0, roomsCleared: 0, done: false, hits: 0 };
  G.boons = {}; G.expGained = 0; G.recalc(true);
  pl.pos.copy(w.spawn); pl.vel.set(0, 0, 0); pl.vy = 0; pl.yaw = 0; pl.state = 'free'; pl.dead = false; pl.deadHandled = false; pl.hp = pl.maxHp; pl.mp = pl.maxMp; pl.st = pl.maxSt; pl.lastSafe.copy(pl.pos); pl.grounded = true; pl.lock = null; pl.ult = 0;
  G.cam.yaw = Math.PI; G.cam.pitch = 0.4; G.cam.clip = 8; G.cam.initFocus = false;
  // ผนังหลังผู้เล่น (ห้องแรก)
  G.ui.showHUD(true); G.ui.roomBanner(mode === 'boss' ? 'สนามล่าบอส' : ROOM_NAMES[0], DUNGEON_NAME());
  setupBossRoom(w);
  await warmUp();
  await G.ui.fade(0, 700); G.ui.requestLock();
  if (mode === 'boss') G.ui.toast(w.arena ? 'เซนทรีรออยู่กลางลานสุริยะ — ดูพื้นสีแดงแล้วหลบ' : 'บอสกำลังรอคุณอยู่กลางสนาม — เตรียมตัวให้พร้อม', 'warn');
  else G.ui.toast('เคลียร์ศัตรูในห้องเพื่อเปิดประตูไปต่อ', '');
};
const DUNGEON_NAME = () => 'วิหารแห่งห้วงลึก';
function setupBossRoom(w: World) {
  // ห้องแรก: เพิ่มกำแพงด้านหลังผู้เล่นแล้ว (ผนังใต้ปิดเมื่อไม่มีห้องก่อนหน้า)
  w.rooms.forEach((r) => { r.started = false; });
  if (G.run.mode === 'boss') { const r = w.rooms[0]; r.started = false; }
  // หีบสมบัติห้องอีลีท (โหมดสำรวจ)
  if (G.run.mode === 'explore') { const r = w.rooms[2]; if (r) makeDungeonChest(w, 11, r.zc + 6); }
}
function makeDungeonChest(w: World, x: number, z: number) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = -Math.PI / 2;
  const wood = toon(0x6a4326), gold = metal(0xe0b040, 0.3, 1);
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.7, 0.8), wood); base.position.y = 0.35; g.add(base);
  const lid = new THREE.Group(); lid.position.set(0, 0.7, -0.4); const lm = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.3, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2 * 0), wood); lm.rotation.set(0, 0, 0); lm.rotation.z = 0; lm.position.set(0, 0, 0.4); lm.rotation.y = Math.PI / 2; lm.rotation.x = 0; lid.add(lm);
  for (const sx of [-0.5, 0, 0.5]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.72, 0.84), gold); b.position.set(sx, 0.36, 0); g.add(b); }
  const gl = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), glow(0xffd34a, 2)); gl.position.set(0, 0.95, 0.0); g.add(gl); g.add(lid);
  w.group.add(g); w.addBox(x - 0.5, x + 0.5, 0, 0.9, z - 0.7, z + 0.7);
  const pl = new THREE.PointLight(0xffd34a, 5, 8, 1.8); pl.position.set(x, 1.5, z); w.group.add(pl);
  w.inter.push({ id: 'dchest', pos: new V3(x - 1.0, 0, z), r: 2.2, label: 'เปิดหีบสมบัติ', data: { opened: false, g, gl } });
}
function spawnRoom(r: any) {
  const pl = G.pl; const run = G.run; const diff = run.diff; const base = DIFFS[diff].lvl + r.i + (run.mode === 'boss' ? 0 : 0);
  let kinds: string[];
  if (r.kind === 'boss') kinds = [run.bossId]; else kinds = roster(r.kind, r.i, run.mode, diff);
  const spts = r.spawn.slice().sort(() => Math.random() - 0.5);
  if (r.kind === 'boss') { G.ui.toast('บอสปรากฏตัว!', 'warn'); sfx('bossroar'); }
  kinds.forEach((k, i) => {
    let p = r.kind === 'boss' ? new V3(0, 0, r.zc - 4) : spts[i % spts.length].clone();
    if (r.kind !== 'boss') { p.x += rnd(-1, 1); p.z += rnd(-1, 1); }
    let guard = 0; while (Math.hypot(p.x - pl.pos.x, p.z - pl.pos.z) < 9 && guard++ < 10) p.z -= 3;
    if (G.world.blockedAt(p.x, p.z, 0, 0.5, 1.8, 0.4)) { p.x = clamp(p.x + 2, -12, 12); }
    const lvl = ENEMIES[k].boss ? base + 1 : base + (ENEMIES[k].elite || ENEMIES[k].mini ? 1 : 0);
    const e = spawnEnemy(k, lvl, p, { diff, room: r.i, alert: r.kind === 'boss' || k === 'archer' });
    if (e.def.elite && G.run.mode === 'explore') e.keyDrop = true;
    if (e.isBoss) { G.ui.setBoss(e); }
  });
}
function openDoor(r: any) { if (!r.door || r.door.opening) return; r.door.opening = true; sfx('door'); G.shake = Math.max(G.shake, 0.4); G.fx.dust(new V3(0, 0, r.z0), 30, 4); }
function updateRun(dt: number) {
  const w: World = G.world, run = G.run, pl = G.pl; if (!run) return;
  for (const r of w.rooms as any[]) {
    if (!r.started && pl.pos.z < r.z1 - 3.2 && Math.abs(pl.pos.x) < 14.5) { r.started = true; r.t0 = G.time; spawnRoom(r); G.ui.roomBanner(run.mode === 'boss' ? 'สนามล่าบอส' : ROOM_NAMES[r.i], 'ห้อง ' + (r.i + 1) + ' / ' + w.rooms.length); setAmbient(r.kind === 'boss' ? 'boss' : 'dungeon'); G.curRoom = r; }
    if (r.started && !r.cleared) {
      const alive = (G.enemies as Enemy[]).filter((e) => e.room === r.i && !e.dead).length; r.alive = alive; G.roomEnemies = alive;
      if (alive === 0 && G.time - r.t0 > 1.0) { r.cleared = true; clearRoom(r); }
    }
  }
  // กับดัก
  for (const t of w.traps) { if (t.state === 2 && pl.grounded && pl.pos.y < 0.5 && Math.hypot(pl.pos.x - t.pos.x, pl.pos.z - t.pos.z) < t.r && pl.invuln <= 0 && !pl.dead) { sfx('trap'); G.hurtPlayer({ atk: 14 * (1 + (G.run.diff * 3 + 1) * 0.18) * DIFFS[run.diff].atk, pos: t.pos, } as any, 1.0, { kb: 3, dir: new V3(pl.pos.x - t.pos.x, 0, pl.pos.z - t.pos.z).normalize(), unblock: true }); G.fx.sparks(new V3(pl.pos.x, 0.5, pl.pos.z), 14, [1, 0.3, 0.3], 5, 0.12); } }
  for (const e of G.enemies as Enemy[]) if (e.isBoss && !e.dead) bossPhase(e);
  // ผลลัพธ์
  // ถ้าหน้าผ่านด่านหลุดหายด้วยเหตุใดก็ตาม ให้แสดงใหม่ (ไม่ค้างในดันเจี้ยน)
  void dt;
}
function clearRoom(r: any) {
  const run = G.run; run.roomsCleared++;
  if (r.kind === 'rest') { openDoor(r); G.ui.toast('จุดพัก — ฟื้นพลังที่น้ำพุ แล้วเดินต่อไปหาบอส', 'good'); return; }
  sfx('clear'); G.fx.ring(G.pl.pos, 6, 0.8, 0x7fe8ff); G.ui.clearBanner(); G.gainExp((30 + r.i * 15) * (1 + (G.save.lvl - 1) * 0.1) * DIFFS[run.diff].exp);
  const pl = G.pl; pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.12); pl.mp = Math.min(pl.maxMp, pl.mp + pl.maxMp * 0.3);
  if (r.kind === 'boss') return;
  const proceed = () => { if (run.mode === 'explore' && r.kind === 'elite' && !run.keys) { G.ui.toast('ประตูถูกล็อก — ต้องใช้กุญแจโบราณจากอีลีท (กด F ที่ประตู)', 'warn'); r.needKey = true; w_addDoorInter(r); } else { openDoor(r); G.ui.toast('ประตูถัดไปเปิดแล้ว', 'good'); } };
  if (run.mode === 'rush') { setTimeout(() => { G.ui.pickBoon(rollBoons(3), (b: string) => { G.boons[b] = (G.boons[b] || 0) + 1; run.boons.push(b); G.recalc(); if (b === 'hp') G.pl.hp = Math.min(G.pl.maxHp, G.pl.hp + G.pl.maxHp * 0.3); sfx('levelup'); proceed(); }); }, 900); }
  else proceed();
}
function w_addDoorInter(r: any) { const w: World = G.world; w.inter.push({ id: 'dkey', pos: new V3(0, 0, r.z0 + 2.5), r: 4, label: 'ปลดล็อกประตูด้วยกุญแจ', data: r, enabled: () => G.run?.keys > 0 || true }); }
function rollBoons(n: number) { const pool = BOONS.slice(); const out: string[] = []; while (out.length < n && pool.length) { const w = pool.map((b) => 3 - b.rar); const tot = w.reduce((a, b) => a + b, 0); let x = Math.random() * tot; let i = 0; for (; i < pool.length; i++) { x -= w[i]; if (x <= 0) break; } out.push(pool.splice(Math.min(i, pool.length - 1), 1)[0].id); } return out; }
G.onBossDead = (e: Enemy) => {
  const run = G.run; if (!run) return; run.done = true; run.doneAt = G.time; G.pl.victory = 1.8; run.bossName = e.def.name;
  run.time = G.time - run.t0; for (const p of G.projs) scene.remove(p.mesh); G.projs.length = 0; G.rings.length = 0; G.zones.length = 0; G.ui.toast('สังหารบอสสำเร็จ!', 'good'); G.slowT = 1.5; G.slowScale = 0.25; G.fx.ring(e.pos, 10, 1, 0xffd34a); G.save.clears++; sfx('clear');
  const key = run.bossId + ':' + run.diff; if (run.mode === 'boss') { const b = G.save.best[key]; run.newBest = !b || run.time < b; if (run.newBest) G.save.best[key] = Math.round(run.time * 10) / 10; }
  G.gainExp(80 * DIFFS[run.diff].exp * (1 + (G.save.lvl - 1) * 0.1)); setAmbient('dungeon');
  onVictory(e);
};
G.onPlayerDead = () => {
  const run = G.run; if (!run) { G.pl.hp = 1; return; }
  const loss = Math.floor(G.save.gold * 0.1); G.save.gold -= loss; run.deaths++;
  G.ui.showDeath({ loss, run });
};
G.returnToLobby = () => requestReturn(async () => { if (G.run) G.run.leaving = true; G.ui.closeAll(); await enterLobby(false); });
G.retryBoss = async () => { const r = G.run; if (!r) return; G.ui.closeAll(); G.ui.hideResult?.(); const mode = r.mode, d = r.diff, b = r.bossId; G.mode = 'lobby'; clearEnemies(); G.pl.pos.copy(lobby.anchors.portal); G.pl.pos.z = -12.5; setWorld(lobby); G.pl.dead = false; G.pl.hp = G.pl.maxHp; G.pl.state = 'free'; G.pl.rig.root.visible = true; await G.startRun(mode, d, b); };

// ====================== โต้ตอบ ======================
function nearestInteract() {
  const pl = G.pl; let best: any = null, bd = 1e9; const w: World = G.world;
  for (const it of w.inter) { if (it.enabled && !it.enabled()) continue; if (Math.abs(pl.pos.y - it.pos.y) > 2.2) continue; const d = Math.hypot(pl.pos.x - it.pos.x, pl.pos.z - it.pos.z); if (d < it.r && d < bd) { bd = d; best = { kind: 'inter', it, label: it.label }; } }
  let nl: any = null, ld = 2.6; for (const L of G.loot) { if (L.special === 'gold') continue; const d = Math.hypot(pl.pos.x - L.pos.x, pl.pos.z - L.pos.z); if (d < ld) { ld = d; nl = L; } }
  if (nl) { return { kind: 'loot', L: nl, label: 'เก็บ ' + (nl.special === 'key' ? 'กุญแจโบราณ' : nl.item.name) }; }
  return best;
}
G.interact = () => {
  if (!canControl() || G.pl.dead) return; const t = nearestInteract(); if (!t) return; const pl = G.pl;
  if (t.kind === 'loot') { let n = 0; for (const L of [...G.loot]) { if (L.special !== 'gold' && Math.hypot(pl.pos.x - L.pos.x, pl.pos.z - L.pos.z) < 3.0) { if (pickupLoot(L)) n++; } } return; }
  const id = t.it.id; const ui = G.ui;
  if (id === 'exit') { G.returnToLobby(); return; }
  if (id === 'doom') { openDoomMenu(); return; }
  if (id === 'portal') { G.cine = { kind: 'portal', t: 0 }; ui.openDungeon(); }
  else if (id === 'forge') ui.openForge(); else if (id === 'chest') ui.openStorage(); else if (id === 'rack') ui.openInventory(); else if (id === 'alchemy') ui.openAlchemy();
  else if (id === 'orb') ui.openSkills(); else if (id === 'mirror') ui.openMirror(); else if (id === 'trophy') ui.openTrophy();
  else if (id === 'bed') { (async () => { await ui.fade(1, 500); pl.hp = pl.maxHp; pl.mp = pl.maxMp; pl.st = pl.maxSt; G.saveGame(); sfx('levelup'); ui.toast('พักผ่อนเรียบร้อย — บันทึกเกมแล้ว 💾', 'good'); await ui.fade(0, 700); })(); }
  else if (id === 'dummy') { G.dps = []; ui.toast('รีเซ็ตสถิติดาเมจหุ่นฝึกแล้ว — ฟันหุ่นได้เลย!'); }
  else if (id === 'shrine') { if (t.it.data !== 'used') { t.it.data = 'used'; pl.hp = pl.maxHp; pl.mp = pl.maxMp; pl.st = pl.maxSt; sfx('potion'); G.fx.burst(new V3(pl.pos.x, 1, pl.pos.z), 40, [0.4, 1, 0.6], 2, 0.2); G.fx.ring(pl.pos, 4, 0.7, 0x3aff9a); ui.toast('ฟื้นฟู HP/MP/Stamina เต็ม', 'good'); t.it.label = 'จุดพักฟื้น (ใช้แล้ว)'; t.it.enabled = () => false; } }
  else if (id === 'dchest') { const d = t.it.data; if (!d.opened) { d.opened = true; sfx('pickup'); const p = new V3(t.it.pos.x + 1.4, 0, t.it.pos.z); const lvl = DIFFS[G.run.diff].lvl + 3; for (let i = 0; i < 4; i++) dropItemEntity(S.makeItem({ type: S.pick(['weapon', 'helm', 'chest', 'gloves', 'pants', 'boots', 'ring', 'necklace']), lvl, boost: 1.2 + G.run.diff * 0.4, minR: i === 0 ? 2 : 0 }), p); dropItemEntity(S.matItem('ore', 3), p); dropItemEntity(S.potionItem(2), p); G.fx.burst(new V3(p.x, 1, p.z), 40, [1, 0.85, 0.3], 2, 0.2); t.it.enabled = () => false; d.gl.visible = false; } }
  else if (id === 'dkey') { const r = t.it.data; if (G.run.keys > 0) { G.run.keys--; openDoor(r); ui.toast('ปลดล็อกประตูแล้ว', 'good'); t.it.enabled = () => false; } else ui.toast('ยังไม่มีกุญแจ — เอาจากอีลีทที่ตายในห้องนี้', 'warn'); }
};

// ====================== Input ======================
function setupInput() {
  const I = G.input; const k: Set<string> = I.keys;
  const act = (name: string, down: boolean) => {
    if (G.mode !== 'lobby' && G.mode !== 'dungeon') return;
    if (G.uiOpen || G.paused) return;
    switch (name) {
      case 'attack': I.attackHeld = down; if (down) attackPressed(); else attackReleased(); break;
      case 'block': I.blockHeld = down; if (down) startBlock(); else endBlock(); break;
      case 'dodge': if (down) dodgePressed(); break; case 'jump': if (down) jumpPressed(); break; case 'sprint': I.sprint = down; break;
      case 'interact': if (down) G.interact(); break; case 'draw': if (down && canControl()) toggleWeapon(); break; case 'lock': if (down && G.pl.armed) toggleLock(); break;
      case 'potion': if (down) G.usePotion(); break; case 'wskill': if (down) useSkill(5); break;
    }
  };
  G.act = act;
  window.addEventListener('keydown', (ev) => {
    if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLTextAreaElement) return;
    const c = ev.code; if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'F3', 'F1'].includes(c)) ev.preventDefault();
    if (ev.repeat) { return; }
    k.add(c); initAudio();
    if (c === 'Escape') { ev.preventDefault(); ev.stopPropagation(); G.ui.escape(); return; }
    if (c === 'F3') { G.save.settings.fps = !G.save.settings.fps; G.ui.perf(G.save.settings.fps); return; }
    if (G.mode !== 'lobby' && G.mode !== 'dungeon') return;
    if (c === 'KeyL') { G.ui.toggleMouse(); return; }
    if (c === 'KeyM') { if (!G.cine) G.ui.toggleBag(); return; }
    if (c === 'KeyI' || c === 'KeyK' || c === 'KeyP') { if (G.uiOpen) { if (!G.ui.sticky()) G.ui.closeAll(); } else if (!G.paused && !G.cine) { c === 'KeyI' ? G.ui.openInventory() : c === 'KeyK' ? G.ui.openSkills() : G.ui.openStats(); } return; }
    if (G.uiOpen || G.paused) return;
    switch (c) {
      case 'KeyR': act('draw', true); break; case 'KeyF': act('interact', true); break; case 'Space': act('jump', true); break; case 'Tab': act('lock', true); break;
      case 'ControlLeft': case 'ControlRight': case 'KeyZ': case 'AltLeft': act('dodge', true); break;
      case 'KeyQ': useSkill(0); break; case 'KeyE': useSkill(1); break; case 'KeyC': useSkill(2); break; case 'KeyV': useSkill(3); break; case 'KeyX': useSkill(4); break;
      case 'KeyG': useSkill(5); break;
      case 'Digit1': G.swapWeapon(1); break; case 'Digit2': G.swapWeapon(2); break; case 'Digit3': act('potion', true); break;
    }
  });
  window.addEventListener('keyup', (ev) => { k.delete(ev.code); });
  window.addEventListener('blur', () => { k.clear(); I.attackHeld = false; I.blockHeld = false; });
  const cv = document.getElementById('root')!;
  cv.addEventListener('mousedown', (ev) => {
    if ((ev.target as HTMLElement).closest('.ui-panel, .touch, #menu, .modal, button')) return; initAudio();
    if (G.mode !== 'lobby' && G.mode !== 'dungeon') return;
    if (!G.input.locked && !G.input.touch && !G.input.dragMode && !G.input.freeMouse && !G.uiOpen) { G.ui.requestLock(); }
    if (G.input.dragMode && !G.uiOpen && !G.paused) { if (ev.button === 2) { act('block', true); return; } G.input.dragging = true; G.input.dragMoved = 0; return; }
    if (ev.button === 0) act('attack', true); else if (ev.button === 2) act('block', true);
  });
  window.addEventListener('mouseup', (ev) => { if (G.input.dragging) { G.input.dragging = false; if ((G.input.dragMoved || 0) < 6 && ev.button === 0) { act('attack', true); setTimeout(() => act('attack', false), 70); } return; } if (ev.button === 0) { if (I.attackHeld) act('attack', false); } else if (ev.button === 2) { if (I.blockHeld) act('block', false); } });
  window.addEventListener('contextmenu', (ev) => ev.preventDefault());
  window.addEventListener('mousemove', (ev) => {
    if (G.uiOpen || G.paused) return;
    if (G.input.locked) { camRotate(ev.movementX, ev.movementY); }
    else if (G.input.dragging) { G.input.dragMoved = (G.input.dragMoved || 0) + Math.abs(ev.movementX) + Math.abs(ev.movementY); camRotate(ev.movementX * 1.3, ev.movementY * 1.3); }
  });
  window.addEventListener('wheel', (ev) => { if (G.uiOpen || G.paused || (G.mode !== 'lobby' && G.mode !== 'dungeon')) return; if ((ev.target as HTMLElement).closest('.ui-panel')) return; G.cam.zoom = clamp(G.cam.zoom + Math.sign(ev.deltaY) * 0.1, 0.55, 1.9); }, { passive: true });
  document.addEventListener('pointerlockchange', () => {
    G.input.locked = document.pointerLockElement === canvas; if (G.input.locked) G.input.everLocked = true;
  });
  document.addEventListener('pointerlockerror', () => { if (G.input.everLocked) return; G.input.dragMode = true; G.ui.toast('เบราว์เซอร์ไม่รองรับ Pointer Lock — ใช้การลากเมาส์เพื่อหมุนกล้อง และใช้ปุ่มบนจอ', 'warn'); G.ui.showTouch(true); });
}
function camRotate(dx: number, dy: number) {
  const c = G.cam; const s = 0.0022 * (G.save.settings.sens || 1);
  if (G.pl?.lock && !G.pl.lock.dead) { c.yaw -= dx * s * 0.25; c.pitch = clamp(c.pitch + dy * s * 0.5, -0.3, 1.2); return; }
  c.yaw -= dx * s; c.pitch = clamp(c.pitch + dy * s * 0.9, -0.35, 1.25);
}
G.camRotate = camRotate;
function bindGlobals() { G.setMouseSens = (v: number) => { G.save.settings.sens = v; }; }

// ====================== Camera ======================
const camTmp = new V3(), camTmp2 = new V3(), camTmp3 = new V3();
function updateCamera(rdt: number, gdt: number) {
  const pl = G.pl, c = G.cam, w: World = G.world;
  const st = G.save.settings;
  if (G.mode === 'menu') { menuCamera(rdt); return; }
  if (G.cine?.kind === 'portal') {
    G.cine.t += rdt; const k = clamp(G.cine.t / 1.2, 0, 1); const e = 1 - Math.pow(1 - k, 3);
    const from = c.pos.clone(); const tp = new V3(0, 2.7, -13.2); camera.position.lerpVectors(c.cinFrom || (c.cinFrom = from), tp, e); camera.lookAt(new V3(0, 2.6, -20.4)); c.look.set(0, 2.6, -20.4);
    camera.fov = damp(camera.fov, 55, 4, rdt); camera.updateProjectionMatrix(); return;
  } else c.cinFrom = null;
  if (G.cine?.kind === 'enter') { const tp = new V3(0, 2.4, -14.0); camera.position.lerp(tp, 1 - Math.exp(-2.2 * rdt)); camera.lookAt(new V3(0, 2.4, -20.4)); return; }
  const armed = pl.armed && !pl.dead; const targetSh = armed ? 1 : 0;
  c.sh = damp(c.sh, targetSh, 9, rdt);
  const nearBoss = (G.enemies as Enemy[]).some((e) => e.isBoss && !e.dead && e.alerted);
  const nE = (G.enemies as Enemy[]).filter((e) => !e.dead && !e.dummy && e.pos.distanceTo(pl.pos) < 14).length;
  let tDist = (armed ? 3.15 : 4.7) * c.zoom + (nearBoss ? 1.1 : 0) + (nE >= 3 ? 0.5 : 0) + (G.world.arena && nearBoss ? 4.2 : 0);
  if (pl.sprintOn) tDist += 0.35;
  if (w.kind === 'lobby') tDist *= 1.14; // โถงใหญ่ ถอยกล้องให้เห็นสถาปัตยกรรม
  else if (!armed) tDist += 0.4;
  c.dist = damp(c.dist, tDist + (G.skillZoom || 0), 5, rdt);
  const fb = camTmp.set(pl.pos.x, pl.pos.y + (pl.camLift || 0) * 0.85 + 1.4 + (1 - c.sh) * 0.2 - (pl.state === 'dodge' ? 0.3 : 0), pl.pos.z);
  if (!c.initFocus) { c.focus.copy(fb); c.initFocus = true; }
  const fl = 1 - Math.exp(-20 * rdt); c.focus.x += (fb.x - c.focus.x) * fl; c.focus.z += (fb.z - c.focus.z) * fl; c.focus.y += (fb.y - c.focus.y) * (1 - Math.exp(-9 * rdt));
  // Lock-on camera
  if (pl.lock && !pl.lock.dead && !G.cine) { const ty = Math.atan2(pl.pos.x - pl.lock.pos.x, pl.pos.z - pl.lock.pos.z); c.yaw = dampAng(c.yaw, ty, 5, rdt); c.pitch = damp(c.pitch, 0.24, 4, rdt); }
  const fov = (st.fov || 68) + (pl.sprintOn ? 3 : 0) + (G.cine?.kind === 'ult' ? -8 : 0); camera.fov = damp(camera.fov, fov, 6, rdt);
  const vf = Math.tan((camera.fov * Math.PI) / 360); const off = clamp(0.19 * c.dist * vf * camera.aspect, 0.25, 1.3) * c.sh;
  const right = camTmp2.set(Math.cos(c.yaw), 0, -Math.sin(c.yaw));
  const from = camTmp3.copy(c.focus).addScaledVector(right, off);
  let dir = new V3(Math.sin(c.yaw) * Math.cos(c.pitch), Math.sin(c.pitch), Math.cos(c.yaw) * Math.cos(c.pitch));
  let dist = c.dist; let lookAt = from.clone();
  if (G.cine?.kind === 'ult') { G.cine.t += rdt; const a = G.cine.base + Math.PI + G.cine.t * 0.9; dir = new V3(Math.sin(a) * 0.9, 0.28, Math.cos(a) * 0.9).normalize(); dist = 6.5 - Math.min(2, G.cine.t * 1.2); lookAt.copy(from); lookAt.y += 0.1; }
  const want = from.clone().addScaledVector(dir, dist);
  const allowed = w.camClip(from, want);
  c.clip = allowed < c.clip ? damp(c.clip, allowed, 28, rdt) : damp(c.clip, allowed, 4, rdt); if (c.clip > dist) c.clip = dist;
  const pos = from.clone().addScaledVector(dir, Math.min(dist, c.clip));
  const ceilY = w.kind === 'lobby' ? 10.5 : 15; pos.y = clamp(pos.y, w.groundAt(pos.x, pos.z, pl.pos.y + 2, 3, 0.3) + 0.35, ceilY);
  // สั่นกล้อง
  if (G.shake > 0.001) { const s = G.shake * (st.shake ? 0.22 : 0); const q = G.time * 47; /* สั่นแบบคลื่นต่อเนื่อง ไม่กระตุกสุ่มรายเฟรม */ pos.x += Math.sin(q) * 0.5 * s; pos.y += Math.sin(q * 1.37 + 2) * 0.5 * s; pos.z += Math.sin(q * 0.83 + 4) * 0.35 * s; G.shake *= Math.exp(-7 * rdt); } else G.shake = 0;
  camera.position.copy(pos); c.pos.copy(pos);
  camera.lookAt(lookAt); camera.updateProjectionMatrix(); c.look.copy(lookAt);
  void gdt;
}
function menuCamera(rdt: number) {
  const t = G.time * 0.12; const h = lobby.anchors.hero;
  const pos = new V3(h.x + 0.6 + Math.sin(t) * 0.7, 1.7 + Math.sin(t * 0.7) * 0.12, h.z + 5 + Math.cos(t * 0.8) * 0.45);
  camera.position.lerp(pos, 1 - Math.exp(-3 * rdt)); camera.lookAt(h.x - 3.1 - Math.sin(t) * 0.35, 2.35, h.z - 3); camera.fov = 56; camera.updateProjectionMatrix();
  if (G.cam) { G.cam.pos.copy(camera.position); G.cam.cinFrom = null; }
}

// ====================== ลูปหลัก ======================
// Keeps frame rate steady: first lower render resolution (cheap, barely visible), only then drop a quality level.
// Recovers resolution slowly when there is headroom; remembers a cap if a recovery attempt immediately failed (no flip-flopping).
function governFrameRate(f: number) {
  if (document.hidden || (G.mode !== 'lobby' && G.mode !== 'dungeon') || G.fading || G.uiOpen) { lowT = 0; highT = 0; return; }
  if (f < 55) { // ต่ำกว่าเป้า 60 FPS: ลดความละเอียดทีละน้อย
    highT = 0; lowT += 0.5;
    if (lowT >= 1.5) {
      lowT = 0;
      if (renderScale > SCALE_MIN + 0.001) {
        if (G.time - lastUpAt < 15) scaleCap = Math.max(SCALE_MIN, renderScale - 0.1);
        setRenderScale(renderScale - 0.1);
      } else if (G.quality > 0 && f < 40) {
        G.ui.toast('ปรับกราฟิกลงเพื่อรักษาความลื่นไหล', 'warn'); G.applyQuality(G.quality - 1);
      }
    }
  } else {
    lowT = Math.max(0, lowT - 0.25);
    if (f >= 58 && renderScale < scaleCap - 0.001) {
      highT += 0.5;
      if (highT >= 8) { highT = 0; lastUpAt = G.time; setRenderScale(Math.min(scaleCap, renderScale + 0.1)); }
    } else highT = 0;
  }
}
let shadowTick = 0;
function loop() {
  requestAnimationFrame(loop);
  const rdt = Math.min(clock.getDelta(), 0.1); G.rdt = rdt;
  fpsAcc += rdt; fpsN++; if (fpsAcc > 0.5) { fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; G.fps = fps; G.ui.updatePerf?.(fps, renderer.info); governFrameRate(fps); }
  const mode = G.mode;
  const frozen = G.paused || (G.uiOpen && mode === 'dungeon');
  let ts = 1;
  if (G.slowT > 0) { G.slowT -= rdt; ts = G.slowScale; }
  if (G.hitstop > 0) { G.hitstop -= rdt; ts = Math.min(ts, 0.04); }
  const dt = frozen ? 0 : Math.min(rdt, 1 / 30) * ts;
  G.time += frozen ? 0 : rdt * (ts < 1 ? Math.max(ts, 0.3) : 1);
  const w: World = G.world; const pl = G.pl;
  if (mode !== 'boot') {
    if (mode === 'menu') {
      pl.rig.root.position.copy(pl.pos); pl.rig.root.rotation.y = pl.yaw;
      const tg = pl.anim.tgt; locoPose(tg, { t: G.time, phase: 0, speed: 0, lx: 0, lz: 0, armed: false, sprint: false, turn: 0 }); tg[JI_HEAD()] = 0; pl.anim.set('menu', 0.2); pl.anim.update(rdt); applyPose(pl.rig, pl.anim.cur); updateSecondary(pl.rig, rdt, 0, 0, 0, 0, 0, G.time); pl.trail.update(rdt);
      for (const e of G.enemies as Enemy[]) updateEnemy(e, dt);
    } else if (cinemaActive()) {
      stepCinema(rdt); // คัตซีน: พักโลกของเกมทั้งหมด
    } else {
      updatePlayer(dt, rdt);
      updateForm(dt);
      for (const e of [...G.enemies] as Enemy[]) updateEnemy(e, dt);
      updateHazards(dt);
      updateWeaponFx(dt);
      if (mode === 'dungeon') updateRun(dt);
      updateVfx(dt); updateExit(dt);
      updateLoot(dt);
      pl.cooldownTick = 0;
    }
    w.updates.forEach((f) => f(G.time, dt, G.fx));
    if (w.kind === 'dungeon') w.updateLights(pl.pos);
    if (w.sun && w.kind === 'dungeon') { w.sun.position.set(pl.pos.x + 12, 26, pl.pos.z + 10); w.sun.target.position.copy(pl.pos); w.sun.target.updateMatrixWorld(); }
    if (w.sky) w.sky.position.copy(camera.position);
    if (w.portal && mode === 'lobby') { const d = pl.pos.distanceTo(w.portal.pos); setPortalHum(clamp(1 - d / 22, 0, 1)); } else setPortalHum(0);
    ambientFx(dt);
    if (cinemaActive()) cinemaCamera(camera); else { updateCamera(rdt, dt); applyView(camera, rdt); }
    { const p = G.pl, b = p.rig.blob; if (b) b.position.y = (G.world.groundAt(p.pos.x, p.pos.z, p.pos.y + 0.5, 1, 0.3) - p.pos.y) / (p.rig.root.scale.y || 1) + 0.035; }
    G.fx.update(frozen ? 0 : rdt * (ts < 1 ? Math.max(ts, 0.4) : 1), camera, H * renderer.getPixelRatio());
    updateBars(camera);
    G.ui.update(rdt, nearestInteractSafe());
    if (mode === 'lobby' && G.dps) updateDps();
  }
  grade.uniforms.hurt.value = damp(grade.uniforms.hurt.value, G.pl && G.pl.hp < G.pl.maxHp * 0.3 && G.mode === 'dungeon' ? 0.55 : G.ui.hurtAmt, 8, rdt);
  grade.uniforms.dim.value = damp(grade.uniforms.dim.value, G.uiOpen && G.ui.dimWorld ? 0.4 : 0, 6, rdt);
  const fa = grade.uniforms.flash.value; fa.w = Math.max(0, fa.w - rdt * 2.5);
  bloom.enabled = G.quality >= 1;
  // เงา: ถ้าเฟรมไม่ถึงเป้า อัปเดตแผนที่เงาเฟรมเว้นเฟรม (ลดงานวาดซ้ำเกือบครึ่งของส่วนเงา)
  renderer.shadowMap.needsUpdate = fps >= 55 || (shadowTick ^= 1) === 1;
  if (composer) composer.render(); else renderer.render(scene, camera);
  if (G.uiOpen) { G.preview.wantArmed = G.ui.previewArmed; renderPreview(rdt); }
}
G.simulate = (sec: number) => {
  for (let i = 0; i < Math.round(sec * 30); i++) {
    if (G.paused || (G.uiOpen && G.mode === 'dungeon')) continue;
    const dt = 1 / 30; G.time += dt; updatePlayer(dt, dt); updateForm(dt); for (const e of [...G.enemies] as Enemy[]) updateEnemy(e, dt); updateHazards(dt); updateWeaponFx(dt); updateVfx(dt); if (G.mode === 'dungeon') { updateRun(dt); updateExit(dt); }
    G.fx.update(dt, camera, H * renderer.getPixelRatio()); updateCamera(dt, dt);
  }
};
const JI_HEAD = () => JI.pelvis * 0;
function nearestInteractSafe() { if (!canControl() || G.pl.dead) return null; return nearestInteract(); }
G.flashScreen = (hex: string) => { const c = new THREE.Color(hex); grade.uniforms.flash.value.set(c.r, c.g, c.b, 0.55); };
let dustT = 0;
function ambientFx(dt: number) {
  dustT += dt; const w: World = G.world; const pl = G.pl;
  const rate = (w.kind === 'lobby' ? 14 : 22) * G.fx.budget;
  while (dustT > 1 / rate) {
    dustT -= 1 / rate; const a = rnd(0, 6.28), r = rnd(2, 15);
    const x = camera.position.x + Math.cos(a) * r, z = camera.position.z + Math.sin(a) * r, y = rnd(0.3, w.kind === 'lobby' ? 6 : 9);
    if (w.kind === 'lobby') G.fx.add.emit(x, y, z, rnd(-0.1, 0.1), rnd(0.02, 0.12), rnd(-0.1, 0.1), 7, 0.05, 1, 0.85, 0.55, 0.35, 0, 0, 0);
    else G.fx.add.emit(x, y, z, rnd(-0.15, 0.15), rnd(0.05, 0.25), rnd(-0.15, 0.15), 7, 0.06, 0.3, 0.7, 1, 0.45, 0, 0, 0);
  }
  void pl;
}
function updateDps() {
  const d: { t: number; d: number }[] = G.dps; const now = G.time; while (d.length && now - d[0].t > 5) d.shift();
  let tot = 0; for (const x of d) tot += x.d; const span = d.length ? Math.max(1, Math.min(5, now - d[0].t)) : 1; G.ui.setDps(d.length ? { dps: Math.round(tot / span), last: d[d.length - 1].d } : null);
}
