// ============ เครื่องมือจัดการคลังไอเทม (PAI B — Inventory & Equipment Management) ============
// โมดูลนี้เป็น logic ล้วน (ไม่แตะ DOM) ใช้ซ้ำกับระบบเดิม: derive() / itemAtk() / enhCost() / enhChance() / Save เดิม
// ปรับสมดุลได้ที่ INV_CFG จุดเดียว — ค่าตีบวกหลักยังอยู่ที่ CFG ใน data.ts (enhMax, enhAtkPerLv) ตามเดิม
import { CFG, RARITIES, SLOTS } from './data';
import * as S from './state';
import type { Item, Save, Derived } from './state';

export const INV_CFG = {
  // น้ำหนักของ "คะแนนพลังรวม" ที่ใช้เทียบอุปกรณ์ (ใช้เฉพาะการเลือก/เรียง ไม่กระทบสูตรดาเมจ)
  score: { offense: 3, def: 2.5, hp: 0.25, mp: 0.05, st: 0.1, move: 40, cdr: 150, life: 600, thunder: 300, explode: 60, drop: 40 },
  previewCount: 8, // จำนวนรายการตัวอย่างในหน้าต่างยืนยันการลบ
  enhBusyMs: 650, // เวลาแสดงสถานะ "กำลังตีบวก" ก่อนสุ่มผลจริง
};

export type EquipMode = 'all' | 'armor' | 'weapon';
export type SortKey = 'none' | 'quality' | 'rarity' | 'lvl' | 'power' | 'type';
export type SortDir = 'asc' | 'desc';

export const isEquipment = (it: Item) => !['potion', 'material'].includes(it.type);
export const reqLevel = (it: Item) => Math.max(1, it.lvl - 2);

// ---------- คะแนนพลัง ----------
export function buildScore(D: Derived): number {
  const w = INV_CFG.score;
  const critRate = Math.min(100, Math.max(0, D.crit)) / 100;
  const offense = D.atk * (1 + critRate * (D.critDmg / 100 - 1)) * D.aspd * (1 + (D.skillMul - 1) * 0.5);
  return offense * w.offense + D.def * w.def + D.maxHp * w.hp + D.maxMp * w.mp + D.maxSt * w.st
    + (D.move - 1) * w.move + D.cdr * w.cdr + D.life * w.life + D.thunder * w.thunder + (D.explode ? w.explode : 0) + (D.drop - 1) * w.drop;
}
const blankSave = (): Save => ({ lvl: 1, stats: { str: 0, dex: 0, int: 0, vit: 0, end: 0, luk: 0 }, eq: {} } as unknown as Save);
const mainSlotOf = (it: Item) => SLOTS.find((x) => x.type === it.type)?.key;
let blankScoreCache = NaN;
/** พลังของไอเทมชิ้นเดียว = คะแนนที่เพิ่มจากตัวละครเปล่า เมื่อสวมไอเทมนี้ (ผ่าน derive() ของเกมจริง) */
export function itemPower(it: Item): number {
  if (!isEquipment(it)) return 0;
  const k = mainSlotOf(it); if (!k) return 0;
  if (Number.isNaN(blankScoreCache)) blankScoreCache = buildScore(S.derive(blankSave()));
  const sv = blankSave(); sv.eq[k] = it;
  return Math.max(0, Math.round((buildScore(S.derive(sv)) - blankScoreCache) * 10) / 10);
}

// ---------- สถานะ / ป้องกัน ----------
export function isEquipped(s: Save, it: Item) { for (const k in s.eq) if (s.eq[k] && s.eq[k]!.id === it.id) return true; return false; }
export type ProtectReason = 'equipped' | 'locked' | 'fav' | 'important';
export const PROTECT_LABEL: Record<ProtectReason, string> = { equipped: 'กำลังสวมใส่', locked: 'ล็อกไว้', fav: 'ไอเทมโปรด', important: 'ไอเทมสำคัญ/วัตถุดิบ/ยา' };
/** เหตุผลที่ไอเทมห้ามถูกลบอัตโนมัติ (null = ลบได้) */
export function protectReason(s: Save, it: Item): ProtectReason | null {
  if (isEquipped(s, it)) return 'equipped';
  if (it.locked) return 'locked';
  if (it.fav) return 'fav';
  const x = it as Item & { noDelete?: boolean; quest?: boolean };
  if (x.noDelete || x.quest || !isEquipment(it) || it.boss) return 'important';
  return null;
}

// ---------- 1) สวมใส่อุปกรณ์ที่ดีที่สุด ----------
export interface EquipChange { slot: string; from: Item | null; to: Item }
export interface EquipResult {
  mode: EquipMode; changes: EquipChange[]; before: Derived; after: Derived;
  delta: { atk: number; def: number; maxHp: number; score: number };
}
const modeSlots = (mode: EquipMode) => SLOTS.filter((sl) => (mode === 'all' ? true : mode === 'weapon' ? sl.type === 'weapon' : sl.type !== 'weapon'));
// ไม่ยอมให้ค่าสำคัญ (ATK / DEF / HP) ลดลงจากการสลับชิ้น
const notWorse = (a: Derived, ref: Derived) => a.atk >= ref.atk && a.def >= ref.def && a.maxHp >= ref.maxHp;

export function autoEquipBest(s: Save, mode: EquipMode, boons: Record<string, number> = {}): EquipResult {
  const before = S.derive(s, boons);
  const eq: Record<string, Item | null> = { ...s.eq };
  const inv = s.inv.slice();
  const slots = modeSlots(mode);
  const evalEq = (e: Record<string, Item | null>) => S.derive({ ...s, eq: e } as Save, boons);
  let cur = evalEq(eq), curScore = buildScore(cur);
  for (let pass = 0; pass < 12; pass++) {
    let changed = false;
    for (const sl of slots) {
      let best: { it: Item; from: string | null } | null = null; let bestScore = curScore + 1e-6; let bestD = cur;
      const cands: { it: Item; from: string | null }[] = [];
      for (const it of inv) if (it.type === sl.type && s.lvl >= reqLevel(it)) cands.push({ it, from: null });
      for (const o of slots) if (o.key !== sl.key && o.type === sl.type && eq[o.key]) cands.push({ it: eq[o.key]!, from: o.key });
      for (const c of cands) {
        if (eq[sl.key] && eq[sl.key]!.id === c.it.id) continue;
        const trial = { ...eq, [sl.key]: c.it }; if (c.from) trial[c.from] = eq[sl.key] || null;
        const D = evalEq(trial); const sc = buildScore(D);
        if (notWorse(D, cur) && sc > bestScore) { best = c; bestScore = sc; bestD = D; }
      }
      if (best) {
        const old = eq[sl.key] || null; eq[sl.key] = best.it;
        if (best.from) eq[best.from] = old; else { inv.splice(inv.indexOf(best.it), 1); if (old) inv.push(old); }
        cur = bestD; curScore = bestScore; changed = true;
      }
    }
    if (!changed) break;
  }
  const changes: EquipChange[] = [];
  for (const sl of slots) { const a = s.eq[sl.key] || null, b = eq[sl.key] || null; if (b && (!a || a.id !== b.id)) changes.push({ slot: sl.key, from: a, to: b }); }
  if (changes.length) {
    // คำนวณรายการกระเป๋าใหม่จากผลสุดท้าย: ถอดของเก่าที่ไม่ได้ใส่แล้วกลับกระเป๋า / เอาของที่สวมแล้วออก
    const newIds = new Set<string>(); for (const k in eq) if (eq[k]) newIds.add(eq[k]!.id);
    const oldItems: Item[] = []; for (const k in s.eq) if (s.eq[k] && !newIds.has(s.eq[k]!.id)) oldItems.push(s.eq[k]!);
    const nextInv = s.inv.filter((x) => !newIds.has(x.id)).concat(oldItems);
    s.inv.splice(0, s.inv.length, ...nextInv);
    for (const k in eq) s.eq[k] = eq[k];
  }
  const after = S.derive(s, boons);
  return { mode, changes, before, after, delta: { atk: after.atk - before.atk, def: after.def - before.def, maxHp: after.maxHp - before.maxHp, score: buildScore(after) - buildScore(before) } };
}

export function equipSummaryLines(r: EquipResult): string[] {
  if (!r.changes.length) return [r.mode === 'weapon' ? 'อุปกรณ์ที่สวมอยู่ดีที่สุดแล้ว ไม่มีการเปลี่ยนแปลง' : 'อุปกรณ์ที่สวมอยู่ดีที่สุดแล้ว ไม่มีการเปลี่ยนแปลง'];
  const L = ['สวมใส่สำเร็จ', `เปลี่ยนอุปกรณ์ทั้งหมด ${r.changes.length} ชิ้น`];
  const f = (label: string, v: number) => { if (v > 0) L.push(`${label}เพิ่มขึ้น ${v}`); else if (v < 0) L.push(`${label}ลดลง ${-v}`); };
  f('พลังโจมตี', r.delta.atk); f('พลังป้องกัน', r.delta.def); f('HP สูงสุด', r.delta.maxHp);
  return L;
}

// ---------- 2) เรียงไอเทม ----------
export const SORT_LABEL: Record<SortKey, string> = { none: 'ตามลำดับเดิมในกระเป๋า', quality: 'คุณภาพรวม', rarity: 'ความหายาก', lvl: 'เลเวล', power: 'ค่าพลัง', type: 'ประเภท' };
export function sortStatus(key: SortKey, dir: SortDir): string {
  if (key === 'none') return SORT_LABEL.none;
  if (key === 'quality') return dir === 'asc' ? 'กากไปดีที่สุด (ล่างสุดคือของดีที่สุด)' : 'ดีที่สุดไปกาก (บนสุดคือของดีที่สุด)';
  if (key === 'type') return `ประเภท ${dir === 'asc' ? 'ก→ฮ' : 'ฮ→ก'}`;
  return `${SORT_LABEL[key]} ${dir === 'asc' ? 'น้อย→มาก' : 'มาก→น้อย'}`;
}
/** คืนอาร์เรย์ใหม่ (ไม่แก้ไอเทม/ลำดับเดิม) — เสถียร: ค่าเท่ากันคงลำดับเดิม */
export function sortItems(list: Item[], key: SortKey, dir: SortDir): Item[] {
  if (key === 'none') return list.slice();
  const rows = list.map((it, idx) => ({ it, idx, p: itemPower(it) }));
  const n = (a: number, b: number) => a - b;
  type R = typeof rows[0];
  const cmp: Record<Exclude<SortKey, 'none'>, (a: R, b: R) => number> = {
    quality: (a, b) => n(a.it.rarity, b.it.rarity) || n(a.p, b.p) || n(a.it.lvl, b.it.lvl),
    rarity: (a, b) => n(a.it.rarity, b.it.rarity) || n(a.p, b.p) || n(a.it.lvl, b.it.lvl),
    lvl: (a, b) => n(a.it.lvl, b.it.lvl) || n(a.it.rarity, b.it.rarity) || n(a.p, b.p),
    power: (a, b) => n(a.p, b.p) || n(a.it.rarity, b.it.rarity) || n(a.it.lvl, b.it.lvl),
    type: (a, b) => a.it.type.localeCompare(b.it.type) || n(a.it.rarity, b.it.rarity) || n(a.p, b.p),
  };
  const f = cmp[key]; const m = dir === 'asc' ? 1 : -1;
  rows.sort((a, b) => (f(a, b) * m) || (a.idx - b.idx));
  return rows.map((r) => r.it);
}
/** จัดเรียงลำดับในกระเป๋าจริง (ถาวร) — ย้ายตำแหน่งเท่านั้น ไม่เพิ่ม/ลบ/แก้ไอเทม */
export function applySortPermanent(s: Save, key: SortKey, dir: SortDir): number {
  const k: SortKey = key === 'none' ? 'quality' : key; const d: SortDir = key === 'none' ? 'desc' : dir;
  const sorted = sortItems(s.inv, k, d); s.inv.splice(0, s.inv.length, ...sorted); return sorted.length;
}

// ---------- 3) ลบไอเทมตามระดับความหายาก ----------
export interface RarityCount { rarity: number; total: number; deletable: number; skipped: number }
export function rarityCounts(s: Save): RarityCount[] {
  return RARITIES.map((_, r) => {
    let total = 0, deletable = 0;
    for (const it of s.inv) if (it.rarity === r) { total++; if (!protectReason(s, it)) deletable++; }
    return { rarity: r, total, deletable, skipped: total - deletable };
  });
}
export interface DeletePlan { rarity: number; items: Item[]; skipped: Item[]; reasons: Record<ProtectReason, number> }
export function planBulkDelete(s: Save, rarity: number): DeletePlan {
  const items: Item[] = [], skipped: Item[] = []; const reasons: Record<ProtectReason, number> = { equipped: 0, locked: 0, fav: 0, important: 0 };
  for (const it of s.inv) {
    if (it.rarity !== rarity) continue; // ลบเฉพาะระดับที่เลือกเท่านั้น
    const why = protectReason(s, it); if (why) { skipped.push(it); reasons[why]++; } else items.push(it);
  }
  return { rarity, items, skipped, reasons };
}
/** ลบจริง — คำนวณแผนใหม่ ณ ตอนยืนยันเสมอ (ไม่เชื่อรายการเก่า) */
export function executeBulkDelete(s: Save, rarity: number): { deleted: number; skipped: number; names: string[] } {
  const plan = planBulkDelete(s, rarity); const ids = new Set(plan.items.map((x) => x.id));
  if (ids.size) { const keep = s.inv.filter((x) => !(ids.has(x.id) && x.rarity === rarity)); s.inv.splice(0, s.inv.length, ...keep); }
  return { deleted: ids.size, skipped: plan.skipped.length, names: plan.items.map((x) => x.name) };
}

// ---------- 4) ตีบวก ----------
export interface EnhPreview {
  maxed: boolean; enh: number; next: number; chance: number; cost: { gold: number; ore: number };
  gold: number; ore: number; missGold: number; missOre: number; can: boolean;
  atk: [number, number]; def: [number, number]; hp: [number, number];
}
export function enhancePreview(s: Save, it: Item): EnhPreview {
  const cost = S.enhCost(it); const ore = S.countOf(s, 'ore'); const maxed = it.enh >= CFG.enhMax;
  const nx = { ...it, enh: Math.min(CFG.enhMax, it.enh + 1) };
  const missGold = Math.max(0, cost.gold - s.gold), missOre = Math.max(0, cost.ore - ore);
  return {
    maxed, enh: it.enh, next: nx.enh, chance: S.enhChance(it), cost, gold: s.gold, ore, missGold, missOre,
    can: isEquipment(it) && !maxed && !missGold && !missOre,
    atk: [S.itemAtk(it), S.itemAtk(nx)], def: [S.itemDef(it), S.itemDef(nx)], hp: [S.itemHp(it), S.itemHp(nx)],
  };
}
export type EnhStatus = 'success' | 'fail' | 'maxed' | 'nogold' | 'noore' | 'invalid';
/** ตีบวกจริง: ตรวจ → หักค่าใช้จ่ายครั้งเดียว → สุ่ม → เพิ่มระดับ (ล้มเหลว: เสียค่าใช้จ่ายแต่ไอเทม/ระดับไม่เสียหาย) */
export function performEnhance(s: Save, it: Item, rng: () => number = Math.random): { status: EnhStatus; cost: { gold: number; ore: number }; enh: number } {
  const cost = S.enhCost(it);
  if (!isEquipment(it)) return { status: 'invalid', cost, enh: it.enh };
  if (it.enh >= CFG.enhMax) return { status: 'maxed', cost, enh: it.enh };
  if (s.gold < cost.gold) return { status: 'nogold', cost, enh: it.enh };
  if (S.countOf(s, 'ore') < cost.ore) return { status: 'noore', cost, enh: it.enh };
  s.gold -= cost.gold; S.consume(s, 'ore', cost.ore);
  if (rng() < S.enhChance(it)) { it.enh++; return { status: 'success', cost, enh: it.enh }; }
  return { status: 'fail', cost, enh: it.enh };
}
