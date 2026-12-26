import { buildDoom } from './pai/doomModel';
import * as THREE from 'three';
import { toon, metal, glow, M, G3, box, cyl, sph, cone, tor, dome, octa, ico, plane, buildHumanoid, applyPose, P, STANCE } from './rig';
import type { FX } from './fx';
import { batchStatic, markDynamic } from './optimize';

// ===================== Texture (Procedural) =====================
function ctex(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, rx = 1, ry = 1, srgb = true) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
const rr = (a: number, b: number) => a + Math.random() * (b - a);
function speckle(c: CanvasRenderingContext2D, w: number, h: number, n: number, a: number) { for (let i = 0; i < n; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${rr(0.01, a)})`; c.fillRect(rr(0, w), rr(0, h), rr(1, 4), rr(1, 4)); } }
export const TEX = {
  planks: () => ctex(512, 512, (c, w, h) => {
    const n = 6; for (let i = 0; i < n; i++) {
      const pw = w / n; const l = 40 + rr(-6, 6); c.fillStyle = `hsl(${rr(24, 32)},${rr(38, 50)}%,${l}%)`; c.fillRect(i * pw, 0, pw, h);
      for (let k = 0; k < 26; k++) { c.strokeStyle = `rgba(40,20,8,${rr(0.04, 0.16)})`; c.lineWidth = rr(0.5, 2); c.beginPath(); const x = i * pw + rr(2, pw - 2); c.moveTo(x, 0); c.bezierCurveTo(x + rr(-6, 6), h * 0.3, x + rr(-6, 6), h * 0.6, x + rr(-4, 4), h); c.stroke(); }
      const cuts = Math.floor(rr(1, 3)); for (let k = 0; k < cuts; k++) { c.fillStyle = 'rgba(20,10,4,0.7)'; c.fillRect(i * pw, rr(40, h - 40), pw, 3); }
      c.fillStyle = 'rgba(15,8,3,0.85)'; c.fillRect(i * pw, 0, 3, h);
    } speckle(c, w, h, 800, 0.1);
  }, 6, 7),
  wood: () => ctex(256, 256, (c, w, h) => {
    for (let i = 0; i < 8; i++) { c.fillStyle = `hsl(${rr(22, 30)},${rr(34, 46)}%,${rr(26, 34)}%)`; c.fillRect(i * 32, 0, 32, h); c.fillStyle = 'rgba(10,5,2,0.8)'; c.fillRect(i * 32, 0, 2, h); }
    for (let k = 0; k < 60; k++) { c.strokeStyle = `rgba(20,10,4,${rr(0.05, 0.2)})`; c.beginPath(); const x = rr(0, w); c.moveTo(x, 0); c.lineTo(x + rr(-3, 3), h); c.stroke(); } speckle(c, w, h, 300, 0.1);
  }, 3, 3),
  stone: (base = 100, rx = 3, ry = 2) => ctex(512, 512, (c, w, h) => {
    c.fillStyle = `hsl(220,6%,${base * 0.4}%)`; c.fillRect(0, 0, w, h);
    const rows = 6; for (let r = 0; r < rows; r++) {
      let x = (r % 2) * -40; const bh = h / rows;
      while (x < w) { const bw = rr(70, 130); c.fillStyle = `hsl(${rr(205, 235)},${rr(4, 10)}%,${rr(base * 0.28, base * 0.42)}%)`; c.fillRect(x + 2, r * bh + 2, bw - 4, bh - 4);
        const g = c.createLinearGradient(0, r * bh, 0, r * bh + bh); g.addColorStop(0, 'rgba(255,255,255,0.1)'); g.addColorStop(1, 'rgba(0,0,0,0.2)'); c.fillStyle = g; c.fillRect(x + 2, r * bh + 2, bw - 4, bh - 4); x += bw; }
    } speckle(c, w, h, 1400, 0.14);
    for (let k = 0; k < 6; k++) { c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1; c.beginPath(); let x = rr(0, w), y = rr(0, h); c.moveTo(x, y); for (let j = 0; j < 5; j++) { x += rr(-20, 20); y += rr(5, 25); c.lineTo(x, y); } c.stroke(); }
  }, rx, ry),
  slab: () => ctex(512, 512, (c, w, h) => {
    c.fillStyle = '#10151f'; c.fillRect(0, 0, w, h); const n = 2;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      c.fillStyle = `hsl(${rr(214, 228)},${rr(14, 22)}%,${rr(14, 20)}%)`; c.fillRect(i * 256 + 3, j * 256 + 3, 250, 250);
      const g = c.createRadialGradient(i * 256 + 128, j * 256 + 128, 20, i * 256 + 128, j * 256 + 128, 190); g.addColorStop(0, 'rgba(60,90,140,0.14)'); g.addColorStop(1, 'rgba(0,0,0,0.3)'); c.fillStyle = g; c.fillRect(i * 256 + 3, j * 256 + 3, 250, 250);
      c.strokeStyle = 'rgba(214,170,70,0.35)'; c.lineWidth = 2; c.strokeRect(i * 256 + 14, j * 256 + 14, 228, 228);
      if (Math.random() < 0.6) { c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 1.5; c.beginPath(); let x = i * 256 + rr(30, 220), y = j * 256 + rr(10, 60); c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += rr(-24, 24); y += rr(14, 34); c.lineTo(x, y); } c.stroke(); }
    } speckle(c, w, h, 1500, 0.1);
  }, 8, 8),
  carpet: () => ctex(256, 512, (c, w, h) => {
    c.fillStyle = '#7a1420'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#d6a843'; c.lineWidth = 8; c.strokeRect(10, 10, w - 20, h - 20); c.lineWidth = 3; c.strokeRect(26, 26, w - 52, h - 52);
    for (let y = 70; y < h - 40; y += 90) { c.fillStyle = '#b0222f'; c.beginPath(); c.moveTo(w / 2, y); c.lineTo(w / 2 + 50, y + 40); c.lineTo(w / 2, y + 80); c.lineTo(w / 2 - 50, y + 40); c.closePath(); c.fill(); c.strokeStyle = '#d6a843'; c.lineWidth = 3; c.stroke(); c.fillStyle = '#d6a843'; c.beginPath(); c.arc(w / 2, y + 40, 8, 0, 7); c.fill(); }
    speckle(c, w, h, 1200, 0.12);
  }, 1, 1),
  rune: () => ctex(512, 512, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.strokeStyle = '#fff'; c.fillStyle = '#fff'; c.lineWidth = 5; c.lineCap = 'round';
    for (const r of [248, 232, 160, 148]) { c.beginPath(); c.arc(w / 2, h / 2, r, 0, 7); c.lineWidth = r > 200 ? 4 : 3; c.stroke(); }
    const n = 28; for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283; c.save(); c.translate(w / 2 + Math.cos(a) * 196, h / 2 + Math.sin(a) * 196); c.rotate(a + 1.571); c.lineWidth = 4;
      c.beginPath(); const k = Math.floor(rr(2, 4)); c.moveTo(-6, -18); for (let j = 0; j < k; j++) c.lineTo(rr(-12, 12), rr(-18, 18)); c.lineTo(6, 18); c.stroke(); c.restore();
    }
    c.lineWidth = 3; c.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; const x = w / 2 + Math.cos(a) * 148, y = h / 2 + Math.sin(a) * 148; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.closePath(); c.stroke();
    c.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + 0.5236; const x = w / 2 + Math.cos(a) * 148, y = h / 2 + Math.sin(a) * 148; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.closePath(); c.stroke();
  }, 1, 1),
  banner: () => ctex(128, 256, (c, w, h) => {
    c.fillStyle = '#8a1424'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d9ab46'; c.lineWidth = 6; c.strokeRect(5, 5, w - 10, h - 10);
    c.fillStyle = '#d9ab46'; c.beginPath(); c.moveTo(w / 2, 50); c.lineTo(w / 2 + 34, 110); c.lineTo(w / 2, 170); c.lineTo(w / 2 - 34, 110); c.closePath(); c.fill();
    c.fillStyle = '#8a1424'; c.beginPath(); c.arc(w / 2, 110, 16, 0, 7); c.fill(); c.strokeStyle = '#d9ab46'; c.lineWidth = 3; c.stroke(); speckle(c, w, h, 300, 0.12);
  }),
  map: () => ctex(256, 256, (c, w, h) => {
    c.fillStyle = '#d8c28a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#5a3b1c'; c.lineWidth = 2;
    for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(rr(0, w), rr(0, h)); for (let k = 0; k < 6; k++) c.lineTo(rr(0, w), rr(0, h)); c.stroke(); }
    c.fillStyle = '#a81c1c'; c.font = '28px serif'; c.fillText('✕', 150, 120); speckle(c, w, h, 600, 0.15);
  }),
};

// ===================== โลก / ระบบชน =====================
export interface Bx { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number; on: boolean; tall: boolean; tag?: string; q?: number; i?: number }
export interface Cy { x: number; z: number; r: number; y0: number; y1: number; on: boolean; tall: boolean; q?: number; i?: number }
export interface Inter { id: string; pos: THREE.Vector3; r: number; label: string; enabled?: () => boolean; data?: any }
export interface LightSrc { pos: THREE.Vector3; color: number; intensity: number; dist: number }
export interface RoomInfo { i: number; kind: string; zc: number; x0: number; x1: number; z0: number; z1: number; spawn: THREE.Vector3[]; door: { box: Bx; group: THREE.Group; open: number; opening: boolean; seam: THREE.MeshBasicMaterial } | null; cleared: boolean; started: boolean; entryZ: number }
export interface Trap { pos: THREE.Vector3; r: number; off: number; spikes: THREE.Group; plate: THREE.MeshBasicMaterial; state: number }

export class World {
  group = new THREE.Group(); boxes: Bx[] = []; cyls: Cy[] = []; inter: Inter[] = []; lights: LightSrc[] = []; pool: THREE.PointLight[] = [];
  private lightSourcesScratch: (LightSrc | null)[] = [];
  private lightDistancesScratch: number[] = [];
  updates: ((t: number, dt: number, fx: FX) => void)[] = [];
  bounds = { x0: -50, x1: 50, z0: -50, z1: 50 };
  fogColor = 0x07101c; fogDensity = 0.02; spawn = new THREE.Vector3(); spawnYaw = 0;
  arena?: boolean; circle?: number; setDark?: (on: boolean) => void;
  rooms: RoomInfo[] = []; traps: Trap[] = []; sun: THREE.DirectionalLight | null = null; kind = 'lobby';
  portal: { group: THREE.Group; mat: THREE.ShaderMaterial; rings: THREE.Mesh[]; boost: number; light: THREE.PointLight; pos: THREE.Vector3; discMat: THREE.ShaderMaterial } | null = null;
  anchors: Record<string, THREE.Vector3> = {}; sky: THREE.Mesh | null = null; flames: THREE.PointLight[] = []; skyColors: [number, number] = [0x0a1428, 0x1a2a4a];
  addBox(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, tag?: string) { const b = { x0, x1, y0, y1, z0, z1, on: true, tall: y1 - y0 >= 1.8, tag }; this.boxes.push(b); return b; }
  addCyl(x: number, z: number, r: number, y0: number, y1: number) { const c = { x, z, r, y0, y1, on: true, tall: y1 - y0 >= 1.8 }; this.cyls.push(c); return c; }
  // กล่อง mesh + collider
  solid(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, o: { col?: boolean; rot?: number; cast?: boolean; tag?: string } = {}) {
    const m = M(box(w, h, d), mat, this.group, x, y + h / 2, z, { r: [0, o.rot || 0, 0], cast: o.cast !== false }); m.receiveShadow = true;
    if (o.col !== false) { if (o.rot && Math.abs(Math.sin(o.rot)) > 0.5) this.addBox(x - d / 2, x + d / 2, y, y + h, z - w / 2, z + w / 2, o.tag); else this.addBox(x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2, o.tag); }
    return m;
  }
  // ---- Broadphase: uniform grid (XZ) so collision queries only touch nearby colliders ----
  // Colliders never change footprint after creation (only `.on` toggles), so cells are indexed incrementally.
  private static CELL = 4;
  private static BIG_CELLS = 300;
  private boxGrid = new Map<number, Bx[]>(); private cylGrid = new Map<number, Cy[]>();
  private bigBoxes: Bx[] = []; private bigCyls: Cy[] = [];
  private gridBoxN = 0; private gridCylN = 0; private stamp = 0;
  private scratchB: Bx[] = []; private scratchC: Cy[] = [];
  private static key(i: number, j: number) { return (i + 2048) * 8192 + (j + 2048); }
  private syncGrid() {
    const C = World.CELL;
    for (; this.gridBoxN < this.boxes.length; this.gridBoxN++) {
      const b = this.boxes[this.gridBoxN]; b.i = this.gridBoxN;
      const i0 = Math.floor(b.x0 / C), i1 = Math.floor(b.x1 / C), j0 = Math.floor(b.z0 / C), j1 = Math.floor(b.z1 / C);
      if ((i1 - i0 + 1) * (j1 - j0 + 1) > World.BIG_CELLS) { this.bigBoxes.push(b); continue; }
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = World.key(i, j); let a = this.boxGrid.get(k); if (!a) { a = []; this.boxGrid.set(k, a); } a.push(b); }
    }
    for (; this.gridCylN < this.cyls.length; this.gridCylN++) {
      const c = this.cyls[this.gridCylN]; c.i = this.gridCylN;
      const i0 = Math.floor((c.x - c.r) / C), i1 = Math.floor((c.x + c.r) / C), j0 = Math.floor((c.z - c.r) / C), j1 = Math.floor((c.z + c.r) / C);
      if ((i1 - i0 + 1) * (j1 - j0 + 1) > World.BIG_CELLS) { this.bigCyls.push(c); continue; }
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = World.key(i, j); let a = this.cylGrid.get(k); if (!a) { a = []; this.cylGrid.set(k, a); } a.push(c); }
    }
  }
  /** Boxes whose footprint may overlap the XZ rectangle. Returned array is reused — consume before the next call. */
  private nearBoxes(xa: number, xb: number, za: number, zb: number): Bx[] {
    this.syncGrid();
    const out = this.scratchB; out.length = 0; const s = ++this.stamp; const C = World.CELL;
    for (const b of this.bigBoxes) { b.q = s; out.push(b); }
    const i0 = Math.floor(xa / C), i1 = Math.floor(xb / C), j0 = Math.floor(za / C), j1 = Math.floor(zb / C);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const a = this.boxGrid.get(World.key(i, j)); if (!a) continue;
      for (let n = 0; n < a.length; n++) { const b = a[n]; if (b.q !== s) { b.q = s; out.push(b); } }
    }
    return out;
  }
  private nearCyls(xa: number, xb: number, za: number, zb: number): Cy[] {
    this.syncGrid();
    const out = this.scratchC; out.length = 0; const s = ++this.stamp; const C = World.CELL;
    for (const c of this.bigCyls) { c.q = s; out.push(c); }
    const i0 = Math.floor(xa / C), i1 = Math.floor(xb / C), j0 = Math.floor(za / C), j1 = Math.floor(zb / C);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const a = this.cylGrid.get(World.key(i, j)); if (!a) continue;
      for (let n = 0; n < a.length; n++) { const c = a[n]; if (c.q !== s) { c.q = s; out.push(c); } }
    }
    return out;
  }
  blockedAt(x: number, z: number, y: number, r: number, h: number, step: number) {
    if (this.circle && Math.hypot(x, z) > this.circle - r) return true; // กำแพงล่องหนของลานกลม
    for (const b of this.nearBoxes(x - r, x + r, z - r, z + r)) {
      if (!b.on || b.y1 <= y + step || b.y0 >= y + h) continue;
      const cx = Math.max(b.x0, Math.min(x, b.x1)), cz = Math.max(b.z0, Math.min(z, b.z1)); const dx = x - cx, dz = z - cz;
      if (dx * dx + dz * dz < r * r) return true;
    }
    for (const c of this.nearCyls(x - r, x + r, z - r, z + r)) {
      if (!c.on || c.y1 <= y + step || c.y0 >= y + h) continue;
      const dx = x - c.x, dz = z - c.z; const rr2 = r + c.r; if (dx * dx + dz * dz < rr2 * rr2) return true;
    }
    const B = this.bounds; return x < B.x0 + r || x > B.x1 - r || z < B.z0 + r || z > B.z1 - r;
  }
  move(pos: THREE.Vector3, dx: number, dz: number, r: number, h: number, step = 0.5) {
    let hit = false;
    if (dx !== 0) { if (!this.blockedAt(pos.x + dx, pos.z, pos.y, r, h, step)) pos.x += dx; else hit = true; }
    if (dz !== 0) { if (!this.blockedAt(pos.x, pos.z + dz, pos.y, r, h, step)) pos.z += dz; else hit = true; }
    // ดันออกหากติดอยู่ในวัตถุ (เช่นประตูปิด)
    if (this.blockedAt(pos.x, pos.z, pos.y, r * 0.9, h, step)) this.pushOut(pos, r, h, step);
    return hit;
  }
  pushOut(pos: THREE.Vector3, r: number, h: number, step: number) {
    for (const b of this.nearBoxes(pos.x - r - 1, pos.x + r + 1, pos.z - r - 1, pos.z + r + 1).slice().sort((p1, p2) => p1.i! - p2.i!)) {
      if (!b.on || b.y1 <= pos.y + step || b.y0 >= pos.y + h) continue;
      const cx = Math.max(b.x0, Math.min(pos.x, b.x1)), cz = Math.max(b.z0, Math.min(pos.z, b.z1)); let dx = pos.x - cx, dz = pos.z - cz; const d2 = dx * dx + dz * dz;
      if (d2 < r * r) { if (d2 < 1e-6) { const mx = (b.x0 + b.x1) / 2, mz = (b.z0 + b.z1) / 2; dx = pos.x - mx; dz = pos.z - mz; const l = Math.hypot(dx, dz) || 1; pos.x += (dx / l) * (r + 0.1); pos.z += (dz / l) * (r + 0.1); } else { const d = Math.sqrt(d2); pos.x = cx + (dx / d) * r; pos.z = cz + (dz / d) * r; } }
    }
    for (const c of this.nearCyls(pos.x - r - 1, pos.x + r + 1, pos.z - r - 1, pos.z + r + 1).slice().sort((p1, p2) => p1.i! - p2.i!)) {
      if (!c.on || c.y1 <= pos.y + step || c.y0 >= pos.y + h) continue;
      const dx = pos.x - c.x, dz = pos.z - c.z; const d = Math.hypot(dx, dz); const rr2 = r + c.r; if (d < rr2 && d > 1e-4) { pos.x = c.x + (dx / d) * rr2; pos.z = c.z + (dz / d) * rr2; }
    }
  }
  groundAt(x: number, z: number, y: number, step = 0.5, r = 0.22) {
    let g = 0;
    for (const b of this.nearBoxes(x - r, x + r, z - r, z + r)) {
      if (!b.on || b.y1 > y + step + 0.01 || b.y1 <= g) continue;
      const cx = Math.max(b.x0, Math.min(x, b.x1)), cz = Math.max(b.z0, Math.min(z, b.z1)); if ((x - cx) ** 2 + (z - cz) ** 2 < r * r) g = b.y1;
    }
    for (const c of this.nearCyls(x - r, x + r, z - r, z + r)) { if (!c.on || c.y1 > y + step + 0.01 || c.y1 <= g) continue; if ((x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + r) ** 2) g = c.y1; }
    return g;
  }
  ceilAt(x: number, z: number, y: number, h: number, r = 0.3) {
    let c = 1e9;
    for (const b of this.nearBoxes(x - r, x + r, z - r, z + r)) { if (!b.on || b.y0 < y + h * 0.6 || b.y0 >= c) continue; const cx = Math.max(b.x0, Math.min(x, b.x1)), cz = Math.max(b.z0, Math.min(z, b.z1)); if ((x - cx) ** 2 + (z - cz) ** 2 < r * r) c = b.y0; }
    return c;
  }
  // LOS สำหรับการโจมตี (กำแพงบล็อก)
  rayClear(a: THREE.Vector3, b: THREE.Vector3, tallOnly = true, margin = 0.05) {
    const d = a.distanceTo(b); const n = Math.max(2, Math.ceil(d / 0.35));
    const e = margin + 0.01; const xa = Math.min(a.x, b.x) - e, xb = Math.max(a.x, b.x) + e, za = Math.min(a.z, b.z) - e, zb = Math.max(a.z, b.z) + e;
    const bxs = this.nearBoxes(xa, xb, za, zb).filter((bx) => bx.on && (!tallOnly || bx.tall));
    const cys = this.nearCyls(xa, xb, za, zb).filter((c) => c.on && (!tallOnly || c.tall));
    if (!bxs.length && !cys.length) return true;
    for (let i = 1; i < n; i++) {
      const t = i / n; const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, z = a.z + (b.z - a.z) * t;
      for (const bx of bxs) { if (y > bx.y0 - margin && y < bx.y1 + margin && x > bx.x0 - margin && x < bx.x1 + margin && z > bx.z0 - margin && z < bx.z1 + margin) return false; }
      for (const c of cys) { if (y > c.y0 && y < c.y1 && (x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + margin) ** 2) return false; }
    }
    return true;
  }
  // ระยะกล้องที่ปลอดภัยจาก target ไป desired
  camClip(from: THREE.Vector3, to: THREE.Vector3) {
    const d = from.distanceTo(to); const n = Math.max(3, Math.ceil(d / 0.12));
    const m = 0.28; const e = m + 0.02; const xa = Math.min(from.x, to.x) - e, xb = Math.max(from.x, to.x) + e, za = Math.min(from.z, to.z) - e, zb = Math.max(from.z, to.z) + e;
    const bxs = this.nearBoxes(xa, xb, za, zb).filter((bx) => bx.on && bx.tall);
    const cys = this.nearCyls(xa, xb, za, zb).filter((c) => c.on && c.tall);
    const B = this.bounds;
    for (let i = 1; i <= n; i++) {
      const t = i / n; const x = from.x + (to.x - from.x) * t, y = from.y + (to.y - from.y) * t, z = from.z + (to.z - from.z) * t;
      let hit = false;
      for (const bx of bxs) { if (y > bx.y0 - 0.1 && y < bx.y1 + 0.1 && x > bx.x0 - m && x < bx.x1 + m && z > bx.z0 - m && z < bx.z1 + m) { hit = true; break; } }
      if (!hit) for (const c of cys) { if (y > c.y0 && y < c.y1 && (x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + m) ** 2) { hit = true; break; } }
      if (!hit) { if (x < B.x0 + 0.3 || x > B.x1 - 0.3 || z < B.z0 + 0.3 || z > B.z1 - 0.3) hit = true; }
      if (hit) return Math.max(0.3, ((i - 1) / n) * d - 0.1);
    }
    return d;
  }
  updateLights(p: THREE.Vector3) {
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
  }
  setVisible(v: boolean) { this.group.visible = v; }
}

// ===================== Portal Shader =====================
function makePortalMat() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { t: { value: 0 }, boost: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: `varying vec2 vUv; uniform float t; uniform float boost;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){
        vec2 p=(vUv-0.5)*2.0; float r=length(p); float a=atan(p.y,p.x);
        float sw=a+ (1.0/(r+0.15))*0.9 - t*0.9;
        float v=n(vec2(sw*2.0, r*4.0 - t*1.6))*0.6 + n(vec2(sw*4.0+3.0, r*8.0 - t*2.5))*0.4;
        float core=smoothstep(0.55,0.0,r);
        float edge=smoothstep(1.0,0.82,r);
        vec3 c=mix(vec3(0.02,0.18,0.55), vec3(0.2,0.85,1.0), v);
        c+= vec3(0.6,0.95,1.0)*core*(1.0+boost*1.5);
        c+= vec3(0.1,0.5,1.0)*pow(max(0.0,1.0-abs(r-0.9)*6.0),2.0)*1.5;
        float alpha=edge*(0.55+0.45*v+core*0.6);
        gl_FragColor=vec4(c*(1.2+boost), alpha);
      }`,
  });
}

function makeSky(top: number, hor: number) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color(top) }, hor: { value: new THREE.Color(hor) } },
    vertexShader: 'varying vec3 vP; void main(){ vP=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float h=clamp(vP.y*1.6+0.1,0.0,1.0); vec3 c=mix(hor,top,pow(h,0.7)); float s=pow(max(0.0,dot(vP,normalize(vec3(0.3,0.35,0.9)))),180.0); c+=vec3(1.0,0.9,0.7)*s*2.0; gl_FragColor=vec4(c,1.0);}',
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 12), m); s.renderOrder = -10; s.frustumCulled = false; return s;
}

function buildPortal(w: World, x: number, z: number, y0 = 0) {
  const g = G3(w.group, x, y0, z); const stoneM = new THREE.MeshStandardMaterial({ map: TEX.stone(120, 1, 1), roughness: 0.85, metalness: 0.05, color: 0xb6bcc8 });
  const gold = metal(0xe0b040, 0.28, 1);
  const cy = 2.75; const ringG = G3(g, 0, cy, 0);
  const R = 2.35;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2; const s = G3(ringG, Math.cos(a) * R, Math.sin(a) * R, 0); s.rotation.z = a + Math.PI / 2;
    M(box(0.95, 0.5, 0.7), stoneM, s, 0, 0, 0, { o: false }).receiveShadow = true; M(box(0.9, 0.08, 0.74), gold, s, 0, 0.27, 0); M(box(0.9, 0.08, 0.74), gold, s, 0, -0.27, 0);
    if (i % 2 === 0) M(box(0.5, 0.04, 0.02), glow(0x59d6ff, 2.4), s, 0, 0, 0.36, { cast: false });
  }
  M(tor(R - 0.38, 0.07, 8, 48), gold, ringG, 0, 0, 0.0);
  M(tor(R + 0.38, 0.06, 8, 48), gold, ringG, 0, 0, 0.0);
  const rings: THREE.Mesh[] = [];
  const runeTex = TEX.rune();
  for (const [r, sp, zz] of [[1.95, 0.35, 0.12], [1.6, -0.55, 0.2], [1.25, 0.8, 0.28]] as number[][]) {
    const rm = new THREE.Mesh(new THREE.RingGeometry(r - 0.17, r + 0.17, 64), new THREE.MeshBasicMaterial({ map: runeTex, color: new THREE.Color(0x59d6ff).multiplyScalar(1.6), transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    // RingGeometry UV mapping is planar, so rune texture maps over the full disc
    const uvs = rm.geometry.attributes.uv as THREE.BufferAttribute; const pos = rm.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < uvs.count; i++) uvs.setXY(i, pos.getX(i) / (2 * (r + 0.17)) + 0.5, pos.getY(i) / (2 * (r + 0.17)) + 0.5);
    rm.position.z = zz; rm.userData.sp = sp; ringG.add(rm); rings.push(rm);
  }
  const mat = makePortalMat();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.95, 64), mat); disc.position.z = 0.0; ringG.add(disc);
  // แท่นหิน + บันได
  w.solid(7.6, 0.2, 5.0, stoneM, 0, 0, 0.8, { col: false }); w.solid(6.4, 0.2, 4.2, stoneM, 0, 0.2, 0.4, { col: false });
  w.addBox(x - 3.8, x + 3.8, 0, 0.2, z - 1.7, z + 3.3); w.addBox(x - 3.2, x + 3.2, 0, 0.4, z - 1.7, z + 2.5);
  const g2 = G3(w.group, x, 0, z);
  for (const sx of [-1, 1]) { // เสาข้าง + คริสตัลลอย
    M(cyl(0.45, 0.55, 3.2, 8), stoneM, g2, sx * 3.5, 1.8, 0.6, { o: false }); M(cyl(0.6, 0.6, 0.15, 8), gold, g2, sx * 3.5, 0.5, 0.6); M(cyl(0.5, 0.5, 0.15, 8), gold, g2, sx * 3.5, 3.4, 0.6);
    w.addCyl(x + sx * 3.5, z + 0.6, 0.55, 0, 3.5);
    const cr = markDynamic(M(octa(0.4), glow(0x59d6ff, 2.2), g2, sx * 3.5, 4.2, 0.6, { s: [0.7, 1.5, 0.7], cast: false }));
    w.updates.push((t) => { cr.position.y = 4.2 + Math.sin(t * 1.4 + sx) * 0.15; cr.rotation.y = t * 0.8; });
  }
  const orbs: THREE.Mesh[] = [];
  for (let i = 0; i < 7; i++) { const o = markDynamic(M(octa(0.16 + (i % 3) * 0.05), glow(0x7fe8ff, 2.4), g, 0, cy, 0, { s: [0.7, 1.4, 0.7], cast: false })); orbs.push(o); }
  const light = new THREE.PointLight(0x4ab8ff, 30, 22, 1.6); light.position.set(x, cy, z + 1.6); w.group.add(light);
  const P0 = { group: g, mat, rings, boost: 0, light, pos: new THREE.Vector3(x, 0, z), discMat: mat };
  w.portal = P0;
  w.updates.push((t, dt, fx) => {
    mat.uniforms.t.value = t; mat.uniforms.boost.value += (P0.boost - mat.uniforms.boost.value) * Math.min(1, dt * 3);
    const b = mat.uniforms.boost.value;
    for (const r of rings) r.rotation.z += r.userData.sp * dt * (1 + b * 2);
    light.intensity = (28 + Math.sin(t * 3) * 4) * (1 + b * 1.5);
    orbs.forEach((o, i) => { const a = t * (0.6 + i * 0.07) + i * 0.9; const rr2 = 2.9 + Math.sin(t + i) * 0.3; o.position.set(Math.cos(a) * rr2, cy + Math.sin(a * 1.3) * 1.8, Math.sin(a) * 0.6 + 0.3); o.rotation.y = t + i; });
    const n = (1 + b * 4) * 0.5 + Math.random();
    if (Math.random() < n * dt * 40) { const a = Math.random() * 6.28, rr2 = Math.random() * 1.9; fx.add.emit(x + Math.cos(a) * rr2, y0 + cy + Math.sin(a) * rr2, z + 0.2, (Math.random() - 0.5) * 0.4, 0.4 + Math.random() * 0.6, 1 + Math.random(), 1.6, 0.09 + Math.random() * 0.08, 0.3, 0.8, 1, 1, 0, 0.3); }
  });
  w.lights.push({ pos: new THREE.Vector3(x, cy, z + 2), color: 0x4ab8ff, intensity: 30, dist: 22 });
  return P0;
}

// ===================== LOBBY =====================
export function buildLobby(fx0?: FX): World {
  void fx0;
  const w = new World(); w.kind = 'lobby'; w.fogColor = 0x2a2018; w.fogDensity = 0.010;
  w.bounds = { x0: -15.9, x1: 15.9, z0: -22.8, z1: 13.7 };
  w.spawn.set(0, 0, 8.8); w.spawnYaw = Math.PI;
  const G = w.group;
  const planks = new THREE.MeshStandardMaterial({ map: TEX.planks(), roughness: 0.8, metalness: 0.02 });
  const woodT = TEX.wood(); const wood = new THREE.MeshStandardMaterial({ map: woodT, roughness: 0.78, color: 0xd0b090 });
  const darkWood = new THREE.MeshStandardMaterial({ map: TEX.wood(), roughness: 0.75, color: 0x8a6a50 });
  const stone = new THREE.MeshStandardMaterial({ map: TEX.stone(115, 4, 1), roughness: 0.9, color: 0xc8c4bc });
  const stoneW = new THREE.MeshStandardMaterial({ map: TEX.stone(115, 2, 2), roughness: 0.9, color: 0xc8c4bc });
  const plaster = new THREE.MeshStandardMaterial({ color: 0xcdb892, roughness: 0.95 });
  const gold = metal(0xe0b040, 0.3, 1); const iron = metal(0x3a3c44, 0.5, 0.9); const steel = metal(0xcfd8e4, 0.2, 0.95);
  const cloth = toon(0x9a1c2a); const lea = toon(0x5a3a22);
  // พื้น
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(32, 37), planks); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -4.5); floor.receiveShadow = true; G.add(floor);
  // นอกบ้าน: พื้นหญ้า ภูเขา ป่า
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ color: 0x2c4a2e, roughness: 1 })); grass.rotation.x = -Math.PI / 2; grass.position.y = -0.2; G.add(grass);
  w.sky = makeSky(0x3a78c8, 0xf2c890); G.add(w.sky);
  const mtM = new THREE.MeshStandardMaterial({ color: 0x5f7390, roughness: 1, flatShading: true }), snow = new THREE.MeshStandardMaterial({ color: 0xe8f0f8, roughness: 1, flatShading: true });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.2; const d = 130 + Math.random() * 40; const hgt = 40 + Math.random() * 50;
    const m = M(new THREE.ConeGeometry(30 + Math.random() * 20, hgt, 6), mtM, G, Math.cos(a) * d, hgt / 2 - 2, Math.sin(a) * d, { cast: false });
    M(new THREE.ConeGeometry(10, hgt * 0.28, 6), snow, m, 0, hgt * 0.36, 0, { cast: false });
  }
  const pine = new THREE.MeshStandardMaterial({ color: 0x1f4a30, roughness: 1, flatShading: true }), trunk = new THREE.MeshStandardMaterial({ color: 0x4a3322 });
  for (let i = 0; i < 110; i++) {
    const x = (Math.random() - 0.5) * 160, z = (Math.random() - 0.5) * 160; if (Math.abs(x) < 25 && Math.abs(z + 4) < 28) continue;
    const s = 0.8 + Math.random() * 1.4; const t = G3(G, x, -0.2, z); M(cyl(0.3 * s, 0.4 * s, 2 * s, 5), trunk, t, 0, s, 0, { cast: false });
    for (let k = 0; k < 3; k++) M(cone((2.4 - k * 0.6) * s, 3 * s, 6), pine, t, 0, (2.2 + k * 1.6) * s, 0, { cast: false });
  }
  // โครงบ้าน: ผนัง
  const H = 6.6;
  // ผนังใต้ (ทางเข้า) z=14.3 มีประตูกลาง + หน้าต่าง 2 บาน
  const southZ = 14.2, northZ = -23.3, westX = -16.3, eastX = 16.3;
  const wallSeg = (x0: number, x1: number, y0: number, y1: number, z: number, thick = 0.7) => { if (x1 - x0 < 0.01 || y1 - y0 < 0.01) return; w.solid(x1 - x0, y1 - y0, thick, y0 < 1.5 ? stoneW : plaster, (x0 + x1) / 2, y0, z, { col: y0 < 0.01 || y1 - y0 > 1.5 }); };
  // เหนือ+ใต้: เจาะช่องหน้าต่าง
  const wallZ = (z: number, wins: number[][], door?: number[]) => {
    const edges = [-16.5, 16.5];
    const cuts = [...wins, ...(door ? [door] : [])].sort((a, b) => a[0] - b[0]);
    let cx = edges[0];
    for (const c of cuts) {
      wallSeg(cx, c[0], 0, H, z);
      if (door && c === door) { wallSeg(c[0], c[1], 3.5, H, z); } else { wallSeg(c[0], c[1], 0, 2.4, z); wallSeg(c[0], c[1], 5.8, H, z); }
      cx = c[1];
    }
    wallSeg(cx, edges[1], 0, H, z);
  };
  wallZ(southZ, [[-8.2, -5.2], [5.2, 8.2]], [-1.5, 1.5]);
  wallZ(northZ, [[-9, -6], [6, 9]]);
  // ผนังตะวันตก/ตะวันออก
  const wallX = (x: number, wins: number[][]) => {
    let cz = -23.65; const cuts = wins.sort((a, b) => a[0] - b[0]);
    const seg = (z0: number, z1: number, y0: number, y1: number) => { if (z1 - z0 < 0.01) return; w.solid(0.7, y1 - y0, z1 - z0, y0 < 1.5 ? stoneW : plaster, x, y0, (z0 + z1) / 2); };
    for (const c of cuts) { seg(cz, c[0], 0, H); seg(c[0], c[1], 0, 5.2); seg(c[0], c[1], 7.2, H); cz = c[1]; } seg(cz, 14.55, 0, H);
  };
  wallX(westX, [[-4, -1], [3, 6]]); wallX(eastX, [[5.5, 8.5], [-12, -9]]);
  // หน้าต่างกระจก + กรอบ + แสงแดดลอด
  const glass = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xbfe0ff).multiplyScalar(0.9), transparent: true, opacity: 0.18, depthWrite: false });
  const frame = darkWood;
  const win = (x: number, y0: number, y1: number, z: number, vert: boolean, wd: number) => {
    const g = G3(G, x, (y0 + y1) / 2, z); if (vert) g.rotation.y = Math.PI / 2;
    M(plane(wd, y1 - y0), glass, g, 0, 0, 0, { cast: false }); const hh = y1 - y0;
    M(box(wd + 0.2, 0.14, 0.2), frame, g, 0, hh / 2, 0); M(box(wd + 0.2, 0.14, 0.2), frame, g, 0, -hh / 2, 0); M(box(0.14, hh, 0.2), frame, g, wd / 2, 0, 0); M(box(0.14, hh, 0.2), frame, g, -wd / 2, 0, 0);
    M(box(0.07, hh, 0.12), frame, g, 0, 0, 0); M(box(wd, 0.07, 0.12), frame, g, 0, 0, 0); M(box(wd + 0.5, 0.1, 0.4), stone, g, 0, -hh / 2 - 0.1, 0.1);
  };
  win(-6.7, 2.4, 5.8, southZ, false, 3); win(6.7, 2.4, 5.8, southZ, false, 3); win(-7.5, 2.4, 5.8, northZ, false, 3); win(7.5, 2.4, 5.8, northZ, false, 3);
  win(westX, 5.2, 7.2, -2.5, true, 3); win(westX, 5.2, 7.2, 4.5, true, 3); win(eastX, 5.2, 7.2, 7, true, 3); win(eastX, 5.2, 7.2, -10.5, true, 3);
  // ประตูทางเข้า (บานเปิดออก)
  M(box(0.3, 3.5, 0.5), darkWood, G, -1.65, 1.75, southZ); M(box(0.3, 3.5, 0.5), darkWood, G, 1.65, 1.75, southZ); M(box(3.6, 0.3, 0.5), darkWood, G, 0, 3.55, southZ);
  for (const sx of [-1, 1]) { const dg = G3(G, sx * 1.5, 0, southZ + 0.3); dg.rotation.y = sx * -1.9; M(box(1.45, 3.4, 0.14), darkWood, dg, sx * -0.72, 1.7, 0); M(box(1.45, 0.06, 0.16), iron, dg, sx * -0.72, 2.6, 0); M(box(1.45, 0.06, 0.16), iron, dg, sx * -0.72, 0.8, 0); }
  // ภายนอกประตู: แสงอ่อนๆ
  const sunDoor = new THREE.Mesh(plane(3, 3.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff0c8).multiplyScalar(1.6), transparent: true, opacity: 0.7, depthWrite: false })); sunDoor.position.set(0, 1.7, southZ + 0.6); sunDoor.rotation.y = Math.PI; G.add(sunDoor);
  // หลังคา + คาน
  const roofM = new THREE.MeshStandardMaterial({ map: TEX.wood(), color: 0x6a4a36, roughness: 0.85, side: THREE.DoubleSide });
  const rise = 4.2; const slope = Math.atan2(rise, 16.7); const rw = Math.hypot(16.7, rise);
  for (const sx of [-1, 1]) { const m = M(box(rw + 0.8, 0.28, 39), roofM, G, sx * 8.35, H + rise / 2 + 0.1, -4.5, { r: [0, 0, sx * slope], cast: true }); m.receiveShadow = true; }
  for (let z = -21.4; z <= 13; z += 4.6) {
    M(box(33.4, 0.5, 0.5), darkWood, G, 0, H + 0.1, z); // คานขวาง
    for (const sx of [-1, 1]) M(box(rw, 0.3, 0.3), darkWood, G, sx * 8.35, H + rise / 2 - 0.25, z, { r: [0, 0, sx * slope] });
    M(box(0.4, rise - 0.3, 0.4), darkWood, G, 0, H + rise / 2, z);
    for (const sx of [-1, 1]) M(box(0.25, 3.3, 0.25), darkWood, G, sx * 3.3, H + 1.6, z, { r: [0, 0, sx * 0.62] });
    for (const sx of [-1, 1]) { M(box(0.5, 0.5, 0.5), darkWood, G, sx * 16.0, H - 0.4, z); M(box(0.2, 1.8, 0.2), darkWood, G, sx * 15.2, H - 1.4, z, { r: [0, 0, sx * 0.9] }); }
  }
  M(box(0.5, 0.5, 38), darkWood, G, 0, H + rise - 0.2, -4.5);
  // หน้าจั่ว
  for (const zz of [southZ - 0.1, northZ + 0.1]) { const sh = new THREE.Shape(); sh.moveTo(-16.5, 0); sh.lineTo(16.5, 0); sh.lineTo(0, rise + 0.2); sh.closePath(); const gm = new THREE.Mesh(new THREE.ShapeGeometry(sh), plaster); gm.position.set(0, H, zz); gm.rotation.y = zz > 0 ? Math.PI : 0; G.add(gm); }
  // เสาไม้ใหญ่ภายใน
  const post = (x: number, z: number, h = H) => { w.solid(0.7, h, 0.7, darkWood, x, 0, z); M(box(0.95, 0.4, 0.95), stone, G, x, 0.2, z); M(box(1.0, 0.3, 1.0), darkWood, G, x, h - 0.15, z); M(box(0.12, 0.12, 1.3), iron, G, x, 2.2, z); };
  for (const z of [-19, -11, -3, 5, 11]) post(10.5, z);
  for (const z of [-19, -11, -3, 5, 11]) post(-10.5, z);
  // ของทั้งหมดอยู่ชั้นล่าง (ไม่มีชั้นลอย)
  const MZ = 0;
  // ใต้ชั้นลอย: ถัง ลัง
  const barrel = (x: number, z: number, y = 0) => { const b2 = G3(G, x, y, z); M(cyl(0.45, 0.45, 0.9, 10), wood, b2, 0, 0.45, 0, { s: [1, 1, 1] }); M(sph(0.5, 10, 6), wood, b2, 0, 0.45, 0, { s: [1, 0.9, 1] }); for (const yy of [0.15, 0.45, 0.75]) M(tor(0.49, 0.03, 4, 12), iron, b2, 0, yy, 0, { r: [Math.PI / 2, 0, 0] }); w.addCyl(x, z, 0.5, y, y + 0.95); };
  const crate = (x: number, z: number, s = 0.9, y = 0, rot = 0) => { w.solid(s, s, s, wood, x, y, z, { rot }); for (const sx of [-1, 1]) M(box(0.08, s + 0.04, s + 0.04), darkWood, G, x + sx * s * 0.46, y + s / 2, z, { r: [0, rot, 0] }); M(box(s + 0.04, 0.08, s + 0.04), darkWood, G, x, y + s - 0.04, z); };
  barrel(-14.9, 12.2); barrel(-14.2, 12.9); barrel(-15.3, -20.5); barrel(-14.4, -21.4); crate(-14.9, -18.9, 0.9, 0, 0.2); crate(-14.9, -18.9, 0.8, 0.9, 0.5); crate(14.8, -21.4, 1); crate(13.8, -21.7, 0.8);
  // พรม
  const carpetM = new THREE.MeshStandardMaterial({ map: TEX.carpet(), roughness: 1 });
  const cp = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 29), carpetM); cp.rotation.x = -Math.PI / 2; cp.position.set(0, 0.02, -2); cp.receiveShadow = true; G.add(cp);
  const cp2 = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 22), carpetM); void cp2;
  const rug = new THREE.Mesh(new THREE.CircleGeometry(2.4, 32), new THREE.MeshStandardMaterial({ color: 0x5a1a20, roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(7, 0.02, -2.5); G.add(rug);
  const rug2 = new THREE.Mesh(new THREE.CircleGeometry(1.9, 32), new THREE.MeshStandardMaterial({ color: 0xa88a40, roughness: 1 })); rug2.rotation.x = -Math.PI / 2; rug2.position.set(7, 0.025, -2.5); G.add(rug2);
  // ===== เตาผิง =====
  const fp = G3(G, 16.0, 0, -7);
  w.solid(1.5, 3.6, 3.6, stone, 15.2, 0, -7); w.solid(0.9, 0.35, 4.2, stoneW, 15.1, 3.6, -7, { col: false });
  M(box(1.6, 0.4, 4.4), darkWood, fp, -0.8, 3.9, 0); M(box(0.9, 0.6, 3.0), stone, fp, 0.2, 4.4, 0);
  const hole = M(box(0.5, 2.2, 2.2), toon(0x0a0603), fp, -0.62, 1.15, 0, { cast: false });
  void hole;
  M(box(0.1, 0.1, 0.1), iron, fp, 0, 0, 0);
  for (const sz of [-1.2, 1.2]) M(cyl(0.2, 0.25, 2.4, 8), stoneW, fp, -1.15, 1.2, sz * 1.0);
  M(cyl(0.7, 1.0, 2.5, 6), stone, fp, -0.2, 5.2, 0);
  for (let i = 0; i < 3; i++) M(cyl(0.12, 0.14, 1.6, 6), toon(0x4a3020), fp, -0.9 + i * 0.1, 0.12, -0.6 + i * 0.6, { r: [Math.PI / 2, 0, 0.3 * i] });
  const flames: THREE.Mesh[] = []; const flameMat = glow(0xff8a2a, 1.8), flameMat2 = glow(0xffd060, 2.2);
  for (let i = 0; i < 5; i++) { const f = markDynamic(M(cone(0.25 - i * 0.02, 1.2 - i * 0.1, 6), i < 3 ? flameMat : flameMat2, fp, -0.9, 0.7, -0.8 + i * 0.4, { cast: false })); flames.push(f); }
  const fireLight = new THREE.PointLight(0xff8a3a, 40, 20, 1.5); fireLight.position.set(14.0, 1.3, -7); G.add(fireLight);
  w.lights.push({ pos: new THREE.Vector3(14, 1.3, -7), color: 0xff8a3a, intensity: 40, dist: 20 });
  w.updates.push((t, dt, fx) => {
    flames.forEach((f, i) => { f.scale.set(1, 0.75 + Math.sin(t * 9 + i * 2) * 0.22 + Math.sin(t * 17 + i) * 0.1, 1); f.rotation.z = Math.sin(t * 6 + i) * 0.1; });
    fireLight.intensity = 38 + Math.sin(t * 11) * 5 + Math.sin(t * 23) * 3;
    if (Math.random() < dt * 14) fx.add.emit(14.7, 1.0, -7 + (Math.random() - 0.5) * 1.6, -0.3 - Math.random() * 0.4, 1.5 + Math.random() * 1.5, (Math.random() - 0.5) * 0.6, 1.4 + Math.random(), 0.07 + Math.random() * 0.06, 1, 0.55, 0.15, 1, -0.5, 0.2);
  });
  // แต่งผนังตะวันออก: อุปกรณ์แขวน + โล่
  const wallWeapon = (x: number, y: number, z: number, rotY: number) => {
    const g = G3(G, x, y, z); g.rotation.y = rotY; M(dome(0.5, 1.4), metal(0x8a1c28, 0.5, 0.6), g, 0, 0, 0.05, { r: [Math.PI / 2, 0, 0], o: false }); M(tor(0.5, 0.04, 5, 20), gold, g, 0, 0, 0.06);
    for (const s of [-1, 1]) { const sw = G3(g, 0, 0, 0.12); sw.rotation.z = s * 0.7; M(box(0.07, 1.5, 0.02), steel, sw, 0, 0, 0); M(box(0.4, 0.06, 0.06), gold, sw, 0, -0.35, 0); M(box(0.06, 0.3, 0.06), lea, sw, 0, -0.55, 0); }
  };
  wallWeapon(15.85, 4.4, 2, -Math.PI / 2); wallWeapon(15.85, 4.4, -13, -Math.PI / 2); wallWeapon(-15.85, 3.5, -10, Math.PI / 2); wallWeapon(0, 4.6, southZ - 0.45, Math.PI);
  // ธง
  const bannerM = new THREE.MeshStandardMaterial({ map: TEX.banner(), side: THREE.DoubleSide, roughness: 0.9 });
  const banners: THREE.Mesh[] = [];
  for (const [x, z, ry] of [[-3.8, northZ + 0.5, 0], [3.8, northZ + 0.5, 0], [-4.5, southZ - 0.5, Math.PI], [4.5, southZ - 0.5, Math.PI], [15.7, -15, -Math.PI / 2]] as number[][]) {
    const g = G3(G, x, 5.6, z); g.rotation.y = ry; M(cyl(0.05, 0.05, 1.8, 6), gold, g, 0, 0.1, 0, { r: [0, 0, Math.PI / 2] }); const bn = markDynamic(M(plane(1.3, 3.0), bannerM, g, 0, -1.3, 0.05, { cast: false })); banners.push(bn);
    for (let i = -1; i <= 1; i++) M(cone(0.1, 0.3, 4), gold, g, i * 0.5, -2.95, 0.05, { r: [Math.PI, 0, 0] });
  }
  w.updates.push((t) => banners.forEach((b, i) => { b.rotation.x = Math.sin(t * 1.2 + i) * 0.03; b.rotation.z = Math.sin(t * 0.9 + i * 2) * 0.02; }));
  // โคมไฟแขวน
  const chand = markDynamic(G3(G, 0, 6.2, 0));
  const cands: THREE.Mesh[] = [];
  M(tor(1.4, 0.08, 6, 24), iron, chand, 0, -1.2, 0, { r: [Math.PI / 2, 0, 0] }); M(tor(0.8, 0.06, 6, 20), iron, chand, 0, -1.0, 0, { r: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; M(cyl(0.02, 0.02, 2.4, 4), iron, chand, Math.cos(a) * 0.7, 0, Math.sin(a) * 0.7, { r: [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3] }); }
  M(cyl(0.04, 0.04, 2.2, 4), iron, chand, 0, 1.0, 0);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; const R = i < 6 ? 1.4 : 0.8; M(cyl(0.05, 0.05, 0.3, 6), toon(0xf4ecd0), chand, Math.cos(a) * R, -1.0, Math.sin(a) * R); cands.push(markDynamic(M(cone(0.04, 0.12, 5), flameMat2, chand, Math.cos(a) * R, -0.8, Math.sin(a) * R, { cast: false }))); }
  const chLight = new THREE.PointLight(0xffc880, 22, 18, 1.5); chLight.position.set(0, 4.5, 0); G.add(chLight);
  w.lights.push({ pos: new THREE.Vector3(0, 4.5, 0), color: 0xffc880, intensity: 22, dist: 18 });
  w.updates.push((t) => { chand.rotation.y = Math.sin(t * 0.3) * 0.05; cands.forEach((c, i) => c.scale.y = 0.85 + Math.sin(t * 10 + i * 3) * 0.2); chLight.intensity = 20 + Math.sin(t * 7) * 2; });
  // โต๊ะอาหาร + เก้าอี้ + ของบนโต๊ะ
  const table = (x: number, z: number, wd: number, dp: number, rot = 0) => {
    const g = G3(G, x, 0, z); g.rotation.y = rot; M(box(wd, 0.1, dp), wood, g, 0, 0.95, 0).receiveShadow = true; M(box(wd - 0.2, 0.08, dp - 0.2), darkWood, g, 0, 0.85, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) M(box(0.14, 0.9, 0.14), darkWood, g, sx * (wd / 2 - 0.15), 0.45, sz * (dp / 2 - 0.15));
    w.addBox(x - (rot ? dp : wd) / 2, x + (rot ? dp : wd) / 2, 0, 1.0, z - (rot ? wd : dp) / 2, z + (rot ? wd : dp) / 2); return g;
  };
  const tb = table(-3.6, -4, 2.8, 1.5, 0);
  M(plane(1.0, 0.7), new THREE.MeshStandardMaterial({ map: TEX.map(), roughness: 1 }), tb, -0.5, 1.011, 0.05, { r: [-Math.PI / 2, 0, 0.2], cast: false });
  for (let i = 0; i < 3; i++) { M(cyl(0.16, 0.12, 0.03, 12), metal(0xd8d8e0, 0.25, 0.9), tb, 0.5 + i * 0.3, 1.02, -0.2 + (i % 2) * 0.4); M(cyl(0.05, 0.04, 0.1, 8), metal(0xe0b040, 0.3, 1), tb, 0.45 + i * 0.32, 1.06, 0.4 - (i % 2) * 0.1); }
  M(cyl(0.04, 0.04, 0.2, 6), toon(0xf0e8c8), tb, -1.2, 1.1, -0.4); M(cone(0.03, 0.08, 5), flameMat2, tb, -1.2, 1.24, -0.4, { cast: false });
  const chair = (x: number, z: number, rot: number) => { const g = G3(G, x, 0, z); g.rotation.y = rot; M(box(0.5, 0.06, 0.5), wood, g, 0, 0.5, 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) M(box(0.06, 0.5, 0.06), darkWood, g, sx * 0.22, 0.25, sz * 0.22); M(box(0.5, 0.6, 0.06), wood, g, 0, 0.85, -0.23); M(box(0.5, 0.06, 0.07), darkWood, g, 0, 1.18, -0.23); w.addCyl(x, z, 0.28, 0, 0.9); };
  chair(-4.5, -5.3, 0); chair(-2.7, -5.3, 0); chair(-4.5, -2.7, Math.PI); chair(-2.7, -2.7, Math.PI); chair(-5.5, -4, Math.PI / 2);
  // ชั้นหนังสือ
  const bookshelf = (x: number, y: number, z: number, rot: number, wd = 2.4, h = 3.2) => {
    const g = G3(G, x, y, z); g.rotation.y = rot; M(box(wd, h, 0.1), darkWood, g, 0, h / 2, -0.25); for (const sx of [-1, 1]) M(box(0.1, h, 0.5), darkWood, g, sx * wd / 2, h / 2, 0); M(box(wd + 0.2, 0.1, 0.6), darkWood, g, 0, h, 0);
    const cols = [0x8a1c28, 0x1c3d7a, 0x1f5a3a, 0x6a3a8a, 0xb08a30, 0x4a2a1a, 0x2a4a5a];
    for (let s = 0; s < 4; s++) {
      M(box(wd, 0.06, 0.5), darkWood, g, 0, 0.1 + s * (h / 4), 0);
      let xx = -wd / 2 + 0.15; while (xx < wd / 2 - 0.2) { const bw = 0.06 + Math.random() * 0.08, bh = 0.4 + Math.random() * 0.3; M(box(bw, bh, 0.3), toon(cols[Math.floor(Math.random() * cols.length)]), g, xx + bw / 2, 0.13 + s * (h / 4) + bh / 2, -0.03, { r: [0, 0, Math.random() < 0.08 ? 0.25 : 0], cast: false }); xx += bw + 0.01; }
    }
    if (y < 0.1) w.addBox(x - (rot ? 0.3 : wd / 2), x + (rot ? 0.3 : wd / 2), 0, h, z - (rot ? wd / 2 : 0.3), z + (rot ? wd / 2 : 0.3));
  };
  bookshelf(-3, 0, northZ + 0.7, 0, 2.6); bookshelf(-15.5, 0, 11.4, Math.PI / 2, 2.2, 2.8); bookshelf(-15.5, 0, -2.2, Math.PI / 2, 2.2, 2.8); bookshelf(3, 0, northZ + 0.7, 0, 2.6);
  // หีบสมบัติ (คลังเก็บของ)
  const chest = (x: number, z: number, y: number, rot: number, big = 1) => {
    const g = G3(G, x, y, z); g.rotation.y = rot; g.scale.setScalar(big);
    M(box(1.3, 0.7, 0.8), wood, g, 0, 0.35, 0).receiveShadow = true; const lid = M(cyl(0.4, 0.4, 1.3, 10, ), wood, g, 0, 0.7, 0, { r: [0, 0, Math.PI / 2], s: [1, 1, 1] }); lid.scale.x = 1;
    for (const sx of [-0.5, 0, 0.5]) { M(box(0.1, 0.72, 0.84), gold, g, sx, 0.36, 0); M(box(0.1, 0.1, 0.82), gold, g, sx, 0.86, 0, {}); }
    M(box(0.18, 0.2, 0.06), gold, g, 0, 0.68, 0.42); return g;
  };
  chest(-8, -13.2, 0, 0); w.addBox(-8.7, -7.3, 0, 1.1, -13.7, -12.7);
  // ชั้นวางอุปกรณ์
  const rack = G3(G, 15.2, 0, 1.2); rack.rotation.y = -Math.PI / 2;
  M(box(2.6, 0.12, 0.6), darkWood, rack, 0, 0.1, 0); M(box(2.6, 0.1, 0.5), darkWood, rack, 0, 1.0, -0.2); for (const sx of [-1.2, 1.2]) M(box(0.14, 2.2, 0.14), darkWood, rack, sx, 1.1, -0.25);
  M(box(2.6, 0.08, 0.08), darkWood, rack, 0, 1.9, -0.28);
  const wcol = [0xcfd8e4, 0x9aa8bc, 0xe0b040, 0x8a5aff, 0xff7a5a];
  for (let i = 0; i < 5; i++) { const s = G3(rack, -1.0 + i * 0.5, 1.0, -0.05); s.rotation.set(-0.05, 0, i % 2 ? 0.04 : -0.04); M(box(0.06, 1.1, 0.02), metal(wcol[i], 0.25, 0.9), s, 0, 0.7, 0); M(box(0.3, 0.05, 0.05), gold, s, 0, 0.1, 0); M(box(0.06, 0.25, 0.06), lea, s, 0, -0.05, 0); }
  M(cyl(0.025, 0.025, 2.2, 5), darkWood, rack, 1.3, 1.1, 0.15); M(cone(0.06, 0.3, 4), steel, rack, 1.3, 2.3, 0.15);
  w.addBox(14.2, 15.8, 0, 1.2, -0.2, 2.6);
  // หุ่นแสดงชุดเกราะ
  const mn = G3(G, 14.7, 0, -2.8); mn.rotation.y = -Math.PI / 2 - 0.3;
  M(cyl(0.3, 0.35, 0.1, 8), darkWood, mn, 0, 0.05, 0); M(cyl(0.04, 0.04, 1.2, 6), darkWood, mn, 0, 0.7, 0);
  M(cyl(0.24, 0.17, 0.6, 10), metal(0x15161e, 0.38, 0.75), mn, 0, 1.4, 0, { s: [1, 1, 0.7], o: true }); M(box(0.12, 0.45, 0.04), gold, mn, 0, 1.4, 0.2);
  for (const sx of [-1, 1]) M(dome(0.16, 1.4), metal(0x15161e, 0.38, 0.75), mn, sx * 0.3, 1.64, 0, { s: [1.1, 0.8, 1], o: true }), M(tor(0.16, 0.015, 4, 12), gold, mn, sx * 0.3, 1.64, 0, { r: [Math.PI / 2, 0, 0] });
  M(sph(0.15, 10, 8), metal(0x15161e, 0.38, 0.75), mn, 0, 1.92, 0); M(cone(0.04, 0.3, 5), gold, mn, 0, 2.15, -0.02);
  w.addCyl(14.7, -2.8, 0.4, 0, 2.2);
  // โต๊ะช่างตีเหล็ก
  const forge = G3(G, 15.3, 0, 8.6); forge.rotation.y = -Math.PI / 2;
  M(box(1.6, 1.3, 1.2), stone, forge, 0, 0.65, 0, { o: false }); M(box(1.0, 0.5, 0.9), stoneW, forge, 0, 1.55, -0.1); M(cyl(0.3, 0.4, 2.0, 6), stone, forge, 0, 2.8, -0.2);
  M(box(1.1, 0.04, 0.8), glow(0xff5a1a, 2.0), forge, 0, 1.32, 0, { cast: false }); const fl2 = new THREE.PointLight(0xff6a2a, 10, 8, 1.6); fl2.position.set(14.4, 1.6, 8.6); G.add(fl2);
  w.updates.push((t) => { fl2.intensity = 9 + Math.sin(t * 13) * 2.5; });
  w.addBox(14.4, 16, 0, 1.4, 7.8, 9.4);
  const anvil = G3(G, 12.8, 0, 8.6); M(box(0.5, 0.7, 0.5), darkWood, anvil, 0, 0.35, 0); M(box(0.85, 0.2, 0.4), iron, anvil, 0, 0.8, 0); M(box(0.5, 0.3, 0.3), iron, anvil, 0, 0.7, 0); M(cone(0.14, 0.45, 5), iron, anvil, 0.6, 0.8, 0, { r: [0, 0, -Math.PI / 2] }); M(box(0.6, 0.05, 0.3), metal(0xff7a30, 0.4, 0.5, { emissive: 0xff4a10, emissiveIntensity: 0.6 }), anvil, 0, 0.92, 0);
  w.addCyl(12.8, 8.6, 0.5, 0, 1.0);
  const bench = table(13.4, 11.6, 2.0, 0.8, 0); M(box(0.08, 0.5, 0.08), lea, bench, 0.3, 1.25, 0); M(box(0.3, 0.14, 0.14), iron, bench, 0.3, 1.52, 0); M(box(0.6, 0.04, 0.2), steel, bench, -0.4, 1.03, 0.1);
  // โต๊ะปรุงยา
  const alch = table(-14.6, -5, 2.2, 1.1, 0);
  const potCols = [0x4aff9a, 0xff4a6a, 0x4a9aff, 0xc04aff, 0xffd04a, 0x4aff9a];
  potCols.forEach((c, i) => { const bt = G3(alch, -0.9 + i * 0.35, 1.0, (i % 2) * 0.3 - 0.15); M(sph(0.1, 10, 8), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.2, transparent: true, opacity: 0.85 }), bt, 0, 0.1, 0, { cast: false }); M(cyl(0.03, 0.04, 0.12, 6), toon(0xcad8e0), bt, 0, 0.24, 0); M(cyl(0.035, 0.035, 0.04, 6), lea, bt, 0, 0.32, 0); });
  const caul = G3(G, -15.1, 0, -7.2); M(sph(0.55, 12, 8), iron, caul, 0, 0.7, 0, { s: [1, 0.8, 1] }); M(cyl(0.4, 0.4, 0.04, 12), glow(0x5aff8a, 1.6), caul, 0, 0.98, 0, { cast: false });
  const cl = new THREE.PointLight(0x5aff8a, 4, 6, 1.8); cl.position.set(-15.1, 1.3, -7.2); G.add(cl); w.addCyl(-15.1, -7.2, 0.6, 0, 1.1);
  for (let i = 0; i < 3; i++) M(cyl(0.025, 0.025, 1.6, 4), darkWood, G, -16.0 + i * 0.1, 2.8, -8 + i * 0.5, { r: [0.1, 0, 0.1] });
  // เตียง (ชั้นลอย)
  const bed = G3(G, -14.8, MZ, 8);
  M(box(2.2, 0.35, 1.5), darkWood, bed, 0, 0.18, 0); M(box(2.1, 0.22, 1.4), toon(0xe8e0d0), bed, 0, 0.46, 0); M(box(1.4, 0.1, 1.46), cloth, bed, 0.35, 0.6, 0); M(box(0.5, 0.15, 0.9), toon(0xf4f0e8), bed, -0.75, 0.66, 0);
  M(box(0.14, 1.3, 1.6), darkWood, bed, -1.1, 0.65, 0); M(box(0.14, 0.7, 1.6), darkWood, bed, 1.1, 0.35, 0); w.addBox(-16, -13.6, 0, 0.9, 7.2, 8.8);
  M(box(0.8, 0.5, 0.5), wood, G, -15.4, 0.25, 6.4);
  // ลูกแก้วเวท
  const orb = G3(G, -13.4, MZ, 1.2);
  M(cyl(0.3, 0.45, 1.0, 8), stone, orb, 0, 0.5, 0); M(cyl(0.4, 0.4, 0.1, 8), gold, orb, 0, 1.0, 0);
  const orbMat = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 } }, transparent: true, vertexShader: 'varying vec3 n; varying vec3 v; void main(){ n=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.0); v=normalize(-mv.xyz); gl_Position=projectionMatrix*mv;}', fragmentShader: 'uniform float t; varying vec3 n; varying vec3 v; void main(){ float f=pow(1.0-abs(dot(n,v)),2.0); vec3 c=mix(vec3(0.1,0.3,0.9),vec3(0.7,0.4,1.0),0.5+0.5*sin(t*1.5+n.y*4.0)); gl_FragColor=vec4(c*(0.8+f*2.5),0.55+f*0.4);}' });
  const orbM = M(sph(0.32, 20, 16), orbMat, orb, 0, 1.55, 0, { cast: false });
  const orbR1 = markDynamic(M(tor(0.5, 0.015, 4, 32), gold, orb, 0, 1.55, 0)), orbR2 = markDynamic(M(tor(0.58, 0.012, 4, 32), gold, orb, 0, 1.55, 0));
  const ol = new THREE.PointLight(0x8a7aff, 6, 8, 1.8); ol.position.set(-13.4, 1.8, 1.2); G.add(ol);
  w.updates.push((t) => { orbMat.uniforms.t.value = t; orbM.position.y = 1.55 + Math.sin(t * 1.5) * 0.05; orbR1.rotation.set(t, t * 0.7, 0); orbR2.rotation.set(t * 0.5, 0, t * 0.9); });
  w.addCyl(-13.4, 1.2, 0.5, 0, 1.2);
  // กระจก
  const mir = G3(G, -15.8, 1.5, 4.4); mir.rotation.y = Math.PI / 2;
  M(plane(1.2, 2.2), metal(0xbcd8f0, 0.04, 1), mir, 0, 0, 0, { cast: false }); M(box(1.5, 0.15, 0.14), gold, mir, 0, 1.15, 0); M(box(1.5, 0.15, 0.14), gold, mir, 0, -1.15, 0); M(box(0.15, 2.4, 0.14), gold, mir, 0.7, 0, 0); M(box(0.15, 2.4, 0.14), gold, mir, -0.7, 0, 0);
  M(octa(0.13), glow(0x59d6ff, 2), mir, 0, 1.3, 0, { s: [1, 1.4, 0.5] });
  // ตู้โชว์ถ้วยรางวัล
  const dc = G3(G, -15.3, 0, -12.6); dc.rotation.y = Math.PI / 2;
  M(box(2.6, 0.9, 0.9), darkWood, dc, 0, 0.45, 0); M(box(2.6, 1.9, 0.9), new THREE.MeshStandardMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.14, roughness: 0 }), dc, 0, 1.85, 0, { cast: false });
  M(box(2.7, 0.1, 1.0), darkWood, dc, 0, 2.85, 0); for (const sx of [-1.3, 1.3]) M(box(0.1, 1.9, 0.1), gold, dc, sx, 1.85, 0.45), M(box(0.1, 1.9, 0.1), gold, dc, sx, 1.85, -0.45);
  M(box(2.5, 0.05, 0.8), toon(0x5a1a20), dc, 0, 1.52, 0);
  w.anchors.trophy = new THREE.Vector3(-15.3, 1.55, -12.6);
  w.addBox(-15.8, -14.7, 0, 2.9, -13.9, -11.3);
  // โคมไฟตั้งพื้น/เทียน/เล่มขนาดเล็ก
  for (const [x, z] of [[-1.9, 12.8], [1.9, 12.8], [-3.4, -21.5], [3.4, -21.5]] as number[][]) { M(cyl(0.05, 0.06, 1.6, 6), iron, G, x, 0.8, z); M(sph(0.13, 8, 6), glow(0xffc070, 1.6), G, x, 1.7, z, { cast: false }); w.addCyl(x, z, 0.12, 0, 1.7); }
  w.lights.push({ pos: new THREE.Vector3(0, 2, 12), color: 0xffc070, intensity: 8, dist: 10 });
  // ธนู/ขวานตกแต่งบนโต๊ะอาหาร? (ตกแต่ง) + พรมกลาง + ขั้นบันไดหน้าประตูมิติ
  const portal = buildPortal(w, 0, -20.4);
  w.anchors.portal = new THREE.Vector3(0, 0, -17.6);
  // ===== แสงสว่าง =====
  const hemi = new THREE.HemisphereLight(0xffe6c0, 0x40382a, 0.9); G.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe8c0, 2.4); sun.position.set(3, 9, 22); sun.target.position.set(-1, 0, 2); G.add(sun); G.add(sun.target); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -26; sc.right = 26; sc.top = 26; sc.bottom = -26; sc.near = 1; sc.far = 60; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; sun.shadow.radius = 4;
  w.sun = sun;
  for (const [x, z] of [[-6.7, 14.0], [6.7, 14.0]]) { // แสงลอดหน้าต่าง
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.4, 14, 4, 1, true).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe0a0).multiplyScalar(0.7), transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    beam.position.set(x - 0.5, 3.3, z - 6.5); beam.rotation.x = 0.3; beam.rotation.y = 0.04 * Math.sign(x); G.add(beam);
  }
  w.pool = []; // ไฟทั้งหมดเป็นไฟคงที่
  // วัตถุที่โต้ตอบได้
  const I = (id: string, x: number, y: number, z: number, label: string, r = 2.0) => w.inter.push({ id, pos: new THREE.Vector3(x, y, z), r, label });
  I('portal', 0, 0, -17.6, 'เปิดประตูมิติ', 3.4); I('forge', 13.6, 0, 8.6, 'ตีบวกอุปกรณ์ (โต๊ะช่างตีเหล็ก)', 2.0); I('chest', -8, 0, -12.2, 'เปิดคลังเก็บของ', 2.2); I('rack', 14.2, 0, 1.2, 'ชั้นอุปกรณ์ — เปลี่ยนอุปกรณ์', 2.0);
  I('alchemy', -13.6, 0, -5, 'โต๊ะปรุงยา — คราฟต์ยา', 2.0); I('bed', -13.2, 0, 8, 'นอนพักและบันทึกเกม', 1.8); I('orb', -12.4, 0, 1.2, 'ลูกแก้วเวทมนตร์ — อัปเกรดสกิล', 1.8); I('mirror', -14.8, 0, 4.4, 'กระจก — เปลี่ยนรูปลักษณ์', 1.6);
  I('dummy', 4.8, 0, -6.6, 'หุ่นฝึก — ทดสอบดาเมจ', 0.01); I('trophy', -14.0, 0, -12.6, 'ตู้โชว์ — ถ้วยรางวัลบอส', 2.0);
  // ด็อกเตอร์ดูม (NPC): นั่งบนบัลลังก์ โจมตีไม่ได้ (ไม่ใช่ศัตรู มีเพียงตัวชน)
  const doom = buildDoom(); doom.position.set(7.2, 0, -16.6); doom.rotation.y = -0.3; G.add(doom);
  w.addBox(5.6, 8.8, 0, 3.6, -18.0, -15.4);
  const dl = new THREE.PointLight(0x8affb0, 9, 9, 1.6); dl.position.set(7.2, 3, -14.2); G.add(dl);
  I('doom', 6.6, 0, -14.6, 'คุยกับด็อกเตอร์ดูม — สลับพลัง', 2.6);
  w.anchors.dummy = new THREE.Vector3(4.8, 0, -7.2); w.anchors.hero = new THREE.Vector3(7.0, 0, -3.2);
  void portal; void crate;
  batchStatic(w.group);
  return w;
}

// ===================== DUNGEON =====================
export interface DungeonOpts { roomKinds: string[]; mode: string }
export function buildDungeon(opts: DungeonOpts): World {
  const w = new World(); w.kind = 'dungeon'; w.fogColor = 0x07121f; w.fogDensity = 0.019;
  const G = w.group; const n = opts.roomKinds.length;
  const slabT = TEX.slab();
  const floorM = new THREE.MeshStandardMaterial({ map: slabT, roughness: 0.62, metalness: 0.1, color: 0xb0b8d0 });
  const wallM = new THREE.MeshStandardMaterial({ map: TEX.stone(70, 5, 3), roughness: 0.9, color: 0x9aa4bc });
  const pillarM = new THREE.MeshStandardMaterial({ map: TEX.stone(85, 1, 4), roughness: 0.85, color: 0xaab4cc });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0d121c, roughness: 1 });
  const gold = metal(0xe0b040, 0.3, 1); const cryM = glow(0x3ac8ff, 2.2), cryRed = glow(0xff3a4a, 2.0);
  const carpetM = new THREE.MeshStandardMaterial({ map: TEX.carpet(), roughness: 1, color: 0xd0a0a0 });
  const bannerM = new THREE.MeshStandardMaterial({ map: TEX.banner(), side: THREE.DoubleSide, roughness: 0.9, color: 0xd0c0c0 });
  const STRIDE = 44, RW = 15, RL = 15;
  w.sky = makeSky(0x02050c, 0x07121f); G.add(w.sky);
  const swayers: THREE.Object3D[] = [];
  const spin: THREE.Object3D[] = [];
  for (let i = 0; i < n; i++) {
    const kind = opts.roomKinds[i]; const zc = -i * STRIDE; const x0 = -RW, x1 = RW, z0 = zc - RL, z1 = zc + RL;
    const room: RoomInfo = { i, kind, zc, x0, x1, z0, z1, spawn: [], door: null, cleared: false, started: false, entryZ: zc + RL - 8 };
    w.rooms.push(room);
    // พื้น
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(RW * 2, RL * 2), floorM); fl.rotation.x = -Math.PI / 2; fl.position.set(0, 0, zc); fl.receiveShadow = true; G.add(fl);
    (floorM.map as THREE.Texture).repeat.set(8, 8);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(RW * 2 + 2, RL * 2 + 2), dark); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 17, zc); G.add(ceil);
    // ผนัง 4 ด้าน (ประตูเหนือ/ใต้ กว้าง 7)
    const WH = 17;
    const hasS = i > 0, hasN = i < n - 1;
    const wallZ = (z: number, gap: boolean) => { if (!gap) w.solid(RW * 2 + 2, WH, 1.4, wallM, 0, 0, z); else { const hw = (RW * 2 + 2 - 7) / 2; w.solid(hw, WH, 1.4, wallM, -(3.5 + hw / 2), 0, z); w.solid(hw, WH, 1.4, wallM, 3.5 + hw / 2, 0, z); w.solid(7, WH - 8, 1.4, wallM, 0, 8, z, { col: false }); w.addBox(-3.5, 3.5, 8, WH, z - 0.7, z + 0.7); } };
    wallZ(z1 + 0.7, hasS); wallZ(z0 - 0.7, hasN);
    w.solid(1.4, WH, RL * 2, wallM, -RW - 0.7, 0, zc); w.solid(1.4, WH, RL * 2, wallM, RW + 0.7, 0, zc);
    // ตกแต่งผนัง: เสาติดผนัง + แถบทอง
    for (let k = -2; k <= 2; k++) for (const sx of [-1, 1]) {
      const zz = zc + k * 6.4; M(box(1.2, WH, 1.3), pillarM, G, sx * (RW - 0.1), WH / 2, zz).receiveShadow = true; M(box(1.5, 0.35, 1.6), gold, G, sx * (RW - 0.2), 7, zz); M(box(1.5, 0.35, 1.6), gold, G, sx * (RW - 0.2), 0.5, zz);
      if (k !== 0 || true) { // คบเพลิงคริสตัล
        const tg = G3(G, sx * (RW - 1.0), 3.2, zz); M(cyl(0.12, 0.22, 0.9, 6), gold, tg, 0, 0, 0); M(cone(0.1, 0.35, 5), pillarM, tg, 0, -0.65, 0, { r: [Math.PI, 0, 0] }); const cr = markDynamic(M(octa(0.28), cryM, tg, 0, 0.75, 0, { s: [0.7, 1.7, 0.7], cast: false })); spin.push(cr);
        w.lights.push({ pos: new THREE.Vector3(sx * (RW - 1.8), 3.8, zz), color: 0x3ac8ff, intensity: 22, dist: 20 });
      }
    }
    // เสาหินมหึมา
    const pillarAt = (x: number, z: number) => {
      const g = G3(G, x, 0, z);
      M(cyl(1.9, 2.1, 0.4, 12), pillarM, g, 0, 0.2, 0).receiveShadow = true; M(cyl(1.6, 1.8, 0.4, 12), pillarM, g, 0, 0.6, 0); M(cyl(1.4, 1.5, 0.3, 12), gold, g, 0, 0.95, 0);
      M(cyl(1.05, 1.15, 15, 12), pillarM, g, 0, 8.6, 0, { o: false }).receiveShadow = true;
      for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283; M(box(0.12, 14, 0.2), pillarM, g, Math.cos(a) * 1.12, 8.4, Math.sin(a) * 1.12, { r: [0, -a, 0] }); }
      for (const yy of [3.2, 7, 11, 14.3]) M(tor(1.12, 0.1, 6, 20), gold, g, 0, yy, 0, { r: [Math.PI / 2, 0, 0] });
      M(cyl(1.5, 1.1, 0.8, 12), gold, g, 0, 16.1, 0); M(cyl(1.7, 1.5, 0.5, 12), pillarM, g, 0, 16.7, 0);
      for (let k = 0; k < 4; k++) { const a = (k / 4) * 6.283 + 0.4; M(octa(0.2), cryM, g, Math.cos(a) * 1.25, 1.4, Math.sin(a) * 1.25, { s: [0.6, 1.8, 0.6], cast: false }); }
      w.addCyl(x, z, 1.7, 0, 17);
    };
    const pls = kind === 'boss' ? [[-9, zc - 9], [9, zc - 9], [-9, zc + 9], [9, zc + 9]] : [[-8.5, zc - 8], [8.5, zc - 8], [-8.5, zc + 1], [8.5, zc + 1], [-8.5, zc + 10], [8.5, zc + 10]];
    pls.forEach(([x, z]) => pillarAt(x, z));
    // พรมแดง
    if (kind !== 'boss') { const cp = new THREE.Mesh(new THREE.PlaneGeometry(4.2, RL * 2), carpetM); cp.rotation.x = -Math.PI / 2; cp.position.set(0, 0.03, zc); cp.receiveShadow = true; G.add(cp); (cp.material as THREE.MeshStandardMaterial).map!.repeat.set(1, 1); }
    // วงเวท
    const rm = new THREE.Mesh(new THREE.PlaneGeometry(kind === 'boss' ? 26 : 15, kind === 'boss' ? 26 : 15), new THREE.MeshBasicMaterial({ map: TEX.rune(), color: new THREE.Color(kind === 'boss' ? 0xc04aff : 0x2a9ae0).multiplyScalar(1.6), transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
    rm.rotation.x = -Math.PI / 2; rm.position.set(0, 0.05, zc - 1); G.add(rm); spin.push(rm); rm.userData.flat = true;
    // ธง
    for (const sx of [-1, 1]) for (const k of [-1, 1]) { const b = markDynamic(M(plane(2.2, 5.5), bannerM, G, sx * (RW - 0.9), 9.5, zc + k * 3.2 - (k > 0 ? 0 : 0), { cast: false, r: [0, -sx * Math.PI / 2, 0] })); swayers.push(b); M(box(0.1, 0.1, 2.6), gold, G, sx * (RW - 0.95), 12.3, zc + k * 3.2); }
    // รูปปั้นนักรบ
    for (const [x, z, ry] of [[-RW + 3.2, zc - 4, Math.PI / 2], [RW - 3.2, zc - 4, -Math.PI / 2]] as number[][]) {
      const st = buildHumanoid('statue'); st.root.position.set(x, 0, z); st.root.rotation.y = ry; st.root.scale.setScalar(2.2); applyPose(st, P({ ...STANCE, y: 0, thighL: [-8, 0, 3], shinL: [8, 0, 0], thighR: [4, 0, -3], shinR: [8, 0, 0] })); G.add(st.root);
      M(box(2.2, 0.7, 2.2), pillarM, G, x, 0.35, z); st.root.position.y = 0.7; w.addCyl(x, z, 1.1, 0, 4);
    }
    // เศษหิน ซากอุปกรณ์ คริสตัลกลุ่ม
    for (let k = 0; k < 16; k++) { const x = (Math.random() - 0.5) * 2 * (RW - 2), z = zc + (Math.random() - 0.5) * 2 * (RL - 2); if (Math.abs(x) < 2.5 && k % 2) continue; M(ico(0.15 + Math.random() * 0.35), pillarM, G, x, 0.1, z, { s: [1, 0.6, 1], r: [Math.random() * 3, Math.random() * 3, 0] }); }
    for (let k = 0; k < 4; k++) { const x = (Math.random() - 0.5) * 20, z = zc + (Math.random() - 0.5) * 22; const g = G3(G, x, 0.05, z); g.rotation.set(-Math.PI / 2 + (Math.random() - 0.5) * 0.2, 0, Math.random() * 6); M(box(0.08, 1.0, 0.02), metal(0x6a7080, 0.6, 0.8), g, 0, 0.5, 0); M(box(0.3, 0.05, 0.05), metal(0x8a6a30, 0.5, 0.8), g, 0, 0.02, 0); }
    for (let k = 0; k < 3; k++) { const sx = k % 2 ? 1 : -1; const cx = sx * (RW - 2.4), cz = zc + (k - 1) * 8.6 + 3; const g = G3(G, cx, 0, cz); for (let j = 0; j < 4; j++) M(octa(0.35 + (j % 2) * 0.25), j % 2 ? cryM : glow(0x1a7ac0, 2.0), g, (Math.random() - 0.5) * 1.2, 0.6 + j * 0.25, (Math.random() - 0.5) * 1.2, { s: [0.55, 2 + Math.random(), 0.55], r: [(Math.random() - 0.5) * 0.5, 0, (Math.random() - 0.5) * 0.5], cast: false }); w.lights.push({ pos: new THREE.Vector3(cx, 1.4, cz), color: 0x2aaaff, intensity: 14, dist: 12 }); }
    // ความต่างระดับ + บันได
    if (kind === 'normal' && i % 2 === 1) { w.solid(6, 0.25, 6, floorM, 0, 0, zc - 9, { cast: false }); w.solid(4, 0.2, 4, floorM, 0, 0.25, zc - 9); }
    if (kind === 'boss') { // บันไดลงสู่สนามประลอง
      for (let s = 0; s < 4; s++) { const top = 0.28 * (4 - s); w.solid(14, top, 1.1, floorM, 0, 0, z1 - 1.5 - s * 1.1, { cast: false }); }
      w.solid(28, 1.12, 1.6, floorM, 0, 0, z1 - 0.8, { cast: false });
      for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283; M(cyl(0.3, 0.4, 1.2, 6), pillarM, G, Math.cos(a) * 11.5, 0.6, zc - 1 + Math.sin(a) * 11.5); M(cone(0.35, 0.9, 6), k % 2 ? glow(0xc04aff, 2.4) : cryRed, G, Math.cos(a) * 11.5, 1.6, zc - 1 + Math.sin(a) * 11.5, { cast: false }); w.addCyl(Math.cos(a) * 11.5, zc - 1 + Math.sin(a) * 11.5, 0.35, 0, 1.2); if (k % 2 === 0) w.lights.push({ pos: new THREE.Vector3(Math.cos(a) * 11.5, 2.2, zc - 1 + Math.sin(a) * 11.5), color: 0xb040ff, intensity: 22, dist: 20 }); }
      room.entryZ = z1 - 1.6;
    }
    // กับดักหนาม
    if (opts.mode === 'explore' && (kind === 'normal' && i >= 1) || (kind === 'elite' && opts.mode === 'explore')) {
      for (const [tx, tz] of [[-5, zc - 3], [5, zc - 3], [-5, zc + 5], [5, zc + 5]] as number[][]) {
        const g = markDynamic(G3(G, tx, 0, tz)); const pm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x663030).multiplyScalar(1.0) }); M(box(2.2, 0.05, 2.2), pm, g, 0, 0.04, 0, { cast: false }); const sp = G3(g, 0, -0.9, 0);
        for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) M(cone(0.1, 0.9, 4), metal(0xaab0c0, 0.3, 0.9), sp, a * 0.4, 0.45, b * 0.4);
        w.traps.push({ pos: new THREE.Vector3(tx, 0, tz), r: 1.3, off: Math.random() * 4, spikes: sp, plate: pm, state: 0 });
      }
    }
    // ประตูทางออก (ห้องถัดไป)
    if (hasN) {
      const dz = z0 - 0.7; const dg = markDynamic(G3(G, 0, 0, dz + 0.0));
      const door = M(box(7, 8, 1.3), new THREE.MeshStandardMaterial({ map: TEX.stone(60, 2, 2), color: 0x6a7490, roughness: 0.7, metalness: 0.2 }), dg, 0, 4, 0);
      void door;
      const seam = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3040).multiplyScalar(1.8) });
      M(box(0.18, 8, 1.4), seam, dg, 0, 4, 0.0, { cast: false }); M(box(7.1, 0.18, 1.4), seam, dg, 0, 6.5, 0, { cast: false });
      M(box(7.2, 0.5, 1.5), gold, dg, 0, 8.1, 0); M(box(0.5, 8, 1.5), gold, dg, 3.6, 4, 0); M(box(0.5, 8, 1.5), gold, dg, -3.6, 4, 0);
      M(tor(1.1, 0.08, 6, 24), gold, dg, 0, 4, 0.72); M(octa(0.4), seam, dg, 0, 4, 0.75, { s: [1, 1.4, 0.5], cast: false });
      const bx = w.addBox(-3.5, 3.5, 0, 8, dz - 0.7, dz + 0.7, 'door'); room.door = { box: bx, group: dg, open: 0, opening: false, seam };
      // ทางเดิน
      w.solid(1.4, WH, STRIDE - RL * 2 - 1.4 + 0.2, wallM, -4.2, 0, zc - RL - (STRIDE - RL * 2) / 2 - 0.7); w.solid(1.4, WH, STRIDE - RL * 2 - 1.4 + 0.2, wallM, 4.2, 0, zc - RL - (STRIDE - RL * 2) / 2 - 0.7);
      const cf = new THREE.Mesh(new THREE.PlaneGeometry(8, STRIDE - RL * 2), floorM); cf.rotation.x = -Math.PI / 2; cf.position.set(0, 0, zc - RL - (STRIDE - RL * 2) / 2); cf.receiveShadow = true; G.add(cf);
      const cc = new THREE.Mesh(new THREE.PlaneGeometry(8, STRIDE - RL * 2), dark); cc.rotation.x = Math.PI / 2; cc.position.set(0, 12, cf.position.z); G.add(cc);
      const cz2 = cf.position.z; w.lights.push({ pos: new THREE.Vector3(0, 4, cz2), color: 0x3ac8ff, intensity: 12, dist: 14 });
      for (const sx of [-1, 1]) { const tg = G3(G, sx * 3.2, 3.0, cz2); M(cyl(0.1, 0.2, 0.8, 6), gold, tg, 0, 0, 0); spin.push(markDynamic(M(octa(0.24), cryM, tg, 0, 0.65, 0, { s: [0.7, 1.7, 0.7], cast: false }))); }
    }
    // จุดเกิดมอนสเตอร์
    const sp: THREE.Vector3[] = [];
    for (let k = 0; k < 10; k++) sp.push(new THREE.Vector3(-9 + (k % 5) * 4.5, 0, zc - 12 + Math.floor(k / 5) * 5 + (k % 2) * 2));
    room.spawn = sp;
  }
  // ประตูปิดเริ่มต้น + กำแพงหลังห้องแรก
  w.bounds = { x0: -RW - 0.2, x1: RW + 0.2, z0: -(n - 1) * STRIDE - RL - 40, z1: RL + 1.2 };
  // ผนังสุดทางด้านหลังห้องสุดท้าย: กำหนดขอบเขต
  const last = w.rooms[n - 1]; w.bounds.z0 = last.z0 - 0.3;
  w.spawn.set(0, 0, w.rooms[0].entryZ + (opts.roomKinds[0] === 'boss' ? 0 : 0)); w.spawnYaw = 0;
  if (opts.roomKinds[0] === 'boss') w.spawn.set(0, 1.12, w.rooms[0].z1 - 2);
  // ขอบเขตแต่ละห้อง + ทางเดิน (ไม่ให้เดินนอกทางเดินเพราะผนังชนอยู่แล้ว)
  // แสง
  const hemi = new THREE.HemisphereLight(0x3a5a9a, 0x10131f, 1.1); G.add(hemi);
  const moon = new THREE.DirectionalLight(0x7aa0ff, 1.5); moon.position.set(10, 25, 8); moon.target.position.set(0, 0, 0); G.add(moon); G.add(moon.target); moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048); const sc = moon.shadow.camera; sc.left = -20; sc.right = 20; sc.top = 20; sc.bottom = -20; sc.near = 1; sc.far = 70; moon.shadow.bias = -0.0005; moon.shadow.normalBias = 0.05; moon.shadow.radius = 4;
  w.sun = moon;
  for (let i = 0; i < 4; i++) { const pl = new THREE.PointLight(0x3ac8ff, 20, 18, 1.6); G.add(pl); w.pool.push(pl); }
  w.updates.push((t) => {
    spin.forEach((o, i) => { if (o.userData.flat) o.rotation.z = t * 0.05; else o.rotation.y = t * 0.8 + i; });
    swayers.forEach((b, i) => { b.rotation.z = Math.sin(t * 0.9 + i) * 0.03; });
    for (const rm of w.rooms) if (rm.door) {
      const d = rm.door; if (d.opening && d.open < 1) { d.open = Math.min(1, d.open + 0.012); d.group.position.y = -d.open * 8.3; if (d.open > 0.4) d.box.on = false; }
      d.seam.color.setHex(d.opening ? 0x40e0ff : 0xff3040).multiplyScalar(1.8);
    }
    for (const tr of w.traps) {
      const c = (t + tr.off) % 4.2; let st = 0; if (c > 2.6 && c < 3.4) st = 1; else if (c >= 3.4 && c < 3.9) st = 2; // 1=เตือน 2=หนามขึ้น
      tr.state = st; tr.plate.color.setHex(st === 1 ? 0xff5030 : 0x663030).multiplyScalar(st === 1 ? 2 : 1);
      tr.spikes.position.y += ((st === 2 ? 0.0 : -0.95) - tr.spikes.position.y) * 0.35;
    }
  });
  // น้ำพุฟื้นฟู (ห้อง mini boss ขึ้นไป — เฉพาะโหมดสำรวจ)
  w.rooms.forEach((r) => {
    if ((r.kind === 'mini' && opts.mode !== 'rush') || r.kind === 'rest') {
      const g = G3(G, -10, 0, r.zc + 7); M(cyl(1.4, 1.6, 0.8, 10), pillarM, g, 0, 0.4, 0); M(cyl(1.1, 1.1, 0.1, 10), glow(0x3aff9a, 1.6), g, 0, 0.82, 0, { cast: false }); M(octa(0.35), glow(0x6affba, 2.4), g, 0, 1.6, 0, { s: [0.8, 1.5, 0.8], cast: false });
      w.addCyl(-10, r.zc + 7, 1.6, 0, 0.9); w.lights.push({ pos: new THREE.Vector3(-10, 1.5, r.zc + 7), color: 0x3aff9a, intensity: 18, dist: 12 }); w.inter.push({ id: 'shrine', pos: new THREE.Vector3(-10, 0, r.zc + 7), r: 3.2, label: 'จุดพักฟื้น — ฟื้นฟู HP/MP', data: r.i });
    }
  });
  batchStatic(w.group);
  return w;
}
