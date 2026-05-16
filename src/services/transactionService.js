/**
 * Transaction Service
 * เชื่อมต่อ อ่าน และเขียนข้อมูลธุรกรรมลง Supabase (PostgreSQL)
 * + เพิ่มตรรกะ Recovery Debuff ควบคุมพฤติกรรมการใช้จ่าย
 * + เพิ่มตรรกะลบรายการล่าสุด (Undo System)
 */
const { createClient } = require('@supabase/supabase-js');
const { config } = require('../config');

const supabase = createClient(config.supabase.url, config.supabase.anonKey);
const TABLE = config.supabase.table;

// โควต้าเงินที่ตั้งไว้ให้ใช้ต่อวัน (ดึงจาก .env ถ้าไม่มีให้ค่าเริ่มต้นเป็น 500)
const DAILY_BUDGET = parseInt(process.env.DEFAULT_DAILY_QUOTA) || 500; 

function toTransactionRow(data, lineUserId = null) {
  const { item, amount, category, type, date } = data;
  return {
    item,
    amount,
    category,
    type,
    date,
    line_user_id: lineUserId,
  };
}

async function appendTransaction(data, lineUserId = null) {
  try {
    const { data: inserted, error } = await supabase
      .from(TABLE)
      .insert([toTransactionRow(data, lineUserId)])
      .select();

    if (error) {
      console.error('❌ Supabase Insert Error:', error.message);
      return { success: false, error: error.message };
    }

    console.log(`✅ บันทึก: ${data.item} | ${data.amount} | ${data.category} | ${data.type} | ${data.date}`);
    return { success: true, data: inserted };
  } catch (error) {
    console.error('❌ Supabase Error:', error.message);
    return { success: false, error: error.message };
  }
}

async function getTransactions(lineUserId, dateFrom, dateTo) {
  try {
    let query = supabase
      .from(TABLE)
      .select('item, amount, category, type, date')
      .gte('date', dateFrom)
      .lte('date', dateTo)
      .order('date', { ascending: true });

    if (lineUserId) {
      query = query.eq('line_user_id', lineUserId);
    }

    const { data, error } = await query;

    if (error) {
      console.error('❌ Supabase Select Error:', error.message);
      return null;
    }

    return data;
  } catch (error) {
    console.error('❌ Supabase Error:', error.message);
    return null;
  }
}

// ==========================================
// 🗑️ ใหม่: ระบบลบรายการล่าสุด (Undo)
// ==========================================
async function deleteLastTransaction(lineUserId) {
  try {
    // 1. ค้นหารหัส ID ของรายการล่าสุดของผู้ใช้นี้ (อิงตามเวลาที่บันทึกจริง created_at)
    const { data: lastEntry, error: findError } = await supabase
      .from(TABLE)
      .select('id')
      .eq('line_user_id', lineUserId)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (findError || !lastEntry) {
      return { success: false, message: "ไม่พบรายการล่าสุดที่จะลบครับ" };
    }

    // 2. สั่งลบรายการนั้นทิ้ง
    const { error: deleteError } = await supabase
      .from(TABLE)
      .delete()
      .eq('id', lastEntry.id);

    if (deleteError) throw deleteError;

    console.log(`🗑️ ลบรายการ ID: ${lastEntry.id} เรียบร้อย`);
    return { success: true };
  } catch (error) {
    console.error('❌ Delete Error:', error.message);
    return { success: false, message: error.message };
  }
}

// ==========================================
// 🧠 ตรรกะ: Recovery Debuff System
// ==========================================

async function getTodayTotalExpense(lineUserId, todayDateStr) {
  try {
    let query = supabase
      .from(TABLE)
      .select('amount, type')
      .eq('date', todayDateStr); 
      
    if (lineUserId) query = query.eq('line_user_id', lineUserId);

    const { data, error } = await query;
    if (error) return 0;

    const totalExpense = data
      .filter(row => row.type === 'expense' || row.type === 'รายจ่าย')
      .reduce((sum, row) => sum + Number(row.amount), 0);

    return totalExpense;
  } catch (error) {
    console.error('❌ Error calculating today expense:', error.message);
    return 0;
  }
}

async function checkRecoveryDebuff(lineUserId, todayDateStr) {
  const totalExpense = await getTodayTotalExpense(lineUserId, todayDateStr);
  const diff = DAILY_BUDGET - totalExpense; 
  
  let nextDayBudget = DAILY_BUDGET;
  let isDebuffed = false;
  let penalty = 0;

  if (diff < 0) {
    isDebuffed = true;
    penalty = Math.abs(diff); 
    nextDayBudget = Math.max(0, DAILY_BUDGET - penalty); 
  }

  return {
    dailyBudget: DAILY_BUDGET,
    todayExpense: totalExpense,
    remainingToday: diff,
    isDebuffed: isDebuffed,
    penaltyAmount: penalty,
    tomorrowBudget: nextDayBudget
  };
}

async function testConnection() {
  try {
    const { error } = await supabase.from(TABLE).select('id').limit(1);
    if (error) {
      console.error('❌ ไม่สามารถเชื่อมต่อ Supabase:', error.message);
      return false;
    }
    console.log('✅ เชื่อมต่อ Supabase สำเร็จ');
    return true;
  } catch (error) {
    console.error('❌ Supabase connection error:', error.message);
    return false;
  }
}

module.exports = {
  appendTransaction,
  getTransactions,
  getTodayTotalExpense,
  checkRecoveryDebuff,
  deleteLastTransaction, // 🌟 เพิ่มตัวนี้เข้าไปใน exports
  supabase,
  testConnection,
};