# คู่มือตั้งค่า Rich Menu + บอท LINE OA (แบบผสม Hybrid)

ระบบนี้ใช้ **Google Apps Script (`backend/Code.gs`) ไฟล์เดียว** เป็นทั้งฐานข้อมูลให้หน้า LIFF และเป็นบอทตอบกลับในแชท LINE OA (ใช้ Reply API ฟรีไม่จำกัด)

---

## ส่วนที่ 1: ติดตั้ง Google Sheets + Apps Script (5 นาที)
1. สร้าง **Google Sheets** ใหม่ 1 ไฟล์
2. ไปที่ **ส่วนขยาย (Extensions) > Apps Script** แล้ววางโค้ดทั้งหมดจากไฟล์ `backend/Code.gs` ลงไปแทนที่โค้ดเดิม แล้วกด **บันทึก**
3. ไปที่ไอคอนรูปเฟือง **ตั้งค่าโปรเจกต์ (Project Settings)** > เลื่อนลงมาที่ **คุณสมบัติสคริปต์ (Script Properties)** > กด **เพิ่มคุณสมบัติสคริปต์** 2 รายการ:
   - `LINE_CHANNEL_ACCESS_TOKEN` = นำมาจาก LINE Developers (Channel ประเภท Messaging API > แท็บ Messaging API > ช่อง Channel access token)
   - `LIFF_URL` = `https://liff.line.me/2013420876-S47htA4K`
4. กด **การทำให้ใช้งานได้ (Deploy) > รายการใหม่ (New deployment)**
   - ประเภท: **เว็บแอป (Web app)**
   - ดำเนินการในฐานะ: **ฉัน (Me)**
   - ผู้ที่มีสิทธิ์เข้าถึง: **ทุกคน (Anyone)**
5. คัดลอก **Web App URL** (ลงท้ายด้วย `/exec`) ไปใช้งานใน 2 จุด:
   - **จุดที่ A (สำหรับหน้า LIFF):** นำไปวางใน `config.js` ช่อง `GAS_API_URL`
   - **จุดที่ B (สำหรับบอท LINE OA):** นำไปวางใน LINE Developers (Channel Messaging API > แท็บ Messaging API > ช่อง **Webhook URL**) แล้วเปิดสวิตช์ **Use webhook** และปิด **Auto-reply messages** ใน LINE Official Account Manager

---

## ส่วนที่ 2: ตั้งค่าปุ่ม Rich Menu (ใน LINE Official Account Manager)
เลือกเทมเพลต Rich Menu แบบ **4 ช่อง** (หรือ **3 ช่อง**) แล้วตั้งค่า Action ของแต่ละปุ่มตามตารางนี้:

| ปุ่มบน Rich Menu | ประเภท (Type) | ค่าที่ใส่ (Action) | สิ่งที่จะเกิดขึ้น |
| :--- | :--- | :--- | :--- |
| **1. กิจกรรมวันนี้** | ข้อความ (Text) | `กิจกรรมวันนี้` | บอทส่งการ์ด Flex Message เฉพาะกิจกรรมวันนี้ที่คนนั้นมีสิทธิ์ดูทันที |
| **2. สัปดาห์นี้** | ข้อความ (Text) | `กิจกรรมสัปดาห์นี้` | บอทส่งการ์ด Flex Message กิจกรรม 7 วันข้างหน้าตามสิทธิ์ |
| **3. ปฏิทินทั้งเดือน** | ลิงก์ (Link) | `https://liff.line.me/2013420876-S47htA4K` | เปิดหน้า LIFF ปฏิทิน 30 วันแบบคลีนๆ |
| **4. ลงกิจกรรม / ตั้งค่า** | ลิงก์ (Link) | `https://liff.line.me/2013420876-S47htA4K?mode=add` | เปิดฟอร์มลงกิจกรรมทันที (สำหรับ Admin ประจำระดับ) หรือใช้ `?mode=settings` สำหรับผู้ดูแลหลัก |

> **ข้อสำคัญเรื่องบัญชี LINE (`userId`):**  
> เพื่อให้บอทใน LINE OA และหน้า LIFF ใช้ `userId` เดียวกันตรงเป๊ะ ให้สร้าง **Channel LINE Login (LIFF)** และ **Channel Messaging API (บอท)** อยู่ภายใต้ **Provider เดียวกัน** ใน LINE Developers Console ครับ
