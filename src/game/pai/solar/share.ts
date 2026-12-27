// ดาวน์โหลด ZIP เฉพาะโค้ดอัปเดตล่าสุด และแชร์ลิงก์เกม
import JSZip from 'jszip';
import { G } from '../../core';
import { FILES } from './patchData';

const README = `PAI B — อัปเดต SENTRY: THE POWER OF ONE MILLION SUNS
ZIP นี้มีเฉพาะไฟล์ที่เพิ่ม/แก้ไข

วิธีใช้: แตกไฟล์ทับที่ root ของ repo PAIRpg (โครงสร้างโฟลเดอร์ src/game/... ตรงกัน)
แล้วรัน  npm ci  และ  npm run build  จากนั้น push ขึ้น main

ควรสำรองหรือสร้าง branch ก่อน เพราะไฟล์ moves.ts, playerPower.ts, boss.ts, game.ts, ui.ts จะถูกเขียนทับ
`;

export async function downloadPatch() {
  G.ui.toast('กำลังสร้าง ZIP อัปเดต…');
  try {
    const zip = new JSZip();
    for (const p in FILES) zip.file(p, FILES[p]);
    zip.file('src/game/pai/solar/patchData.ts', '// สร้างอัตโนมัติ\nexport const FILES: Record<string, string> = ' + JSON.stringify(FILES) + ';\n');
    zip.file('README-SENTRY-UPDATE.txt', README);
    const a = document.createElement('a'); a.href = URL.createObjectURL(await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })); a.download = 'pai-b-sentry-update.zip';
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    G.ui.toast('ดาวน์โหลดโค้ดอัปเดตแล้ว', 'good');
  } catch { G.ui.toast('สร้าง ZIP ไม่สำเร็จ', 'bad'); }
}

export async function shareGame() {
  const u = new URL(location.href); u.hash = ''; u.searchParams.delete('debug'); u.searchParams.delete('viewer');
  const url = u.toString();
  if (!/^https?:/.test(url)) { G.ui.toast('ไฟล์นี้เปิดจากเครื่อง — อัปขึ้นเว็บก่อนจึงแชร์ลิงก์ได้', 'warn'); return; }
  if (navigator.share) {
    try { await navigator.share({ title: 'PAI B — SENTRY', text: 'มาเล่น PAI B กัน!', url }); return; }
    catch (e) { if ((e as Error).name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); G.ui.toast('คัดลอกลิงก์เกมแล้ว — วางส่งให้เพื่อนได้เลย', 'good'); }
  catch { window.prompt('คัดลอกลิงก์นี้เพื่อแชร์', url); }
}
