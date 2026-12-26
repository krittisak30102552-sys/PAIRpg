import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

export const dynamic = "force-static";

/** ซอร์สของตัวเกม (เฉพาะ src/game) สำหรับปุ่มดาวน์โหลด ZIP ในเกม */
export async function GET() {
  const root = path.join(process.cwd(), "src", "game");
  const out: Record<string, string> = {};
  const walk = async (dir: string) => {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) await walk(full);
      else if (e.name.endsWith(".ts")) out[`src/game/${path.relative(root, full)}`] = await readFile(full, "utf8");
    }
  };
  await walk(root);
  return Response.json(out);
}
