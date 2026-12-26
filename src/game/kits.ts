// รวมชุดสกิล Q E C V X G ของอุปกรณ์ทุกประเภท
import type { WeaponType } from './weapons';
import type { Kit } from './skillkit';
import { sword, gun, staff } from './kit1';
import { bow, hammer, dagger } from './kit2';
import { spear, axe, scythe } from './kit3';
import { knuckle, tome, shield } from './kit4';

export const SKILL_KEYS = ['Q', 'E', 'C', 'V', 'X', 'G'];
export const SKILL_MP = [10, 15, 20, 15, 25, 0];
/** เลเวลสกิลผูกกับช่อง (คีย์เดิมในเซฟ) — G ไม่มีเลเวล */
export const SKILL_LV_IDS = ['crescent', 'rush', 'tempest', 'counter', 'eclipse', ''];
export const KITS: Record<WeaponType, Kit> = { sword, gun, staff, bow, hammer, dagger, spear, axe, scythe, knuckle, tome, shield };
