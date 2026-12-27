import type { NextConfig } from "next";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

// สร้างข้อมูลปุ่ม "โค้ดอัปเดต (ZIP)" จากไฟล์ใน update-files.json ทุกครั้งที่ build/dev
execFileSync(process.execPath, [join(process.cwd(), "scripts/make-update.mjs")], { stdio: "inherit" });

// GitHub Pages: ตั้ง NEXT_PUBLIC_BASE_PATH=/PAIRpg ตอน build (workflow ทำให้แล้ว)
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  // ปกติ export เป็นเว็บสแตติกเสมอ; ตั้ง PREVIEW_SERVER=1 เฉพาะเครื่องที่ต้องรันด้วย next start
  output: process.env.PREVIEW_SERVER ? undefined : "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
