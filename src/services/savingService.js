/**
 * CFO-Bot: Automated Wealth Allocation Module
 * จัดการตรรกะการแบ่งเงินออมอัตโนมัติ และเชื่อมต่อฐานข้อมูลเป้าหมาย
 */
const { createClient } = require('@supabase/supabase-js');
const { config } = require('../config');

// 🔌 สร้างตัวเชื่อมต่อฐานข้อมูล Supabase
const supabase = createClient(config.supabase.url, config.supabase.anonKey);

// ==========================================
// 1. ฟังก์ชันสร้างเป้าหมายการออมใหม่ลง Database
// ==========================================
async function createSavingGoal(data, userId) {
    try {
        let weight = 0;
        if (data.duration_months && data.duration_months > 0) {
            weight = data.amount / data.duration_months;
        }

        const { data: insertedData, error } = await supabase
            .from('saving_goals')
            .insert([
                {
                    line_user_id: userId,
                    goal_name: data.item,
                    target_amount: data.amount,
                    current_amount: 0,
                    priority_weight: weight,
                    status: 'active'
                }
            ]);

        if (error) throw error;
        return { success: true, data: insertedData };
    } catch (error) {
        console.error('❌ DB Error (createSavingGoal):', error.message);
        return { success: false, error: error.message };
    }
}

// ==========================================
// 2. ฟังก์ชันคำนวณแบ่งเงินออม (AWA & Survival Cap)
// ==========================================
function calculateWealthAllocation(incomeAmount, activeGoals) {
    const SURVIVAL_CAP_RATE = 0.50; 
    const maxSavableAmount = incomeAmount * (1 - SURVIVAL_CAP_RATE);

    let totalRequiredSavings = 0;
    let allocations = [];

    activeGoals.forEach(goal => {
        let required = 0;
        if (goal.type === 'percentage') {
            required = incomeAmount * (goal.percentage / 100);
        } else if (goal.type === 'fixed_monthly') {
            required = goal.monthlyAmount;
        }
        goal.calculatedRequired = required;
        totalRequiredSavings += required;
    });

    let remainingDailyBudget = incomeAmount;

    if (totalRequiredSavings > maxSavableAmount) {
        activeGoals.forEach(goal => {
            const weight = goal.calculatedRequired / totalRequiredSavings;
            const finalAllocated = Math.round(maxSavableAmount * weight);
            
            allocations.push({
                id: goal.id, // <--- 🌟 ดึง ID มาด้วย เพื่อให้รู้ว่าต้องไปอัปเดตกระปุกไหน
                goalName: goal.name,
                allocatedAmount: finalAllocated,
                status: `หักได้ตามสัดส่วน (${Math.round(weight * 100)}%)`
            });
            remainingDailyBudget -= finalAllocated;
        });
    } else {
        activeGoals.forEach(goal => {
            allocations.push({
                id: goal.id, // <--- 🌟 ดึง ID มาด้วย
                goalName: goal.name,
                allocatedAmount: goal.calculatedRequired,
                status: 'หักเข้าเป้าหมายสมบูรณ์'
            });
            remainingDailyBudget -= goal.calculatedRequired;
        });
    }

    return {
        originalIncome: incomeAmount,
        totalSaved: incomeAmount - remainingDailyBudget,
        allocations: allocations,
        remainingDailyBudget: remainingDailyBudget
    };
}

// ==========================================
// 3. ฟังก์ชันดึงเป้าหมายที่กำลังเก็บเงินอยู่จาก Database
// ==========================================
async function getActiveGoals(userId) {
    try {
        const { data, error } = await supabase
            .from('saving_goals')
            .select('*')
            .eq('line_user_id', userId)
            .eq('status', 'active'); 

        if (error) throw error;
        return data || [];
    } catch (error) {
        console.error('❌ DB Error (getActiveGoals):', error.message);
        return [];
    }
}

// ==========================================
// 4. 🌟 [ฟังก์ชันใหม่] อัปเดตยอดเงินในกระปุก และปิดกระปุกถ้าเต็ม
// ==========================================
async function updateGoalProgress(allocations) {
    try {
        for (const alloc of allocations) {
            if (!alloc.id || alloc.allocatedAmount <= 0) continue;

            // ก. ดึงยอดปัจจุบันขึ้นมาดูก่อน
            const { data: goalData, error: fetchError } = await supabase
                .from('saving_goals')
                .select('current_amount, target_amount')
                .eq('id', alloc.id)
                .single();

            if (fetchError || !goalData) continue;

            // ข. บวกเงินเพิ่มเข้าไป
            const newAmount = parseFloat(goalData.current_amount) + alloc.allocatedAmount;
            
            // ค. เช็คว่าเงินเต็มกระปุกหรือยัง? (ถ้าเต็มก็เปลี่ยนสถานะเป็น completed)
            const isCompleted = newAmount >= parseFloat(goalData.target_amount);

            // ง. สั่งอัปเดตลง Database
            await supabase
                .from('saving_goals')
                .update({
                    current_amount: newAmount,
                    status: isCompleted ? 'completed' : 'active'
                })
                .eq('id', alloc.id);
        }
    } catch (error) {
        console.error('❌ DB Error (updateGoalProgress):', error.message);
    }
}

module.exports = { 
    calculateWealthAllocation, 
    createSavingGoal,
    getActiveGoals,
    updateGoalProgress // <--- 🌟 Export ฟังก์ชันใหม่ออกไปใช้งาน
};