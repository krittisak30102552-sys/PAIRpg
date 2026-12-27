// เลเวลสกิลของ "พลังเซนทรี" — ใช้แต้มสกิลและ save.skillLv ชุดเดียวกับสกิลอุปกรณ์ (ไม่มี = เลเวล 1 เซฟเก่าใช้ได้เลย)
import { G } from '../core';
import { skillMul } from '../state';

export const SN_LV_IDS = ['sn_q', 'sn_e', 'sn_c', 'sn_v', 'sn_x', 'sn_g'];
export const SN_MAX_LV = 10;

export const snLv = (i: number): number => Math.min(SN_MAX_LV, G.save?.skillLv?.[SN_LV_IDS[i]] || 1);
/** ดาเมจ Q E C X: +8% ต่อเลเวล (สูตรเดียวกับสกิลอุปกรณ์) */
export const snMul = (i: number) => skillMul(G.save, SN_LV_IDS[i]);
/** ตัวคูณคูลดาวน์: -3% ต่อเลเวล */
export const snCdMul = (i: number) => 1 - 0.03 * (snLv(i) - 1);
export const snShieldSec = (base: number) => base + 2 * (snLv(3) - 1);
export const snVoidSec = (base: number) => base + 3 * (snLv(5) - 1);
export const snTipCd = () => Math.max(0.6, 1.5 - 0.1 * (snLv(5) - 1));

/** ข้อความสรุปผลของเลเวลปัจจุบันบนหน้าอัปเกรด */
export function snEffect(i: number, baseCd: number, shield: number, voidSec: number) {
  const cd = `คูลดาวน์ ${+(baseCd * snCdMul(i)).toFixed(1)} วิ`;
  if (i === 3) return `โล่ <b>${snShieldSec(shield)} วิ</b> · ${cd}`;
  if (i === 5) return `ร่าง Void <b>${snVoidSec(voidSec)} วิ</b> · "ทิพ" ทุก <b>${snTipCd().toFixed(1)} วิ</b> · ${cd}`;
  return `ดาเมจ <b>${Math.round(snMul(i) * 100)}%</b> · ${cd}`;
}
