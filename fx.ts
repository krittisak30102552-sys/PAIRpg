import * as THREE from 'three';

const vs = `attribute float size; attribute vec4 col; varying vec4 vCol; uniform float k;
void main(){ vCol=col; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=clamp(size*k/(-mv.z),0.0,160.0); gl_Position=projectionMatrix*mv; }`;
// อนุภาคเรืองแสง (additive) มีแกนร้อนสีขาว + ประกายดาว 4 แฉก; ฝุ่นควันยังเป็นวงนุ่มเหมือนเดิม
const fs = `varying vec4 vCol; uniform float spark; void main(){ vec2 d=gl_PointCoord-0.5; float r=length(d); float a=smoothstep(0.5,0.05,r);
  float core=smoothstep(0.2,0.0,r)*spark; float star=max(0.0,1.0-min(abs(d.x),abs(d.y))*22.0)*smoothstep(0.5,0.0,r)*spark;
  gl_FragColor=vec4(vCol.rgb*(1.0+core*0.9)+core*0.35, vCol.a*min(1.0,a*(1.0-0.25*spark)+core*0.5+star*0.55)); }`;

export class Particles {
  pts: THREE.Points; n: number; i = 0;
  active = new Uint8Array(0); activeIndices: number[] = []; dirty = false;
  pos: Float32Array; col: Float32Array; size: Float32Array;
  vel: Float32Array; life: Float32Array; maxLife: Float32Array; grav: Float32Array; drag: Float32Array; s0: Float32Array; shrink: Float32Array; base: Float32Array;
  mat: THREE.ShaderMaterial;
  constructor(scene: THREE.Scene, n: number, additive: boolean) {
    this.n = n;
    this.active = new Uint8Array(n);
    this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 4); this.size = new Float32Array(n);
    this.vel = new Float32Array(n * 3); this.life = new Float32Array(n); this.maxLife = new Float32Array(n).fill(1); this.grav = new Float32Array(n); this.drag = new Float32Array(n); this.s0 = new Float32Array(n); this.shrink = new Float32Array(n); this.base = new Float32Array(n * 4);
    for (let q = 0; q < n; q++) this.pos[q * 3 + 1] = -999;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('col', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { k: { value: 600 }, spark: { value: additive ? 1 : 0 } }, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; scene.add(this.pts);
  }
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, r: number, g: number, b: number, a = 1, grav = 0, drag = 0, shrink = 1) {
    const q = this.i; this.i = (this.i + 1) % this.n;
    if (!this.active[q]) { this.active[q] = 1; this.activeIndices.push(q); }
    this.pos[q * 3] = x; this.pos[q * 3 + 1] = y; this.pos[q * 3 + 2] = z;
    this.vel[q * 3] = vx; this.vel[q * 3 + 1] = vy; this.vel[q * 3 + 2] = vz;
    this.life[q] = life; this.maxLife[q] = life; this.s0[q] = size; this.grav[q] = grav; this.drag[q] = drag; this.shrink[q] = shrink;
    this.base[q * 4] = r; this.base[q * 4 + 1] = g; this.base[q * 4 + 2] = b; this.base[q * 4 + 3] = a;
  }
  update(dt: number, k: number) {
    this.mat.uniforms.k.value = k;
    // Nothing alive and nothing to clear: skip the CPU loop and the GPU buffer upload entirely.
    if (!this.activeIndices.length && !this.dirty) return;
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
    this.dirty = this.activeIndices.length > 0; // one last upload after the final particle dies
    const g = this.pts.geometry;
    (g.attributes.position as THREE.BufferAttribute).needsUpdate = true; (g.attributes.col as THREE.BufferAttribute).needsUpdate = true; (g.attributes.size as THREE.BufferAttribute).needsUpdate = true;
  }
}

// ---- รอยดาบ ----
export class Trail {
  mesh: THREE.Mesh; N = 18; hist: { a: THREE.Vector3; b: THREE.Vector3; age: number }[] = [];
  pos: Float32Array; alpha: Float32Array; life = 0.22; active = false;
  mat: THREE.ShaderMaterial;
  constructor(scene: THREE.Scene, color: THREE.ColorRepresentation = 0x7fe8ff) {
    this.pos = new Float32Array(this.N * 2 * 3); this.alpha = new Float32Array(this.N * 2);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('al', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    const idx: number[] = []; for (let i = 0; i < this.N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { c: { value: new THREE.Color(color).multiplyScalar(1.5) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'attribute float al; varying float vA; void main(){ vA=al; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: 'uniform vec3 c; varying float vA; void main(){ float h=pow(vA,4.0); gl_FragColor=vec4(c*vA + vec3(h*0.55), vA*0.9);}',
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; scene.add(this.mesh); this.mesh.visible = false;
  }
  setColor(c: THREE.ColorRepresentation) { this.mat.uniforms.c.value.set(c).multiplyScalar(1.5); }
  push(a: THREE.Vector3, b: THREE.Vector3) { this.hist.unshift({ a: a.clone(), b: b.clone(), age: 0 }); if (this.hist.length > this.N) this.hist.pop(); }
  update(dt: number) {
    for (const h of this.hist) h.age += dt;
    while (this.hist.length && this.hist[this.hist.length - 1].age > this.life) this.hist.pop();
    const n = this.hist.length;
    if (n < 2) { this.mesh.visible = false; return; }
    this.mesh.visible = true;
    for (let i = 0; i < this.N; i++) {
      const h = this.hist[Math.min(i, n - 1)];
      this.pos[i * 6] = h.a.x; this.pos[i * 6 + 1] = h.a.y; this.pos[i * 6 + 2] = h.a.z;
      this.pos[i * 6 + 3] = h.b.x; this.pos[i * 6 + 4] = h.b.y; this.pos[i * 6 + 5] = h.b.z;
      const al = i < n ? Math.max(0, 1 - h.age / this.life) : 0;
      this.alpha[i * 2] = al * 0.3; this.alpha[i * 2 + 1] = al;
    }
    this.mesh.geometry.setDrawRange(0, (this.N - 1) * 6);
    (this.mesh.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.mesh.geometry.attributes.al as THREE.BufferAttribute).needsUpdate = true;
  }
}

interface Timed { obj: THREE.Object3D | null; life: number; age: number; upd: (k: number, dt: number) => void; end?: () => void }

export class FX {
  add: Particles; norm: Particles; timed: Timed[] = [];
  scene: THREE.Scene; layer: HTMLElement; floats: { el: HTMLElement; p: THREE.Vector3; t: number; life: number; vy: number }[] = [];
  ringGeo = new THREE.RingGeometry(0.85, 1, 40, 1);
  crescentGeo = new THREE.RingGeometry(0.55, 1, 28, 1, -1.05, 2.1);
  beamGeo = new THREE.CylinderGeometry(0.28, 0.28, 9, 10, 1, true).translate(0, 4.5, 0);
  haloGeo = new THREE.PlaneGeometry(2.1, 2.1);
  haloTex = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d')!;
    const g = c.createRadialGradient(64, 64, 10, 64, 64, 63); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.72, 'rgba(255,255,255,0.35)'); g.addColorStop(0.88, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(cv);
  })();
  budget = 1; private _v = new THREE.Vector3();
  constructor(scene: THREE.Scene, layer: HTMLElement) {
    this.scene = scene; this.layer = layer;
    this.add = new Particles(scene, 2200, true); this.norm = new Particles(scene, 700, false);
  }
  setQuality(q: number) { this.budget = [0.35, 0.7, 1][q] ?? 1; }
  update(dt: number, cam: THREE.PerspectiveCamera, H: number) {
    const k = H / (2 * Math.tan((cam.fov * Math.PI) / 360));
    this.add.update(dt, k); this.norm.update(dt, k);
    for (let i = this.timed.length - 1; i >= 0; i--) {
      const t = this.timed[i]; t.age += dt; const u = Math.min(1, t.age / t.life);
      t.upd(u, dt);
      if (u >= 1) { if (t.obj) { this.scene.remove(t.obj); } t.end?.(); this.timed.splice(i, 1); }
    }
    const v = this._v;
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i]; f.t += dt; f.p.y += f.vy * dt; f.vy *= 0.96;
      if (f.t > f.life) { f.el.remove(); this.floats.splice(i, 1); continue; }
      v.copy(f.p).project(cam);
      if (v.z > 1) { f.el.style.opacity = '0'; continue; }
      const u = f.t / f.life; const sc = u < 0.12 ? 0.5 + u * 8 : 1 - (u - 0.12) * 0.25;
      f.el.style.transform = `translate(-50%,-50%) translate(${((v.x + 1) / 2) * innerWidth}px,${((1 - v.y) / 2) * innerHeight}px) scale(${sc})`;
      f.el.style.opacity = String(u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1);
    }
  }
  float(p: THREE.Vector3, text: string, cls = '') {
    if (this.floats.length > 40) { const o = this.floats.shift()!; o.el.remove(); }
    const el = document.createElement('div'); el.className = 'dmg ' + cls; el.textContent = text; this.layer.appendChild(el);
    this.floats.push({ el, p: p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.4, 0, (Math.random() - 0.5) * 0.4)), t: 0, life: cls.includes('crit') ? 1.2 : 0.9, vy: 1.6 });
  }
  spawn(obj: THREE.Object3D, life: number, upd: (k: number, dt: number) => void, end?: () => void) { this.scene.add(obj); this.timed.push({ obj, life, age: 0, upd, end }); return obj; }
  sparks(p: THREE.Vector3, n: number, col: [number, number, number], speed = 6, size = 0.12, life = 0.4) {
    if (n >= 8 && this.budget > 0.5) this.add.emit(p.x, p.y, p.z, 0, 0, 0, 0.1, size * 8, col[0], col[1], col[2], 0.55, 0, 0);
    n = Math.ceil(n * this.budget);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, e = Math.random() * 1.4 - 0.2, s = speed * (0.4 + Math.random());
      this.add.emit(p.x, p.y, p.z, Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s + 1.5, Math.sin(a) * Math.cos(e) * s, life * (0.5 + Math.random()), size * (0.6 + Math.random()), col[0], col[1], col[2], 1, 12, 2.2);
    }
  }
  dust(p: THREE.Vector3, n: number, spread = 1.5, col: [number, number, number] = [0.5, 0.5, 0.55]) {
    n = Math.ceil(n * this.budget);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = spread * (0.3 + Math.random());
      this.norm.emit(p.x + Math.cos(a) * 0.2, p.y + 0.1, p.z + Math.sin(a) * 0.2, Math.cos(a) * s, 0.5 + Math.random() * 1.2, Math.sin(a) * s, 0.7 + Math.random() * 0.6, 0.6 + Math.random() * 0.6, col[0], col[1], col[2], 0.35, -0.3, 2.5, 0);
    }
  }
  burst(p: THREE.Vector3, n: number, col: [number, number, number], r = 1, size = 0.18, up = 1) {
    n = Math.ceil(n * this.budget);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, e = (Math.random() - 0.3) * 1.5;
      this.add.emit(p.x, p.y, p.z, Math.cos(a) * Math.cos(e) * r * 3, Math.sin(e) * r * 3 * up + 1, Math.sin(a) * Math.cos(e) * r * 3, 0.5 + Math.random() * 0.7, size * (0.5 + Math.random()), col[0], col[1], col[2], 1, 0, 2.5);
    }
  }
  ring(p: THREE.Vector3, r: number, life: number, color: number, width = 1, y = 0.05) {
    const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.5), transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.rotation.x = -Math.PI / 2; m.position.set(p.x, p.y + y, p.z); m.renderOrder = 3;
    const halo = new THREE.Mesh(this.haloGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color), map: this.haloTex, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.renderOrder = 3; m.add(halo);
    this.spawn(m, life, (k) => { const s = 0.2 + (r - 0.2) * (1 - Math.pow(1 - k, 3)); m.scale.set(s, s, s * width); (m.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - k); (halo.material as THREE.MeshBasicMaterial).opacity = 0.45 * (1 - k) * (1 - k); }, () => { (m.material as THREE.Material).dispose(); (halo.material as THREE.Material).dispose(); });
  }
  crescent(p: THREE.Vector3, yaw: number, color: number, size: number, life = 0.25, tilt = 0) {
    const m = new THREE.Mesh(this.crescentGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.7), transparent: true, opacity: 1, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.position.copy(p); m.rotation.set(-Math.PI / 2 + tilt, 0, 0); const g = new THREE.Group(); g.add(m); g.rotation.y = yaw; g.position.copy(p); m.position.set(0, 0, 0);
    g.rotation.order = 'YXZ'; m.rotation.set(-Math.PI / 2, 0, -Math.PI / 2); g.rotation.z = tilt;
    this.spawn(g, life, (k) => { const s = size * (0.6 + k * 0.6); g.scale.set(s, s, s); (m.material as THREE.MeshBasicMaterial).opacity = 1 - k; }, () => (m.material as THREE.Material).dispose());
    return g;
  }
  telegraph(p: THREE.Vector3, yaw: number, range: number, arc: number, dur: number, color = 0xff2a2a) {
    const geo = arc >= 6.2 ? new THREE.CircleGeometry(range, 40) : new THREE.CircleGeometry(range, 24, Math.PI / 2 - arc / 2, arc);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.rotation.z = 0;
    const g = new THREE.Group(); g.add(m); g.position.set(p.x, p.y + 0.06, p.z); g.rotation.y = yaw + Math.PI;
    // CircleGeometry sector starts at +x axis rotated; rotate group so sector faces forward
    m.rotation.set(-Math.PI / 2, 0, 0);
    g.rotation.y = yaw + Math.PI * 0; m.rotation.z = Math.PI;
    this.spawn(g, dur, (k) => { mat.opacity = 0.12 + 0.38 * k * k; }, () => { geo.dispose(); mat.dispose(); });
    return g;
  }
  beam(p: THREE.Vector3, color: THREE.ColorRepresentation, h = 1) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { c: { value: new THREE.Color(color).multiplyScalar(1.3) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: 'uniform vec3 c; varying vec2 vUv; void main(){ float a=(1.0-vUv.y); a*=a; gl_FragColor=vec4(c, a*0.55);}',
    });
    const m = new THREE.Mesh(this.beamGeo, mat); m.position.copy(p); m.scale.set(1, h, 1); return m;
  }
  lightning(a: THREE.Vector3, b: THREE.Vector3, color = 0xaad8ff, life = 0.25) {
    const pts: THREE.Vector3[] = []; const n = 9;
    for (let i = 0; i <= n; i++) { const t = i / n; const p = a.clone().lerp(b, t); if (i > 0 && i < n) p.add(new THREE.Vector3((Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.9)); pts.push(p); }
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    const m = new THREE.Line(g, new THREE.LineBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2), transparent: true, blending: THREE.AdditiveBlending }));
    this.spawn(m, life, (k) => { (m.material as THREE.LineBasicMaterial).opacity = 1 - k; }, () => { g.dispose(); (m.material as THREE.Material).dispose(); });
    this.sparks(b, 14, [0.6, 0.85, 1], 6, 0.1, 0.4);
  }
}
