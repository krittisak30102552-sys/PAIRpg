// ============ ข้อมูลตั้งค่าเกมทั้งหมด (แก้สมดุลได้ที่นี่) ============
export const CFG = {
  startStats: { hp: 100, mp: 100, st: 100, atk: 15, def: 5, crit: 5, critDmg: 150 },
  maxLevel: 100,
  expReq: (lv: number) => Math.floor(100 * Math.pow(lv, 1.5)),
  perLevel: { hp: 12, mp: 4, st: 1, atk: 1, def: 0.6, statPts: 5, skillPts: 1 },
  perStat: { str: { atk: 1.6 }, dex: { aspd: 0.004, move: 0.003, crit: 0.1 }, int: { mp: 4, skill: 0.012 }, vit: { hp: 9, def: 0.7 }, end: { st: 3 }, luk: { crit: 0.25, drop: 0.01 } },
  invSize: 60,
  enhMax: 20,
  enhAtkPerLv: 0.09,
  variance: [0.95, 1.05] as [number, number],
  potionHeal: 0.45,
  stCosts: { dodge: 22, block: 12, sprintPerSec: 14, jump: 8, attack: 6, heavy: 14 },
  stRegen: 28,
  mpRegen: 3,
};

export const STAT_INFO: Record<string, { name: string; desc: string }> = {
  str: { name: 'STR พลัง', desc: 'เพิ่มพลังโจมตีกายภาพ' },
  dex: { name: 'DEX คล่องแคล่ว', desc: 'เพิ่มความเร็วโจมตี/เคลื่อนที่ และคริ' },
  int: { name: 'INT เวทมนตร์', desc: 'เพิ่ม MP และพลังสกิล' },
  vit: { name: 'VIT ร่างกาย', desc: 'เพิ่ม HP และเกราะ' },
  end: { name: 'END อึด', desc: 'เพิ่ม Stamina' },
  luk: { name: 'LUK โชค', desc: 'เพิ่มคริติคอลและโอกาสดรอป' },
};

export const RARITIES = [
  { key: 'common', name: 'สามัญ', color: '#e6e6e6', mult: 1.0, affixes: 0, price: 1, w: 58 },
  { key: 'uncommon', name: 'ไม่สามัญ', color: '#5be06b', mult: 1.18, affixes: 1, price: 2.5, w: 25 },
  { key: 'rare', name: 'หายาก', color: '#4aa8ff', mult: 1.4, affixes: 2, price: 6, w: 11 },
  { key: 'epic', name: 'มหากาพย์', color: '#b15cff', mult: 1.7, affixes: 3, price: 15, w: 4 },
  { key: 'legendary', name: 'ตำนาน', color: '#ff9a2e', mult: 2.1, affixes: 3, price: 40, w: 1.2 },
  { key: 'mythic', name: 'เทพนิยาย', color: '#ff3b3b', mult: 2.6, affixes: 4, price: 100, w: 0.35 },
  { key: 'divine', name: 'เทวะ', color: '#ffd84a', mult: 3.2, affixes: 4, price: 260, w: 0.09 },
  { key: 'abyssal', name: 'ห้วงลึก', color: '#7a3cc8', mult: 4.0, affixes: 5, price: 700, w: 0.025 },
  { key: 'unique', name: 'เอกลักษณ์', color: 'rainbow', mult: 5.0, affixes: 5, price: 2000, w: 0.006 },
];

export const SLOTS: { key: string; name: string; type: string; icon: string }[] = [
  { key: 'helm', name: 'หมวก', type: 'helm', icon: '⛑️' },
  { key: 'chest', name: 'เกราะอก', type: 'chest', icon: '🛡️' },
  { key: 'gloves', name: 'ถุงมือ', type: 'gloves', icon: '🧤' },
  { key: 'pants', name: 'กางเกง', type: 'pants', icon: '👖' },
  { key: 'boots', name: 'รองเท้า', type: 'boots', icon: '🥾' },
  { key: 'cape', name: 'ผ้าคลุม', type: 'cape', icon: '🧣' },
  { key: 'weapon', name: 'อุปกรณ์หลัก', type: 'weapon', icon: '⚔️' },
  { key: 'weapon2', name: 'อุปกรณ์รอง', type: 'weapon', icon: '🗡️' },
  { key: 'necklace', name: 'สร้อย', type: 'necklace', icon: '📿' },
  { key: 'ring1', name: 'แหวน 1', type: 'ring', icon: '💍' },
  { key: 'ring2', name: 'แหวน 2', type: 'ring', icon: '💍' },
  { key: 'charm', name: 'เครื่องราง', type: 'charm', icon: '🧿' },
  { key: 'ess1', name: 'แก่นบอส 1', type: 'essence', icon: '🔮' },
  { key: 'ess2', name: 'แก่นบอส 2', type: 'essence', icon: '🔮' },
  { key: 'ess3', name: 'แก่นบอส 3', type: 'essence', icon: '🔮' },
];

export const TYPE_ICON: Record<string, string> = {
  weapon: '⚔️', helm: '⛑️', chest: '🛡️', gloves: '🧤', pants: '👖', boots: '🥾', cape: '🧣', necklace: '📿', ring: '💍', charm: '🧿', essence: '🔮', potion: '🧪', material: '💎',
};

export const NAMES: Record<string, string[]> = {
  weapon: ['ดาบเหล็กกล้า', 'ดาบจันทรา', 'ดาบเงาลึก', 'ดาบผู้พิทักษ์', 'ดาบอัศวินดำ', 'ดาบเปลวคริสตัล', 'ดาบสายลมเหนือ', 'ดาบนักล่า'],
  helm: ['หมวกเหล็กดำ', 'หมวกนักล่า', 'มงกุฎเงา', 'หมวกอัศวินราตรี'],
  chest: ['เกราะอกดำขอบทอง', 'เสื้อเกราะหนัง', 'เกราะนักล่า', 'เกราะราตรี'],
  gloves: ['ถุงมือหนัง', 'ถุงมือเหล็ก', 'ถุงมือเงา'],
  pants: ['เกราะขาเหล็ก', 'กางเกงหนัง', 'เกราะขานักล่า'],
  boots: ['รองเท้าบูตหนัง', 'บูตเหล็กดำ', 'บูตเงา'],
  cape: ['ผ้าคลุมแดง', 'ผ้าคลุมราตรี', 'ผ้าคลุมนักผจญภัย'],
  necklace: ['สร้อยคริสตัล', 'สร้อยเงิน', 'สร้อยจันทรา'],
  ring: ['แหวนทองเก่า', 'แหวนคริสตัล', 'แหวนเงา', 'แหวนเลือด'],
  charm: ['เครื่องรางเขี้ยวหมาป่า', 'เครื่องรางรูน', 'เครื่องรางดวงดาว'],
  essence: ['แก่นเงา', 'แก่นศิลา', 'แก่นเลือด'],
};
export const SUFFIX = ['แห่งห้วงลึก', 'แห่งจันทร์เสี้ยว', 'แห่งราตรี', 'แห่งนักล่า', 'แห่งเปลวไฟ', 'แห่งสายฟ้า', 'แห่งผู้ถูกลืม', 'แห่งวิหารโบราณ'];

export const AFFIXES: { key: string; name: string; min: number; max: number; pct?: boolean }[] = [
  { key: 'str', name: 'STR', min: 2, max: 6 }, { key: 'dex', name: 'DEX', min: 2, max: 6 }, { key: 'int', name: 'INT', min: 2, max: 6 },
  { key: 'vit', name: 'VIT', min: 2, max: 6 }, { key: 'end', name: 'END', min: 2, max: 6 }, { key: 'luk', name: 'LUK', min: 2, max: 6 },
  { key: 'crit', name: 'คริติคอล', min: 1.5, max: 5, pct: true }, { key: 'critDmg', name: 'ดาเมจคริ', min: 6, max: 20, pct: true },
  { key: 'hp', name: 'HP', min: 15, max: 60 }, { key: 'def', name: 'DEF', min: 2, max: 8 }, { key: 'atk', name: 'ATK', min: 3, max: 10 },
  { key: 'aspd', name: 'ความเร็วโจมตี', min: 2, max: 7, pct: true }, { key: 'cdr', name: 'ลดคูลดาวน์', min: 2, max: 8, pct: true },
  { key: 'move', name: 'ความเร็วเคลื่อนที่', min: 2, max: 6, pct: true },
];
export const AFFIX_MAP: Record<string, { name: string; pct?: boolean }> = Object.fromEntries(AFFIXES.map((a) => [a.key, a]));

export const PASSIVES: Record<string, { name: string; desc: string }> = {
  lifesteal: { name: 'ดูดเลือด', desc: 'ฟื้น HP 4% ของดาเมจที่ทำได้' },
  thunder: { name: 'สายฟ้าฟาด', desc: '18% ฟันแล้วเรียกสายฟ้าใส่ศัตรู' },
  haste: { name: 'ความเร็วโจมตี', desc: 'ความเร็วโจมตี +12%' },
  wave5: { name: 'คลื่นดาบที่ 5', desc: 'ทุกการโจมตีครั้งที่ 5 ปล่อยคลื่นดาบ' },
  explode: { name: 'ศัตรูระเบิด', desc: 'ศัตรูที่ตายระเบิดสร้างดาเมจรอบข้าง' },
  berserk: { name: 'คลั่งเลือด', desc: 'ดาเมจ +40% เมื่อ HP ต่ำกว่า 40%' },
  cdrcrit: { name: 'คริลดคูลดาวน์', desc: 'คริติคอลลดคูลดาวน์สกิล 0.6 วิ' },
  spirit: { name: 'ดาบลอยช่วยรบ', desc: 'ดาบลอยโจมตีตามทุก 3 การฟัน' },
};
export const PASSIVE_KEYS = Object.keys(PASSIVES);

// ============ สกิล ============
export interface SkillDef { key: string; id: string; name: string; en: string; icon: string; color: string; mult: number; cd: number; mp: number; desc: string }
export const SKILL_UP_PER_LV = 0.08;

// ============ พรสุ่ม (Roguelite) ============
export interface BoonDef { id: string; name: string; desc: string; icon: string; rar: number }
export const BOONS: BoonDef[] = [
  { id: 'atk', name: 'เลือดนักล่า', desc: 'ATK +12%', icon: '⚔️', rar: 0 },
  { id: 'crit', name: 'ตาเหยี่ยว', desc: 'คริติคอล +8%', icon: '🎯', rar: 0 },
  { id: 'critdmg', name: 'คมดาบพิฆาต', desc: 'ดาเมจคริ +25%', icon: '💥', rar: 0 },
  { id: 'hp', name: 'หัวใจมังกร', desc: 'HP สูงสุด +20% และฟื้นฟู 30%', icon: '❤️', rar: 0 },
  { id: 'life', name: 'กระหายเลือด', desc: 'ดูดเลือด 5% ของดาเมจ', icon: '🩸', rar: 1 },
  { id: 'cdr', name: 'เวลาแห่งห้วงลึก', desc: 'ลดคูลดาวน์สกิล 15%', icon: '⏳', rar: 0 },
  { id: 'move', name: 'ก้าวแห่งสายลม', desc: 'ความเร็วเคลื่อนที่ +12%', icon: '👟', rar: 0 },
  { id: 'aspd', name: 'ฟันถี่', desc: 'ความเร็วโจมตี +15%', icon: '⚡', rar: 0 },
  { id: 'stam', name: 'ปอดเหล็ก', desc: 'ฟื้น Stamina เร็วขึ้น 35%', icon: '🫁', rar: 0 },
  { id: 'skill', name: 'วิชามิติ', desc: 'ดาเมจสกิล +25%', icon: '✨', rar: 1 },
  { id: 'thunder', name: 'ฟ้าผ่าตามคมดาบ', desc: '15% ฟันแล้วเรียกสายฟ้า', icon: '🌩️', rar: 1 },
  { id: 'ult', name: 'จันทรากลืนกิน', desc: 'ท่าไม้ตาย (G) คูลดาวน์เร็วขึ้น', icon: '🌑', rar: 1 },
  { id: 'dodge', name: 'เงาไร้ร่าง', desc: 'ช่วงอมตะตอนกลิ้งนานขึ้น +50%', icon: '👤', rar: 1 },
  { id: 'gold', name: 'ตาเห็นทอง', desc: 'ทอง +50% และดรอปของมากขึ้น', icon: '🪙', rar: 0 },
  { id: 'def', name: 'ผิวศิลา', desc: 'DEF +25%', icon: '🪨', rar: 0 },
  { id: 'explode', name: 'วิญญาณระเบิด', desc: 'ศัตรูที่ตายระเบิด', icon: '💣', rar: 2 },
];

// ============ ศัตรู ============
export interface EnemyDef { id: string; name: string; hp: number; atk: number; def: number; speed: number; radius: number; exp: number; gold: number; scale: number; range: number; boss?: boolean; elite?: boolean; mini?: boolean }
export const ENEMIES: Record<string, EnemyDef> = {
  knight: { id: 'knight', name: 'อัศวินเงา', hp: 70, atk: 11, def: 3, speed: 3.6, radius: 0.5, exp: 22, gold: 8, scale: 1.0, range: 2.3 },
  archer: { id: 'archer', name: 'นักธนูเงา', hp: 45, atk: 10, def: 2, speed: 3.8, radius: 0.42, exp: 24, gold: 9, scale: 0.98, range: 16 },
  assassin: { id: 'assassin', name: 'ฆาตกรเงา', hp: 42, atk: 9, def: 2, speed: 5.6, radius: 0.4, exp: 26, gold: 10, scale: 0.88, range: 1.9 },
  guardian: { id: 'guardian', name: 'ผู้พิทักษ์ศิลา', hp: 220, atk: 20, def: 8, speed: 2.2, radius: 0.95, exp: 60, gold: 22, scale: 1.7, range: 3.2 },
  elite: { id: 'elite', name: 'อัศวินชั้นสูง', hp: 330, atk: 16, def: 7, speed: 3.9, radius: 0.62, exp: 120, gold: 45, scale: 1.22, range: 2.8, elite: true },
  mini: { id: 'mini', name: 'จอมทัพเงา กาธอร์น', hp: 760, atk: 20, def: 9, speed: 3.6, radius: 0.8, exp: 260, gold: 110, scale: 1.5, range: 3.2, mini: true },
  boss_abyss: { id: 'boss_abyss', name: 'ราชันย์ห้วงลึก วอยด์ลอร์ด', hp: 1900, atk: 26, def: 12, speed: 3.5, radius: 1.0, exp: 700, gold: 350, scale: 2.0, range: 4.0, boss: true },
  boss_titan: { id: 'boss_titan', name: 'ไททันศิลาโบราณ', hp: 2600, atk: 32, def: 18, speed: 2.4, radius: 1.5, exp: 800, gold: 400, scale: 3.0, range: 5.0, boss: true },
  boss_sentry: { id: 'boss_sentry', name: 'เซนทรี', hp: 4200, atk: 26, def: 14, speed: 4.6, radius: 0.9, exp: 1100, gold: 550, scale: 1.6, range: 3.2, boss: true },
  void_decoy: { id: 'void_decoy', name: 'ร่างเงา', hp: 1, atk: 0, def: 0, speed: 0, radius: 0.9, exp: 0, gold: 0, scale: 2.08, range: 1 },
  boss_phantom: { id: 'boss_phantom', name: 'ปีศาจโลหิต ครีมซัน', hp: 1500, atk: 24, def: 9, speed: 5.0, radius: 0.8, exp: 750, gold: 380, scale: 1.65, range: 3.4, boss: true },
  dummy: { id: 'dummy', name: 'หุ่นฝึกซ้อม', hp: 999999, atk: 0, def: 0, speed: 0, radius: 0.6, exp: 0, gold: 0, scale: 1, range: 0 },
};

export const BOSSES = [
  { id: 'boss_abyss', name: 'ราชันย์ห้วงลึก วอยด์ลอร์ด', desc: 'อดีตจอมทัพแห่งวิหาร ฟันหนักและเรียกเงาเมื่อเลือดต่ำ', essence: 'แก่นราชันย์', weapon: 'ดาบพิพากษาห้วงลึก', lvl: 1 },
  { id: 'boss_titan', name: 'ไททันศิลาโบราณ', desc: 'ยักษ์หินทุบพื้นสร้างคลื่นกระแทกและฝนหิน', essence: 'แก่นศิลาโบราณ', weapon: 'ดาบหินผลึกไททัน', lvl: 1 },
  { id: 'boss_phantom', name: 'ปีศาจโลหิต ครีมซัน', desc: 'ว่องไวมาก พุ่งฟันและยิงคลื่นเลือดเป็นพัด', essence: 'แก่นโลหิต', weapon: 'ดาบโลหิตจันทร์แดง', lvl: 1 },
  { id: 'boss_sentry', name: 'เซนทรี', desc: 'ลานสุริยะแยกต่างหาก — เลือดถึง 50% จะเผยอีกตัวตน ชนะแล้ว "ขโมย" พลังได้', essence: 'แก่นสุริยะ', weapon: 'ดาบแสงสุริยัน', lvl: 1 },
];

export const DIFFS = [
  { id: 0, key: 'normal', name: 'ปกติ (Normal)', color: '#9fe8a8', hp: 1, atk: 1, exp: 1, drop: 1, lvl: 1, note: 'เหมาะกับผู้เริ่มต้น' },
  { id: 1, key: 'hard', name: 'ยาก (Hard)', color: '#6fc4ff', hp: 1.6, atk: 1.3, exp: 1.5, drop: 1.4, lvl: 10, note: 'ศัตรูโจมตีเร็วขึ้น มีท่าเพิ่ม' },
  { id: 2, key: 'nightmare', name: 'ฝันร้าย (Nightmare)', color: '#c58bff', hp: 2.4, atk: 1.7, exp: 2.2, drop: 2, lvl: 25, note: 'อีลีทเกิดบ่อย บอสมีท่าใหม่' },
  { id: 3, key: 'hell', name: 'นรก (Hell)', color: '#ff7a5a', hp: 3.6, atk: 2.2, exp: 3.2, drop: 3, lvl: 40, note: 'นักธนูยิง 3 ดอก ศัตรูเกิดเพิ่ม' },
  { id: 4, key: 'abyss', name: 'ห้วงลึก (Abyss)', color: '#7a5cff', hp: 5.4, atk: 2.9, exp: 4.6, drop: 4.5, lvl: 60, note: 'บอสมีกลไกบังคับหลบ เกิดบริวารต่อเนื่อง' },
  { id: 5, key: 'chaos', name: 'ความโกลาหล (Chaos)', color: '#ff4b9a', hp: 8, atk: 3.8, exp: 7, drop: 7, lvl: 80, note: 'ศัตรูทุกตัวมีออร่าโกรธ บอสใช้ทุกท่าพร้อมกัน' },
];

export const DUNGEON = {
  id: 'temple', name: 'วิหารแห่งห้วงลึก', en: 'Temple of the Abyss',
  desc: 'วิหารโบราณที่จมอยู่ใต้ห้วงลึก เต็มไปด้วยอัศวินเงาและผู้พิทักษ์ศิลา',
  modes: [
    { id: 'explore', name: 'สำรวจดันเจี้ยน', icon: '🗺️', desc: 'สำรวจ 5 ห้อง กับดัก หีบสมบัติ มินิบอส และบอสท้ายดัน' },
    { id: 'rush', name: 'ดันเจี้ยนรัช', icon: '⚡', desc: 'ลุยห้องต่อห้อง เลือกพรสุ่ม 1 ใน 3 ทุกครั้งที่เคลียร์ห้อง (5–15 นาที)' },
    { id: 'boss', name: 'ล่าบอส', icon: '👹', desc: 'เลือกบอสโดยตรง เข้าสนามทันที ฟาร์มของประจำบอส บันทึกเวลาที่ดีที่สุด' },
  ],
};

export const ROOM_NAMES = ['ห้องโถงทางเข้า', 'โถงเสาหินร้าว', 'ห้องอัศวินโบราณ', 'ห้องแม่ทัพเงา', 'รังอสูรใต้วิหาร', 'ค่ายพักนักล่า', 'สนามพิพากษาห้วงลึก'];

export const APPEARANCE = {
  hair: [
    { name: 'เงินเงา', color: '#dfe7f2' }, { name: 'ดำสนิท', color: '#1b1c24' }, { name: 'ทองอร่าม', color: '#f1cf72' },
    { name: 'แดงเพลิง', color: '#c9363f' }, { name: 'ฟ้าน้ำแข็ง', color: '#7cc4ff' }, { name: 'ม่วงเวท', color: '#a97cff' },
  ],
  cape: [
    { name: 'แดงราชัน', color: '#a6192b' }, { name: 'น้ำเงินราตรี', color: '#1c3d9c' }, { name: 'เขียวป่าลึก', color: '#1f6b46' },
    { name: 'ม่วงจักรพรรดิ', color: '#5a2a8f' }, { name: 'ดำขลับ', color: '#1c1a22' },
  ],
};

export const POTION_PRICE = 40;
export const SAVE_KEY = 'abyss_hunter_save_v1';
