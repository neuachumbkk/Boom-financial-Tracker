/**
 * Tax Engine Service
 * สมองกลคำนวณภาษีเงินได้บุคคลธรรมดา พร้อมเชื่อมต่อ Database
 */
const { createClient } = require('@supabase/supabase-js');
const { config } = require('../config');
const { TAX_BRACKETS, DEDUCTION_LIMITS } = require('../constants/taxConfig');

// 🔌 สร้างตัวเชื่อมต่อฐานข้อมูล
const supabase = createClient(config.supabase.url, config.supabase.anonKey);

// ==========================================
// 1. ฟังก์ชันคำนวณภาษีแบบขั้นบันได (Progressive Tax)
// ==========================================
function calculateProgressiveTax(netIncome) {
    if (netIncome <= 0) return { totalTax: 0, tiers: [] };

    let remainingIncome = netIncome;
    let totalTax = 0;
    let tiersBreakdown = [];

    for (const bracket of TAX_BRACKETS) {
        const bracketRange = bracket.max - bracket.min;
        let amountInThisTier = 0;

        if (remainingIncome > bracketRange) {
            amountInThisTier = bracketRange;
            remainingIncome -= bracketRange;
        } else {
            amountInThisTier = remainingIncome;
            remainingIncome = 0;
        }

        const taxForThisTier = amountInThisTier * bracket.rate;
        totalTax += taxForThisTier;

        if (amountInThisTier > 0) {
            tiersBreakdown.push({
                rate: `${(bracket.rate * 100).toFixed(0)}%`,
                amount: amountInThisTier,
                tax: taxForThisTier
            });
        }

        if (remainingIncome <= 0) break;
    }

    return { totalTax, tiersBreakdown };
}

// ==========================================
// 2. 📝 ฟังก์ชันบันทึกค่าลดหย่อนลง Database
// ==========================================
async function recordTaxDeduction(userId, deductionType, amount, description = '') {
    const currentYear = new Date().getFullYear();
    try {
        const { data, error } = await supabase
            .from('tax_deductions')
            .insert([{
                line_user_id: userId,
                deduction_type: deductionType,
                amount: amount,
                description: description,
                tax_year: currentYear
            }]);

        if (error) throw error;
        return { success: true, data };
    } catch (error) {
        console.error('❌ Tax DB Error (recordTaxDeduction):', error.message);
        return { success: false, error: error.message };
    }
}

// ==========================================
// 3. 📊 ฟังก์ชันดึงข้อมูลและสรุปภาพรวมภาษีแบบ Real-time
// ==========================================
async function getTaxSummary(userId, year = new Date().getFullYear()) {
    try {
        // ก. ดึงรายรับทั้งหมดของปีนี้ (จากสมุดบัญชีหลัก)
        const { data: incomeData } = await supabase
            .from('transactions')
            .select('amount')
            .eq('line_user_id', userId)
            .in('type', ['income', 'รายรับ'])
            .gte('date', `${year}-01-01`)
            .lte('date', `${year}-12-31`);
            
        const totalIncome = (incomeData || []).reduce((sum, row) => sum + parseFloat(row.amount), 0);

        // ข. ดึงรายการลดหย่อนทั้งหมดที่บันทึกไว้ในปีนี้
        const { data: deductionsData } = await supabase
            .from('tax_deductions')
            .select('deduction_type, amount')
            .eq('line_user_id', userId)
            .eq('tax_year', year);

        // ค. จัดกลุ่มค่าลดหย่อน (Grouping)
        let lifeInsurance = 0;
        let sso = 0; // ประกันสังคม
        let otherDeductions = 0;

        (deductionsData || []).forEach(d => {
            const amt = parseFloat(d.amount);
            if (d.deduction_type === 'life_insurance') lifeInsurance += amt;
            else if (d.deduction_type === 'sso') sso += amt;
            else otherDeductions += amt; 
        });

        // ง. ใช้กฎหมายคัดกรองเพดาน (Cap Limits)
        // หักค่าใช้จ่ายเหมา 50% สูงสุด 100k
        let expenseAllowance = totalIncome * DEDUCTION_LIMITS.expenseAllowanceRate;
        if (expenseAllowance > DEDUCTION_LIMITS.maxExpenseAllowance) {
            expenseAllowance = DEDUCTION_LIMITS.maxExpenseAllowance;
        }

        // เพดานประกันชีวิต ไม่เกิน 100k
        const cappedLifeInsurance = Math.min(lifeInsurance, DEDUCTION_LIMITS.life_insurance);
        
        // รวมค่าลดหย่อนทั้งหมด (ส่วนตัว + หักตามจริง)
        const totalDeductions = DEDUCTION_LIMITS.personal + sso + cappedLifeInsurance + otherDeductions;

        // จ. คำนวณเงินได้สุทธิ
        let netIncome = totalIncome - expenseAllowance - totalDeductions;
        if (netIncome < 0) netIncome = 0;

        // ฉ. เข้าเครื่องสับหมู (Progressive Tax)
        const { totalTax, tiersBreakdown } = calculateProgressiveTax(netIncome);

        return {
            success: true,
            year: year,
            totalIncome: totalIncome,
            expenseAllowance: expenseAllowance,
            totalDeductions: totalDeductions,
            netIncome: netIncome,
            estimatedTax: totalTax,
            tiers: tiersBreakdown
        };
    } catch (error) {
        console.error('❌ Error in getTaxSummary:', error.message);
        return { success: false, error: error.message };
    }
}

module.exports = {
    recordTaxDeduction,
    getTaxSummary
};