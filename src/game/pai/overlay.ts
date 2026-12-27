// กล่องยืนยัน / เมนู / ปุ่มบนจอของฟีเจอร์ใหม่
import { G } from '../core';
import { sfx } from '../audio';

const BTN = 'pointer-events:auto;touch-action:manipulation;cursor:pointer;font:700 18px inherit;padding:11px 26px;border-radius:10px;border:2px solid #e0b040;background:rgba(6,10,20,.92);color:#fff';

export function hudButton(html: string, css: string, onClick: () => void) {
  const b = document.createElement('button'); b.className = 'ui-panel'; b.innerHTML = html;
  b.style.cssText = `${BTN};position:absolute;transform:translateX(-50%);z-index:6;width:auto;height:auto;max-width:none;${css}`;
  const fire = (e: Event) => { e.preventDefault(); e.stopPropagation(); onClick(); };
  b.addEventListener('pointerdown', fire); b.addEventListener('mousedown', (e) => e.stopPropagation()); b.addEventListener('touchstart', (e) => e.stopPropagation());
  document.getElementById('ui')!.appendChild(b); return b;
}

let openEl: HTMLElement | null = null, onKey: ((e: KeyboardEvent) => void) | null = null;
export const overlayOpen = () => !!openEl;
export function closeOverlay(relock = true) {
  if (!openEl) return; openEl.remove(); openEl = null; if (onKey) window.removeEventListener('keydown', onKey, true); onKey = null;
  G.uiOpen = false; G.input.keys.clear(); if (relock) G.ui.requestLock();
}
export function openOverlay(html: string, onEscape = () => closeOverlay()) {
  closeOverlay(false);
  const d = document.createElement('div'); d.className = 'ui-panel';
  d.style.cssText = 'position:absolute;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55);pointer-events:auto;width:auto;height:auto;max-width:none;max-height:none;border:0;border-radius:0;padding:12px;transform:none';
  d.innerHTML = `<div style="background:#0b1224;border:1px solid #e0b040;border-radius:12px;padding:20px;max-width:460px;width:100%;max-height:100%;overflow:auto;text-align:center;touch-action:pan-y">${html}</div>`;
  d.addEventListener('mousedown', (e) => e.stopPropagation());
  document.getElementById('ui')!.appendChild(d); openEl = d; G.uiOpen = true; G.input.keys.clear(); G.input.attackHeld = false; G.input.blockHeld = false;
  if (document.pointerLockElement) document.exitPointerLock(); sfx('ui');
  onKey = (e) => { if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); onEscape(); } else if (e.code !== 'Enter' && e.code !== 'Space' && e.code !== 'Tab') e.stopImmediatePropagation(); };
  window.addEventListener('keydown', onKey, true);
  return d;
}
/** ปุ่มแรกเป็นค่าเริ่มต้น */
export function confirmBox(msg: string, stay: string, go: string, onGo: () => void) {
  const d = openOverlay(`<p style="font-size:19px;margin:0 0 18px">${msg}</p><div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap"><button data-k="stay" style="${BTN};background:#2a6a3a;border-color:#5be06b">${stay}</button><button data-k="go" style="${BTN};border-color:#888;opacity:.85">${go}</button></div>`);
  const s = d.querySelector('[data-k="stay"]') as HTMLButtonElement;
  s.onclick = () => closeOverlay(); (d.querySelector('[data-k="go"]') as HTMLButtonElement).onclick = () => { closeOverlay(false); onGo(); };
  setTimeout(() => s.focus(), 30);
}

/** เมนูด็อกเตอร์ดูม: สลับพลังได้ที่นี่เท่านั้น */
export function openDoomMenu() {
  const has = !!G.save.powers?.sentry, cur = has && G.save.power === 'sentry' ? 'sentry' : 'none';
  const card = (id: string, icon: string, name: string, desc: string, locked: boolean) =>
    `<button data-p="${id}" ${locked ? 'disabled' : ''} style="${BTN};display:block;width:100%;margin:8px 0;text-align:left;font-size:16px;height:auto;${cur === id ? 'border-color:#5be06b;background:#12301c' : ''}">${locked ? '🔒' : icon} <b>${name}</b>${cur === id ? ' <span style="color:#5be06b">✓ ใช้อยู่</span>' : ''}<br><small style="font-weight:400;opacity:.85">${desc}</small></button>`;
  const d = openOverlay(`<h2 style="margin:0 0 4px;color:#8fd0a0">ด็อกเตอร์ดูม</h2><p style="margin:0 0 10px;font-size:14px">"เลือกพลังที่เจ้าคู่ควร"</p>
    ${card('none', '⚔️', 'นักล่า', 'สกิลอุปกรณ์เดิม (Q E C V X G ตามอุปกรณ์ที่ถือ)', false)}
    ${card('sentry', '☀️', 'พลังเซนทรี', has ? 'Q บินยิงต่อเนื่อง · E พุ่งกระแทก · C จับทุบ · V โล่อมตะ · X อัลติเมท · G ร่าง Void (แทนสกิลอุปกรณ์ระหว่างสวม)' : 'วิธีปลดล็อก: ประตูมิติ → ล่าบอส → เซนทรี เอาชนะแล้วกดปุ่ม "ขโมย" ก่อนกลับ', !has)}
    <button data-p="x" style="${BTN};margin-top:8px">ปิด</button>`);
  d.querySelectorAll('button[data-p]').forEach((b: any) => (b.onclick = () => {
    const p = b.dataset.p;
    if (p !== 'x') { G.save.power = p; G.saveGame(); G.ui.toast(p === 'sentry' ? 'สวมพลังเซนทรีแล้ว' : 'กลับเป็นพลังนักล่า', 'good'); sfx('levelup'); G.fx.burst(G.pl.pos.clone().setY(1.2), 40, p === 'sentry' ? [1, 0.8, 0.2] : [0.4, 0.8, 1], 1.6, 0.2); }
    closeOverlay();
  }));
}
