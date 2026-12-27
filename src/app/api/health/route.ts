// ใช้ตรวจว่าเซิร์ฟเวอร์พรีวิวขึ้นแล้ว — เป็นไฟล์สแตติก จึงไม่ขวางการ export ขึ้น GitHub Pages
export const dynamic = "force-static";

export function GET() {
  return Response.json({ ok: true });
}
