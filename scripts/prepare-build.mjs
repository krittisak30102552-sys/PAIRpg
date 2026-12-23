import { readFileSync, writeFileSync } from 'node:fs';

const replaceOnce = (path, before, after) => {
  const source = readFileSync(path, 'utf8');
  const count = source.split(before).length - 1;
  if (count !== 1) {
    throw new Error(`${path}: expected one match, found ${count}`);
  }
  writeFileSync(path, source.replace(before, after));
};

const replaceAll = (path, before, after) => {
  const source = readFileSync(path, 'utf8');
  const count = source.split(before).length - 1;
  if (count < 1) throw new Error(`${path}: expected at least one match, found ${count}`);
  writeFileSync(path, source.replaceAll(before, after));
};

// Public-facing game identity. Keep the existing save key so players retain saves.
replaceOnce(
  'index.html',
  '<title>ABYSS HUNTER — นักล่าแห่งห้วงลึก</title>',
  '<title>PAI B — นักล่าแห่งห้วงลึก</title>',
);

replaceOnce(
  'src/game/ui.ts',
  '<h1>ABYSS<br>HUNTER</h1>',
  '<h1>PAI<br>B</h1>',
);
replaceOnce(
  'src/game/ui.ts',
  "zip.file('README.txt', 'ABYSS HUNTER — นักล่าแห่งห้วงลึก\\n\\nวิธีรัน:",
  "zip.file('README.txt', 'PAI B — นักล่าแห่งห้วงลึก\\n\\nวิธีรัน:",
);
replaceOnce("src/game/ui.ts", "'abyss-hunter-source.zip'", "'pai-b-source.zip'");
replaceAll("src/game/ui.ts", "'abyss-hunter.html'", "'pai-b.html'");
replaceOnce("src/game/ui.ts", "'abyss-hunter-save.json'", "'pai-b-save.json'");

// Medium quality is the sensible default; high remains selectable in Settings.
replaceOnce(
  'src/game/state.ts',
  'settings: { quality: 2, sens: 1, shake: true, volume: 0.7, fov: 68, fps: false, music: true },',
  'settings: { quality: 1, sens: 1, shake: true, volume: 0.7, fov: 68, fps: false, music: true },',
);

// Move legacy default-high saves to Medium once; players can still choose High manually.
replaceOnce(
  'src/game/game.ts',
  '  const sv = S.loadSave(); G.save = sv || S.defaultSave(); G.hasSave = !!sv;',
  `  const sv = S.loadSave(); G.save = sv || S.defaultSave(); G.hasSave = !!sv;
  if (sv) {
    try {
      const migrationKey = 'pai_b_quality_migration_v1';
      if (!localStorage.getItem(migrationKey)) {
        if (G.save.settings.quality === 2) G.save.settings.quality = 1;
        localStorage.setItem(migrationKey, '1');
        S.writeSave(G.save);
      }
    } catch { /* storage may be unavailable */ }
  }`,
);

// Reduce fill-rate, multisampling and shadow-map cost while preserving bloom on Medium.
replaceOnce(
  'src/game/game.ts',
  `function applyQuality(q: number) {
  G.quality = q; const dpr = window.devicePixelRatio || 1;
  renderer.setPixelRatio(q === 0 ? Math.min(dpr, 0.8) : q === 1 ? Math.min(dpr, 1.25) : Math.min(dpr, 2));
  buildComposer(q >= 2 ? 4 : 0); bloom.enabled = q >= 1; bloom.strength = q >= 2 ? 0.55 : 0.4;
  setOutlines(q >= 1); G.fx.setQuality(q);
  for (const w of [lobby, G.dungeon]) { if (w?.sun) { const s = [512, 1024, 2048][q]; w.sun.shadow.mapSize.set(s, s); w.sun.shadow.map?.dispose(); (w.sun.shadow as any).map = null; } }
  renderer.shadowMap.enabled = true; resize();
}`,
  `function applyQuality(q: number) {
  const level = clamp(Math.round(q), 0, 2);
  G.quality = level;
  const dpr = window.devicePixelRatio || 1;
  const dprLimit = [0.8, 1.1, 1.5][level];
  renderer.setPixelRatio(Math.min(dpr, dprLimit));
  buildComposer(level >= 2 ? 2 : 0);
  bloom.enabled = level >= 1;
  bloom.strength = level >= 2 ? 0.5 : 0.34;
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
  renderer.shadowMap.enabled = true;
  resize();
}`,
);

replaceOnce(
  'src/game/game.ts',
  'const s = [512, 1024, 2048][G.quality ?? 2];',
  'const s = [512, 1024, 1536][G.quality ?? 1];',
);

// Detect sustained slow frames sooner instead of waiting for severe sub-28 FPS drops.
replaceOnce(
  'src/game/game.ts',
  "if (fps < 28 && (G.mode === 'lobby' || G.mode === 'dungeon')) { lowT += 0.5; if (lowT > 4 && G.quality > 0) { lowT = 0; G.ui.toast('FPS ต่ำ — ปรับคุณภาพกราฟิกลงอัตโนมัติ', 'warn'); G.applyQuality(G.quality - 1); } }",
  "if (fps < 40 && (G.mode === 'lobby' || G.mode === 'dungeon')) { lowT += 0.5; if (lowT >= 2.5 && G.quality > 0) { lowT = 0; G.ui.toast('ปรับกราฟิกลงเพื่อรักษาความลื่นไหล', 'warn'); G.applyQuality(G.quality - 1); } }",
);

// Track only live particles on the CPU instead of scanning every particle slot each frame.
replaceOnce(
  'src/game/fx.ts',
  'export class Particles {\n  pts: THREE.Points; n: number; i = 0;',
  'export class Particles {\n  pts: THREE.Points; n: number; i = 0;\n  active = new Uint8Array(0); activeIndices: number[] = [];',
);
replaceOnce(
  'src/game/fx.ts',
  '    this.n = n;\n    this.pos = new Float32Array(n * 3);',
  '    this.n = n;\n    this.active = new Uint8Array(n);\n    this.pos = new Float32Array(n * 3);',
);
replaceOnce(
  'src/game/fx.ts',
  '    const q = this.i; this.i = (this.i + 1) % this.n;\n    this.pos[q * 3] = x;',
  '    const q = this.i; this.i = (this.i + 1) % this.n;\n    if (!this.active[q]) { this.active[q] = 1; this.activeIndices.push(q); }\n    this.pos[q * 3] = x;',
);
replaceOnce(
  'src/game/fx.ts',
  `  update(dt: number, k: number) {
    this.mat.uniforms.k.value = k;
    for (let q = 0; q < this.n; q++) {
      if (this.life[q] <= 0) { if (this.size[q] !== 0) { this.size[q] = 0; this.pos[q * 3 + 1] = -999; } continue; }
      this.life[q] -= dt; const u = Math.max(0, this.life[q] / this.maxLife[q]);
      const dr = Math.max(0, 1 - this.drag[q] * dt);
      this.vel[q * 3] *= dr; this.vel[q * 3 + 1] = this.vel[q * 3 + 1] * dr - this.grav[q] * dt; this.vel[q * 3 + 2] *= dr;
      this.pos[q * 3] += this.vel[q * 3] * dt; this.pos[q * 3 + 1] += this.vel[q * 3 + 1] * dt; this.pos[q * 3 + 2] += this.vel[q * 3 + 2] * dt;
      this.size[q] = this.s0[q] * (this.shrink[q] ? (0.3 + 0.7 * u) : 1);
      this.col[q * 4] = this.base[q * 4]; this.col[q * 4 + 1] = this.base[q * 4 + 1]; this.col[q * 4 + 2] = this.base[q * 4 + 2]; this.col[q * 4 + 3] = this.base[q * 4 + 3] * Math.min(1, u * 2.2);
    }
    const g = this.pts.geometry;
    (g.attributes.position as THREE.BufferAttribute).needsUpdate = true; (g.attributes.col as THREE.BufferAttribute).needsUpdate = true; (g.attributes.size as THREE.BufferAttribute).needsUpdate = true;
  }`,
  `  update(dt: number, k: number) {
    this.mat.uniforms.k.value = k;
    for (let i = 0; i < this.activeIndices.length;) {
      const q = this.activeIndices[i];
      this.life[q] -= dt;
      if (this.life[q] <= 0) {
        this.size[q] = 0;
        this.pos[q * 3 + 1] = -999;
        this.active[q] = 0;
        const last = this.activeIndices.pop()!;
        if (i < this.activeIndices.length) this.activeIndices[i] = last;
        continue;
      }
      const u = Math.max(0, this.life[q] / this.maxLife[q]);
      const dr = Math.max(0, 1 - this.drag[q] * dt);
      this.vel[q * 3] *= dr; this.vel[q * 3 + 1] = this.vel[q * 3 + 1] * dr - this.grav[q] * dt; this.vel[q * 3 + 2] *= dr;
      this.pos[q * 3] += this.vel[q * 3] * dt; this.pos[q * 3 + 1] += this.vel[q * 3 + 1] * dt; this.pos[q * 3 + 2] += this.vel[q * 3 + 2] * dt;
      this.size[q] = this.s0[q] * (this.shrink[q] ? (0.3 + 0.7 * u) : 1);
      this.col[q * 4] = this.base[q * 4]; this.col[q * 4 + 1] = this.base[q * 4 + 1]; this.col[q * 4 + 2] = this.base[q * 4 + 2]; this.col[q * 4 + 3] = this.base[q * 4 + 3] * Math.min(1, u * 2.2);
      i++;
    }
    const g = this.pts.geometry;
    (g.attributes.position as THREE.BufferAttribute).needsUpdate = true; (g.attributes.col as THREE.BufferAttribute).needsUpdate = true; (g.attributes.size as THREE.BufferAttribute).needsUpdate = true;
  }`,
);

// Select nearby dynamic lights without allocating and sorting a temporary array every frame.
replaceOnce(
  'src/game/world.ts',
  '  group = new THREE.Group(); boxes: Bx[] = []; cyls: Cy[] = []; inter: Inter[] = []; lights: LightSrc[] = []; pool: THREE.PointLight[] = [];',
  '  group = new THREE.Group(); boxes: Bx[] = []; cyls: Cy[] = []; inter: Inter[] = []; lights: LightSrc[] = []; pool: THREE.PointLight[] = [];\n  private lightSourcesScratch: (LightSrc | null)[] = [];\n  private lightDistancesScratch: number[] = [];',
);
replaceOnce(
  'src/game/world.ts',
  `  updateLights(p: THREE.Vector3) {
    if (!this.pool.length) return;
    const l = this.lights.map((s) => ({ s, d: s.pos.distanceToSquared(p) })).sort((a, b) => a.d - b.d);
    this.pool.forEach((pl, i) => { const e = l[i]; if (e) { pl.position.copy(e.s.pos); pl.color.setHex(e.s.color); pl.intensity = e.s.intensity; pl.distance = e.s.dist; } else pl.intensity = 0; });
  }`,
  `  updateLights(p: THREE.Vector3) {
    const count = this.pool.length;
    if (!count) return;
    if (this.lightSourcesScratch.length !== count) {
      this.lightSourcesScratch = new Array(count).fill(null);
      this.lightDistancesScratch = new Array(count).fill(Infinity);
    }
    const best = this.lightSourcesScratch;
    const distances = this.lightDistancesScratch;
    for (let i = 0; i < count; i++) { best[i] = null; distances[i] = Infinity; }
    for (const source of this.lights) {
      const d = source.pos.distanceToSquared(p);
      for (let i = 0; i < count; i++) {
        if (d >= distances[i]) continue;
        for (let j = count - 1; j > i; j--) { distances[j] = distances[j - 1]; best[j] = best[j - 1]; }
        distances[i] = d;
        best[i] = source;
        break;
      }
    }
    for (let i = 0; i < count; i++) {
      const light = this.pool[i];
      const source = best[i];
      if (source) {
        light.position.copy(source.pos);
        light.color.setHex(source.color);
        light.intensity = source.intensity;
        light.distance = source.dist;
      } else light.intensity = 0;
    }
  }`,
);


// Keep the fade overlay from trapping the player on a black frame if a scene
// transition throws, and never reacquire pointer lock while the main menu is open.
replaceOnce(
  'src/game/ui.ts',
  "  ui.fade = (to: number, ms: number, color = '#000') => new Promise<void>((res) => { G.fading = to === 1 || G.fading; fadeEl.style.transition = `opacity ${ms}ms`; fadeEl.style.background = color; fadeEl.style.opacity = String(to); fadeEl.style.pointerEvents = to ? 'auto' : 'none'; setTimeout(() => { if (to === 0) G.fading = false; res(); }, ms); });",
  "  ui.clearFade = () => { fadeEl.style.transition = 'none'; fadeEl.style.opacity = '0'; fadeEl.style.pointerEvents = 'none'; void fadeEl.offsetHeight; fadeEl.style.transition = ''; G.fading = false; };\n  ui.fade = (to: number, ms: number, color = '#000') => new Promise<void>((res) => { G.fading = to === 1 || G.fading; fadeEl.style.transition = `opacity ${ms}ms`; fadeEl.style.background = color; fadeEl.style.opacity = String(to); fadeEl.style.pointerEvents = to ? 'auto' : 'none'; setTimeout(() => { if (to === 0) G.fading = false; res(); }, ms); });"
);

replaceOnce(
  'src/game/ui.ts',
  "  ui.requestLock = () => { if (G.input.touch || G.input.dragMode || G.uiOpen || G.paused) return;",
  "  ui.requestLock = () => { if (G.mode === 'menu' || G.input.touch || G.input.dragMode || G.uiOpen || G.paused) return;"
);

replaceOnce(
  'src/game/ui.ts',
  "      case 'leave': closeModal(); G.returnToLobby(); break; case 'gomenu': closeModal(); G.goMenu(); break; case 'save':",
  "      case 'leave': closeModal(); G.returnToLobby(); break; case 'gomenu': { cur = ''; modal.classList.add('hidden'); modal.innerHTML = ''; G.uiOpen = false; G.paused = false; G.input.keys.clear(); G.input.attackHeld = false; G.input.blockHeld = false; G.goMenu(); break; } case 'save':"
);

replaceOnce(
  'src/game/game.ts',
  "G.goMenu = async () => { await G.ui.fade(1, 300); G.saveGame(); clearEnemies(); clearLoot(); G.mode = 'menu'; G.dungeon = null; setWorld(lobby); placeMenuHero(); G.ui.hideAll(); G.ui.showMenu(); document.body.classList.remove('ingame'); G.paused = false; spawnLobbyDummy(); await G.ui.fade(0, 400); };",
  `G.goMenu = async () => {
  if (G.returningToMenu) return;
  G.returningToMenu = true;
  try {
    await G.ui.fade(1, 300);
    try { G.saveGame(); } catch (saveError) { console.warn('PAI B: save skipped during menu transition', saveError); }
    if (document.pointerLockElement) document.exitPointerLock();
    clearEnemies();
    clearLoot();
    G.mode = 'menu';
    G.dungeon = null;
    G.run = null;
    G.curRoom = null;
    G.cine = null;
    G.autoWish = null;
    G.slowT = 0;
    G.slowScale = 1;
    G.hitstop = 0;
    G.timeScale = 1;
    G.shake = 0;
    G.paused = false;
    G.uiOpen = false;
    G.input.keys.clear();
    G.input.attackHeld = false;
    G.input.blockHeld = false;
    G.input.mx = 0;
    G.input.my = 0;
    G.pl.vel.set(0, 0, 0);
    G.pl.vy = 0;
    G.pl.lock = null;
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
    G.ui.hideMenu();
    G.ui.showHUD(false);
    G.ui.showMenu();
    document.body.classList.remove('ingame');
    spawnLobbyDummy();
  } catch (error) {
    console.error('PAI B: failed to return to main menu', error);
    try {
      clearEnemies();
      clearLoot();
      G.mode = 'menu';
      G.dungeon = null;
      G.run = null;
      G.cine = null;
      G.paused = false;
      G.uiOpen = false;
      setWorld(lobby);
      placeMenuHero();
      G.cam.initFocus = false;
      G.ui.hideAll();
      G.ui.hideMenu();
      G.ui.showHUD(false);
      G.ui.showMenu();
      document.body.classList.remove('ingame');
      spawnLobbyDummy();
    } catch (fallbackError) {
      console.error('PAI B: main-menu recovery failed', fallbackError);
    }
  } finally {
    try { await G.ui.fade(0, 400); } catch (fadeError) { console.warn('PAI B: fade recovery skipped', fadeError); }
    G.ui.clearFade?.();
    G.fading = false;
    G.returningToMenu = false;
  }
};`
);

console.log('PAI B menu transition recovery applied.');

