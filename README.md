# พุดดิ้ง (Stash)

ที่ฝากของส่วนตัว เปิดต่อได้ทุกเครื่อง: ข้อความ รูป GIF ลิงก์ โน๊ต ชั้นหนังสือ/อนิเมะ และตู้รหัส

- Nuxt 4 (ปิด SSR) + Tailwind 4 + shadcn-vue ขึ้น GitHub Pages ผ่าน GitHub Actions เมื่อ push เข้า `main`
- ทุกอย่างเข้ารหัสในเครื่อง (Argon2id + AES-256-GCM) ก่อนส่งไปเก็บใน Google Sheet / Drive ผ่าน Apps Script
- ลืมรหัสพุดดิ้งหรือรหัสหลักของตู้ = เปิดไม่ได้อีก ไม่มีทางกู้

```bash
npm install
npm run dev     # http://localhost:3000
npm test
```

## หลังบ้าน

โค้ดอยู่ใน `apps-script/` วางใน ส่วนขยาย → Apps Script ของ Google Sheet รัน `setup` แล้ว Deploy เป็นเว็บแอป
แก้โค้ดแล้วให้อัปเดตรายการเดิมใน **จัดการการทำให้ใช้งานได้** ลิงก์จะได้คงเดิม (ลิงก์อยู่ใน `nuxt.config.ts`)

ทดสอบในเครื่องด้วยหลังบ้านจำลอง:

```bash
node tools/mock-backend.mjs
NUXT_PUBLIC_API_URL=http://localhost:3199 npm run dev   # รหัสลับ: test-secret
```
