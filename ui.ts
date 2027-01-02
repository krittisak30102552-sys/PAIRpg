
import { sentryOn, sentryHud, sentrySkillList } from './pai/playerPower';
import { bossIsInvulnerable, bossExposed } from './pai/boss';
import { SN_LV_IDS, SN_MAX_LV } from './pai/powerSkills';
import JSZip from 'jszip';
import { downloadPatch, shareGame } from './pai/solar/share';
import { adminAction, adminHtml, isAdminCode } from './pai/admin';
import { collectSources, SINGLE_FILE } from './platform';
import { G, fmtNum, fmtTime, clamp } from './core';
import { CFG, RARITIES, SLOTS, AFFIX_MAP, PASSIVES, STAT_INFO, DIFFS, BOSSES, DUNGEON, BOONS, APPEARANCE, ROOM_NAMES, POTION_PRICE } from './data';
import * as S from './state';
import { weaponDef, weaponPrice, WEAPON_KEYS, WeaponType } from './weapons';
import { parseAmount, previewStat, applyStat, POINT_COST } from './statUpgrade';
import { KITS, SKILL_KEYS, SKILL_MP, SKILL_LV_IDS } from './kits';
import { sfx, initAudio, setVolume, setMusic } from './audio';
import { useSkill, skillCooldown, toggleWeapon, toggleLock, attackPressed } from './player';
import { autoEquipBest, equipSummaryLines, sortItems, applySortPermanent, rarityCounts, planBulkDelete, executeBulkDelete, enhancePreview, performEnhance, sortStatus, INV_CFG } from './invtools';
import type { EquipMode, SortKey, SortDir } from './invtools';

const esc = (s: string) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));
const $ = (s: string, r: ParentNode = document) => r.querySelector(s) as HTMLElement | null;
const rc = (r: number) => (RARITIES[r].color === 'rainbow' ? '#ff9ad8' : RARITIES[r].color);
const slotKeys = SLOTS.map((s) => s.key);

export function createUI(root: HTMLElement) {
  const ui: any = {}; ui.dimWorld = true; ui.hurtAmt = 0; ui.previewArmed = false;
  const el = document.createElement('div'); el.id = 'ui'; root.appendChild(el);
  el.innerHTML = `
  <div id="vig"></div>
  <div id="hpLayer"></div><div id="floatLayer"></div>
  <div id="hud" class="hidden">
    <div id="pcard"><div class="lv"><small>LV</small><b id="lvN">1</b></div>
      <div class="bars"><div class="bar hp"><i id="bHp"></i><span id="tHp"></span></div><div class="bar mp"><i id="bMp"></i><span id="tMp"></span></div><div class="bar st"><i id="bSt"></i><span id="tSt"></span></div></div></div>
    <div id="topR"><div id="gold">🪙 <b id="goldN">0</b></div><div id="keyI" class="hidden">🗝️ <b>1</b></div><div class="tb">${document.fullscreenEnabled ? '<button data-a="fullscreen" title="เต็มจอ">⛶</button>' : ''}<button data-a="open-inv" title="กระเป๋า (I)">🎒</button><button data-a="open-skills" title="สกิล (K)">✨</button><button data-a="open-stats" title="สเตตัส (P)">📊</button><button data-a="pause" title="เมนู (ESC)">☰</button></div></div>
    <div id="roomI" class="hidden"><div id="roomName"></div><div id="roomEn"></div></div>
    <div id="boons"></div>
    <div id="bossBar" class="hidden"><div class="bn" id="bossName"></div><div class="bb"><i id="bossHp"></i><u id="bossHp2"></u></div></div>
    <div id="skills"></div>
    <div id="expbar"><i id="expI"></i></div>
    <div id="cross" class="hidden"></div><div id="lockM" class="hidden"></div>
    <div id="prompt" class="hidden"></div>
    <div id="dps" class="hidden"></div>
  </div>
  <div id="toasts"></div>
  <div id="banner" class="hidden"></div><div id="clearB" class="hidden"></div><div id="lvB" class="hidden"></div>
  <div id="perf" class="hidden"></div>
  <div id="touch" class="touch hidden"></div>
  <div id="modal" class="hidden"></div>
  <div id="menu" class="hidden"></div>
  <div id="fade"></div>`;
  // เต็มจอ (เมื่อเบราว์เซอร์อนุญาต) + ล็อกแนวนอนบนมือถือ
  el.addEventListener('click', (ev) => {
    if (!(ev.target as HTMLElement).closest('[data-a="fullscreen"]')) return;
    if (document.fullscreenElement) { void document.exitFullscreen(); return; }
    document.documentElement.requestFullscreen().then(() => (screen.orientation as any)?.lock?.('landscape')).catch(() => { /* อุปกรณ์ไม่รองรับ */ });
  });
  ui.hpLayer = $('#hpLayer', el); ui.floatLayer = $('#floatLayer', el);
  const modal = $('#modal', el)!; const menu = $('#menu', el)!; const fadeEl = $('#fade', el)!; const hud = $('#hud', el)!;
  const cache: Record<string, any> = {};
  const set = (id: string, prop: 'text' | 'w', v: any) => { const k = id + prop; if (cache[k] === v) return; cache[k] = v; const n = $('#' + id, el)!; if (prop === 'text') n.textContent = v; else n.style.width = v; };

  // ---------- HUD ----------
  const skillsEl = $('#skills', el)!;
  skillsEl.innerHTML = SKILL_KEYS.map((k, i) => `<div class="sk${i === 5 ? ' ulti' : ''}" data-i="${i}" data-a="skill"><div class="ic"></div><div class="cd"></div><kbd>${k}</kbd><span class="nm"></span><span class="ct"></span></div>`).join('') + `<div class="sk pot" data-a="potion"><div class="ic">🧪</div><kbd>3</kbd><span class="cnt" id="potN">0</span></div><div class="sk wp" data-a="swapw"><div class="ic">⚔️</div><kbd>1/2</kbd></div>`;
  const skEls = Array.from(skillsEl.querySelectorAll('.sk:not(.pot):not(.wp)')) as HTMLElement[];

  ui.update = (dt: number, inter: any) => {
    const pl = G.pl; const inGame = G.mode === 'lobby' || G.mode === 'dungeon';
    if (hud.classList.contains('hidden') === inGame && G.mode !== 'boot') { /* handled by showHUD */ }
    if (!inGame) return;
    set('lvN', 'text', G.save.lvl); set('goldN', 'text', fmtNum(G.save.gold));
    set('bHp', 'w', clamp(pl.hp / pl.maxHp, 0, 1) * 100 + '%'); set('tHp', 'text', `${Math.ceil(pl.hp)} / ${pl.maxHp}`);
    set('bMp', 'w', clamp(pl.mp / pl.maxMp, 0, 1) * 100 + '%'); set('tMp', 'text', `${Math.floor(pl.mp)} / ${pl.maxMp}`);
    set('bSt', 'w', clamp(pl.st / pl.maxSt, 0, 1) * 100 + '%'); set('tSt', 'text', `${Math.floor(pl.st)} / ${pl.maxSt}`);
    const need = CFG.expReq(G.save.lvl); set('expI', 'w', (G.save.lvl >= CFG.maxLevel ? 100 : (G.save.exp / need) * 100) + '%');
    set('potN', 'text', S.countOf(G.save, 'potion'));
    // สกิล 6 ช่องเปลี่ยนตามอุปกรณ์: ชื่อ ไอคอน สี คูลดาวน์
    { const w = G.save.eq.weapon; const t = S.weaponTypeOf(w) as WeaponType; const kit = KITS[t];
      const paint = (b: HTMLElement, i: number) => {
        const sn = sentryOn();
        const h = sn ? sentryHud(i) : null; const d = h || kit.skills[i]; const cd = h ? h.cd : (w && pl.cds[t + '_' + i]) || 0; const has = sn || !!w;
        const parts: Record<string, HTMLElement> = ((b as any)._parts ||= {});
        const q = (c: string) => (parts[c] ||= b.querySelector(c) as HTMLElement); const txt = (c: string, v: string) => { const n = q(c) as any; if (n && n._v !== v) { n._v = v; n.textContent = v; } };
        txt('.ic', has ? d.icon : '🚫'); txt('.nm', has ? d.name : '-'); const shown = h && h.left > 0 ? h.left : cd; txt('.ct', shown > 0 ? shown.toFixed(shown < 10 ? 1 : 0) : '');
        const hh = cd > 0 ? ((h ? h.frac : clamp(cd / skillCooldown(t, i), 0, 1)) * 100).toFixed(0) + '%' : '0%'; const cdEl = q('.cd') as any; if (cdEl._h !== hh) { cdEl._h = hh; cdEl.style.height = hh; }
        const title = has ? `[${SKILL_KEYS[i]}] ${d.name} — ${d.desc}` : 'ไม่ได้ใส่อุปกรณ์'; if (b.title !== title) { b.title = title; b.style.setProperty('--c', sn ? '#ffc83a' : w ? kit.color : '#666'); }
        b.classList.toggle('nomp', !sn && pl.mp < SKILL_MP[i]); b.classList.toggle('ready', i === 5 && has && cd <= 0);
      };
      skEls.forEach(paint);
      const tg = el.querySelector('[data-t="wskill"]') as HTMLElement | null; if (tg) paint(tg, 5);
    }
    const cr = $('#cross', el)!; cr.classList.toggle('hidden', !(pl.armed && !G.uiOpen && !pl.dead));
    $('#keyI', el)!.classList.toggle('hidden', !(G.run?.keys > 0)); 
    const pr = $('#prompt', el)!;
    if (inter && !G.uiOpen) { const t = `<kbd>F</kbd> ${esc(inter.label)}`; if (cache.pr !== t) { pr.innerHTML = t; cache.pr = t; } pr.classList.remove('hidden'); } else { pr.classList.add('hidden'); cache.pr = ''; }
    // ห้อง
    const ri = $('#roomI', el)!; if (G.mode === 'dungeon' && G.run) { ri.classList.remove('hidden'); const cur = G.curRoom; const left = (G.enemies as any[]).filter((e) => !e.dead && !e.dummy).length; $('#roomName', el)!.textContent = (G.run.mode === 'boss' ? 'ล่าบอส' : 'ห้อง ' + ((cur?.i ?? 0) + 1) + '/' + G.world.rooms.length) + ' — ' + (cur ? (G.run.mode === 'boss' ? 'สนามล่าบอส' : ROOM_NAMES[cur.i]) : ROOM_NAMES[0]); $('#roomEn', el)!.innerHTML = left > 0 ? `ศัตรูที่เหลือ: <b>${left}</b> · เวลา ${fmtTime(G.time - G.run.t0)}` : cur?.cleared ? '<span style="color:#7fe8ff">ห้องนี้เคลียร์แล้ว</span>' : 'ไม่มีศัตรู'; } else ri.classList.add('hidden');
    // บอส
    const boss = (G.enemies as any[]).find((e) => e.isBoss && !e.dead && e.alerted); const bb = $('#bossBar', el)!;
    if (boss) { bb.classList.remove('hidden'); const open = bossExposed(boss); const bn = boss.def.name + (boss.phase >= 2 ? '  ⚠ เฟส ' + boss.phase : '') + (bossIsInvulnerable(boss) ? '  🛡 อมตะ' : open > 0 ? '  ⚔ เปิดช่อง ' + open.toFixed(1) : ''); if (cache.bn !== bn) { cache.bn = bn; $('#bossName', el)!.textContent = bn; } const r = clamp(boss.hp / boss.maxHp, 0, 1) * 100; $('#bossHp', el)!.style.width = r + '%'; const b2 = $('#bossHp2', el)!; const cw = parseFloat(b2.style.width || '100'); b2.style.width = (cw + (r - cw) * Math.min(1, dt * 2)) + '%'; } else bb.classList.add('hidden');
    // lock marker
    const lm = $('#lockM', el)!; if (pl.lock && !pl.lock.dead) { const v = pl.lock.pos.clone(); v.y += pl.lock.height * 0.6; v.project(G.camera); if (v.z < 1) { lm.classList.remove('hidden'); lm.style.transform = `translate(-50%,-50%) translate(${((v.x + 1) / 2) * innerWidth}px,${((1 - v.y) / 2) * innerHeight}px)`; } else lm.classList.add('hidden'); } else lm.classList.add('hidden');
    ui.hurtAmt = Math.max(0, ui.hurtAmt - dt * 1.6);
    const bo = G.boons || {}; const bs = Object.keys(bo).map((k) => { const b = BOONS.find((x) => x.id === k)!; return `<span title="${esc(b.name)}: ${esc(b.desc)}">${b.icon}${bo[k] > 1 ? '<sup>' + bo[k] + '</sup>' : ''}</span>`; }).join(''); if (cache.bo !== bs) { cache.bo = bs; $('#boons', el)!.innerHTML = bs; }
  };
  ui.hurt = () => { ui.hurtAmt = 0.9; const v = $('#vig', el)!; v.classList.remove('on'); void (v as any).offsetWidth; v.classList.add('on'); };
  ui.flash = (c: string) => G.flashScreen?.(c);
  ui.setDps = (o: any) => { const d = $('#dps', el)!; if (!o) { d.classList.add('hidden'); return; } d.classList.remove('hidden'); d.innerHTML = `🎯 หุ่นฝึก<br><b>${fmtNum(o.dps)}</b> DPS <small>(ตีล่าสุด ${fmtNum(o.last)})</small>`; };
  ui.setBoss = () => { };
  let castT = 0;
  ui.bossCast = (name: string, mine = false) => {
    let n = $('#castName', el);
    if (!n) { n = document.createElement('div'); n.id = 'castName'; el.appendChild(n); }
    n.style.cssText = `position:absolute;left:50%;top:${mine ? '66%' : '132px'};transform:translateX(-50%);font-weight:700;font-size:${mine ? 15 : 18}px;color:${mine ? '#ffd978' : '#ff9a9a'};text-shadow:0 2px 4px #000;pointer-events:none;white-space:nowrap`;
    n.textContent = name; window.clearTimeout(castT); castT = window.setTimeout(() => n!.remove(), 1600);
  };
  ui.showHUD = (v: boolean) => { hud.classList.toggle('hidden', !v); $('#touch', el)!.classList.toggle('hidden', !(v && document.body.classList.contains('touch'))); };
  ui.toast = (msg: string, cls = '') => { const t = document.createElement('div'); t.className = 'toast ' + cls; t.textContent = msg; $('#toasts', el)!.appendChild(t); setTimeout(() => t.classList.add('out'), 3200); setTimeout(() => t.remove(), 3700); while ($('#toasts', el)!.children.length > 5) $('#toasts', el)!.firstChild!.remove(); };
  ui.roomBanner = (a: string, b: string) => { const n = $('#banner', el)!; n.innerHTML = `<div class="t1">${esc(a)}</div><div class="t2">${esc(b)}</div>`; n.classList.remove('hidden'); n.classList.remove('show'); void (n as any).offsetWidth; n.classList.add('show'); setTimeout(() => n.classList.add('hidden'), 3600); };
  ui.clearBanner = () => { const n = $('#clearB', el)!; n.innerHTML = '<div>CLEAR</div><small>เคลียร์ห้องสำเร็จ</small>'; n.classList.remove('hidden', 'show'); void (n as any).offsetWidth; n.classList.add('show'); setTimeout(() => n.classList.add('hidden'), 2600); };
  ui.levelUp = (lv: number) => { const n = $('#lvB', el)!; n.innerHTML = `<div>LEVEL UP!</div><small>เลเวล ${lv} — ได้รับแต้มสเตตัส +${CFG.perLevel.statPts} และแต้มสกิล +${CFG.perLevel.skillPts}</small>`; n.classList.remove('hidden', 'show'); void (n as any).offsetWidth; n.classList.add('show'); setTimeout(() => n.classList.add('hidden'), 3000); };
  ui.perf = (on: boolean) => { $('#perf', el)!.classList.toggle('hidden', !on); };
  ui.updatePerf = (fps: number, info: any) => { if (!G.save.settings.fps) return; $('#perf', el)!.innerHTML = `FPS <b>${fps.toFixed(0)}</b><br>Draw calls ${info.render.calls}<br>Triangles ${(info.render.triangles / 1000).toFixed(0)}K<br>Quality ${['ต่ำ', 'กลาง', 'สูง'][G.quality]}`; };
  ui.fade = (to: number, ms: number, color = '#000') => new Promise<void>((res) => { G.fading = to === 1 || G.fading; fadeEl.style.transition = `opacity ${ms}ms`; fadeEl.style.background = color; fadeEl.style.opacity = String(to); fadeEl.style.pointerEvents = to ? 'auto' : 'none'; setTimeout(() => { if (to === 0) G.fading = false; res(); }, ms); });
  ui.requestLock = () => { if (G.mode === 'menu' || G.input.touch || G.input.dragMode || G.input.freeMouse || G.uiOpen || G.paused) return; try { const r: any = (G.renderer.domElement as any).requestPointerLock(); if (r && r.catch) r.catch(() => { }); } catch { /* ignore */ } };
  // L = ล็อก/ปลดล็อกเมาส์ — ไม่ปิดหรือเปิดเมนูใด ๆ
  ui.toggleMouse = () => {
    if (G.input.touch) return;
    if (document.pointerLockElement) { G.input.freeMouse = true; document.exitPointerLock(); ui.toast('ปลดล็อกเมาส์ — กด L เพื่อล็อกอีกครั้ง'); }
    else if (G.uiOpen || G.paused) { G.input.freeMouse = !G.input.freeMouse; ui.toast(G.input.freeMouse ? 'เมาส์อิสระ' : 'จะล็อกเมาส์เมื่อกลับเข้าเกม'); }
    else { G.input.freeMouse = false; ui.requestLock(); }
  };
  ui.toggleBag = () => { if (cur === 'inv' || cur === 'invdel' || cur === 'armory') closeModal(); else if (!cur && !busy()) ui.openInventory(); };
  ui.showTouch = (v: boolean) => { document.body.classList.toggle('touch', v); G.input.touch = G.input.touch || v; $('#touch', el)!.classList.toggle('hidden', !(v && (G.mode === 'lobby' || G.mode === 'dungeon'))); };
  ui.previewRect = () => { const p = $('#pvhole', el); return p ? p.getBoundingClientRect() : null; };

  // ---------- Modal ควบคุม ----------
  let cur = ''; ui.dirty = false;
  const open = (name: string, html: string, cls = '') => {
    cur = name; modal.innerHTML = `<div class="ui-panel ${cls}">${html}</div>`; modal.classList.remove('hidden'); G.uiOpen = true; G.suppressPause = true; setTimeout(() => (G.suppressPause = false), 400);
    if (document.pointerLockElement) document.exitPointerLock(); G.input.keys.clear(); G.input.attackHeld = false; G.input.blockHeld = false; G.input.mx = G.input.my = 0; sfx('ui');
  };
  // หน้าที่ต้องจบด้วยปุ่มของตัวเองเท่านั้น (ESC/I/K/P/M/L ปิดไม่ได้)
  const STICKY = new Set(['result', 'death', 'boon']);
  ui.sticky = () => STICKY.has(cur);
  const busy = () => STICKY.has(cur) || !!G.fading || G.cine?.kind === 'enter';
  const closeModal = (relock = true, force = false) => { if (!cur || (STICKY.has(cur) && !force)) return; cur = ''; modal.classList.add('hidden'); modal.innerHTML = ''; G.uiOpen = false; G.paused = false; ui.previewArmed = false; G.input.keys.clear(); G.input.attackHeld = false; G.input.blockHeld = false; if (G.cine?.kind === 'portal') G.cine = null; if (relock) ui.requestLock(); };
  ui.closeAll = () => { if (cur) closeModal(true, true); G.uiOpen = false; G.paused = false; modal.classList.add('hidden'); cur = ''; };
  ui.hideAll = () => { cur = ''; modal.classList.add('hidden'); modal.innerHTML = ''; G.uiOpen = false; G.paused = false; hud.classList.add('hidden'); };
  ui.invDirty = () => { if (cur === 'inv') renderInv(); else if (cur === 'invdel') renderBulkDelete(); else if (cur === 'sto') renderSto(); else if (cur === 'forge') renderForge(); else if (cur === 'alch') renderAlch(); };
  ui.escape = () => {
    if (busy()) return;
    if (G.mode === 'menu') { if (cur) { closeModal(false); showMenuBase(); } return; }
    if (cur === 'pause') { closeModal(false); return; }
    if (cur) { closeModal(false); return; }
    if (G.mode === 'lobby' || G.mode === 'dungeon') ui.openPause();
  };
  const head = (title: string, sub = '') => `<div class="ph"><div><h2>${title}</h2>${sub ? `<small>${sub}</small>` : ''}</div><div class="gold-s">🪙 ${fmtNum(G.save.gold)}</div><button class="x" data-a="close">✕</button></div>`;

  // ---------- ไอเทม ----------
  const ICON = (it: S.Item, sel = false, extra = '') => {
    const r = RARITIES[it.rarity]; const rb = r.color === 'rainbow' ? ' rainbow' : '';
    return `<div class="slot${rb}${sel ? ' sel' : ''}" style="--rc:${rc(it.rarity)}" data-a="sel" data-id="${it.id}" ${extra}><span class="ico">${S.itemIcon(it) || '❔'}</span>${it.enh ? `<i class="enh">+${it.enh}</i>` : ''}${it.qty && it.qty > 1 ? `<i class="qty">${it.qty}</i>` : ''}${it.locked ? '<i class="lk">🔒</i>' : ''}${it.fav ? '<i class="fv">★</i>' : ''}</div>`;
  };
  const modLine = (k: string, v: number) => { const a = AFFIX_MAP[k]; return `<div class="mod">${a ? a.name : k} +${v}${a?.pct ? '%' : ''}</div>`; };
  const req = (it: S.Item) => Math.max(1, it.lvl - 2);
  const itemTip = (it: S.Item, cmp?: S.Item | null) => {
    const r = RARITIES[it.rarity]; const col = rc(it.rarity); const isEq = !['potion', 'material'].includes(it.type);
    const d = (a: number, b: number) => { const x = a - b; return x === 0 ? '' : ` <em class="${x > 0 ? 'up' : 'dn'}">${x > 0 ? '▲' : '▼'}${Math.abs(x)}</em>`; };
    let h = `<div class="tip"><div class="tn ${r.color === 'rainbow' ? 'rainbow-t' : ''}" style="color:${col}">${esc(it.name)}${it.enh ? ' +' + it.enh : ''}</div><div class="ts">${r.name} · ${esc(SLOTS.find((s) => s.type === it.type)?.name || (it.type === 'potion' ? 'ยา' : it.type === 'material' ? 'วัตถุดิบ' : it.type))}${isEq ? ` · ต้องการ Lv.${req(it)}` : ''}</div>`;
    if (it.type === 'weapon') { const d0 = weaponDef(S.weaponTypeOf(it)); h += `<div class="desc">${d0.icon} ${d0.name} — ${d0.normal}<br>สกิล: ${KITS[S.weaponTypeOf(it) as WeaponType].skills.map((x, i) => `${SKILL_KEYS[i]} ${x.name}`).join(' · ')}</div>`; }
    if (it.type === 'weapon') h += `<div class="st">ATK <b>${S.itemAtk(it)}</b>${cmp ? d(S.itemAtk(it), S.itemAtk(cmp)) : ''}</div>`;
    if (it.def) h += `<div class="st">DEF <b>${S.itemDef(it)}</b>${cmp ? d(S.itemDef(it), S.itemDef(cmp)) : ''}</div>`;
    if (it.hp) h += `<div class="st">HP <b>${S.itemHp(it)}</b>${cmp ? d(S.itemHp(it), S.itemHp(cmp)) : ''}</div>`;
    if (it.atk && it.type !== 'weapon') h += `<div class="st">ATK <b>${S.itemAtk(it)}</b></div>`;
    for (const k in it.mods) h += modLine(k, it.mods[k]);
    if (it.passive) h += `<div class="pas">✦ ${PASSIVES[it.passive].name}: ${PASSIVES[it.passive].desc}</div>`;
    if (it.desc) h += `<div class="desc">${esc(it.desc)}</div>`;
    if (it.boss) h += `<div class="desc">ไอเทมประจำบอส</div>`;
    h += `<div class="pr">ราคาขาย 🪙 ${fmtNum(S.sellPrice(it))}</div></div>`; return h;
  };
  const findItem = (id: string): { it: S.Item; from: string } | null => {
    const s = G.save; let it = s.inv.find((x: S.Item) => x.id === id); if (it) return { it, from: 'inv' };
    for (const k of slotKeys) if (s.eq[k]?.id === id) return { it: s.eq[k], from: 'eq:' + k };
    it = s.storage.find((x: S.Item) => x.id === id); if (it) return { it, from: 'sto' };
    return null;
  };
  const canEquip = (it: S.Item) => !['potion', 'material'].includes(it.type);

  // ---------- Inventory ----------
  let invSel = '', invFilter = 'all', invSort: SortKey = 'quality', invSortDir: SortDir = 'desc';
  let bulkRarity = 0;
  const FILTERS: Record<string, string[] | null> = { all: null, weapon: ['weapon'], armor: ['helm', 'chest', 'gloves', 'pants', 'boots', 'cape'], acc: ['necklace', 'ring', 'charm', 'essence'], misc: ['potion', 'material'] };
  const filtered = () => {
    let l: S.Item[] = G.save.inv.slice(); const f = FILTERS[invFilter]; if (f) l = l.filter((x) => f.includes(x.type));
    return sortItems(l, invSort, invSortDir);
  };
  const eqSlotHtml = (k: string) => { const sl = SLOTS.find((s) => s.key === k)!; const it = G.save.eq[k]; return `<div class="eqs" title="${sl.name}">${it ? ICON(it, invSel === it.id) : `<div class="slot empty"><span class="ico dim">${sl.icon}</span></div>`}<small>${sl.name}</small></div>`; };
  const derivedList = () => { const D = G.D; const rows: [string, string][] = [['HP', D.maxHp], ['MP', D.maxMp], ['Stamina', D.maxSt], ['ATK', D.atk], ['DEF', D.def], ['คริติคอล', D.crit.toFixed(1) + '%'], ['ดาเมจคริ', D.critDmg.toFixed(0) + '%'], ['ความเร็วโจมตี', (D.aspd * 100).toFixed(0) + '%'], ['ความเร็วเดิน', (D.move * 100).toFixed(0) + '%'], ['ลดคูลดาวน์', (D.cdr * 100).toFixed(0) + '%']] as any; return rows.map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join(''); };
  function renderInv() {
    const s = G.save; const list = filtered(); const found = invSel ? findItem(invSel) : null; if (!found) invSel = '';
    const cells = []; for (let i = 0; i < CFG.invSize; i++) cells.push(list[i] ? ICON(list[i], list[i].id === invSel) : '<div class="slot empty"></div>');
    let detail = '<div class="tip dim">เลือกไอเทมเพื่อดูรายละเอียดและเปรียบเทียบ</div>', acts = '';
    if (found) {
      const it = found.it; let cmp: S.Item | null = null; if (found.from === 'inv' && canEquip(it)) { const sk = S.slotFor(it, s); cmp = sk ? s.eq[sk] : null; if (it.type === 'weapon') cmp = s.eq.weapon; }
      detail = itemTip(it, cmp);
      if (found.from.startsWith('eq:')) acts = `<button data-a="unequip" data-id="${it.id}">ถอดออก</button>`;
      else {
        if (canEquip(it)) acts += `<button class="pri" data-a="equip" data-id="${it.id}" ${s.lvl < req(it) ? 'disabled title="เลเวลไม่พอ"' : ''}>สวมใส่</button>`;
        if (it.type === 'potion') acts += `<button class="pri" data-a="usepot">ใช้ยา</button>`;
        acts += `<button data-a="sell" data-id="${it.id}" ${it.locked || it.fav ? 'disabled' : ''}>ขาย 🪙${fmtNum(S.sellPrice(it))}</button>`;
        if (canEquip(it)) acts += `<button data-a="dismantle" data-id="${it.id}" ${it.locked || it.fav ? 'disabled' : ''}>ย่อยสลาย</button>`;
      }
      acts += `<button data-a="lock" data-id="${it.id}">${it.locked ? '🔓 ปลดล็อก' : '🔒 ล็อก'}</button><button data-a="fav" data-id="${it.id}">${it.fav ? '★ เลิกชอบ' : '☆ ชอบ'}</button>`;
    }
    modal.innerHTML = `<div class="ui-panel inv">${head('กระเป๋าและอุปกรณ์', `${s.inv.length}/${CFG.invSize} ช่อง · เลเวล ${s.lvl}`)}
    <div class="invbody"><div class="eqcol"><div class="eqgrid"><div class="el">${['helm', 'chest', 'gloves', 'pants', 'boots', 'cape'].map(eqSlotHtml).join('')}</div><div id="pvhole" data-a="pv"></div><div class="el">${['weapon', 'weapon2', 'necklace', 'ring1', 'ring2', 'charm'].map(eqSlotHtml).join('')}</div></div>
      <div class="eqb">${['ess1', 'ess2', 'ess3'].map(eqSlotHtml).join('')}</div><div class="pvb"><button data-a="pvarm">${ui.previewArmed ? 'เก็บดาบ' : 'ชักดาบ'}</button><small>ลากเพื่อหมุนตัวละคร</small></div><div class="derived">${derivedList()}</div></div>
    <div class="invcol"><div class="tools">
      <div class="eqbtns"><button class="tb" data-a="autoequip" data-v="armor">🛡️ ใส่เกราะที่ดีที่สุด</button><button class="tb" data-a="autoequip" data-v="weapon">⚔️ ใส่อุปกรณ์ที่ดีที่สุด</button><button class="tb wide pri" data-a="autoequip" data-v="all">✨ จัดอุปกรณ์ทุกช่องให้ดีที่สุด</button></div>
      <div class="fl">${[['all', 'ทั้งหมด'], ['weapon', 'อุปกรณ์'], ['armor', 'เกราะ'], ['acc', 'เครื่องประดับ'], ['misc', 'ยา/วัตถุดิบ']].map(([k, n]) => `<button class="${invFilter === k ? 'on' : ''}" data-a="filter" data-v="${k}">${n}</button>`).join('')}</div>
      <div class="fl"><span>เรียง:</span>${[['quality', 'คุณภาพ'], ['rarity', 'ความหายาก'], ['lvl', 'เลเวล'], ['power', 'ค่าพลัง'], ['type', 'ประเภท']].map(([k, n]) => `<button class="${invSort === k ? 'on' : ''}" data-a="sort" data-v="${k}">${n}</button>`).join('')}<button class="mini" data-a="sortdir">${invSortDir === 'desc' ? 'ดีที่สุด → กาก' : 'กาก → ดีที่สุด'}</button><button data-a="sortapply">บันทึกการเรียง</button></div>
      <div class="sortst">กำลังเรียง: <b>${esc(sortStatus(invSort, invSortDir))}</b></div>
      <div class="fl"><button data-a="bulkopen">🗑️ ลบตามระดับความหายาก</button><button data-a="open-forge">🔨 ตีบวกอุปกรณ์</button><button data-a="armory">⚒️ ช่างอุปกรณ์</button><button data-a="sellcommon">ขายของสามัญ</button></div>
      </div><div class="igrid">${cells.join('')}</div><div class="detail">${detail}<div class="acts">${acts}</div></div></div></div></div>`;
  }
  ui.openInventory = () => { if (busy()) return; open('inv', '', 'inv'); ui.previewArmed = false; renderInv(); };

  // ---------- ช่างอุปกรณ์ / คู่มืออุปกรณ์ ----------
  let buyLock = 0;
  function renderArmory() {
    const s = G.save; const price = weaponPrice(s.lvl);
    modal.innerHTML = `<div class="ui-panel wide">${head('ช่างอุปกรณ์', `ทอง 🪙${fmtNum(s.gold)} · อุปกรณ์สามัญ Lv.${s.lvl} ราคา 🪙${fmtNum(price)} · อุปกรณ์คุณภาพสูงได้จากการดรอป`)}
    <div class="armgrid">${WEAPON_KEYS.map((k) => { const d = weaponDef(k); return `<div class="armcard"><h4>${d.icon} ${d.name}</h4><small>ปกติ: ${d.normal}</small><p>${KITS[k].skills.map((x, i) => `<b>${SKILL_KEYS[i]}</b> ${x.icon} ${x.name}`).join(' · ')}</p><button data-a="buyw" data-v="${k}" ${s.gold < price ? 'disabled' : ''}>ซื้อ 🪙${fmtNum(price)}</button></div>`; }).join('')}</div>
    <button data-a="armback">กลับกระเป๋า</button></div>`;
  }

  // ---------- Bulk delete by rarity ----------
  function renderBulkDelete() {
    const s = G.save;
    const counts = rarityCounts(s);
    const plan = planBulkDelete(s, bulkRarity);
    const rarity = RARITIES[bulkRarity];
    const reasons = Object.entries(plan.reasons).filter(([, n]) => n > 0).map(([k, n]) => {
      const labels: Record<string, string> = { equipped: 'กำลังสวมใส่', locked: 'ล็อกไว้', fav: 'รายการโปรด', important: 'ไอเทมสำคัญ/ยา/วัตถุดิบ' };
      return `${labels[k] || k} ${n}`;
    });
    const sample = plan.items.slice(0, INV_CFG.previewCount).map((it) => `<li><span>${esc(it.name)}</span><small>Lv.${it.lvl}${it.enh ? ` · +${it.enh}` : ''}</small></li>`).join('');
    modal.innerHTML = `<div class="ui-panel sm">${head('ลบไอเทมตามระดับ', 'เลือกความหายากเพื่อตรวจรายการก่อนลบ')}
      <div class="rlist">${counts.map((c) => `<button class="rrow ${bulkRarity === c.rarity ? 'on' : ''}" style="--rc:${rc(c.rarity)}" data-a="bulkselect" data-v="${c.rarity}" ${c.total === 0 ? 'disabled' : ''}><b>${RARITIES[c.rarity].name}</b><span>ทั้งหมด ${c.total} · ลบได้ ${c.deletable} · ข้าม ${c.skipped}</span></button>`).join('')}</div>
      <div class="forgebox"><h4 style="color:${rc(bulkRarity)}">${rarity.name}</h4><div class="rowv">จะลบ <b>${plan.items.length}</b> ชิ้น · ระบบจะป้องกัน <b>${plan.skipped.length}</b> ชิ้น</div>
      ${reasons.length ? `<div class="hint">ข้ามเพราะ: ${reasons.map(esc).join(' · ')}</div>` : ''}
      ${sample ? `<ul class="dlist">${sample}${plan.items.length > INV_CFG.previewCount ? `<li><small>และอีก ${plan.items.length - INV_CFG.previewCount} ชิ้น</small></li>` : ''}</ul>` : '<div class="hint">ไม่มีไอเทมที่ลบได้ในระดับนี้</div>'}
      <div class="warnmsg">ไอเทมที่สวมใส่ ล็อกไว้ รายการโปรด ยา วัตถุดิบ และไอเทมสำคัญจะไม่ถูกลบ</div></div>
      <div class="fl" style="justify-content:flex-end;margin-top:10px"><button data-a="bulkback">กลับกระเป๋า</button><button class="danger" data-a="bulkconfirm" ${plan.items.length === 0 ? 'disabled' : ''}>ยืนยันลบ ${plan.items.length} ชิ้น</button></div></div>`;
  }

  // ---------- Storage ----------
  let stoSel = '';
  function renderSto() {
    const s = G.save; const mk = (arr: S.Item[], n: number, side: string) => { const c = []; for (let i = 0; i < n; i++) c.push(arr[i] ? ICON(arr[i], arr[i].id === stoSel, `data-side="${side}"`) : '<div class="slot empty"></div>'); return c.join(''); };
    const f = stoSel ? findItem(stoSel) : null;
    modal.innerHTML = `<div class="ui-panel wide">${head('คลังเก็บของ (หีบสมบัติ)', 'คลิกไอเทมเพื่อเลือก แล้วกดย้าย')}
    <div class="stobody"><div><h3>กระเป๋า ${s.inv.length}/${CFG.invSize}</h3><div class="igrid">${mk(s.inv, CFG.invSize, 'inv')}</div></div>
    <div class="mid">${f ? itemTip(f.it) : '<div class="tip dim">เลือกไอเทม</div>'}${f ? `<button class="pri" data-a="stomove" data-id="${f.it.id}">${f.from === 'inv' ? 'ย้ายเข้าคลัง ➜' : '⬅ ย้ายเข้ากระเป๋า'}</button>` : ''}</div>
    <div><h3>คลัง ${s.storage.length}/120</h3><div class="igrid">${mk(s.storage, 120, 'sto')}</div></div></div></div>`;
  }
  ui.openStorage = () => { stoSel = ''; open('sto', '', 'wide'); renderSto(); };

  // ---------- Forge ----------
  let forgeSel = '', forgeTab = 'enh';
  const equipables = () => { const s = G.save; const l: S.Item[] = []; for (const k of slotKeys) if (s.eq[k]) l.push(s.eq[k]); for (const i of s.inv) if (canEquip(i)) l.push(i); return l; };
  function renderForge() {
    const s = G.save; const list = equipables(); const f = forgeSel ? findItem(forgeSel) : null; if (!f) forgeSel = '';
    let panel = '<div class="tip dim">เลือกอุปกรณ์ที่ต้องการอัปเกรด</div>';
    if (f) {
      const it = f.it; const cost = S.enhCost(it); const ore = S.countOf(s, 'ore'); const core = S.countOf(s, 'core'); const dust = S.countOf(s, 'dust');
      if (forgeTab === 'enh') {
        const p = enhancePreview(s, it);
        const stats = it.type === 'weapon'
          ? `<div class="statrow"><span>พลังโจมตี</span><b>${p.atk[0]} ➜ <em class="up">${p.atk[1]}</em></b></div>`
          : `<div class="statrow"><span>พลังป้องกัน</span><b>${p.def[0]} ➜ <em class="up">${p.def[1]}</em></b></div><div class="statrow"><span>HP จากอุปกรณ์</span><b>${p.hp[0]} ➜ <em class="up">${p.hp[1]}</em></b></div>`;
        const lack = p.maxed ? 'อุปกรณ์ถึงระดับสูงสุดแล้ว' : p.missGold > 0 ? `เงินไม่พออีก ${fmtNum(p.missGold)}` : p.missOre > 0 ? `หินตีบวกไม่พออีก ${p.missOre} ชิ้น` : 'พร้อมตีบวก';
        panel = `${itemTip(it)}<div class="forgebox"><h4>ตีบวก +${p.enh} ➜ +${p.next}</h4>
        <div class="enhbar"><i style="width:${Math.min(100, (p.enh / CFG.enhMax) * 100)}%"></i></div>${stats}
        <div class="rowv">โอกาสสำเร็จ <b>${Math.round(p.chance * 100)}%</b> · ต้องใช้ 🪙${fmtNum(p.cost.gold)} + หินตีบวก ${p.cost.ore} (มี ${p.ore})</div>
        <div class="hint">${lack} · หากล้มเหลวจะเสียทรัพยากร แต่ไอเทมไม่เสียหายและระดับไม่ลดลง</div>
        <button class="pri big" data-a="enhance" ${!p.can ? 'disabled' : ''}>${p.maxed ? 'สูงสุดแล้ว' : '🔨 ยืนยันตีบวก'}</button></div>`;
      } else if (forgeTab === 'reroll') {
        const rg = Math.round(it.price * 1.5), rd = 2;
        panel = `${itemTip(it)}<div class="forgebox"><h4>สุ่มออปชั่นใหม่</h4><div class="rowv">สุ่มค่าสถานะพิเศษใหม่ทั้งหมด ต้องใช้ 🪙${fmtNum(rg)} + ผงเวทห้วงลึก ${rd} (มี ${dust})</div><button class="pri big" data-a="reroll" ${RARITIES[it.rarity].affixes === 0 || s.gold < rg || dust < rd ? 'disabled' : ''}>${RARITIES[it.rarity].affixes === 0 ? 'ไอเทมนี้ไม่มีออปชั่น' : '🎲 สุ่มออปชั่นใหม่'}</button></div>`;
      } else {
        const eg = Math.round(it.price * 3 + 500), ec = 3; const can = it.enh >= 10 && it.rarity < 7;
        panel = `${itemTip(it)}<div class="forgebox"><h4>วิวัฒนาการอุปกรณ์</h4><div class="rowv">ยกระดับความหายากเป็น <b style="color:${rc(Math.min(8, it.rarity + 1))}">${RARITIES[Math.min(8, it.rarity + 1)].name}</b> ค่าพื้นฐานเพิ่ม ~35% (รีเซ็ตเป็น +5) · ต้องตีบวก ≥ +10</div><div class="rowv">ต้องใช้ 🪙${fmtNum(eg)} + แก่นบอส ${ec} (มี ${core})</div><button class="pri big" data-a="evolve" ${!can || s.gold < eg || core < ec ? 'disabled' : ''}>${it.rarity >= 7 ? 'ถึงขีดสุดแล้ว' : it.enh < 10 ? 'ต้องตีบวก +10 ก่อน' : '✨ วิวัฒนาการ'}</button></div>`;
      }
    }
    modal.innerHTML = `<div class="ui-panel wide">${head('โต๊ะช่างตีเหล็ก', 'ตีบวก +1 ถึง +20 · สุ่มออปชั่น · วิวัฒนาการ')}
    <div class="tabs">${[['enh', '🔨 ตีบวก'], ['reroll', '🎲 สุ่มออปชั่น'], ['evo', '✨ วิวัฒนาการ']].map(([k, n]) => `<button class="${forgeTab === k ? 'on' : ''}" data-a="ftab" data-v="${k}">${n}</button>`).join('')}<span class="mats">หินตีบวก ${S.countOf(s, 'ore')} · ผงเวท ${S.countOf(s, 'dust')} · แก่นบอส ${S.countOf(s, 'core')}</span></div>
    <div class="forgebody"><div class="igrid small">${list.map((i) => ICON(i, i.id === forgeSel)).join('')}</div><div class="fp">${panel}</div></div></div>`;
  }
  ui.openForge = () => { forgeSel = ''; open('forge', '', 'wide'); renderForge(); };

  // ---------- Alchemy ----------
  function renderAlch() {
    const s = G.save; const herb = S.countOf(s, 'herb'), dust = S.countOf(s, 'dust'), pot = S.countOf(s, 'potion');
    modal.innerHTML = `<div class="ui-panel">${head('โต๊ะปรุงยา', 'คราฟต์ยาฟื้นฟูและหินตีบวก')}
    <div class="recipes"><div class="rcp"><div class="ri">🧪</div><div><b>ยาฟื้นฟูเลือด</b><small>ฟื้นฟู HP ${CFG.potionHeal * 100}% · มีอยู่ ${pot}</small><div>ใช้ สมุนไพรเรืองแสง 2 + 🪙30 (มีสมุนไพร ${herb})</div></div><div class="btns"><button class="pri" data-a="craft" data-v="pot1" ${herb < 2 || s.gold < 30 ? 'disabled' : ''}>คราฟต์ ×1</button><button data-a="craft" data-v="pot5" ${herb < 10 || s.gold < 150 ? 'disabled' : ''}>×5</button></div></div>
    <div class="rcp"><div class="ri">🛒</div><div><b>ซื้อยาฟื้นฟูเลือด</b><small>ซื้อสำเร็จรูปจากพ่อค้า</small><div>ราคา 🪙${POTION_PRICE} ต่อขวด</div></div><div class="btns"><button class="pri" data-a="craft" data-v="buy1" ${s.gold < POTION_PRICE ? 'disabled' : ''}>ซื้อ ×1</button><button data-a="craft" data-v="buy5" ${s.gold < POTION_PRICE * 5 ? 'disabled' : ''}>×5</button></div></div>
    <div class="rcp"><div class="ri">💎</div><div><b>หินตีบวก</b><small>หลอมจากผงเวทห้วงลึก</small><div>ใช้ ผงเวท 3 + 🪙50 (มีผงเวท ${dust})</div></div><div class="btns"><button class="pri" data-a="craft" data-v="ore1" ${dust < 3 || s.gold < 50 ? 'disabled' : ''}>คราฟต์ ×1</button></div></div></div></div>`;
  }
  ui.openAlchemy = () => { open('alch', '', ''); renderAlch(); };

  // ---------- Skills ----------
  let skTab: 'weapon' | 'power' = 'weapon';
  const skTabs = () => (G.save.powers?.sentry ? `<div class="fl sktabs">${([['weapon', '⚔️ อุปกรณ์'], ['power', '☀️ พลังเซนทรี']] as const).map(([k, n]) => `<button class="${skTab === k ? 'on' : ''}" data-a="sktab" data-v="${k}">${n}</button>`).join('')}</div>` : '');
  /** พลังเซนทรีไม่ใช่อุปกรณ์ แต่อัปสกิลได้ด้วยแต้มสกิลเดียวกัน */
  function renderPowerSkills() {
    const s = G.save;
    modal.innerHTML = `<div class="ui-panel">${head('พลังเซนทรี — อัปเกรดสกิล', `แต้มสกิลคงเหลือ: <b style="color:#ffd34a">${s.skillPts}</b>${sentryOn() ? '' : ' · ยังไม่ได้สวมพลัง (สวมที่ด็อกเตอร์ดูม)'}`)}${skTabs()}
    <div class="skl">${sentrySkillList().map((d, i) => `<div class="skr" style="--c:#ffc83a"><div class="sic">${d.icon}</div><div class="sinfo"><b>[${SKILL_KEYS[i]}] ${d.name}</b><div>${d.desc}</div><div class="sm">${d.effect} · เลเวล <b>${d.lv}/${SN_MAX_LV}</b></div></div><button class="pri" data-a="skup" data-id="${SN_LV_IDS[i]}" ${s.skillPts < 1 || d.lv >= SN_MAX_LV ? 'disabled' : ''}>${d.lv >= SN_MAX_LV ? 'MAX' : 'อัปเกรด'}</button></div>`).join('')}</div></div>`;
  }
  function renderSkills() {
    if (skTab === 'power' && G.save.powers?.sentry) return renderPowerSkills();
    const s = G.save; const t = S.weaponTypeOf(s.eq.weapon) as WeaponType; const kit = KITS[t];
    modal.innerHTML = `<div class="ui-panel">${head('ลูกแก้วเวทมนตร์ — สกิล' + weaponDef(t).name, `แต้มสกิลคงเหลือ: <b style="color:#ffd34a">${s.skillPts}</b>`)}${skTabs()}
    <div class="skl">${kit.skills.map((d, i) => { const id = SKILL_LV_IDS[i]; const lv = id ? s.skillLv[id] || 1 : 0; const m = (d.pct / 100) * (id ? S.skillMul(s, id) : 1); return `<div class="skr" style="--c:${kit.color}"><div class="sic">${d.icon}</div><div class="sinfo"><b>[${SKILL_KEYS[i]}] ${d.name}</b><div>${d.desc}</div><div class="sm">${d.pct ? `ดาเมจรวม <b>${Math.round(m * 100)}%</b> ATK` : 'สกิลสนับสนุน'} · คูลดาวน์ ${d.cd} วิ · MP ${SKILL_MP[i] || '-'}${id ? ` · เลเวล <b>${lv}/10</b>` : ''}</div></div>${id ? `<button class="pri" data-a="skup" data-id="${id}" ${s.skillPts < 1 || lv >= 10 ? 'disabled' : ''}>${lv >= 10 ? 'MAX' : 'อัปเกรด'}</button>` : ''}</div>`; }).join('')}</div></div>`;
  }
  ui.openSkills = () => { if (busy()) return; skTab = sentryOn() ? 'power' : 'weapon'; open('skills', '', ''); renderSkills(); };

  // ---------- Stats ----------
  let stSel = 'str', stLockUntil = 0;
  const statRows = (before: S.Derived, after: S.Derived) => {
    const f: [string, (d: S.Derived) => string][] = [['HP', (d) => String(d.maxHp)], ['MP', (d) => String(d.maxMp)], ['Stamina', (d) => String(d.maxSt)], ['ATK', (d) => String(d.atk)], ['DEF', (d) => String(d.def)], ['คริติคอล %', (d) => d.crit.toFixed(1)], ['ความเร็วโจมตี %', (d) => (d.aspd * 100).toFixed(1)], ['ความเร็วเดิน %', (d) => (d.move * 100).toFixed(1)], ['พลังสกิล %', (d) => (d.skillMul * 100).toFixed(1)], ['โอกาสดรอป %', (d) => (d.drop * 100).toFixed(0)]];
    return f.map(([n, g]) => `<div class="cmp"><span>${n}</span><b>${g(before)}</b><i>➜</i><b class="${g(before) !== g(after) ? 'up' : ''}">${g(after)}</b></div>`).join('');
  };
  // อัปเดตเฉพาะตัวอย่างผล ไม่สร้างช่องพิมพ์ใหม่ (คงโฟกัสขณะพิมพ์)
  function updateStatPreview() {
    const inp = $('#st-amt', modal) as HTMLInputElement | null; if (!inp) return;
    const s = G.save; const r = parseAmount(inp.value, s.statPts); const n = r.ok ? r.n : 0;
    const { before, after } = previewStat(s, stSel, n, G.boons);
    $('#st-cost', modal)!.innerHTML = `ใช้แต้ม <b>${n * POINT_COST}</b> · เหลือหลังอัป <b>${s.statPts - n * POINT_COST}</b><br>${STAT_INFO[stSel].name}: <b>${s.stats[stSel]}</b> ➜ <b class="up">${s.stats[stSel] + n}</b>`;
    $('#st-err', modal)!.textContent = r.ok ? '' : inp.value === '' ? 'กรอกจำนวนที่ต้องการอัป' : r.error;
    ($('[data-a="stconf"]', modal) as HTMLButtonElement).disabled = !r.ok;
    $('#st-cmp', modal)!.innerHTML = statRows(before, after);
  }
  function renderStats() {
    const s = G.save; const none = s.statPts <= 0 ? 'disabled' : '';
    modal.innerHTML = `<div class="ui-panel wide">${head('สเตตัสตัวละคร', `Lv.${s.lvl} · EXP ${fmtNum(s.exp)}/${fmtNum(CFG.expReq(s.lvl))} · ฆ่ามอนสเตอร์ ${fmtNum(s.kills)} ตัว · เคลียร์บอส ${s.clears} ครั้ง`)}
    <div class="statbody"><div class="stl"><div class="sp">แต้มสเตตัสคงเหลือ <b>${s.statPts}</b></div>${Object.keys(STAT_INFO).map((k) => `<button class="str stpick ${k === stSel ? 'on' : ''}" data-a="stsel" data-v="${k}"><div><b>${STAT_INFO[k].name}</b><small>${STAT_INFO[k].desc}</small></div><div class="sv">${s.stats[k]}</div></button>`).join('')}
      <div class="upbox"><label for="st-amt">จำนวนแต้มที่จะอัปใน ${STAT_INFO[stSel].name}</label>
      <div class="uprow"><input id="st-amt" type="text" inputmode="numeric" autocomplete="off" placeholder="0" maxlength="9"><button data-a="stq" data-v="1" ${none}>+1</button><button data-a="stq" data-v="10" ${none}>+10</button><button data-a="stq" data-v="max" ${none}>MAX</button></div>
      <div id="st-cost"></div><div id="st-err" class="short" role="alert"></div></div>
      <div class="acts"><button class="pri" data-a="stconf" disabled>ยืนยันการอัปเกรด</button><button data-a="stcancel">ล้าง</button><button data-a="streset" ${s.gold < s.lvl * 100 ? 'disabled' : ''}>รีเซ็ตสเตตัส (🪙${fmtNum(s.lvl * 100)})</button></div></div>
    <div class="str2"><h3>ค่าสถานะ ก่อน ➜ หลัง</h3><div id="st-cmp"></div></div></div></div>`;
    updateStatPreview();
  }
  const setAmount = (v: string) => { const inp = $('#st-amt', modal) as HTMLInputElement | null; if (inp) { inp.value = v; updateStatPreview(); } };
  modal.addEventListener('input', (ev) => { if ((ev.target as HTMLElement).id === 'st-amt') updateStatPreview(); });
  modal.addEventListener('keydown', (ev) => {
    const t = ev.target as HTMLElement; if (t.id !== 'st-amt') return;
    if (ev.key === 'Enter' && !ev.repeat) { ev.preventDefault(); ($('[data-a="stconf"]', modal) as HTMLButtonElement).click(); }
    else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); (t as HTMLInputElement).blur(); }
  });
  ui.openStats = () => { if (busy()) return; open('stats', '', 'wide'); renderStats(); };

  // ---------- Mirror ----------
  function renderMirror() {
    const s = G.save; ui.previewArmed = false;
    modal.innerHTML = `<div class="ui-panel mir">${head('กระจก — เปลี่ยนรูปลักษณ์')}<div class="mirbody"><div id="pvhole" data-a="pv" class="big"></div><div><h3>สีผม</h3><div class="sw">${APPEARANCE.hair.map((h, i) => `<button class="swb ${s.hair === i ? 'on' : ''}" style="background:${h.color}" data-a="hair" data-v="${i}" title="${h.name}"></button>`).join('')}</div><h3>สีผ้าคลุมและผ้าพันคอ</h3><div class="sw">${APPEARANCE.cape.map((h, i) => `<button class="swb ${s.cape === i ? 'on' : ''}" style="background:${h.color}" data-a="cape" data-v="${i}" title="${h.name}"></button>`).join('')}</div><p class="hint">ลากเมาส์บนตัวละครเพื่อหมุนดู</p><button class="pri" data-a="close">เสร็จสิ้น</button></div></div></div>`;
  }
  ui.openMirror = () => { open('mirror', '', 'mir'); renderMirror(); };

  // ---------- Trophy ----------
  ui.openTrophy = () => {
    const s = G.save; open('trophy', `${head('ตู้โชว์ถ้วยรางวัลบอส', 'ของที่ได้จากการล่าบอส')}<div class="troph">${BOSSES.map((b) => { const got = s.trophies.includes(b.id); const times = DIFFS.map((d) => { const t = s.best[b.id + ':' + d.id]; return t ? `<span style="color:${d.color}">${d.name.split(' ')[0]}: ${fmtTime(t)}</span>` : ''; }).filter(Boolean).join(' · '); return `<div class="tr ${got ? 'got' : ''}"><div class="tro">${got ? '🏆' : '🔒'}</div><div><b>${got ? b.name : '??? ยังไม่เคยสังหาร'}</b><small>${got ? b.desc : 'ล่าบอสเพื่อปลดล็อกถ้วยรางวัล'}</small><div>${got ? 'แก่น: ' + b.essence + ' · ดาบ: ' + b.weapon : ''}</div><div class="bt">${times || (got ? 'ยังไม่มีสถิติเวลา' : '')}</div></div></div>`; }).join('')}</div>`, '');
  };

  // ---------- Dungeon select ----------
  let dgMode = 'explore', dgDiff = 0, dgBoss = 'boss_abyss';
  function renderDungeon() {
    const s = G.save; const d = DIFFS[dgDiff]; const warn = s.lvl < d.lvl ? `<div class="warn">⚠ เลเวลแนะนำ ${d.lvl} (คุณ Lv.${s.lvl}) — อันตรายมาก</div>` : '';
    modal.innerHTML = `<div class="ui-panel wide dg">${head('ประตูมิติ — เลือกดันเจี้ยน', `${DUNGEON.name} · ${DUNGEON.en}`)}
    <p class="hint">${DUNGEON.desc}</p>
    <div class="dgb"><div class="modes">${DUNGEON.modes.map((m) => `<button class="mode ${dgMode === m.id ? 'on' : ''}" data-a="dgmode" data-v="${m.id}"><span>${m.icon}</span><b>${m.name}</b><small>${m.desc}</small></button>`).join('')}</div>
    <div class="dgr"><h3>ระดับความยาก</h3><div class="diffs">${DIFFS.map((x) => `<button class="df ${dgDiff === x.id ? 'on' : ''}" style="--c:${x.color}" data-a="dgdiff" data-v="${x.id}"><b>${x.name}</b><small>Lv.${x.lvl}+ · EXP ×${x.exp} · ดรอป ×${x.drop}</small></button>`).join('')}</div><div class="note">${d.note}</div>${warn}
    ${dgMode === 'boss' ? `<h3>เลือกบอส</h3><div class="bosses">${BOSSES.map((b) => { const t = s.best[b.id + ':' + dgDiff]; return `<button class="bs ${dgBoss === b.id ? 'on' : ''}" data-a="dgboss" data-v="${b.id}"><b>${b.name}</b><small>${b.desc}</small><em>${t ? '⏱ สถิติ ' + fmtTime(t) : 'ยังไม่มีสถิติ'}</em></button>`; }).join('')}</div>` : ''}
    <button class="pri big go" data-a="dggo">เข้าสู่ประตูมิติ ➜</button></div></div></div>`;
  }
  ui.openDungeon = () => { open('dg', '', 'wide dg'); renderDungeon(); };

  // ---------- Pause / Settings / Help / Save ----------
  ui.openPause = () => {
    if (busy()) return;
    if (G.paused) return; G.paused = true; open('pause', `${head('พักเกม')}<div class="menulist"><button data-a="close">▶ เล่นต่อ</button><button data-a="open-inv">🎒 กระเป๋า</button><button data-a="open-settings">⚙ ตั้งค่า</button><button data-a="open-help">📖 วิธีเล่น</button>${G.mode === 'dungeon' ? '<button data-a="leave">🏠 ออกจากดันเจี้ยน (กลับบ้านพัก)</button>' : '<button data-a="save">💾 บันทึกเกม</button>'}<button data-a="share">🔗 แชร์เกม</button><button data-a="dl-patch">⬇ โค้ดอัปเดต (ZIP)</button><button data-a="gomenu">🚪 กลับเมนูหลัก</button></div>`, 'sm');
  };
  const slider = (id: string, label: string, min: number, max: number, step: number, val: number) => `<label class="sl"><span>${label}</span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"><b id="${id}v">${val}</b></label>`;
  let setBack = '';
  function renderSettings(back = '') {
    setBack = back; const st = G.save.settings;
    modal.innerHTML = `<div class="ui-panel sm">${head('ตั้งค่า')}<div class="setb"><div class="sl"><span>คุณภาพกราฟิก</span><div class="fl">${['ต่ำ (มือถือ)', 'กลาง', 'สูง (พื้นสะท้อน)'].map((n, i) => `<button class="${st.quality === i ? 'on' : ''}" data-a="quality" data-v="${i}">${n}</button>`).join('')}</div></div>
    <div class="sl"><span>โมเดลตัวละคร</span><div class="fl">${[['classic', 'เดิม'], ['robe', 'เสื้อคลุม A (สมจริง)'], ['robe_anime', 'เสื้อคลุม B (อนิเมะ)']].map(([k, n]) => `<button class="${(st.model || 'classic') === k ? 'on' : ''}" data-a="model" data-v="${k}">${n}</button>`).join('')}</div></div>
    ${slider('s-sens', 'ความไวเมาส์', 0.3, 2.5, 0.1, st.sens)}${slider('s-fov', 'มุมมอง FOV', 60, 80, 1, st.fov)}${slider('s-vol', 'ระดับเสียง', 0, 1, 0.05, st.volume)}
    <label class="ck"><input type="checkbox" id="s-shake" ${st.shake ? 'checked' : ''}> สั่นกล้องเมื่อโจมตี</label><label class="ck"><input type="checkbox" id="s-music" ${st.music ? 'checked' : ''}> เพลงประกอบ</label><label class="ck"><input type="checkbox" id="s-fps" ${st.fps ? 'checked' : ''}> แสดงข้อมูลประสิทธิภาพ (F3)</label>
    <label class="ck"><input type="checkbox" id="s-touch" ${document.body.classList.contains('touch') ? 'checked' : ''}> แสดงปุ่มควบคุมบนหน้าจอ (มือถือ/ไม่มี Pointer Lock)</label>
    <div class="dl"><button data-a="dl-zip">⬇ ดาวน์โหลดซอร์สโค้ด (ZIP)</button><button data-a="dl-html">⬇ ดาวน์โหลดเกม (ไฟล์ HTML เดียว)</button></div></div>${back ? `<button class="pri" data-a="${back}">ย้อนกลับ</button>` : ''}</div>`;
  }
  ui.openSettings = (back = 'close') => { if (cur !== 'pause' && cur !== 'menu') open('settings', '', 'sm'); else { cur = 'settings'; } renderSettings(back); };
  const HELP = [['W A S D', 'เคลื่อนที่ (ตามทิศกล้อง)'], ['เมาส์', 'หมุนกล้อง (คลิกเพื่อล็อกเมาส์)'], ['ล้อเมาส์', 'ซูมกล้อง'], ['Q E C V X', 'สกิลของอุปกรณ์ที่ถือ'], ['G', 'ท่าไม้ตายของอุปกรณ์'], ['L', 'ล็อก / ปลดล็อกเมาส์'], ['M', 'เปิด / ปิดกระเป๋า'], ['Shift', 'วิ่งเร็ว'], ['Space', 'กระโดด'], ['R', 'ชักดาบ / เก็บดาบ'], ['F', 'โต้ตอบ / เก็บของ / เปิดประตู'], ['คลิกซ้าย', 'โจมตีและคอมโบ (กดค้าง = ชาร์จโจมตีหนัก)'], ['คลิกขวา', 'ป้องกัน (กดจังหวะแรก = Parry)'], ['Ctrl ซ้าย / Z', 'กลิ้งหลบ (มีช่วงอมตะ)'], ['Tab', 'ล็อกเป้าหมาย'], ['1 / 2', 'สลับอุปกรณ์หลัก/รอง'], ['3', 'ใช้ยาฟื้นฟูเลือด'], ['I / K / P', 'กระเป๋า / สกิล / สเตตัส'], ['ESC', 'เมนูพักเกม'], ['F3', 'ข้อมูล Performance']];
  ui.openHelp = (back = 'close') => { if (cur !== 'pause' && cur !== 'menu') open('help', '', 'sm'); else cur = 'help'; modal.innerHTML = `<div class="ui-panel">${head('วิธีเล่น')}<div class="help">${HELP.map(([k, v]) => `<div><kbd>${k}</kbd><span>${v}</span></div>`).join('')}</div><p class="hint">เป้าหมาย: เกิดที่บ้านพักนักล่า → เดินเข้าประตูมิติปลายห้อง → เลือกดันเจี้ยน → ต่อสู้ เก็บของ → กลับมาอัปเกรดแล้วท้าทายความยากที่สูงขึ้น<br>เคล็ดลับ: หลบ/ป้องกันตามจังหวะ ศัตรูจะมีแสงแดงเตือนก่อนโจมตี · บนมือถือใช้จอยสติ๊กซ้ายและปุ่มด้านขวา</p><button class="pri" data-a="${back}">ย้อนกลับ</button></div>`; };
  function renderSave(back = 'menuback') {
    const has = S.hasSave(); const sv = G.save;
    modal.innerHTML = `<div class="ui-panel sm">${head('จัดการเซฟ')}<div class="savebox"><div>${has ? `<b>เซฟปัจจุบัน</b>: Lv.${sv.lvl} · 🪙${fmtNum(sv.gold)} · ฆ่า ${sv.kills} ตัว · เคลียร์บอส ${sv.clears}` : 'ยังไม่มีไฟล์เซฟ'}</div>
    <div class="dl"><button data-a="exp">⬆ ส่งออกเซฟ (ไฟล์ JSON)</button><label class="filebtn">⬇ นำเข้าเซฟ<input type="file" id="impfile" accept=".json,application/json" hidden></label><button class="danger" data-a="delsave" ${has ? '' : 'disabled'}>🗑 ลบเซฟ</button></div><p class="hint">เกมบันทึกอัตโนมัติทุกครั้งที่เข้าบ้านพัก นอนบนเตียง หรือเมื่อปิดหน้าเว็บ</p></div><button class="pri" data-a="${back}">ย้อนกลับ</button></div>`;
  }

  // ---------- ผลลัพธ์ / ตาย / พร ----------
  ui.showResult = (o: any) => {
    const r = o.run; const items = r.items.slice().sort((a: S.Item, b: S.Item) => b.rarity - a.rarity).slice(0, 12);
    open('result', `<div class="res"><h1 class="vic">ภารกิจสำเร็จ!</h1><div class="sub">${esc(r.bossName || '')} ถูกสังหาร</div><div class="rg"><div><small>เวลา</small><b>${fmtTime(o.time)}</b></div><div><small>ศัตรูที่สังหาร</small><b>${r.kills}</b></div><div><small>ทองที่ได้</small><b>🪙${fmtNum(r.gold)}</b></div><div><small>เลเวล</small><b>${o.lvl0} ➜ ${o.lvl}</b></div></div>${r.newBest ? '<div class="nb">🏅 สถิติเวลาใหม่!</div>' : ''}<h3>ของที่ได้รับ</h3><div class="rit">${items.map((i: S.Item) => `<span style="color:${rc(i.rarity)}">${S.itemIcon(i)} ${esc(i.name)}${(i.qty || 0) > 1 ? ' ×' + i.qty : ''}</span>`).join('') || '<small>-</small>'}</div><div class="acts"><button class="pri" data-a="tolobby">🏠 กลับบ้านพัก</button>${r.mode === 'boss' ? '<button data-a="retry">⚔ สู้อีกครั้ง</button>' : ''}</div></div>`, 'res');
  };
  ui.showDeath = (o: any) => { open('death', `<div class="res"><h1 class="dead">คุณพ่ายแพ้</h1><div class="sub">เสียทอง 🪙${fmtNum(o.loss)} · ของที่เก็บมาแล้วยังอยู่ในกระเป๋า</div><div class="acts"><button class="pri" data-a="tolobby">🏠 กลับบ้านพักนักล่า</button></div></div>`, 'res'); };
  ui.pickBoon = (ids: string[], cb: (id: string) => void) => {
    ui.boonCb = cb; open('boon', `<div class="boonw"><h2>เลือกพรแห่งห้วงลึก</h2><div class="bcards">${ids.map((id) => { const b = BOONS.find((x) => x.id === id)!; return `<button class="bcard r${b.rar}" data-a="boon" data-id="${id}"><div class="bi">${b.icon}</div><b>${b.name}</b><small>${b.desc}</small>${(G.boons[id] || 0) ? `<em>ถือครอง ×${G.boons[id]}</em>` : ''}</button>`; }).join('')}</div></div>`, 'boon');
  };

  // ---------- เมนูหลัก ----------
  function showMenuBase() {
    cur = 'menu'; menu.classList.remove('hidden'); modal.classList.add('hidden'); modal.innerHTML = ''; G.uiOpen = false;
    const has = S.hasSave() && G.hasSave;
    menu.innerHTML = `<div class="mwrap"><div class="logo"><div class="l0">โลกแฟนตาซีแอ็กชัน 3 มิติ</div><h1>PAI <br>B</h1><div class="l1">นักล่าแห่งห้วงลึก</div></div>
    <div class="mbtns"><button data-a="m-continue" ${has ? '' : 'disabled'}><i></i>เล่นต่อ</button><button data-a="m-new"><i></i>เริ่มเกมใหม่</button><button data-a="m-settings"><i></i>ตั้งค่า</button><button data-a="m-help"><i></i>วิธีเล่น</button><button data-a="m-save"><i></i>จัดการเซฟ</button></div>
    <div class="mcmd"><input id="cmd-in" type="text" placeholder="พิมพ์คำสั่ง…" aria-label="ช่องคำสั่ง" maxlength="16" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"><button data-a="cmd-go">ตกลง</button></div>
    <div class="mfoot"><button data-a="dl-zip">⬇ ซอร์สโค้ด (ZIP)</button><button data-a="dl-html">⬇ ไฟล์เกม (HTML)</button><span>เล่นฟรี · ไม่ต้องสมัคร · บันทึกอัตโนมัติ · รองรับมือถือ</span></div></div><div class="mhint">ประตูมิติรออยู่ในบ้านพักนักล่า…</div><div style="position:fixed;top:max(10px,env(safe-area-inset-top));right:10px;display:flex;justify-content:flex-end;flex-wrap:wrap;gap:6px;z-index:5"><button data-a="share" style="padding:8px 12px;border-radius:18px;border:1px solid #e0b040;background:rgba(6,10,20,.88);color:#ffe9a8;font-size:13px;pointer-events:auto;touch-action:manipulation">🔗 แชร์เกม</button><button data-a="dl-patch" style="padding:8px 12px;border-radius:18px;border:1px solid #e0b040;background:rgba(6,10,20,.88);color:#ffe9a8;font-size:13px;pointer-events:auto;touch-action:manipulation">⬇ โค้ดอัปเดต (ZIP)</button></div>`;
  }
  // ---------- แอดมิน (ช่องคำสั่งหน้าเข้าเกม) ----------
  let adminPage: 'main' | 'power' = 'main';
  const renderAdmin = () => { modal.innerHTML = `<div class="ui-panel sm">${head('🛠 เมนูแอดมิน')}${adminHtml(adminPage)}</div>`; };
  const runCommand = () => {
    const input = $('#cmd-in', menu) as HTMLInputElement | null; if (!input) return;
    if (!isAdminCode(input.value)) { if (input.value.trim()) ui.toast('ไม่รู้จักคำสั่งนี้', 'warn'); input.value = ''; return; }
    input.blur(); menu.classList.add('hidden'); adminPage = 'main'; open('admin', '', 'sm'); renderAdmin();
  };
  menu.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && (ev.target as HTMLElement).id === 'cmd-in') { ev.preventDefault(); runCommand(); } });
  // กดเลข 1–4 แทนการคลิกได้
  window.addEventListener('keydown', (ev) => {
    if (cur !== 'admin' || ev.repeat || !/^[1-9]$/.test(ev.key)) return;
    (modal.querySelectorAll('.menulist button')[+ev.key - 1] as HTMLButtonElement | undefined)?.click();
  });
  ui.showMenu = () => { showMenuBase(); }; ui.hideMenu = () => { menu.classList.add('hidden'); cur = ''; G.uiOpen = false; modal.classList.add('hidden'); };

  // ---------- Downloads ----------
  const dlBlob = (blob: Blob, name: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); };
  const downloadZip = async () => {
    ui.toast('กำลังสร้างไฟล์ ZIP…'); const zip = new JSZip();
    let files: Record<string, string>;
    try { files = await collectSources(); } catch { ui.toast('โหลดซอร์สโค้ดไม่สำเร็จ', 'bad'); return; }
    for (const p in files) zip.file(p.replace(/^\//, ''), files[p]);
    zip.file('README.txt', 'PAI B — นักล่าแห่งห้วงลึก\n\nวิธีรัน:\n  npm install\n  npm run dev      # เปิดเกมโหมดพัฒนา\n  npm run build    # สร้างไฟล์ dist/index.html (ไฟล์เดียว เล่นได้ทันที)\n\nใช้ Three.js + TypeScript + Vite\nข้อมูลสมดุลทั้งหมดอยู่ที่ src/game/data.ts\n');
    const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' }); dlBlob(blob, 'pai-b-source.zip'); ui.toast('ดาวน์โหลดซอร์สโค้ดแล้ว', 'good');
  };
  const downloadHtml = async () => {
    if (!SINGLE_FILE) { ui.toast('เวอร์ชันเซิร์ฟเวอร์สร้างไฟล์ HTML เดี่ยวไม่ได้ — ใช้ปุ่มดาวน์โหลดซอร์สแทน', 'warn'); return; }
    try { const r = await fetch(location.href.split('#')[0]); const t = await r.text(); dlBlob(new Blob([t], { type: 'text/html' }), 'pai-b.html'); }
    catch { dlBlob(new Blob(['<!doctype html>\n' + document.documentElement.outerHTML], { type: 'text/html' }), 'pai-b.html'); }
    ui.toast('ดาวน์โหลดไฟล์เกมแล้ว — เปิดไฟล์ HTML ได้ทันที', 'good');
  };

  // ---------- ตัวจัดการคลิก ----------
  const doEquip = (id: string) => {
    const s = G.save; const f = findItem(id); if (!f || f.from !== 'inv') return; const it = f.it; if (s.lvl < req(it)) { ui.toast('เลเวลไม่พอ (ต้องการ Lv.' + req(it) + ')', 'bad'); return; }
    const slot = S.slotFor(it, s); if (!slot) return; const old = s.eq[slot]; s.inv.splice(s.inv.indexOf(it), 1); s.eq[slot] = it; if (old) s.inv.push(old);
    G.recalc(); sfx('draw'); invSel = it.id; if (slot === 'weapon') { G.activeSlot = 1; }
  };
  const doSell = (it: S.Item) => { if (it.locked || it.fav) return; G.addGold(S.sellPrice(it)); const s = G.save; s.inv.splice(s.inv.indexOf(it), 1); sfx('coin'); };
  document.addEventListener('click', (ev) => {
    const t = (ev.target as HTMLElement).closest('[data-a]') as HTMLElement | null; if (!t) return;
    const a = t.dataset.a!, id = t.dataset.id || '', v = t.dataset.v || ''; const s = G.save; initAudio();
    switch (a) {
      case 'close': closeModal(); if (G.mode === 'menu') showMenuBase(); break;
      case 'menuback': showMenuBase(); break;
      case 'm-continue': G.startFromMenu(false); break; case 'm-new': if (S.hasSave() && !confirm('เริ่มเกมใหม่จะลบเซฟเดิม ต้องการดำเนินการต่อหรือไม่?')) break; G.startFromMenu(true); break;
      case 'm-settings': menu.classList.add('hidden'); open('settings', '', 'sm'); renderSettings('m-back'); break;
      case 'm-help': menu.classList.add('hidden'); ui.openHelp('m-back'); break;
      case 'm-save': menu.classList.add('hidden'); open('savem', '', 'sm'); renderSave('m-back'); break;
      case 'cmd-go': runCommand(); break;
      case 'adm': if (cur !== 'admin') break; adminPage = adminAction(id, v); renderAdmin(); break;
      case 'm-back': cur = ''; modal.classList.add('hidden'); modal.innerHTML = ''; G.uiOpen = false; showMenuBase(); break;
      case 'open-inv': if (cur === 'pause') { G.paused = false; closeModal(); } if (!G.uiOpen) ui.openInventory(); else ui.openInventory(); break;
      case 'open-skills': if (!G.uiOpen) ui.openSkills(); break; case 'open-stats': if (!G.uiOpen) ui.openStats(); break;
      case 'pause': if (!G.uiOpen) ui.openPause(); break;
      case 'open-settings': ui.openSettings('pausebk'); break; case 'open-help': ui.openHelp('pausebk'); break;
      case 'pausebk': closeModal(); ui.openPause(); break;
      case 'leave': closeModal(); G.returnToLobby(); break; case 'gomenu': closeModal(); G.goMenu(); break; case 'save': G.saveGame(); ui.toast('บันทึกเกมแล้ว 💾', 'good'); break;
      case 'tolobby': closeModal(true, true); G.returnToLobby(); break; case 'retry': if (G.run) G.run.leaving = true; closeModal(true, true); G.retryBoss(); break;
      case 'skill': useSkill(+t.dataset.i!); break;
      case 'armory': if (G.mode !== 'lobby') { ui.toast('ซื้ออุปกรณ์ได้ที่บ้านพักเท่านั้น', 'warn'); break; } open('armory', '', 'wide'); renderArmory(); break;
      case 'armback': cur = 'inv'; renderInv(); break;
      case 'buyw': {
        if (performance.now() < buyLock || G.mode !== 'lobby' || !WEAPON_KEYS.includes(v as WeaponType)) break;
        const price = weaponPrice(s.lvl); if (s.gold < price) { ui.toast('ทองไม่พอ', 'bad'); break; }
        if (s.inv.length >= CFG.invSize) { ui.toast('กระเป๋าเต็ม', 'bad'); break; }
        buyLock = performance.now() + 500;
        const it = S.makeItem({ type: 'weapon', lvl: s.lvl, rarity: 0, fixed: true, wtype: v as WeaponType, name: weaponDef(v as WeaponType).names[0] });
        s.gold -= price; S.addToInv(s, it); G.saveGame(); sfx('coin'); ui.toast(`ได้รับ ${it.name}`, 'good'); renderArmory(); break;
      } case 'potion': G.usePotion(); break; case 'swapw': G.swapWeapon(G.activeSlot === 2 ? 1 : 2); break;
      // กระเป๋า
      case 'sel': { const found = findItem(id); if (!found) break; sfx('click'); if (cur === 'inv') { if (invSel === id && found.from === 'inv' && canEquip(found.it) && t.classList.contains('sel')) { /* double-click equip */ doEquip(id); } invSel = id; renderInv(); } else if (cur === 'sto') { stoSel = id; renderSto(); } else if (cur === 'forge') { forgeSel = id; renderForge(); } break; }
      case 'equip': doEquip(id); renderInv(); break;
      case 'unequip': { const f = findItem(id); if (f && f.from.startsWith('eq:')) { if (s.inv.length >= CFG.invSize) { ui.toast('กระเป๋าเต็ม', 'bad'); break; } s.eq[f.from.slice(3)] = null; s.inv.push(f.it); G.recalc(); sfx('draw'); renderInv(); } break; }
      case 'usepot': G.usePotion(); renderInv(); break;
      case 'sell': { const f = findItem(id); if (f) { doSell(f.it); invSel = ''; renderInv(); } break; }
      case 'dismantle': { const f = findItem(id); if (f && !f.it.locked && !f.it.fav && f.from === 'inv') { s.inv.splice(s.inv.indexOf(f.it), 1); const n = 1 + f.it.rarity + Math.floor(f.it.enh / 3); S.addToInv(s, S.matItem('dust', n)); if (f.it.rarity >= 3 && Math.random() < 0.5) S.addToInv(s, S.matItem('ore', 1 + Math.floor(f.it.rarity / 2))); ui.toast(`ย่อยสลาย → ผงเวทห้วงลึก ×${n}`); sfx('enh'); invSel = ''; renderInv(); } break; }
      case 'lock': { const f = findItem(id); if (f) { f.it.locked = !f.it.locked; renderInv(); } break; }
      case 'fav': { const f = findItem(id); if (f) { f.it.fav = !f.it.fav; renderInv(); } break; }
      case 'filter': invFilter = v; renderInv(); break;
      case 'sort': { const key = v as SortKey; if (invSort === key) invSortDir = invSortDir === 'desc' ? 'asc' : 'desc'; else { invSort = key; invSortDir = 'desc'; } renderInv(); break; }
      case 'sortdir': invSortDir = invSortDir === 'desc' ? 'asc' : 'desc'; renderInv(); break;
      case 'sortapply': { const n = applySortPermanent(s, invSort, invSortDir); invSort = 'none'; G.saveGame(); ui.toast(`บันทึกลำดับไอเทมแล้ว ${n} ชิ้น`, 'good'); renderInv(); break; }
      case 'autoequip': { const mode = v as EquipMode; const result = autoEquipBest(s, mode, G.boons || {}); G.recalc(); G.saveGame(); const lines = equipSummaryLines(result); ui.toast(lines.join(' · '), result.changes.length ? 'good' : ''); if (result.changes.length) sfx('draw'); invSel = ''; renderInv(); break; }
      case 'bulkopen': { const first = rarityCounts(s).find((x) => x.deletable > 0); bulkRarity = first?.rarity ?? 0; open('invdel', '', 'sm'); renderBulkDelete(); break; }
      case 'bulkselect': { const n = Number(v); if (Number.isInteger(n) && n >= 0 && n < RARITIES.length) { bulkRarity = n; renderBulkDelete(); } break; }
      case 'bulkback': cur = 'inv'; renderInv(); break;
      case 'bulkconfirm': { const plan = planBulkDelete(s, bulkRarity); if (!plan.items.length) { ui.toast('ไม่มีไอเทมที่ลบได้ในระดับนี้', 'bad'); renderBulkDelete(); break; } const result = executeBulkDelete(s, bulkRarity); G.saveGame(); sfx('click'); ui.toast(`ลบไอเทม ${result.deleted} ชิ้น · ข้าม ${result.skipped} ชิ้น`, 'good'); cur = 'inv'; invSel = ''; renderInv(); break; }
      case 'open-forge': ui.openForge(); break;
      case 'sellcommon': { let n = 0, g = 0; for (const it of s.inv.slice()) if (it.rarity === 0 && canEquip(it) && !it.locked && !it.fav) { g += S.sellPrice(it); G.addGold(S.sellPrice(it)); s.inv.splice(s.inv.indexOf(it), 1); n++; } ui.toast(n ? `ขายของสามัญ ${n} ชิ้น ได้ 🪙${fmtNum(g)}` : 'ไม่มีของสามัญให้ขาย'); if (n) sfx('coin'); renderInv(); break; }
      case 'pvarm': ui.previewArmed = !ui.previewArmed; renderInv(); break;
      case 'stomove': { const f = findItem(id); if (!f) break; if (f.from === 'inv') { if (s.storage.length >= 120) { ui.toast('คลังเต็ม', 'bad'); break; } s.inv.splice(s.inv.indexOf(f.it), 1); s.storage.push(f.it); } else { if (!S.addToInv(s, f.it)) { ui.toast('กระเป๋าเต็ม', 'bad'); break; } s.storage.splice(s.storage.indexOf(f.it), 1); } stoSel = ''; sfx('click'); renderSto(); break; }
      // ตีบวก
      case 'ftab': forgeTab = v; renderForge(); break;
      case 'enhance': { const f = forgeSel ? findItem(forgeSel) : null; if (!f) break; const it = f.it; const result = performEnhance(s, it); if (result.status === 'success') { sfx('enh'); ui.toast(`ตีบวกสำเร็จ! ${it.name} +${result.enh}`, 'good'); G.flashScreen('#ffd34a'); } else if (result.status === 'fail') { sfx('fail'); ui.toast('ตีบวกล้มเหลว (ไอเทมไม่เสียหาย)', 'bad'); } else if (result.status === 'nogold') ui.toast('เงินไม่เพียงพอ', 'bad'); else if (result.status === 'noore') ui.toast('หินตีบวกไม่เพียงพอ', 'bad'); else if (result.status === 'maxed') ui.toast('อุปกรณ์ถึงระดับสูงสุดแล้ว', 'bad'); else ui.toast('ไอเทมนี้ไม่สามารถตีบวกได้', 'bad'); G.recalc(); G.saveGame(); renderForge(); break; }
      case 'reroll': { const f = forgeSel ? findItem(forgeSel) : null; if (!f) break; const rg = Math.round(f.it.price * 1.5); if (s.gold < rg || S.countOf(s, 'dust') < 2) break; s.gold -= rg; S.consume(s, 'dust', 2); S.rerollAffixes(f.it); sfx('enh'); ui.toast('สุ่มออปชั่นใหม่แล้ว', 'good'); G.recalc(); renderForge(); break; }
      case 'evolve': { const f = forgeSel ? findItem(forgeSel) : null; if (!f) break; const it = f.it; const eg = Math.round(it.price * 3 + 500); if (it.enh < 10 || it.rarity >= 7 || s.gold < eg || S.countOf(s, 'core') < 3) break; s.gold -= eg; S.consume(s, 'core', 3); it.rarity++; it.atk = Math.round(it.atk * 1.35); it.def = Math.round(it.def * 1.35); it.hp = Math.round(it.hp * 1.35); it.enh = 5; it.price = Math.round(it.price * 2.2); if (!it.passive && it.type === 'weapon') it.passive = S.pick(Object.keys(PASSIVES)); while (Object.keys(it.mods).length < RARITIES[it.rarity].affixes) { S.rerollAffixes(it); break; } sfx('legend'); ui.toast(`วิวัฒนาการสำเร็จ! → ${RARITIES[it.rarity].name}`, 'rare'); G.flashScreen('#ffe9a0'); G.recalc(); renderForge(); break; }
      case 'craft': { if (v === 'pot1' || v === 'pot5') { const n = v === 'pot1' ? 1 : 5; if (S.countOf(s, 'herb') < 2 * n || s.gold < 30 * n) break; S.consume(s, 'herb', 2 * n); s.gold -= 30 * n; S.addToInv(s, S.potionItem(n)); } else if (v === 'buy1' || v === 'buy5') { const n = v === 'buy1' ? 1 : 5; if (s.gold < POTION_PRICE * n) break; s.gold -= POTION_PRICE * n; if (!S.addToInv(s, S.potionItem(n))) { s.gold += POTION_PRICE * n; ui.toast('กระเป๋าเต็ม', 'bad'); break; } } else if (v === 'ore1') { if (S.countOf(s, 'dust') < 3 || s.gold < 50) break; S.consume(s, 'dust', 3); s.gold -= 50; S.addToInv(s, S.matItem('ore', 1)); } sfx('potion'); renderAlch(); break; }
      case 'sktab': skTab = v as 'weapon' | 'power'; renderSkills(); break;
      case 'skup': { if (s.skillPts > 0 && (s.skillLv[id] || 1) < 10) { s.skillPts--; s.skillLv[id] = (s.skillLv[id] || 1) + 1; sfx('levelup'); renderSkills(); } break; }
      case 'stsel': stSel = v; renderStats(); break;
      case 'stq': {
        const cur0 = parseAmount(($('#st-amt', modal) as HTMLInputElement).value, Number.MAX_SAFE_INTEGER);
        const next = v === 'max' ? s.statPts : Math.min(s.statPts, (cur0.ok ? cur0.n : 0) + Number(v));
        setAmount(next > 0 ? String(next) : ''); break;
      }
      case 'stconf': {
        if (performance.now() < stLockUntil) break;
        const inp = $('#st-amt', modal) as HTMLInputElement | null; if (!inp) break;
        const r = applyStat(s, stSel, inp.value); if (!r.ok) { updateStatPreview(); break; }
        stLockUntil = performance.now() + 500; // กันกดรัว
        G.recalc(); G.saveGame(); sfx('levelup'); ui.toast(`อัป ${STAT_INFO[stSel].name} +${r.n} แล้ว`, 'good'); renderStats(); break;
      }
      case 'stcancel': setAmount(''); break;
      case 'streset': { const c = s.lvl * 100; if (s.gold < c) break; s.gold -= c; let tot = 0; for (const k in s.stats) { tot += s.stats[k]; s.stats[k] = 0; } s.statPts += tot; G.recalc(); G.saveGame(); sfx('enh'); renderStats(); break; }
      case 'hair': s.hair = +v; G.refreshAppearance(); renderMirror(); break; case 'cape': s.cape = +v; G.refreshAppearance(); renderMirror(); break;
      case 'dgmode': dgMode = v; renderDungeon(); break; case 'dgdiff': dgDiff = +v; renderDungeon(); break; case 'dgboss': dgBoss = v; renderDungeon(); break;
      case 'dggo': closeModal(); G.startRun(dgMode, dgDiff, dgMode === 'boss' ? dgBoss : 'boss_abyss'); break;
      case 'quality': G.applyQuality(+v); renderSettings(cur === 'settings' && G.mode === 'menu' ? 'm-back' : 'pausebk'); break;
      case 'model': G.setHeroModel(v); renderSettings(setBack); break;
      case 'boon': { const cb = ui.boonCb; closeModal(true, true); cb?.(id); break; }
      case 'dl-zip': downloadZip(); break; case 'dl-patch': void downloadPatch(); break; case 'share': void shareGame(); break; case 'dl-html': downloadHtml(); break;
      case 'exp': dlBlob(new Blob([JSON.stringify(G.save)], { type: 'application/json' }), 'pai-b-save.json'); ui.toast('ส่งออกเซฟแล้ว'); break;
      case 'delsave': if (confirm('ลบเซฟทั้งหมด? ไม่สามารถกู้คืนได้')) { S.deleteSave(); G.hasSave = false; G.save = S.defaultSave(); ui.toast('ลบเซฟแล้ว'); renderSave('m-back'); } break;
    }
  });
  document.addEventListener('change', (ev) => {
    const t = ev.target as HTMLInputElement; const st = G.save.settings;
    if (t.id === 'impfile' && t.files?.[0]) { t.files[0].text().then((txt) => { try { const o = JSON.parse(txt); if (!o.lvl) throw 0; localStorage.setItem('abyss_hunter_save_v1', txt); const sv = S.loadSave(); if (sv) { G.save = sv; G.hasSave = true; G.recalc(true); ui.toast('นำเข้าเซฟสำเร็จ — กด เล่นต่อ', 'good'); } } catch { ui.toast('ไฟล์เซฟไม่ถูกต้อง', 'bad'); } }); }
    if (t.id === 's-shake') st.shake = t.checked; if (t.id === 's-music') { st.music = t.checked; setMusic(t.checked); } if (t.id === 's-fps') { st.fps = t.checked; ui.perf(t.checked); }
    if (t.id === 's-touch') ui.showTouch(t.checked);
  });
  document.addEventListener('input', (ev) => {
    const t = ev.target as HTMLInputElement; const st = G.save.settings;
    if (t.id === 's-sens') { st.sens = +t.value; $('#s-sensv')!.textContent = t.value; } if (t.id === 's-fov') { st.fov = +t.value; $('#s-fovv')!.textContent = t.value; } if (t.id === 's-vol') { st.volume = +t.value; setVolume(st.volume); $('#s-volv')!.textContent = t.value; }
  });
  // หมุนตัวละครพรีวิว
  document.addEventListener('mousedown', (ev) => { if ((ev.target as HTMLElement).closest('#pvhole')) G.preview.drag = true; });
  window.addEventListener('mouseup', () => { if (G.preview) G.preview.drag = false; });
  window.addEventListener('mousemove', (ev) => { if (G.preview?.drag) G.preview.rot += ev.movementX * 0.012; });
  modal.addEventListener('dblclick', (ev) => { const t = (ev.target as HTMLElement).closest('.slot[data-id]') as HTMLElement | null; if (t && cur === 'inv') { const f = findItem(t.dataset.id!); if (f?.from === 'inv' && canEquip(f.it)) { doEquip(f.it.id); renderInv(); } } });

  buildTouch(el, ui);
  return ui;
}

function buildTouch(el: HTMLElement, ui: any) {
  const t = $('#touch', el)!;
  t.innerHTML = `<div id="joy"><div id="knob"></div></div>
  <div id="tbtns"><button data-t="attack" class="b big">⚔</button><button data-t="block" class="b">🛡</button><button data-t="dodge" class="b">🌀</button><button data-t="jump" class="b">⤒</button><button data-t="interact" class="b">F</button><button data-t="draw" class="b">R</button><button data-t="sprint" class="b">»</button><button data-t="lock" class="b">◎</button><button data-t="potion" class="b">🧪</button><button data-t="wskill" class="b"><span class="ic"></span><span class="cd"></span><span class="ct"></span></button></div>
  <div id="tskills"><button data-sk="0">Q</button><button data-sk="1">E</button><button data-sk="2">C</button><button data-sk="3">V</button><button data-sk="4">X</button></div>`;
  const joy = $('#joy', t)!, knob = $('#knob', t)!; let jid = -1, jc = { x: 0, y: 0 }; const R = 52;
  const jm = (x: number, y: number) => { let dx = x - jc.x, dy = y - jc.y; const d = Math.hypot(dx, dy); if (d > R) { dx = (dx / d) * R; dy = (dy / d) * R; } knob.style.transform = `translate(${dx}px,${dy}px)`; G.input.mx = dx / R; G.input.my = -dy / R; };
  joy.addEventListener('touchstart', (e) => { e.preventDefault(); const tc = e.changedTouches[0]; jid = tc.identifier; const r = joy.getBoundingClientRect(); jc = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; jm(tc.clientX, tc.clientY); }, { passive: false });
  window.addEventListener('touchmove', (e) => { for (const tc of Array.from(e.changedTouches)) { if (tc.identifier === jid) { jm(tc.clientX, tc.clientY); e.preventDefault(); } else if (tc.identifier === lookId) { G.camRotate((tc.clientX - lx) * 1.6, (tc.clientY - ly) * 1.6); lx = tc.clientX; ly = tc.clientY; e.preventDefault(); } } }, { passive: false });
  const endJ = (e: TouchEvent) => { for (const tc of Array.from(e.changedTouches)) { if (tc.identifier === jid) { jid = -1; knob.style.transform = ''; G.input.mx = G.input.my = 0; } if (tc.identifier === lookId) lookId = -1; } };
  window.addEventListener('touchend', endJ); window.addEventListener('touchcancel', endJ);
  let lookId = -1, lx = 0, ly = 0;
  document.body.addEventListener('touchstart', (e) => {
    if (!document.body.classList.contains('touch')) { if ((e.target as HTMLElement).closest('#ui')) { G.input.touch = true; ui.showTouch(true); } else if (!G.input.touch) { G.input.touch = true; ui.showTouch(true); } }
    if (G.uiOpen || G.paused) return;
    for (const tc of Array.from(e.changedTouches)) { const tg = tc.target as HTMLElement; if (tg.closest('#touch') || tg.closest('.ui-panel') || tg.closest('#hud button') || tg.closest('.sk')) continue; if (tc.clientX > innerWidth * 0.3 && lookId < 0) { lookId = tc.identifier; lx = tc.clientX; ly = tc.clientY; } }
  }, { passive: true });
  for (const b of Array.from(t.querySelectorAll('[data-t]')) as HTMLElement[]) {
    const n = b.dataset.t!; const dn = (e: Event) => { e.preventDefault(); initAudio(); b.classList.add('on'); if (n === 'draw') { toggleWeapon(); return; } if (n === 'lock') { toggleLock(); return; } if (n === 'interact') { G.interact(); return; } if (n === 'potion') { G.usePotion(); return; } if (n === 'wskill') { useSkill(5); return; } G.act?.(n, true); };
    const up = (e: Event) => { e.preventDefault(); b.classList.remove('on'); if (['attack', 'block', 'sprint'].includes(n)) G.act?.(n, false); };
    b.addEventListener('touchstart', dn, { passive: false }); b.addEventListener('touchend', up, { passive: false }); b.addEventListener('touchcancel', up, { passive: false });
  }
  for (const b of Array.from(t.querySelectorAll('[data-sk]')) as HTMLElement[]) b.addEventListener('touchstart', (e) => { e.preventDefault(); useSkill(+b.dataset.sk!); }, { passive: false });
  if (matchMedia('(pointer: coarse)').matches) { G.input.touch = true; document.body.classList.add('touch'); }
  void attackPressed;
}
