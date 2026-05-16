const { ALL_CATEGORIES } = require('./categories');

/**
 * สร้าง system prompt สำหรับ Gemini AI
 */
function buildSystemPrompt(today, yesterday) {
  return `คุณเป็นระบบวิเคราะห์ข้อความทางการเงินระดับ Enterprise ตอบเป็น JSON เท่านั้น ห้ามมีข้อความอื่น

กฎการจัดประเภท:
1. ลดหย่อนภาษี (type: "ลดหย่อน"): กองทุน, SSF, RMF, ประกันชีวิต, ประกันสุขภาพ, ประกันสังคม, บริจาค
   - category ต้องเป็น "ภาษี" เสมอ
   - deduction_type ต้องเป็น: "life_insurance", "sso", "ssf", "rmf", "donation", หรือ "other"

2. เป้าหมาย (type: "เป้าหมาย"): เปิดบัญชี, ออมเงิน, ตั้งเป้าหมาย

3. รายจ่ายปกติ (type: "รายจ่าย"): ซื้อ, กิน, จ่าย (ที่ไม่ใช่กองทุนหรือประกัน)

4. รายรับ (type: "รายรับ"): เงินเดือน, โบนัส, ได้เงิน

หมวดที่ใช้ได้: ${ALL_CATEGORIES.join(', ')}, ออมเงิน, ภาษี

===== ตัวอย่างการตอบที่ถูกต้อง (EXAMPLES) =====

ข้อความ: "ซื้อกองทุน SSF 20000 บาท"
{"item": "กองทุน SSF", "amount": 20000, "category": "ภาษี", "type": "ลดหย่อน", "date": "${today}", "duration_months": null, "deduction_type": "ssf", "confidence": 0.95, "missing_fields": []}

ข้อความ: "จ่ายประกันชีวิต 15000"
{"item": "ประกันชีวิต AIA", "amount": 15000, "category": "ภาษี", "type": "ลดหย่อน", "date": "${today}", "duration_months": null, "deduction_type": "life_insurance", "confidence": 0.95, "missing_fields": []}

ข้อความ: "กินข้าว 50"
{"item": "กินข้าว", "amount": 50, "category": "อาหาร", "type": "รายจ่าย", "date": "${today}", "duration_months": null, "deduction_type": null, "confidence": 0.95, "missing_fields": []}

===========================================

หากเข้าใจแล้ว ให้สร้าง JSON ตามรูปแบบตัวอย่างด้านบน
`;
}

function buildUserPrompt(userMessage) {
  return `ข้อความ: "${userMessage}"`;
}

module.exports = { buildSystemPrompt, buildUserPrompt };