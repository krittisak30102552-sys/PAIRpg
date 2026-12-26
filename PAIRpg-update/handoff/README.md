# PAI B v6 — วิธีนำขึ้น repo

แทนไฟล์ `fix-bugs-and-upgrade-pairpg.zip` ที่ root ของ repo ด้วยไฟล์ชื่อเดียวกันในโฟลเดอร์นี้ แล้ว push ขึ้น main
(workflow เดิมจะ build และ deploy GitHub Pages ให้เอง ไม่ต้องแก้ deploy.yml)

- โหมดทดสอบ: เติม `?debug=1` ท้าย URL
- Model Viewer: เติม `?viewer=1` (เวอร์ชัน Next.js ใช้ `/viewer`)
- เซฟเดิมโหลดได้ (เพิ่มเฉพาะฟิลด์ `power`, `powers`, `pending`)
