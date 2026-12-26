// อัปค่าพลังตามจำนวน — ใช้ราคาเดิม (1 แต้ม = +1 สเตตัส) และสูตรเดิมจาก derive()
import { STAT_INFO } from './data';
import { derive, Save, Derived } from './state';

export const POINT_COST = 1;

export function parseAmount(raw: string, available: number): { ok: true; n: number } | { ok: false; error: string } {
  const t = raw.trim();
  if (!t) return { ok: false, error: 'กรุณากรอกจำนวน' };
  if (/^-/.test(t)) return { ok: false, error: 'ห้ามติดลบ' };
  if (/^\d*[.,]\d*$/.test(t)) return { ok: false, error: 'ต้องเป็นจำนวนเต็ม ไม่รับทศนิยม' };
  if (!/^\d+$/.test(t)) return { ok: false, error: 'กรอกได้เฉพาะตัวเลข' };
  const n = Number(t);
  if (n <= 0) return { ok: false, error: 'จำนวนต้องมากกว่า 0' };
  if (n * POINT_COST > available) return { ok: false, error: `แต้มไม่พอ (มี ${available})` };
  return { ok: true, n };
}

export function previewStat(s: Save, key: string, n: number, boons: Record<string, number> = {}): { before: Derived; after: Derived } {
  return { before: derive(s, boons), after: derive({ ...s, stats: { ...s.stats, [key]: s.stats[key] + n } }, boons) };
}

/** ตรวจซ้ำตอนยืนยันเสมอ แล้วค่อยหักแต้ม */
export function applyStat(s: Save, key: string, raw: string): { ok: true; n: number } | { ok: false; error: string } {
  if (!Object.prototype.hasOwnProperty.call(STAT_INFO, key)) return { ok: false, error: 'ไม่พบค่าพลัง' };
  const r = parseAmount(raw, s.statPts);
  if (!r.ok) return r;
  s.stats[key] += r.n;
  s.statPts -= r.n * POINT_COST;
  return r;
}
