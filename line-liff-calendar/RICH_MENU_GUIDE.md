# คู่มือตั้งค่า Rich Menu 3 ปุ่ม + บอท LINE OA + LIFF

ระบบใช้ **Google Apps Script (`backend/Code.gs`) ไฟล์เดียว** เป็นทั้งฐานข้อมูลให้หน้า LIFF และเป็นบอทตอบกลับในแชท LINE OA (ใช้ Reply API ฟรีไม่จำกัด)

---

## ปุ่มบน Rich Menu (3 ช่องแนวนอน ขนาด `2500×843 px`)
ดาวน์โหลดรูปภาพ: `assets/rich-menu-3btn.png` (หรือ https://potitawat.github.io/surinppleact/line-liff-calendar/assets/rich-menu-3btn.png)

| ปุ่มบน Rich Menu | ประเภท (Type) | ค่าที่ใส่ (Action) | สิ่งที่จะเกิดขึ้นเมื่อผู้ใช้กด |
| :--- | :--- | :--- | :--- |
| **1. กิจกรรมเดือนนี้** | ข้อความ (Text) | `กิจกรรมเดือนนี้` | บอทเช็กสิทธิ์จาก LINE ID แล้วส่ง **ข้อความสรุปรายการเดือนนี้พร้อมเวลาอัปเดตล่าสุด** + **การ์ดปุ่มเปิดปฏิทิน 30 วัน** |
| **2. เพิ่มกิจกรรม** | ลิงก์ (Link) *(หรือ Text: `เพิ่มกิจกรรม`)* | `https://liff.line.me/2013420876-S47htA4K?mode=add` | ตรวจสิทธิ์ผ่าน **LINE ID** — ถ้ามีสิทธิ์จะเปิดฟอร์มเพิ่มกิจกรรมทันที ถ้าไม่มีสิทธิ์จะแจ้งเตือนว่าดูได้อย่างเดียว |
| **3. แก้ไขกิจกรรม** | ลิงก์ (Link) *(หรือ Text: `แก้ไขกิจกรรม`)* | `https://liff.line.me/2013420876-S47htA4K?mode=edit` | ตรวจสิทธิ์ผ่าน **LINE ID** — ถ้ามีสิทธิ์จะเปิดรายการเฉพาะกิจกรรมที่คนนั้นแก้/ลบได้ ถ้าไม่มีสิทธิ์จะแจ้งเตือนทันที |

> **เคล็ดลับ:** ถ้าอยากให้ปุ่ม **เพิ่มกิจกรรม** และ **แก้ไขกิจกรรม** เช็กสิทธิ์ตั้งแต่ในแชทโดยไม่ต้องเปิดหน้าเว็บสำหรับคนที่ไม่มีสิทธิ์ สามารถตั้งประเภทปุ่มเป็น **ข้อความ (Text)** ใส่คำว่า `เพิ่มกิจกรรม` และ `แก้ไขกิจกรรม` ได้เลยครับ บอทจะเช็ก `userId` ให้ทันที ถ้ามีสิทธิ์บอทจะส่งปุ่มกดเข้าฟอร์มให้ แต่ถ้าไม่มีสิทธิ์บอทจะตอบแจ้งในแชทเลยครับ

---

## ขั้นตอนติดตั้ง Google Sheets + Webhook (5 นาที)
1. สร้าง **Google Sheets** ใหม่ 1 ไฟล์ > เมนู **ส่วนขยาย (Extensions) > Apps Script**
2. วางโค้ดทั้งหมดจาก `backend/Code.gs` แล้วกด **บันทึก**
3. ไปที่ไอคอนเฟือง **ตั้งค่าโปรเจกต์ (Project Settings)** > **คุณสมบัติสคริปต์ (Script Properties)** เพิ่ม 2 ค่า:
   - `LINE_CHANNEL_ACCESS_TOKEN` = Channel access token (long-lived) ของ Channel **Messaging API**
   - `LIFF_URL` = `https://liff.line.me/2013420876-S47htA4K`
4. กด **Deploy > New deployment > Web app** (Execute as: **Me**, Who has access: **Anyone**) แล้วคัดลอกลิงก์ `/exec`:
   - วางใน `config.js` ช่อง `GAS_API_URL`
   - วางใน LINE Developers (Channel Messaging API > ช่อง **Webhook URL**) แล้วเปิด **Use webhook**
5. ตรวจสอบว่า Channel **LINE Login (LIFF)** และ Channel **Messaging API** อยู่ใต้ **Provider เดียวกัน** เพื่อให้ใช้ `userId` เดียวกันตรงเป๊ะครับ
