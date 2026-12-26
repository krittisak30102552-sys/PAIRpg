// ============ อุปกรณ์ทั้งหมด + ค่าสกิล (ปรับสมดุลที่ไฟล์นี้) ============
// ดาเมจ: 1.0 = 100% ของพลังโจมตี · cd = คูลดาวน์ (วินาที ก่อนหักค่าลดคูลดาวน์)
// เพิ่มอุปกรณ์ใหม่: เพิ่มรายการที่นี่ + โมเดลใน weaponModels.ts + ฟังก์ชันสกิลใน weaponSkills.ts
import type { Spec } from './rig';

export interface PAtk { clip: string; dur: number; h0: number; h1: number; mult: number; lunge: number; range: number; arc: number; kb: number; stg: number; sfx: string; heavy?: boolean; tr0: number; tr1: number; next?: string; slam?: boolean; speed?: number; shot?: 'bullet' | 'orb' | 'arrow' | 'homing'; st?: number }
export interface SkillCfg { name: string; icon: string; color: string; cd: number; desc: string; [k: string]: any }
export interface WeaponDef { name: string; icon: string; names: string[]; normal: string; reach: number; ranged?: boolean; chargeShot?: boolean; stance?: Spec; attacks?: Record<string, PAtk>; skill: SkillCfg }

const atk = (o: Partial<PAtk> & { clip: string; dur: number; h0: number; h1: number; mult: number }): PAtk => ({ lunge: 1.4, range: 3, arc: 150, kb: 1.5, stg: 10, sfx: 'swing', tr0: o.h0 - 0.08, tr1: o.h1 + 0.06, ...o });
const shot = (o: Partial<PAtk> & { clip: string; dur: number; h0: number; mult: number; shot: PAtk['shot'] }): PAtk => atk({ h1: o.h0 + 0.05, lunge: 0, range: 18, sfx: 'skill', tr0: 9, tr1: 9, next: 'a1', ...o });

export const WEAPONS = {
  sword: {
    name: 'ดาบ', icon: '🗡️', normal: 'ฟันคอมโบ 4 จังหวะ · กดค้างชาร์จฟันหนัก', reach: 1,
    names: ['ดาบเหล็กกล้า', 'ดาบจันทรา', 'ดาบเงาลึก', 'ดาบผู้พิทักษ์', 'ดาบอัศวินดำ', 'ดาบเปลวคริสตัล', 'ดาบสายลมเหนือ', 'ดาบนักล่า'],
    skill: { name: 'คลื่นดาบ', icon: '🌊', color: '#5ad2ff', cd: 6, desc: 'คลื่นโค้งพุ่งตรง ทะลุศัตรู 180%', mult: 1.8, speed: 20, life: 0.85, radius: 1.6 },
  },
  gun: {
    name: 'เครื่องยิง', icon: '⚡', normal: 'ยิงลูกพลังระยะไกล (กดค้างยิงต่อเนื่อง)', reach: 1, ranged: true,
    names: ['เครื่องยิงโบราณ', 'เครื่องยิงรูน', 'เครื่องยิงมือ', 'เครื่องยิงนักล่าเงา'],
    stance: { y: -0.05, chest: [2, -18, 0], head: [0, 16, 0], armR: [-82, 0, -4], foreR: [-8, 0, 0], armL: [-30, 0, 18], foreL: [-60, 0, 0], thighL: [-18, 0, 5], shinL: [18, 0, 0], thighR: [14, 0, -7], shinR: [18, 0, 0] },
    attacks: { a1: shot({ clip: 'gunshot', dur: 0.4, h0: 0.1, mult: 0.65, shot: 'bullet', st: 4 }) },
    skill: { name: 'พลังระเบิด', icon: '💥', color: '#ff8a2a', cd: 8, desc: 'พลังระเบิดเป็นวง 220%', mult: 2.2, radius: 3.5, speed: 26, life: 0.8 },
  },
  staff: {
    name: 'คทาเวท', icon: '🪄', normal: 'ยิงลูกพลังเวท (ระเบิดวงเล็ก)', reach: 1, ranged: true,
    names: ['คทาผลึก', 'คทาจันทรา', 'คทาผู้เฒ่า', 'คทาห้วงลึก'],
    attacks: { a1: shot({ clip: 'cast', dur: 0.65, h0: 0.24, mult: 1.1, shot: 'orb', st: 7 }) },
    skill: { name: 'ฝนอุกกาบาต', icon: '☄️', color: '#b06cff', cd: 14, desc: 'อุกกาบาต 5 ลูก ลูกละ 70% ใส่จุดเป้าหมาย', mult: 0.7, hits: 5, interval: 0.22, radius: 2.8, spread: 1.4, range: 14 },
  },
  bow: {
    name: 'ธนู', icon: '🏹', normal: 'กดค้างเพื่อชาร์จ ปล่อยเพื่อยิง (ชาร์จเต็มทะลุศัตรู)', reach: 1, ranged: true, chargeShot: true,
    names: ['ธนูล่าสัตว์', 'ธนูเอลฟ์', 'ธนูจันทรา', 'ธนูเงา'],
    stance: { y: -0.06, chest: [2, 16, 0], head: [0, -14, 0], armL: [-58, 0, 8], foreL: [-28, 0, 0], armR: [-20, 0, -14], foreR: [-50, 0, 0], thighL: [-20, 0, 5], shinL: [20, 0, 0], thighR: [14, 0, -7], shinR: [20, 0, 0] },
    attacks: { a1: shot({ clip: 'bowshot', dur: 0.45, h0: 0.08, mult: 0.8, shot: 'arrow', st: 6 }) },
    skill: { name: 'ฝนธนู', icon: '🌧️', color: '#5dff8a', cd: 10, desc: 'ฝนธนูแสง 8 ครั้ง ครั้งละ 35% ในวง', mult: 0.35, hits: 8, interval: 0.18, radius: 4, range: 15 },
  },
  hammer: {
    name: 'ค้อน', icon: '🔨', normal: 'ทุบช้าแต่แรง ผลักกระเด็น', reach: 1.05,
    names: ['ค้อนศึก', 'ค้อนศิลา', 'ค้อนสายฟ้า', 'ค้อนยักษ์'],
    attacks: { a1: atk({ clip: 'heavy', dur: 0.9, h0: 0.38, h1: 0.5, mult: 2.1, kb: 6, stg: 40, range: 3.2, arc: 180, sfx: 'heavy', heavy: true, speed: 0.85, slam: false, next: 'a1', st: 12 }) },
    skill: { name: 'ทุบแผ่นดิน', icon: '🌋', color: '#c8854a', cd: 12, desc: '250% รอบตัว มึน 1.5 วิ (บอสไม่มึน)', mult: 2.5, radius: 5, stun: 1.5 },
  },
  dagger: {
    name: 'มีดคู่', icon: '🔪', normal: 'ฟันรัวความเร็วสูง', reach: 0.8,
    names: ['มีดคู่นักฆ่า', 'มีดเงา', 'มีดเขี้ยวงู', 'มีดจันทร์เสี้ยว'],
    attacks: {
      a1: atk({ clip: 'a1', dur: 0.6, h0: 0.2, h1: 0.32, mult: 0.5, range: 2.4, speed: 1.9, next: 'a2', st: 3 }),
      a2: atk({ clip: 'a2', dur: 0.6, h0: 0.19, h1: 0.31, mult: 0.55, range: 2.4, speed: 1.9, next: 'a1', st: 3 }),
    },
    skill: { name: 'เงาสังหาร', icon: '🌘', color: '#a860ff', cd: 8, desc: 'วาร์ปไปหลังศัตรู ฟัน 200% คริติคอลแน่นอน', mult: 2, range: 12 },
  },
  spear: {
    name: 'หอก', icon: '🔱', normal: 'แทงระยะกลาง แนวแคบ', reach: 1.3,
    names: ['หอกเหล็ก', 'หอกมังกร', 'หอกสุริยะ', 'ทวนอัศวิน'],
    stance: { y: -0.09, chest: [3, -10, 0], head: [0, 9, 0], armR: [-22, 0, -16], foreR: [-68, 0, 0], armL: [-55, 0, 8], foreL: [-45, 0, 0], thighL: [-28, 0, 5], shinL: [28, 0, 0], thighR: [18, 0, -7], shinR: [24, 0, 0] },
    attacks: { a1: atk({ clip: 'thrust', dur: 0.62, h0: 0.22, h1: 0.34, mult: 1.15, range: 4.4, arc: 50, lunge: 1.8, next: 'a1' }) },
    skill: { name: 'พุ่งทะลวง', icon: '⚡', color: '#ffd34a', cd: 7, desc: 'พุ่งแทงเป็นเส้นตรง 190%', mult: 1.9, speed: 24, time: 0.32, radius: 1.6 },
  },
  axe: {
    name: 'ขวาน', icon: '🪓', normal: 'ฟันกว้าง โดนหลายตัว', reach: 1.05,
    names: ['ขวานศึก', 'ขวานคู่จันทร์', 'ขวานเพชฌฆาต', 'ขวานคนแคระ'],
    attacks: {
      a1: atk({ clip: 'a1', dur: 0.6, h0: 0.2, h1: 0.34, mult: 1.45, range: 3.3, arc: 240, kb: 3, stg: 20, speed: 0.75, sfx: 'swing2', next: 'a2', st: 9 }),
      a2: atk({ clip: 'a2', dur: 0.6, h0: 0.19, h1: 0.33, mult: 1.5, range: 3.3, arc: 240, kb: 3, stg: 20, speed: 0.75, sfx: 'swing2', next: 'a1', st: 9 }),
    },
    skill: { name: 'พายุหมุน', icon: '🌪️', color: '#ff4a3a', cd: 12, desc: 'หมุนฟัน 3 วิ ดาเมจรวม 300%', total: 3, time: 3, hits: 10, radius: 3.8 },
  },
  scythe: {
    name: 'เคียว', icon: '⚰️', normal: 'กวาดเป็นโค้งระยะกว้าง', reach: 1.2,
    names: ['เคียววิญญาณ', 'เคียวยมทูต', 'เคียวจันทร์มืด', 'เคียวเก็บเกี่ยว'],
    attacks: {
      a1: atk({ clip: 'a1', dur: 0.6, h0: 0.2, h1: 0.34, mult: 1.3, range: 3.8, arc: 220, speed: 0.8, next: 'a2', st: 7 }),
      a2: atk({ clip: 'a2', dur: 0.6, h0: 0.19, h1: 0.33, mult: 1.35, range: 3.8, arc: 220, speed: 0.8, next: 'a1', st: 7 }),
    },
    skill: { name: 'ดูดวิญญาณ', icon: '👻', color: '#1fae62', cd: 10, desc: '170% ฟื้นเลือด 20% ของดาเมจ', mult: 1.7, heal: 0.2, radius: 4.6, arc: 240 },
  },
  knuckle: {
    name: 'สนับมือ', icon: '🥊', normal: 'ต่อยคอมโบ 4 หมัด', reach: 0.8,
    names: ['สนับมือเหล็ก', 'สนับมือมังกร', 'กรงเล็บพยัคฆ์', 'หมัดอัคคี'],
    stance: { y: -0.1, chest: [6, -10, 0], head: [0, 9, 0], armR: [-42, 0, -12], foreR: [-112, 0, 0], armL: [-55, 0, 12], foreL: [-100, 0, 0], thighL: [-28, 0, 7], shinL: [30, 0, 0], thighR: [18, 0, -9], shinR: [30, 0, 0] },
    attacks: {
      a1: atk({ clip: 'punchR', dur: 0.36, h0: 0.12, h1: 0.2, mult: 0.5, range: 2.3, arc: 100, next: 'a2', st: 3 }),
      a2: atk({ clip: 'punchL', dur: 0.36, h0: 0.12, h1: 0.2, mult: 0.5, range: 2.3, arc: 100, next: 'a3', st: 3 }),
      a3: atk({ clip: 'punchR', dur: 0.36, h0: 0.12, h1: 0.2, mult: 0.6, range: 2.3, arc: 100, next: 'a4', st: 3 }),
      a4: atk({ clip: 'punchL', dur: 0.55, h0: 0.14, h1: 0.24, mult: 1.0, range: 2.5, arc: 110, kb: 6, stg: 30, sfx: 'heavy', next: 'a1', st: 5 }),
    },
    skill: { name: 'หมัดรัว', icon: '👊', color: '#ff8a2a', cd: 9, desc: '6 หมัด หมัดละ 45% หมัดท้ายกระเด็น', mult: 0.45, hits: 6, interval: 0.14, radius: 2.8, arc: 130, kb: 9 },
  },
  tome: {
    name: 'คัมภีร์', icon: '📖', normal: 'ยิงเวทติดตามเป้า', reach: 1, ranged: true,
    names: ['คัมภีร์ภูต', 'คัมภีร์ดารา', 'คัมภีร์ต้องห้าม', 'บันทึกปราชญ์'],
    stance: { y: -0.05, chest: [3, -6, 0], head: [6, 6, 0], armR: [-30, 0, -16], foreR: [-60, 0, 0], armL: [-40, 0, 12], foreL: [-80, 0, 0] },
    attacks: { a1: shot({ clip: 'cast', dur: 0.65, h0: 0.24, mult: 0.85, shot: 'homing', speed: 1.3, st: 4 }) },
    skill: { name: 'อัญเชิญภูต', icon: '🧚', color: '#bfe6ff', cd: 18, desc: 'ภูตอยู่ 8 วิ ยิงทุก 1 วิ ครั้งละ 40%', mult: 0.4, time: 8, interval: 1, range: 16 },
  },
  shield: {
    name: 'โล่', icon: '🛡️', normal: 'กระแทกด้วยโล่ ผลักศัตรู', reach: 0.85,
    names: ['โล่เหล็ก', 'โล่อัศวิน', 'โล่สุริยัน', 'โล่ผู้พิทักษ์'],
    stance: { y: -0.1, chest: [6, 8, 0], head: [0, -6, 0], armL: [-58, 14, 10], foreL: [-72, 0, 0], armR: [-20, 0, -14], foreR: [-50, 0, 0], thighL: [-30, 0, 6], shinL: [32, 0, 0], thighR: [16, 0, -8], shinR: [28, 0, 0] },
    attacks: { a1: atk({ clip: 'bash', dur: 0.62, h0: 0.22, h1: 0.34, mult: 0.95, range: 2.5, arc: 130, kb: 5, stg: 24, sfx: 'block', next: 'a1' }) },
    skill: { name: 'โล่สะท้อน', icon: '🔰', color: '#ffe36a', cd: 14, desc: 'ลดดาเมจ 70% นาน 3 วิ สะท้อน 50% ของดาเมจที่กันได้', time: 3, reduce: 0.7, reflect: 0.5 },
  },
} satisfies Record<string, WeaponDef>;

export type WeaponType = keyof typeof WEAPONS;
export const WEAPON_KEYS = Object.keys(WEAPONS) as WeaponType[];
export const weaponDef = (t: WeaponType): WeaponDef => WEAPONS[t];
/** เซฟเดิมไม่มี wtype → เป็นดาบ */
export const weaponType = (it: { wtype?: string } | null | undefined): WeaponType => (it?.wtype && Object.prototype.hasOwnProperty.call(WEAPONS, it.wtype) ? (it.wtype as WeaponType) : 'sword');
/** ราคาซื้อที่ช่างอุปกรณ์ (อุปกรณ์สามัญ เลเวลเท่าผู้เล่น) */
export const weaponPrice = (lvl: number) => Math.round((8 + lvl * 4) * 1.4 * 3);
