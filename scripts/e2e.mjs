// ทดสอบการเล่นจริงในเบราว์เซอร์ headless: ล็อบบี้ → บอสเซนทรี → เปลี่ยนร่าง → ชนะ → ขโมย → กลับ → สวมพลัง → ดันเจี้ยน
import { chromium } from '/tmp/pw/node_modules/playwright/index.mjs';
const BASE = process.env.BASE || 'http://localhost:3111';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } });
p.setDefaultTimeout(120000);
const errors = [];
p.on('pageerror', (e) => errors.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
p.on('console', (m) => m.type() === 'error' && !/WebSocket/.test(m.text()) && errors.push(m.text().slice(0, 300)));
let n = 0, fail = 0;
const ok = (name, cond, extra = '') => { console.log(cond ? 'PASS' : 'FAIL', name, extra); if (!cond) fail++; };
const shot = (name) => p.screenshot({ path: `/tmp/e2e-${String(++n).padStart(2, '0')}-${name}.png` });
const ev = (f, a) => p.evaluate(f, a);
const sim = (s) => ev((s) => window.__G.simulate(s), s);
const wait = (ms) => p.waitForTimeout(ms);
await p.goto(BASE + '/?debug=1');
await p.waitForFunction(() => window.__G?.mode === 'menu');
await ev(() => { const G = window.__G; G.save.settings.quality = 0; return G.startFromMenu(true); });
await p.waitForFunction(() => window.__G.mode === 'lobby' && !window.__G.fading);
await wait(2500); await shot('lobby');
ok('เข้าล็อบบี้', true);
ok('ประตู/โต๊ะ/ดูมเดินถึงได้', await ev(() => { const G = window.__G; return G.world.inter.filter((i) => i.id !== 'dummy').every((i) => { for (let a = 0; a < 6.3; a += 0.4) for (const d of [0, 0.8, 1.5]) if (!G.world.blockedAt(i.pos.x + Math.cos(a) * d, i.pos.z + Math.sin(a) * d, 0, 0.4, 1.8, 0.5)) return true; return false; }); }));
// ดูม: พลังยังล็อก
await ev(() => { const G = window.__G; G.pl.pos.set(6.2, 0, -13.6); G.cam.yaw = -0.2; G.cam.pitch = 0.15; });
await wait(2500); await shot('doom-lobby');
await ev(() => window.__G.interact()); await wait(600);
ok('เมนูดูม: เซนทรีถูกล็อก', await ev(() => document.querySelector('[data-p="sentry"]')?.disabled === true));
await shot('doom-menu');
await ev(() => document.querySelector('[data-p="x"]').click());
// เข้าบอส
const enter = async () => { await ev(() => window.__G.startRun('boss', 0, 'boss_sentry')); await p.waitForFunction(() => !window.__G.fading && window.__G.enemies.some((e) => e.isBoss) || (window.__G.simulate(0.1), false)); };
await ev(() => { window.__G.startRun('boss', 0, 'boss_sentry'); });
await p.waitForFunction(() => window.__G.mode === 'dungeon' && !window.__G.fading);
await ev(() => { window.__G.debug.god = true; }); await sim(1);
ok('บอสเกิดในลาน', await ev(() => window.__G.enemies.some((e) => e.kind === 'boss_sentry')));
ok('ลานรัศมี 50 ม. มีกำแพงล่องหน', await ev(() => { const w = window.__G.world; return w.circle === 50 && w.blockedAt(50, 0, 0, 0.4, 1.8, 0.5) && !w.blockedAt(30, 30, 0, 0.4, 1.8, 0.5); }));
await sim(1.5); await wait(2000); await shot('arena');
const seen = new Set();
for (let i = 0; i < 100; i++) { await ev((i) => { if (i % 10 === 0) { const e = window.__G.enemies.find((e) => e.isBoss); window.__G.pl.pos.set(e.pos.x * 0.3, 0, e.pos.z > 0 ? e.pos.z - 14 : e.pos.z + 14); } }, i); await sim(0.4); const m = await ev(() => { const e = window.__G.enemies.find((e) => e.isBoss); return e.ai.move?.clip; }); if (m && !seen.has(m)) { seen.add(m); await wait(900); await shot('boss-' + m); } if (seen.size >= 5) break; }
ok('บอสใช้ท่า Q E C V X', seen.size >= 5, [...seen].join(','));
// 50%
await ev(() => { const G = window.__G; const e = G.enemies.find((e) => e.isBoss); G.hitEnemy(e, 100000, {}); });
let st = await ev(() => { const e = window.__G.enemies.find((e) => e.isBoss); return { f: e.hp / e.maxHp, inv: e.ai.invuln }; });
ok('ตีแรงแค่ไหนก็หยุดที่ 50% และอมตะ', Math.abs(st.f - 0.5) < 0.01 && st.inv, JSON.stringify(st));
await sim(2); await wait(1000); await shot('g-warning');
await sim(5);
st = await ev(() => { const e = window.__G.enemies.find((e) => e.isBoss); return { kind: e.rig.kind, stage: e.ai.stage, inv: e.ai.invuln, name: e.def.name }; });
ok('เปลี่ยนเป็น The Void ครั้งเดียว', st.kind === 'void' && st.stage === 1 && !st.inv, JSON.stringify(st));
await ev(() => { const G = window.__G; const e = G.enemies.find((e) => e.isBoss); e.ai.move?.cancel(); e.ai.move = null; G.pl.pos.set(e.pos.x, 0, e.pos.z + 11); G.cam.yaw = 0; });
await sim(0.2); await wait(1500); await shot('void');
const vseen = new Set();
for (let i = 0; i < 220; i++) { await sim(0.4); const m = await ev(() => document.getElementById('castName')?.textContent || ''); if (m && !vseen.has(m)) { vseen.add(m); if (!/ความมืด ·/.test(m)) { await wait(700); await shot('void-move'); } } await ev(() => { const c = document.getElementById('castName'); if (c) c.textContent = ''; }); if ([...vseen].filter((x) => !/ความมืด ·/.test(x)).length >= 6) break; }
ok('ใช้ท่า Void ครบ 6', [...vseen].filter((x) => !/ความมืด ·/.test(x)).length >= 6, [...vseen].join(' | '));
// 20%
await ev(() => { const G = window.__G; const e = G.enemies.find((e) => e.isBoss); e.ai.move?.cancel(); e.ai.move = null; G.hitEnemy(e, 100000, {}); });
st = await ev(() => { const e = window.__G.enemies.find((e) => e.isBoss); return { f: e.hp / e.maxHp }; });
ok('หยุดที่ 20%', Math.abs(st.f - 0.2) < 0.01, String(st.f));
await sim(8);
ok('G มืดจบ บอสตีได้ต่อ', await ev(() => { const e = window.__G.enemies.find((e) => e.isBoss); return e.ai.stage === 2 && !e.ai.invuln; }));
const before = await ev(() => ({ c: window.__G.save.clears }));
await ev(() => { const G = window.__G; const e = G.enemies.find((e) => e.isBoss); G.hitEnemy(e, 100000, {}); });
await sim(4); await wait(3000);
st = await ev(() => { const G = window.__G; const e = G.enemies.find((e) => e.isBoss); return { dead: e?.dead, kind: e?.rig.kind, portal: G.world.inter.some((i) => i.id === 'exit'), mode: G.mode, rings: G.rings.length + G.projs.length + G.zones.length, clears: G.save.clears, saved: JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => JSON.parse(localStorage[k] || '0')?.stats))).clears, ui: G.uiOpen }; });
ok('ชนะแล้วยังอยู่ในห้อง มีประตู ไม่มีหน้าจอเด้งกลับ', st.dead && st.kind === 'boss_sentry' && st.portal && st.mode === 'dungeon' && !st.ui && st.rings === 0, JSON.stringify(st));
ok('บันทึกรางวัลทันที ครั้งเดียว', st.clears === before.c + 1 && st.saved === st.clears);
await ev(() => { const G = window.__G; const e = G.enemies.find((e) => e.isBoss); G.pl.pos.set(e.pos.x, 0, e.pos.z + 6); G.cam.yaw = 0; });
await sim(0.5); await wait(1500); await shot('kneel-steal');
ok('มีปุ่มขโมย', await ev(() => [...document.querySelectorAll('button')].some((b) => b.textContent.startsWith('ขโมย'))));
await ev(() => window.__G.returnToLobby()); await wait(300);
ok('กลับก่อนขโมย มีคำเตือน ค่าเริ่มต้นคืออยู่ต่อ', await ev(() => document.activeElement?.textContent === 'อยู่ต่อ' && document.body.textContent.includes('ยังไม่ได้ขโมยพลังนะ')));
await shot('warn');
await ev(() => document.querySelector('[data-k="stay"]').click());
ok('อยู่ต่อ', await ev(() => window.__G.mode === 'dungeon' && !window.__G.uiOpen));
await sim(0.3);
await ev(() => [...document.querySelectorAll('button')].find((b) => b.textContent.startsWith('ขโมย')).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
await sim(1.2); await wait(800); await shot('stealing'); await sim(2);
ok('ได้พลังและเซฟ', await ev(() => window.__G.save.powers?.sentry === true));
await ev(() => window.__G.returnToLobby());
await p.waitForFunction(() => window.__G.mode === 'lobby' && !window.__G.fading);
ok('กลับล็อบบี้ รางวัลค้างเข้ากระเป๋า ประตูเก่าหาย', await ev(() => !window.__G.save.pending && !window.__G.world.inter.some((i) => i.id === 'exit')));
// สวมพลังที่ดูม
await ev(() => { const G = window.__G; G.pl.pos.set(6.2, 0, -13.6); G.simulate(0.3); G.interact(); }); await wait(400);
await ev(() => document.querySelector('[data-p="sentry"]').click());
ok('สวมพลังเซนทรีที่ดูม', await ev(() => window.__G.save.power === 'sentry'));
await ev(() => { const G = window.__G; G.pl.pos.set(2, 0, 4); G.pl.yaw = Math.PI; G.cam.yaw = 0; });
for (const [i, k] of ['KeyQ', 'KeyE', 'KeyC', 'KeyV', 'KeyX', 'KeyG'].entries()) {
  await ev(() => { window.__G.pl.pos.set(0, 0, 4); window.__G.simulate(1.5); });
  await p.keyboard.press(k); await sim(i === 5 ? 1.2 : 0.3);
  ok('ผู้เล่นใช้ ' + k, await ev((i) => window.__G.pl.cds['sn_' + i] > 0, i));
  if (k === 'KeyQ' || k === 'KeyG') { await sim(0.8); await wait(700); await shot('player-' + k); }
  await sim(3.5);
}
// บอสซ้ำ: ไม่มีปุ่มขโมย / คำเตือน + ตายแล้วบอสรีเซ็ต
await ev(() => { window.__G.startRun('boss', 0, 'boss_sentry'); });
await p.waitForFunction(() => window.__G.mode === 'dungeon' && !window.__G.fading);
await sim(1);
ok('บอสเริ่มใหม่ ไม่มีประตูค้าง', await ev(() => { const G = window.__G; const e = G.enemies.find((e) => e.isBoss); return e.hp === e.maxHp && e.ai.stage === 0 && !G.world.inter.some((i) => i.id === 'exit'); }));
await ev(() => { const G = window.__G; const e = G.enemies.find((e) => e.isBoss); G.hitEnemy(e, 100000, {}); }); await sim(8);
await ev(() => { const G = window.__G; const e = G.enemies.find((e) => e.isBoss); G.hitEnemy(e, 100000, {}); }); await sim(8);
await ev(() => { const G = window.__G; const e = G.enemies.find((e) => e.isBoss); G.hitEnemy(e, 100000, {}); }); await sim(4);
ok('ชนะซ้ำ ไม่มีปุ่มขโมย', await ev(() => !![...window.__G.world.inter].find((i) => i.id === 'exit') && ![...document.querySelectorAll('button')].some((b) => b.textContent.startsWith('ขโมย'))));
await ev(() => window.__G.returnToLobby()); await p.waitForFunction(() => window.__G.mode === 'lobby' && !window.__G.fading);
ok('ชนะซ้ำ กลับได้เลยไม่เตือน', true);
// บอสเก่า + ดันเจี้ยน
await ev(() => { window.__G.startRun('boss', 0, 'boss_titan'); }); await p.waitForFunction(() => window.__G.mode === 'dungeon' && !window.__G.fading);
await ev(() => { const G = window.__G; G.debug.god = true; G.pl.pos.z = G.world.rooms[0].z1 - 8; }); await sim(1.5);
await ev(() => { const G = window.__G; G.hitEnemy(G.enemies.find((e) => e.isBoss), 100000, {}); }); await sim(4);
ok('บอสเดิม (ไททัน) ชนะแล้วมีประตู', await ev(() => window.__G.mode === 'dungeon' && window.__G.world.inter.some((i) => i.id === 'exit')));
await ev(() => window.__G.returnToLobby()); await p.waitForFunction(() => window.__G.mode === 'lobby' && !window.__G.fading);
await ev(() => { window.__G.startRun('explore', 0); }); await p.waitForFunction(() => window.__G.mode === 'dungeon' && !window.__G.fading);
ok('ดันเจี้ยนมีห้องใหม่ + จุดพัก', await ev(() => window.__G.world.rooms.map((r) => r.kind).join() === 'normal,normal,elite,mini,normal,rest,boss'));
for (let i = 0; i < 7; i++) {
  await ev((i) => { const G = window.__G; const r = G.world.rooms[i]; G.pl.pos.set(0, 0, r.z1 - 6); G.simulate(0.3); }, i);
  if (i === 4) { await wait(1500); await shot('new-room'); }
  if (i === 5) { await ev(() => window.__G.simulate(1.5)); await wait(1500); await shot('rest-room'); }
  if (i < 6) await ev((i) => { const G = window.__G; for (const e of [...G.enemies]) if (!e.dead) G.hitEnemy(e, 100000, {}); G.simulate(2); G.ui.closeAll(); }, i);
}
ok('เคลียร์ถึงห้องบอสได้', await ev(() => window.__G.world.rooms.slice(0, 6).every((r) => r.cleared) && window.__G.enemies.some((e) => e.isBoss)));
console.log('errors:', [...new Set(errors)].slice(0, 8));
console.log('failed:', fail);
await b.close();
