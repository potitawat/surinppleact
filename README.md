# ปฏิทินกิจกรรมองค์กร (LINE LIFF + Low-Code Google Sheets)

ระบบปฏิทินลงกิจกรรมสำหรับผู้ใช้งาน ~100 คน เชื่อมต่อการยืนยันตัวตนผ่าน **LINE LIFF** พร้อมหน้า **Settings ตารางติ๊กสิทธิ์** ที่รองรับทั้ง **ระดับสิทธิ์แบบลำดับขั้น** และ **กลุ่มแผนกแยกอิสระ** (5–10+ ระดับ)

## โครงสร้างไฟล์ในโปรเจกต์
- `index.html` — โครงสร้างหน้าเว็บแอปปฏิทิน หน้าลงกิจกรรม และหน้าตารางตั้งค่าสิทธิ์ Settings
- `styles.css` — สไตล์หน้าจอรองรับทั้งมือถือในแอป LINE และจอคอมพิวเตอร์สำหรับผู้ดูแลจัดตารางสิทธิ์
- `app.js` — ระบบจัดการปฏิทิน ตัวกรองตามสิทธิ์ ปุ่มลัดติ๊กลำดับขั้น การดาวน์โหลด `.ics` และการเชื่อมต่อ LINE LIFF
- `config.js` — ไฟล์ตั้งค่ารหัส `LIFF_ID` และลิงก์ `GAS_API_URL`
- `backend/Code.gs` — โค้ดหลังบ้านแบบ Low-Code สำหรับวางใน Google Apps Script คู่กับ Google Sheets (ไม่มีค่าเซิร์ฟเวอร์)

---

## ขั้นตอนนำขึ้นใช้งานจริง (ใช้ฟรีทั้งหมด ประมาณ 10 นาที)

### ขั้นตอนที่ 1: เตรียมฐานข้อมูล Google Sheets (Low-Code Backend)
1. เปิด Google Drive แล้วสร้างไฟล์ **Google Sheets** ใหม่ 1 ไฟล์
2. ไปที่เมนู **ส่วนขยาย (Extensions) > Apps Script**
3. ลบโค้ดเดิมออก แล้วคัดลอกโค้ดทั้งหมดจากไฟล์ `backend/Code.gs` ไปวางแทนที่ จากนั้นกด **บันทึก**
4. กดปุ่ม **การทำให้ใช้งานได้ (Deploy) > รายการใหม่ (New deployment)**
   - เลือกประเภท: **เว็บแอป (Web app)**
   - ดำเนินการในฐานะ (Execute as): **ฉัน (Me)**
   - ผู้ที่มีสิทธิ์เข้าถึง (Who has access): **ทุกคน (Anyone)**
5. กดยืนยันสิทธิ์และคัดลอก **Web App URL** (ลิงก์ที่ลงท้ายด้วย `/exec`) เก็บไว้ *(ชีต `Groups`, `Members`, `Events`, `Config` จะถูกสร้างให้อัตโนมัติทันทีเมื่อมีการใช้งานครั้งแรก)*

### ขั้นตอนที่ 2: นำหน้าเว็บขึ้นออนไลน์ (เช่น GitHub Pages ฟรี)
1. นำไฟล์หน้าเว็บ (`index.html`, `styles.css`, `app.js`, `config.js`) ขึ้น GitHub Repository แล้วเปิดใช้งาน **GitHub Pages** เพื่อให้ได้ลิงก์ `https://<username>.github.io/<repo>/`

### ขั้นตอนที่ 3: สร้าง LINE LIFF ID
1. เข้าเว็บ [LINE Developers Console](https://developers.line.biz/)
2. สร้าง Provider และสร้าง Channel ประเภท **LINE Login**
3. ไปที่แท็บ **LIFF** > กด **Add**:
   - **Size:** `Full`
   - **Endpoint URL:** วางลิงก์ `https://...` ของหน้าเว็บจากขั้นตอนที่ 2
   - **Scopes:** ติ๊ก `profile` และ `openid`
4. คัดลอกรหัส **LIFF ID** (เช่น `2006xxxxxx-xxxxxxxx`) มาใส่ในไฟล์ `config.js` คู่กับ `GAS_API_URL` แล้วอัปเดตไฟล์ขึ้นหน้าเว็บ:

```js
window.APP_CONFIG = {
  LIFF_ID: "2006xxxxxx-xxxxxxxx",
  GAS_API_URL: "https://script.google.com/macros/s/xxxxxx/exec",
  ORG_NAME: "ปฏิทินกิจกรรมองค์กร"
};
```

5. **ล็อกอินครั้งแรก:** ผู้ที่กดเปิดลิงก์ `https://liff.line.me/<LIFF_ID>` เข้ามาเป็น **คนแรกสุด** จะได้รับสิทธิ์ **ผู้ดูแลหลัก (Super Admin)** อัตโนมัติ สามารถเข้าแท็บ **Settings** เพื่อติ๊กกำหนดสิทธิ์ `[✓] ดู` และ `[✓] ลง` ให้สมาชิกคนอื่นๆ ได้ทันที
