// โหมดทดสอบ ?debug=1
import { G, V3 } from '../core';
import { debugSetBossHp } from './boss';
import { VIEWER_URL } from '../platform';

export function initDebug() {
  if (new URLSearchParams(location.search).get('debug') !== '1') return;
  G.debug = { god: false };
  const bar = document.createElement('div'); bar.className = 'ui-panel';
  bar.style.cssText = 'position:absolute;left:8px;top:76px;right:auto;bottom:auto;width:150px;height:auto;max-height:60%;overflow:auto;display:flex;flex-direction:column;gap:4px;padding:6px;z-index:60;pointer-events:auto;transform:none;background:rgba(0,0,0,.7);font-size:12px';
  const btn = (label: string, fn: () => void) => {
    const b = document.createElement('button'); b.textContent = label; b.style.cssText = 'padding:4px 6px;font-size:12px;border:1px solid #888;border-radius:4px;background:#222;color:#fff;pointer-events:auto';
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fn(); }); b.addEventListener('mousedown', (e) => e.stopPropagation()); bar.appendChild(b); return b;
  };
  bar.append('DEBUG (กด L ปลดเมาส์)');
  for (const p of [100, 51, 31, 1]) btn(`เลือดบอส ${p}%`, () => { const e = G.enemies.find((x: any) => x.isBoss && !x.dead); if (e) debugSetBossHp(e, p / 100); else G.ui.toast('ไม่มีบอส'); });
  btn('รีเซ็ตคูลดาวน์', () => { for (const k in G.pl.cds) G.pl.cds[k] = 0; for (const e of G.enemies) if (e.ai) for (const k in e.ai.cds) e.ai.cds[k] = 0; G.ui.toast('รีเซ็ตคูลดาวน์แล้ว'); });
  const god = btn('อมตะ: ปิด', () => { G.debug.god = !G.debug.god; god.textContent = 'อมตะ: ' + (G.debug.god ? 'เปิด' : 'ปิด'); });
  btn('ปลด/ล็อกพลังเซนทรี', () => { const on = !G.save.powers?.sentry; G.save.powers = { sentry: on }; if (!on) G.save.power = 'none'; G.saveGame(); G.ui.toast(on ? 'ปลดล็อกแล้ว' : 'ล็อกแล้ว'); });
  btn('เข้าลานเซนทรี', () => { if (G.mode === 'lobby') G.startRun('boss', 0, 'boss_sentry'); });
  btn('Model Viewer', () => window.open(VIEWER_URL, '_blank'));
  document.getElementById('ui')!.appendChild(bar);
  void V3;
}
