import { chromium } from '/tmp/pw/node_modules/playwright/index.mjs';
import { readFileSync, readdirSync } from 'node:fs';
const [out, ...names] = process.argv.slice(2);
const files = readdirSync('/tmp').filter((f) => f.startsWith('e2e-') && names.some((n) => f.endsWith(n + '.png'))).sort();
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1440, height: 270 * Math.ceil(files.length / 3) } });
await p.setContent(`<body style="margin:0;display:flex;flex-wrap:wrap;background:#000">${files.map((f) => `<div style="position:relative"><img width=480 height=270 src="data:image/png;base64,${readFileSync('/tmp/' + f).toString('base64')}"><b style="position:absolute;left:4px;top:120px;color:#0f0;font:12px sans-serif">${f}</b></div>`).join('')}</body>`);
await p.screenshot({ path: out }); await b.close();
