import { readFileSync, writeFileSync } from 'node:fs';

function replaceOnce(path, before, after) {
  const source = readFileSync(path, 'utf8');
  if (source.includes(after)) return;
  const count = source.split(before).length - 1;
  if (count !== 1) {
    throw new Error(path + ': expected one source match, found ' + count);
  }
  writeFileSync(path, source.replace(before, after));
}

function replaceAllIfPresent(path, before, after) {
  const source = readFileSync(path, 'utf8');
  if (!source.includes(before)) return;
  writeFileSync(path, source.replaceAll(before, after));
}

// The user-provided optimized source already contains the rendering, collision,
// particle, and memory improvements. This script only applies PAI B branding
// and the final ESC/pointer-lock safety patch to the original UI module.
replaceOnce(
  'index.html',
  '<title>ABYSS HUNTER — นักล่าแห่งห้วงลึก</title>',
  '<title>PAI B — นักล่าแห่งห้วงลึก</title>',
);

replaceAllIfPresent('src/game/ui.ts', '<h1>ABYSS<br>HUNTER</h1>', '<h1>PAI<br>B</h1>');
replaceAllIfPresent('src/game/ui.ts', 'ABYSS HUNTER — นักล่าแห่งห้วงลึก', 'PAI B — นักล่าแห่งห้วงลึก');
replaceAllIfPresent('src/game/ui.ts', "'abyss-hunter-source.zip'", "'pai-b-source.zip'");
replaceAllIfPresent('src/game/ui.ts', "'abyss-hunter.html'", "'pai-b.html'");
replaceAllIfPresent('src/game/ui.ts', "'abyss-hunter-save.json'", "'pai-b-save.json'");

replaceOnce(
  'src/game/ui.ts',
  "  ui.requestLock = () => { if (G.input.touch || G.input.dragMode || G.uiOpen || G.paused) return;",
  "  ui.requestLock = () => { if (G.mode === 'menu' || G.input.touch || G.input.dragMode || G.uiOpen || G.paused) return;",
);

replaceOnce(
  'src/game/ui.ts',
  "  const closeModal = () => { if (!cur) return; cur = ''; modal.classList.add('hidden'); modal.innerHTML = ''; G.uiOpen = false; G.paused = false; ui.previewArmed = false; if (G.cine?.kind === 'portal') G.cine = null; ui.requestLock(); };",
  "  const closeModal = (relock = true) => { if (!cur) return; cur = ''; modal.classList.add('hidden'); modal.innerHTML = ''; G.uiOpen = false; G.paused = false; ui.previewArmed = false; G.input.keys.clear(); G.input.attackHeld = false; G.input.blockHeld = false; if (G.cine?.kind === 'portal') G.cine = null; if (relock) ui.requestLock(); };",
);

replaceOnce(
  'src/game/ui.ts',
  "  ui.escape = () => { if (G.mode === 'menu') { if (cur) { closeModal(); showMenuBase(); } return; } if (cur === 'pause') { closeModal(); return; } if (cur) { closeModal(); return; } if (G.mode === 'lobby' || G.mode === 'dungeon') ui.openPause(); };",
  [
    "  ui.escape = () => {",
    "    if (G.mode === 'menu') { if (cur) { closeModal(false); showMenuBase(); } return; }",
    "    if (cur === 'pause') { closeModal(false); return; }",
    "    if (cur) { closeModal(false); return; }",
    "    if (G.mode === 'lobby' || G.mode === 'dungeon') ui.openPause();",
    "  };",
  ].join('\n'),
);

replaceOnce(
  'src/game/game.ts',
  "if (c === 'Escape') { G.ui.escape(); return; }",
  "if (c === 'Escape') { ev.preventDefault(); ev.stopPropagation(); G.ui.escape(); return; }",
);

console.log('PAI B optimized source merged: branding and ESC safety patch applied.');
