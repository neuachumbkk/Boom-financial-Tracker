/**
 * คู่มือตั้งค่าภาษีเงินได้บุคคลธรรมดา (อัปเดตปีปัจจุบัน)
 * แยกระบุไว้ที่นี่เพื่อให้ง่ายต่อการแก้ไขเมื่อกฎหมายเปลี่ยนแปลง
 */

const TAX_BRACKETS = [
    { min: 0, max: 150000, rate: 0 },
    { min: 150000, max: 300000, rate: 0.05 },
    { min: 300000, max: 500000, rate: 0.10 },
    { min: 500000, max: 750000, rate: 0.15 },
    { min: 750000, max: 1000000, rate: 0.20 },
    { min: 1000000, max: 2000000, rate: 0.25 },
    { min: 2000000, max: 5000000, rate: 0.30 },
    { min: 5000000, max: Infinity, rate: 0.35 }
];

const DEDUCTION_LIMITS = {
    personal: 60000, // ลดหย่อนส่วนตัว (Fix)
    expenseAllowanceRate: 0.50, // หักค่าใช้จ่าย 50%
    maxExpenseAllowance: 100000, // แต่สูงสุดไม่เกิน 100,000
    sso_monthly: 750, // ประกันสังคมต่อเดือน (เผื่อคำนวณ)
    life_insurance: 100000, // ประกันชีวิต สูงสุด 100,000
    health_insurance: 25000, // ประกันสุขภาพ สูงสุด 25,000
    // แก๊งเกษียณ (รวมกันต้องไม่เกิน 500,000)
    rmf_rate: 0.30,
    ssf_rate: 0.30,
    max_retirement_combo: 500000 
};

module.exports = {
    TAX_BRACKETS,
    DEDUCTION_LIMITS
};