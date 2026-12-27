// สถานะพิเศษของชุดเซนทรีฝั่งผู้เล่น (โมดูลเล็ก ไม่ import ระบบอื่น จึงเรียกจากที่ไหนก็ได้)
import { G } from '../core';

export interface SnState {
  /** โล่อมตะที่เหลือ (วิ) */
  shield: number;
  /** ร่าง Void ที่เหลือ (วิ) */
  void: number;
  /** กำลังบินยิง Q */
  fly: boolean;
  /** กำลังปล่อยอัลติเมท */
  nova: boolean;
  alt: number;
  tipCd: number;
  /** ถูกบอสจับ: y = ความสูงที่ถูกยกขึ้น */
  grab: { y: number } | null;
}
export const freshSn = (): SnState => ({ shield: 0, void: 0, fly: false, nova: false, alt: 2.2, tipCd: 0, grab: null });
export const sn = (): SnState => G.pl.sn || (G.pl.sn = freshSn());
/** ไม่มีใครโจมตีได้ */
export function playerUntouchable() {
  const s = G.pl?.sn as SnState | undefined;
  return !!s && (s.shield > 0 || s.void > 0 || s.fly || s.nova);
}

/** ใช้พลังเซนทรีสู้กับบอสเซนทรี = ดาเมจของผู้เล่นเหลือ 50% (ศัตรู/บอสอื่นแรงเท่าเดิม) */
export const SENTRY_VS_SENTRY = 0.5;
export const sentryCut = (e: { kind: string }) =>
  e.kind === 'boss_sentry' && G.save?.power === 'sentry' && !!G.save.powers?.sentry ? SENTRY_VS_SENTRY : 1;
