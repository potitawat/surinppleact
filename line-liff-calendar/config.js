/**
 * การตั้งค่าเชื่อมต่อระบบจริง (Production Configuration)
 *
 * 1. LIFF_ID: นำมาจาก LINE Developers Console (เช่น "2006xxxxxx-xxxxxxxx")
 * 2. GAS_API_URL: นำมาจากลิงก์ Web App ของ Google Apps Script (ลงท้ายด้วย /exec)
 *
 * หมายเหตุ: หากปล่อยว่างไว้ ("") ระบบจะทำงานใน "โหมดจำลอง (Demo Mode)" อัตโนมัติ
 * เพื่อให้สามารถทดสอบสลับบัญชีผู้ใช้ LINE การลงกิจกรรม และการติ๊กสิทธิ์ในหน้า Settings ได้ทันที
 */
window.APP_CONFIG = {
  LIFF_ID: "2013420876-S47htA4K",
  GAS_API_URL: "",
  ORG_NAME: "ปฏิทินกิจกรรมองค์กร"
};
