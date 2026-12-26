// เช็คจอมือถือ, เซฟเก่า, รีเฟรชก่อนขโมย, จำนวนสามเหลี่ยม/draw call
import { chromium } from '/tmp/pw/node_modules/playwright/index.mjs';
const BASE = process.env.BASE || 'http://localhost:3111';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
const p = await ctx.newPage(); p.setDefaultTimeout(120000);
const errors = []; p.on('pageerror', (e) => errors.push(e.message));
const ev = (f, a) => p.evaluate(f, a); const wait = (ms) => p.waitForTimeout(ms);
const lobby = () => p.waitForFunction(() => window.__G.mode === 'lobby' && !window.__G.fading);
const boot = async () => { await p.goto(BASE + '/'); await p.waitForFunction(() => window.__G?.mode === 'menu'); };
await boot();
// เซฟเก่า (ไม่มี power/powers/pending)
await ev(() => { const G = window.__G, S = window.__S; const s = S.defaultSave(); s.gold = 777; s.lvl = 9; s.settings.quality = 0; delete s.power; delete s.powers; delete s.pending; S.writeSave(s); });
await boot(); await ev(() => window.__G.startFromMenu(false)); await lobby();
console.log('old save', JSON.stringify(await ev(() => ({ gold: window.__G.save.gold, lvl: window.__G.save.lvl, powers: window.__G.save.powers || null }))));
// ภาพล็อบบี้รวม
await ev(() => { const G = window.__G; G.pl.pos.set(0, 0, 9); G.cam.yaw = 0; G.cam.pitch = 0.5; G.cam.zoom = 1.6; });
await wait(3500); await p.screenshot({ path: '/tmp/e2e-90-lobbyw.png' });
await ev(() => { const G = window.__G; G.pl.pos.set(6, 0, -10.5); G.cam.yaw = -0.3; G.cam.pitch = 0.12; G.cam.zoom = 1; });
await wait(3500); await p.screenshot({ path: '/tmp/e2e-91-doomw.png' });
console.log('lobby render', JSON.stringify(await ev(() => window.__G.renderer.info.render)));
// ชนะแล้วรีเฟรชก่อนขโมย
await ev(() => { window.__G.startRun('boss', 0, 'boss_sentry'); }); await p.waitForFunction(() => window.__G.mode === 'dungeon' && !window.__G.fading);
for (let i = 0; i < 3; i++) await ev(() => { const G = window.__G; G.pl.hp = G.pl.maxHp; const e = G.enemies.find((e) => e.isBoss); e.ai.invuln = false; G.hitEnemy(e, 100000, {}); G.pl.invuln = 30; G.simulate(8); });
await ev(() => window.__G.simulate(3));
const loot = await ev(() => window.__G.save.pending?.items.length);
await boot(); await ev(() => window.__G.startFromMenu(false)); await lobby();
console.log('after refresh', JSON.stringify(await ev(() => ({ power: !!window.__G.save.powers?.sentry, pending: !!window.__G.save.pending, inv: window.__G.save.inv.length }))), 'pendingItems', loot);
// จอมือถือ + พลังเซนทรี
await ev(() => { const G = window.__G; G.save.powers = { sentry: true }; G.save.power = 'sentry'; G.pl.pos.set(0, 0, 6); G.cam.yaw = 0; G.cam.pitch = 0.25; });
await wait(2500);
const rects = () => ev(() => { const r = (s) => [...document.querySelectorAll(s)].map((e) => e.getBoundingClientRect()).filter((r) => r.width); const sk = r('#skills .sk'), other = r('#joy, #tbtns button'); let hit = 0; for (const a of sk) for (const c of other) if (a.left < c.right - 2 && a.right > c.left + 2 && a.top < c.bottom - 2 && a.bottom > c.top + 2) hit++; return { buttons: sk.length, overlaps: hit, offscreen: sk.filter((a) => a.left < 0 || a.right > innerWidth || a.bottom > innerHeight).length }; });
console.log('landscape', JSON.stringify(await rects())); await p.screenshot({ path: '/tmp/e2e-92-land.png' });
await p.touchscreen.tap(...await ev(() => { const r = document.querySelector('#skills .sk').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }));
await ev(() => window.__G.simulate(1.2)); await wait(1200);
console.log('touch Q cd', await ev(() => window.__G.pl.cds.sn_0 > 0)); await p.screenshot({ path: '/tmp/e2e-93-touchq.png' });
await p.setViewportSize({ width: 390, height: 844 }); await wait(2500);
console.log('portrait', JSON.stringify(await rects())); await p.screenshot({ path: '/tmp/e2e-94-port.png' });
await p.setViewportSize({ width: 600, height: 600 });
for (const m of ['sentry', 'void', 'doom']) { await p.goto(`${BASE}/viewer?m=${m}`); await wait(2500); console.log(await ev(() => document.body.innerText.split('\n').find((l) => l.includes('สามเหลี่ยม')))); }
console.log('errors', errors.slice(0, 5));
await b.close();
