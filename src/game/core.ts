import * as THREE from 'three';
// ตัวแปรสถานะกลางของเกม (Singleton) — ใช้แชร์ระหว่างโมดูล
export const G: any = {
  mode: 'boot', enemies: [], projs: [], rings: [], zones: [], loot: [], tokens: [], boons: {} as Record<string, number>,
  timeScale: 1, hitstop: 0, slowT: 0, slowScale: 1, shake: 0, uiOpen: false, paused: false, time: 0, input: { keys: new Set<string>(), mx: 0, my: 0, attackHeld: false, blockHeld: false, sprint: false, touch: false },
};
export const V3 = THREE.Vector3;
export type V3 = THREE.Vector3;
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const damp = (a: number, b: number, lambda: number, dt: number) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const angDiff = (a: number, b: number) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
export const dampAng = (a: number, b: number, lambda: number, dt: number) => a + angDiff(a, b) * (1 - Math.exp(-lambda * dt));
export const yawOf = (dx: number, dz: number) => Math.atan2(dx, dz);
export const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
export const fmtNum = (n: number) => (n >= 10000 ? (n / 1000).toFixed(1) + 'K' : Math.round(n).toString());
export const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const toast = (msg: string, cls = '') => G.ui?.toast(msg, cls);
