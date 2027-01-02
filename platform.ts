// จุดเดียวที่ต่างกันระหว่างบิลด์ Next.js และ Vite (GitHub Pages)
/** ซอร์สสำหรับปุ่มดาวน์โหลด ZIP */
let BASE = '';
try { BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? ''; } catch { /* บิลด์ Vite ไม่มี process */ }
export async function collectSources(): Promise<Record<string, string>> {
  const r = await fetch(BASE + '/api/source');
  if (!r.ok) throw new Error('โหลดซอร์สไม่สำเร็จ');
  return r.json();
}
/** เวอร์ชันเว็บเซิร์ฟเวอร์สร้างไฟล์ HTML ไฟล์เดียวไม่ได้ */
export const SINGLE_FILE = false;
export const VIEWER_URL = BASE + '/viewer/';
