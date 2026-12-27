// สร้างข้อมูลของปุ่ม "โค้ดอัปเดต (ZIP)" จากไฟล์จริงตามรายชื่อใน update-files.json
// next.config.ts เรียกให้ทุกครั้งที่ build/dev — อัปเดตครั้งหน้าแค่แก้รายชื่อไฟล์ใน update-files.json
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const { title, notes, files } = JSON.parse(read('update-files.json'));

const data = {};
for (const p of files) data[p] = read(p); // ไฟล์ในรายชื่อหายไป = build ล้มทันที ไม่ปล่อย ZIP ที่ไม่ครบ
const readme = `${title}
ZIP นี้มีเฉพาะไฟล์ที่เพิ่ม/แก้ไขในอัปเดตล่าสุด

สิ่งที่เปลี่ยน
${notes.map((n) => '- ' + n).join('\n')}

ไฟล์ (${files.length})
${files.map((f) => '- ' + f).join('\n')}

วิธีใช้: แตกไฟล์ทับที่ root ของ repo PAIRpg (ควรสร้าง branch สำรองก่อน)
แล้วรัน  npm ci  และ  npm run build  จากนั้น push ขึ้น main
`;

const out = join(root, 'src/game/pai/solar/patchData.ts');
const next = '// สร้างอัตโนมัติโดย scripts/make-update.mjs — อย่าแก้ด้วยมือ\n'
  + 'export const README = ' + JSON.stringify(readme) + ';\n'
  + 'export const FILES: Record<string, string> = ' + JSON.stringify(data) + ';\n';
let prev = '';
try { prev = readFileSync(out, 'utf8'); } catch { /* ยังไม่มีไฟล์ */ }
if (prev !== next) writeFileSync(out, next);
