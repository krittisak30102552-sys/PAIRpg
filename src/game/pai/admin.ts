// เมนูแอดมิน: พิมพ์ "see" ที่ช่องคำสั่งหน้าเข้าเกม — ใช้ระบบเลเวล/เซฟเดิมของเกม
import { G } from '../core';
import { CFG } from '../data';
import * as S from '../state';

export const ADMIN_CODE = 'see';
export const ADMIN_LEVELS = 10;
export const ADMIN_GOLD = 10000;
/** พลังที่แจกได้ — มีพลังใหม่ให้เพิ่มรายการตรงนี้ */
export const ADMIN_POWERS = [{ id: 'sentry', icon: '☀️', name: 'พลังเซนทรี' }] as const;

export const isAdminCode = (text: string) => text.trim().toLowerCase() === ADMIN_CODE;

/** บันทึกลงเซฟทันที เพื่อให้กด "เล่นต่อ" แล้วได้ค่าตามนี้ */
function commit(msg: string) {
  G.recalc(true); S.writeSave(G.save); G.hasSave = true;
  G.ui.toast(msg, 'good');
}

function addLevels() {
  const s = G.save, target = Math.min(CFG.maxLevel, s.lvl + ADMIN_LEVELS);
  if (target === s.lvl) { G.ui.toast(`เลเวลเต็มแล้ว (Lv.${CFG.maxLevel})`, 'warn'); return; }
  let need = -s.exp;
  for (let lv = s.lvl; lv < target; lv++) need += CFG.expReq(lv);
  const ups = S.addExp(s, need); // ได้แต้มสเตตัส/สกิลเหมือนอัปเลเวลปกติ
  commit(`เพิ่ม ${ups} เลเวล → Lv.${s.lvl}`);
}

function addGold() {
  G.save.gold += ADMIN_GOLD;
  commit(`เพิ่มเงิน 🪙${ADMIN_GOLD.toLocaleString()}`);
}

/** กลับเป็น Lv.1 พร้อมคืนค่าแต้มสเตตัส/สกิลที่ได้จากเลเวล (เงิน ไอเทม และพลังยังอยู่) */
function resetLevel() {
  if (!confirm('รีเซ็ตเลเวลเป็น 1? แต้มสเตตัสและเลเวลสกิลจะถูกล้าง (เงิน ไอเทม และพลังยังอยู่)')) return;
  const s = G.save, fresh = S.defaultSave();
  s.lvl = 1; s.exp = 0; s.statPts = 0; s.skillPts = 0;
  s.stats = fresh.stats; s.skillLv = fresh.skillLv;
  commit('รีเซ็ตเลเวลเป็น 1 แล้ว');
}

function givePower(id: string) {
  const p = ADMIN_POWERS.find((x) => x.id === id); if (!p) return;
  G.save.powers = { ...(G.save.powers || {}), [p.id]: true };
  G.save.power = p.id;
  commit(`ได้รับและสวม${p.name}แล้ว`);
}

/** ทำคำสั่งจากปุ่มในเมนู; คืนหน้าที่ต้องแสดงต่อ */
export function adminAction(action: string, value: string): 'main' | 'power' {
  if (action === 'level') addLevels();
  else if (action === 'gold') addGold();
  else if (action === 'reset') resetLevel();
  else if (action === 'power') return 'power';
  else if (action === 'give') { givePower(value); return 'power'; }
  return 'main';
}

const btn = (action: string, label: string, value = '') => `<button data-a="adm" data-id="${action}" data-v="${value}">${label}</button>`;

export function adminHtml(page: 'main' | 'power') {
  const s = G.save;
  const status = `<div class="hint">Lv.<b>${s.lvl}</b> · 🪙<b>${s.gold.toLocaleString()}</b> · พลังที่สวม: <b>${s.power === 'sentry' ? 'เซนทรี' : 'นักล่า'}</b></div>`;
  const list = page === 'power'
    ? ADMIN_POWERS.map((p, i) => btn('give', `${i + 1}. ${p.icon} ${p.name}${s.power === p.id ? ' ✔' : ''}`, p.id)).join('') + btn('back', '⬅ กลับเมนูแอดมิน')
    : btn('level', `1. ⬆ เพิ่ม ${ADMIN_LEVELS} เลเวล`) + btn('gold', `2. 🪙 เพิ่มเงิน ${ADMIN_GOLD.toLocaleString()}`) + btn('reset', '3. 🔄 รีเซ็ตเลเวล') + btn('power', '4. ⚡ เอาพลัง');
  return `${status}<div class="menulist">${list}</div>`;
}
