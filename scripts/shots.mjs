// แคปภาพโมเดลจาก /viewer (ต้องมีเซิร์ฟเวอร์ที่ BASE) — node scripts/shots.mjs out.png
import { chromium } from '/tmp/pw/node_modules/playwright/index.mjs';
const BASE = process.env.BASE || 'http://127.0.0.1:3111';
const list = (process.env.SHOTS || 'sentry:0,sentry:90,sentry:180,sentry:0:face').split(',');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const imgs = [];
const p = await b.newPage({ viewport: { width: 420, height: 720 } });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', m.text().slice(0, 300)));
p.setDefaultTimeout(90000);
for (const s of list) {
  const [m, a, face] = s.split(':');
  await p.goto(`${BASE}/viewer?clean=1&m=${m}&a=${a}${face ? '&face=1' : ''}`);
  await p.waitForSelector('canvas'); await p.waitForTimeout(1800);
  imgs.push((await p.screenshot()).toString('base64'));
}
await p.setViewportSize({ width: 420 * imgs.length, height: 720 });
await p.setContent(`<body style="margin:0;display:flex">${imgs.map((i) => `<img width=420 height=720 src="data:image/png;base64,${i}">`).join('')}</body>`);
await p.screenshot({ path: process.argv[2] || 'shot.png' });
await b.close();
