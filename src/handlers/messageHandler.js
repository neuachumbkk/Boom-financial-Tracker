const { parseExpenseMessage } = require('../services/geminiService');
// 👇 เพิ่ม deleteLastTransaction เข้ามา
const { appendTransaction, getTransactions, checkRecoveryDebuff, deleteLastTransaction } = require('../services/transactionService');
const { calculateWealthAllocation, createSavingGoal, getActiveGoals, updateGoalProgress } = require('../services/savingService'); 
const { recordTaxDeduction } = require('../services/taxService');

// 👇 เพิ่ม generateGoalsFlex เข้ามา
const { generateGoalsFlex } = require('../messages/flexGoals');

const {
  GENERAL_RESPONSES,
  generateConfirmQuickReply,
  generateFlexSummary,
  generateMissingFieldReply,
  generateTransactionFlex,
  isAnalysisRequest,
  isGreeting,
  isHelpRequest,
  parseSummaryPeriod,
} = require('../messages');
const { shouldAutoSaveTransaction } = require('../utils/transactionRules');
const { clearPending, getPending, setPending } = require('../state/pendingConfirmations');

const CONFIRM_YES = ['ใช่', 'yes', 'ใช่ครับ', 'ใช่ค่ะ', 'ตกลง', 'ok', 'โอเค', 'ได้', 'บันทึก', 'ถูก', 'ถูกต้อง', '✅', '👍'];
const CONFIRM_NO = ['ไม่', 'no', 'ไม่ใช่', 'ไม่ถูก', 'ผิด', 'ยกเลิก', 'cancel', '❌', '👎'];

async function handleTextMessage(userId, userMessage) {
  const pendingReply = await handlePendingConfirmation(userId, userMessage);
  if (pendingReply) return pendingReply;

  // 🌟 ระบบดักจับคำสั่งพิเศษ (Bypass AI) - ออมเงิน
  if (userMessage.startsWith('#ตั้งเป้าหมาย')) {
    const goalMatch = userMessage.match(/#ตั้งเป้าหมาย\s+(.+?)\s+([0-9,]+)\s*บาท(?:\s*ระยะเวลา\s*([0-9]+)\s*เดือน)?/);
    if (goalMatch) {
      const itemName = goalMatch[1].trim();
      const amount = parseFloat(goalMatch[2].replace(/,/g, ''));
      const duration = goalMatch[3] ? parseInt(goalMatch[3], 10) : null;
      const transactionData = {
        item: itemName, amount, category: 'ออมเงิน', type: 'เป้าหมาย',
        date: new Date().toISOString().split('T')[0], duration_months: duration
      };
      return saveAndBuildReply(transactionData, userId);
    } else {
      return "⚠️ รูปแบบคำสั่งไม่ถูกต้องครับ\nลองพิมพ์แบบนี้เป๊ะๆ นะครับ:\n#ตั้งเป้าหมาย ซื้อเกม Tekken 8 2000 บาท ระยะเวลา 8 เดือน";
    }
  }

  // 🎯 ดักจับคำสั่งเรียกดู Progress การออมเงิน
  if (userMessage === '#เป้าหมาย' || userMessage === '#เช็คเงินออม') {
    try {
      const goals = await getActiveGoals(userId); 
      return generateGoalsFlex(goals);
    } catch (error) {
      console.error('❌ Error fetching goals:', error);
      return "⚠️ ไม่สามารถดึงข้อมูลเป้าหมายได้ในขณะนี้ครับ";
    }
  }

  // 🗑️ ดักจับคำสั่งลบรายการล่าสุด (Undo)
  if (userMessage === '#ลบ' || userMessage === '#ลบรายการล่าสุด') {
    const result = await deleteLastTransaction(userId);
    if (result.success) {
      return "🗑️ ลบรายการล่าสุดให้เรียบร้อยแล้วครับท่าน CFO! บัญชีกลับมาเป๊ะเหมือนเดิมแล้วครับ";
    } else {
      return `⚠️ ${result.message}`;
    }
  }

  // 🧩 [DLC Expansion Slot] ดักจับเฉพาะคำสั่งดูสรุปภาษี เพื่อรอเชื่อมต่อระบบในอนาคต
  if (userMessage.startsWith('#เช็คภาษี') || userMessage.startsWith('#สรุปภาษี')) {
    return `🏛️ [Tax DLC Loading...] ระบบผู้ช่วยคำนวณภาษี (Tax AI Agent) กำลังเตรียมอัปเดตใน Patch ถัดไปครับท่าน CFO!\n\nไม่ต้องห่วงครับ! ระบบ Database หลังบ้านยังคงแอบเก็บข้อมูล "ค่าลดหย่อน" ทุกบาทที่คุณพิมพ์เข้ามาไว้ในตู้เซฟอย่างปลอดภัย เพื่อรอปลดล็อกใช้งานแบบเต็มสูบเร็วๆ นี้ครับ 🚀💎`;
  }

  if (isGreeting(userMessage)) { return GENERAL_RESPONSES.greeting; }
  if (isHelpRequest(userMessage)) { return GENERAL_RESPONSES.help; }
  if (isAnalysisRequest(userMessage)) { return buildSummaryReply(userId, userMessage); }
  if (userMessage.length < 2) { return GENERAL_RESPONSES.help; }

  try {
    console.log(`📩 [${userId || 'unknown'}] "${userMessage}"`);
    const parsed = await parseExpenseMessage(userMessage);
    
    if (parsed.missing_fields && parsed.missing_fields.length > 0) {
      return generateMissingFieldReply(parsed.missing_fields, parsed);
    }

    const transactionData = toTransactionData(parsed);
    if (shouldAutoSaveTransaction(parsed, userMessage)) {
      return saveAndBuildReply(transactionData, userId);
    }

    if (userId) { setPending(userId, transactionData); }
    return generateConfirmQuickReply(transactionData);
  } catch (error) {
    console.error('❌ Error handling message:', error);
    return GENERAL_RESPONSES.error;
  }
}

async function handlePendingConfirmation(userId, userMessage) {
  if (!userId) return null;
  const pendingData = getPending(userId);
  if (!pendingData) return null;
  const normalizedMessage = userMessage.toLowerCase().trim();

  if (CONFIRM_YES.some((word) => normalizedMessage === word)) {
    clearPending(userId);
    return saveAndBuildReply(pendingData, userId);
  }
  if (CONFIRM_NO.some((word) => normalizedMessage === word)) {
    clearPending(userId);
    return 'ยกเลิกแล้วครับ ถ้าจะบันทึกใหม่ พิมพ์รายการมาได้เลย';
  }
  clearPending(userId);
  return null;
}

async function buildSummaryReply(userId, userMessage) {
  try {
    const { dateFrom, dateTo, label } = parseSummaryPeriod(userMessage);
    const rows = await getTransactions(userId, dateFrom, dateTo);
    if (rows === null) return GENERAL_RESPONSES.error;
    return generateFlexSummary(rows, label) || GENERAL_RESPONSES.noData;
  } catch (error) {
    console.error('❌ Analysis error:', error);
    return GENERAL_RESPONSES.error;
  }
}

async function saveAndBuildReply(transactionData, userId) {
  // 🎯 สายที่ 1: เป้าหมายออมเงิน
  if (transactionData.type === 'เป้าหมาย') {
    const result = await createSavingGoal(transactionData, userId);
    if (result.success) {
      const durationText = transactionData.duration_months ? `${transactionData.duration_months} เดือน` : 'ไม่กำหนดเวลา';
      return `🎯 ตั้งเป้าหมายสำเร็จ!\nรายการ: ${transactionData.item}\nยอดเป้าหมาย: ฿${transactionData.amount.toLocaleString()}\nระยะเวลา: ${durationText}\n\nระบบจะเริ่มหักเงินออมอัตโนมัติเมื่อมีรายรับเข้ามาครับ! 👑`;
    }
    return GENERAL_RESPONSES.error;
  }

  // 🏛️ สายที่ 2: ลดหย่อนภาษี (Double Entry)
  if (transactionData.type === 'ลดหย่อน') {
    await recordTaxDeduction(userId, transactionData.deduction_type, transactionData.amount, transactionData.item);
    transactionData.type = 'รายจ่าย';
    transactionData.category = 'ภาษี';
  }

  // 💸 สายที่ 3: ธุรกรรมปกติ (รายรับ/รายจ่าย)
  const result = await appendTransaction(transactionData, userId);
  if (result.success) {
    let debuffInfo = null;
    let savingInfo = null; 
    
    if (transactionData.type === 'expense' || transactionData.type === 'รายจ่าย') {
      debuffInfo = await checkRecoveryDebuff(userId, transactionData.date);
    }

    if (transactionData.type === 'income' || transactionData.type === 'รายรับ') {
      const rawGoals = await getActiveGoals(userId);
      if (rawGoals.length > 0) {
        const activeGoals = rawGoals.map(g => ({
            id: g.id, name: g.goal_name, type: 'fixed_monthly',
            monthlyAmount: g.priority_weight > 0 ? parseFloat(g.priority_weight) : (parseFloat(g.target_amount) * 0.1) 
        }));
        savingInfo = calculateWealthAllocation(transactionData.amount, activeGoals);
        await updateGoalProgress(savingInfo.allocations);
      }
    }

    return generateTransactionFlex(transactionData, debuffInfo, savingInfo);
  }
  return GENERAL_RESPONSES.error;
}

function toTransactionData(parsed) {
  return {
    item: parsed.item,
    amount: parsed.amount,
    category: parsed.category,
    type: parsed.type,
    date: parsed.date,
    duration_months: parsed.duration_months || null,
    deduction_type: parsed.deduction_type || null
  };
}

module.exports = { handleTextMessage };