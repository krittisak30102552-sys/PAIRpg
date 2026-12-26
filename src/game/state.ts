import { CFG, RARITIES, NAMES, SUFFIX, AFFIXES, PASSIVE_KEYS, SAVE_KEY, SLOTS, SKILL_UP_PER_LV, TYPE_ICON } from './data';
import { WEAPON_KEYS, WeaponType, weaponDef, weaponType } from './weapons';
export const weaponTypeOf = weaponType;
export const itemIcon = (it: Item) => (it.type === 'weapon' ? weaponDef(weaponType(it)).icon : TYPE_ICON[it.type]);

export interface Item {
  id: string; name: string; type: string; rarity: number; lvl: number;
  atk: number; def: number; hp: number; mods: Record<string, number>;
  passive?: string; wtype?: string /* ประเภทอุปกรณ์; ไม่มี = ดาบ */; enh: number; price: number; locked?: boolean; fav?: boolean;
  qty?: number; sid?: string; boss?: string; desc?: string;
}
export interface Settings { model?: 'classic' | 'robe' | 'robe_anime'; quality: number; sens: number; shake: boolean; volume: number; fov: number; fps: boolean; music: boolean }
export interface Save {
  v: number; lvl: number; exp: number; gold: number;
  stats: Record<string, number>; statPts: number; skillPts: number; skillLv: Record<string, number>;
  inv: Item[]; storage: Item[]; eq: Record<string, Item | null>;
  hair: number; cape: number; best: Record<string, number>; trophies: string[];
  kills: number; clears: number; settings: Settings; hpFrac: number; playTime: number;
  power?: 'none' | 'sentry'; powers?: { sentry?: boolean }; pending?: { gold: number; items: Item[] };
}

export const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
export const rint = (a: number, b: number) => Math.floor(rnd(a, b + 1));
export const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
let uid = Date.now() % 1e7;
export const newId = () => 'i' + (uid++).toString(36) + Math.floor(Math.random() * 1e4).toString(36);

export function defaultSave(): Save {
  const s: Save = {
    v: 1, lvl: 1, exp: 0, gold: 0,
    stats: { str: 0, dex: 0, int: 0, vit: 0, end: 0, luk: 0 }, statPts: 0, skillPts: 0,
    skillLv: { crescent: 1, rush: 1, tempest: 1, counter: 1, eclipse: 1 },
    inv: [], storage: [], eq: {}, hair: 0, cape: 0, best: {}, trophies: [], kills: 0, clears: 0, hpFrac: 1, playTime: 0,
    settings: { quality: 1, sens: 1, shake: true, volume: 0.7, fov: 68, fps: false, music: true },
  };
  for (const sl of SLOTS) s.eq[sl.key] = null;
  s.eq.weapon = makeItem({ type: 'weapon', lvl: 1, rarity: 0, name: 'ดาบยาวเหล็กกล้าของนักล่า', fixed: true });
  s.eq.chest = makeItem({ type: 'chest', lvl: 1, rarity: 0, name: 'เกราะนักล่ามือใหม่', fixed: true });
  s.eq.boots = makeItem({ type: 'boots', lvl: 1, rarity: 0, name: 'บูตหนังนักล่า', fixed: true });
  for (let i = 0; i < 3; i++) addToInv(s, potionItem());
  addToInv(s, matItem('ore', 5));
  return s;
}

export function potionItem(qty = 1): Item {
  return { id: newId(), sid: 'potion', name: 'ยาฟื้นฟูเลือด', type: 'potion', rarity: 0, lvl: 1, atk: 0, def: 0, hp: 0, mods: {}, enh: 0, price: 20, qty, desc: 'ฟื้นฟู HP 45% (กดปุ่ม 3)' };
}
const MATS: Record<string, { name: string; price: number; desc: string; rarity: number }> = {
  ore: { name: 'หินตีบวก', price: 15, desc: 'ใช้ตีบวกอุปกรณ์และเกราะ', rarity: 1 },
  herb: { name: 'สมุนไพรเรืองแสง', price: 8, desc: 'วัตถุดิบคราฟต์ยา', rarity: 1 },
  core: { name: 'แก่นบอส', price: 120, desc: 'ใช้วิวัฒนาการอุปกรณ์', rarity: 5 },
  dust: { name: 'ผงเวทห้วงลึก', price: 12, desc: 'ได้จากการย่อยอุปกรณ์ ใช้สุ่มออปชั่นใหม่', rarity: 2 },
};
export function matItem(sid: string, qty = 1): Item {
  const m = MATS[sid];
  return { id: newId(), sid, name: m.name, type: 'material', rarity: m.rarity, lvl: 1, atk: 0, def: 0, hp: 0, mods: {}, enh: 0, price: m.price, qty, desc: m.desc };
}

export function rollRarity(boost = 0, minR = 0): number {
  let tot = 0; const ws: number[] = [];
  RARITIES.forEach((r, i) => { const w = r.w * (1 + boost * i * 0.45); ws.push(w); tot += w; });
  let x = Math.random() * tot;
  for (let i = 0; i < ws.length; i++) { x -= ws[i]; if (x <= 0) return Math.max(i, minR); }
  return minR;
}

export function makeItem(o: { type: string; lvl: number; rarity?: number; boost?: number; name?: string; fixed?: boolean; boss?: string; minR?: number; wtype?: WeaponType }): Item {
  const rarity = o.rarity ?? rollRarity(o.boost || 0, o.minR || 0);
  const R = RARITIES[rarity];
  const lvl = Math.max(1, o.lvl);
  let name = o.name;
  // อุปกรณ์ดรอปใหม่สุ่มประเภท; อุปกรณ์ตั้งชื่อ (เริ่มต้น/บอส) เป็นดาบเหมือนเดิม
  const wtype = o.type === 'weapon' ? o.wtype ?? (name ? 'sword' : pick(WEAPON_KEYS)) : undefined;
  if (!name) {
    name = pick(wtype ? weaponDef(wtype).names : NAMES[o.type]);
    if (rarity >= 2) name += ' ' + pick(SUFFIX);
  }
  const it: Item = { id: newId(), name, type: o.type, rarity, lvl, atk: 0, def: 0, hp: 0, mods: {}, enh: 0, price: 0, boss: o.boss };
  if (wtype && wtype !== 'sword') it.wtype = wtype;
  const base = 1 + lvl * 0.9;
  if (o.type === 'weapon') it.atk = Math.round((6 + lvl * 3.2) * R.mult * rnd(0.92, 1.08));
  else if (['helm', 'chest', 'gloves', 'pants', 'boots', 'cape'].includes(o.type)) {
    const w = { helm: 0.8, chest: 1.3, gloves: 0.6, pants: 1.0, boots: 0.7, cape: 0.6 }[o.type] as number;
    it.def = Math.round((1 + base * 0.9) * R.mult * w * rnd(0.9, 1.1));
    it.hp = Math.round((4 + base * 3) * R.mult * w * rnd(0.9, 1.1));
  } else if (o.type === 'essence') { it.mods.atk = Math.round(base * 1.2 * R.mult); it.hp = Math.round(base * 5 * R.mult); }
  else { it.atk = Math.round(base * 0.5 * R.mult); it.hp = Math.round(base * 2.4 * R.mult); }
  if (!o.fixed) {
    const n = R.affixes;
    const pool = AFFIXES.slice();
    for (let i = 0; i < n; i++) {
      const a = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      const sc = 1 + lvl * 0.04 + rarity * 0.12;
      const v = rnd(a.min, a.max) * sc;
      it.mods[a.key] = a.pct ? Math.round(v * 10) / 10 : Math.round(v);
    }
    if (o.type === 'weapon' && rarity >= 3) it.passive = pick(PASSIVE_KEYS);
    if (o.type === 'weapon' && rarity >= 6) it.passive = it.passive || pick(PASSIVE_KEYS);
  }
  it.price = Math.max(3, Math.round((8 + lvl * 4) * R.price * (o.type === 'weapon' ? 1.4 : 1)));
  return it;
}

export function rerollAffixes(it: Item) {
  const n = RARITIES[it.rarity].affixes; it.mods = {};
  const pool = AFFIXES.slice();
  for (let i = 0; i < n; i++) {
    const a = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    const sc = 1 + it.lvl * 0.04 + it.rarity * 0.12;
    const v = rnd(a.min, a.max) * sc;
    it.mods[a.key] = a.pct ? Math.round(v * 10) / 10 : Math.round(v);
  }
  if (it.type === 'weapon' && it.rarity >= 3) it.passive = pick(PASSIVE_KEYS);
}

export function enhMult(it: Item) { return 1 + it.enh * CFG.enhAtkPerLv; }
export function itemAtk(it: Item) { return Math.round(it.atk * enhMult(it)); }
export function itemDef(it: Item) { return Math.round(it.def * enhMult(it)); }
export function itemHp(it: Item) { return Math.round(it.hp * enhMult(it)); }
export function sellPrice(it: Item) { return Math.max(1, Math.floor(it.price * 0.4 * (1 + it.enh * 0.35)) * (it.qty || 1)); }
export function enhCost(it: Item) { return { gold: Math.round((40 + it.lvl * 12) * (1 + it.enh * 0.7)), ore: 1 + Math.floor(it.enh / 2) }; }
export function enhChance(it: Item) { return Math.max(0.25, 1 - it.enh * 0.04); }
export function slotFor(it: Item, s: Save): string | null {
  const types: Record<string, string[]> = { weapon: ['weapon', 'weapon2'], ring: ['ring1', 'ring2'], essence: ['ess1', 'ess2', 'ess3'] };
  const cands = types[it.type] || (SLOTS.some((x) => x.key === it.type) ? [it.type] : []);
  if (!cands.length) return null;
  const empty = cands.find((c) => !s.eq[c]);
  return empty || cands[0];
}

// ---- กระเป๋า ----
export function addToInv(s: Save, it: Item): boolean {
  if (it.sid) {
    const ex = s.inv.find((x) => x.sid === it.sid);
    if (ex) { ex.qty = (ex.qty || 1) + (it.qty || 1); return true; }
  }
  if (s.inv.length >= CFG.invSize) return false;
  s.inv.push(it); return true;
}
export function countOf(s: Save, sid: string) { return s.inv.find((x) => x.sid === sid)?.qty || 0; }
export function consume(s: Save, sid: string, n: number) {
  const ex = s.inv.find((x) => x.sid === sid); if (!ex || (ex.qty || 0) < n) return false;
  ex.qty = (ex.qty || 0) - n; if (ex.qty <= 0) s.inv.splice(s.inv.indexOf(ex), 1); return true;
}

// ---- สเตตัสที่คำนวณได้ ----
export interface Derived {
  maxHp: number; maxMp: number; maxSt: number; atk: number; def: number; crit: number; critDmg: number;
  aspd: number; move: number; cdr: number; skillMul: number; life: number; luk: number; drop: number; stRegen: number;
  passives: Record<string, number>; dodgeBonus: number; ultGain: number; goldMul: number; thunder: number; explode: boolean;
}
export function weaponOf(s: Save): Item | null { return s.eq.weapon; }
export function derive(s: Save, boons: Record<string, number> = {}): Derived {
  const c = CFG.startStats, st = s.stats, L = s.lvl - 1;
  const sum: Record<string, number> = {};
  let eqAtk = 0, eqDef = 0, eqHp = 0;
  const passives: Record<string, number> = {};
  for (const k in s.eq) {
    const it = s.eq[k]; if (!it) continue;
    const f = k === 'weapon2' ? 0.35 : 1;
    eqAtk += itemAtk(it) * f; eqDef += itemDef(it); eqHp += itemHp(it);
    for (const m in it.mods) sum[m] = (sum[m] || 0) + it.mods[m] * (k === 'weapon2' ? 0.5 : 1);
    if (it.passive) passives[it.passive] = (passives[it.passive] || 0) + 1;
  }
  const g = (k: string) => sum[k] || 0;
  const S = (k: string) => st[k] + g(k);
  const b = (k: string) => boons[k] || 0;
  const per = CFG.perStat;
  let atk = (c.atk + L * CFG.perLevel.atk + eqAtk + S('str') * per.str.atk + g('atk'));
  atk *= 1 + 0.12 * b('atk');
  let def = (c.def + L * CFG.perLevel.def + eqDef + S('vit') * per.vit.def + g('def'));
  def *= 1 + 0.25 * b('def');
  let maxHp = c.hp + L * CFG.perLevel.hp + eqHp + S('vit') * per.vit.hp + g('hp');
  maxHp *= 1 + 0.2 * b('hp');
  return {
    maxHp: Math.round(maxHp), maxMp: Math.round(c.mp + L * CFG.perLevel.mp + S('int') * per.int.mp),
    maxSt: Math.round(c.st + L * CFG.perLevel.st + S('end') * per.end.st),
    atk: Math.round(atk), def: Math.round(def),
    crit: c.crit + S('luk') * per.luk.crit + S('dex') * per.dex.crit + g('crit') + 8 * b('crit'),
    critDmg: c.critDmg + g('critDmg') + 25 * b('critdmg'),
    aspd: 1 + S('dex') * per.dex.aspd + g('aspd') / 100 + (passives.haste ? 0.12 : 0) + 0.15 * b('aspd'),
    move: 1 + S('dex') * per.dex.move + g('move') / 100 + 0.12 * b('move'),
    cdr: Math.min(0.6, g('cdr') / 100 + 0.15 * b('cdr')),
    skillMul: 1 + S('int') * per.int.skill + 0.25 * b('skill'),
    life: (passives.lifesteal ? 0.04 : 0) + 0.05 * b('life'),
    luk: S('luk'), drop: 1 + S('luk') * per.luk.drop + (b('gold') ? 0.3 : 0), stRegen: 1 + 0.35 * b('stam'),
    passives, dodgeBonus: 1 + 0.5 * b('dodge'), ultGain: 1 + 0.5 * b('ult'), goldMul: 1 + 0.5 * b('gold'),
    thunder: Math.max(passives.thunder ? 0.18 : 0, 0.15 * b('thunder')), explode: !!passives.explode || !!b('explode'),
  };
}

export function skillMul(s: Save, id: string) { return 1 + ((s.skillLv[id] || 1) - 1) * SKILL_UP_PER_LV; }

// ---- เลเวล ----
export function addExp(s: Save, n: number): number {
  let ups = 0; s.exp += n;
  while (s.lvl < CFG.maxLevel && s.exp >= CFG.expReq(s.lvl)) {
    s.exp -= CFG.expReq(s.lvl); s.lvl++; s.statPts += CFG.perLevel.statPts; s.skillPts += CFG.perLevel.skillPts; ups++;
  }
  if (s.lvl >= CFG.maxLevel) s.exp = 0;
  return ups;
}

// ---- เซฟ ----
export const BACKUP_KEY = SAVE_KEY + '_backup_pre_weapons';
/** สำรองเซฟเดิมครั้งเดียว ก่อนที่เวอร์ชันใหม่จะเขียนทับ */
export function backupLegacySave() { try { const raw = localStorage.getItem(SAVE_KEY); if (raw && !localStorage.getItem(BACKUP_KEY)) localStorage.setItem(BACKUP_KEY, raw); } catch { /* ignore */ } }
export const BACKUP_V5_KEY = SAVE_KEY + '_backup_pre_v5';
export function backupV5Save() { try { const raw = localStorage.getItem(SAVE_KEY); if (raw && !localStorage.getItem(BACKUP_V5_KEY)) localStorage.setItem(BACKUP_V5_KEY, raw); } catch { /* ignore */ } }
export function hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; } }
export function loadSave(): Save | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY); if (!raw) return null;
    const o = JSON.parse(raw); const d = defaultSave();
    const s = { ...d, ...o, settings: { ...d.settings, ...(o.settings || {}) }, stats: { ...d.stats, ...o.stats }, skillLv: { ...d.skillLv, ...o.skillLv }, eq: { ...d.eq, ...o.eq } };
    return s;
  } catch { return null; }
}
export function writeSave(s: Save) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* ignore */ } }
export function deleteSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ } }
