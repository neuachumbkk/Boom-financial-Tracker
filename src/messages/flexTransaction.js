const { formatAmount, getCategoryComment } = require('./textReplies');

const CATEGORY_EMOJI = {
  อาหาร: '🍽️',
  เดินทาง: '🚗',
  ที่พัก: '🏠',
  ค่าน้ำค่าไฟ: '💡',
  ช้อปปิ้ง: '🛍️',
  สุขภาพ: '❤️',
  การศึกษา: '📚',
  บันเทิง: '🎬',
  เงินเดือน: '💼',
  โบนัส: '🎊',
  งานเสริม: '💪',
  ขายของ: '📦',
  ของขวัญ: '🎁',
  ภาษี: '🏛️', // เพิ่มหมวดภาษีเข้าไปด้วยเผื่อไว้ครับ
  อื่นๆ: '📌',
};

// 🎨 อัปเดต THEME เป็นสไตล์ Liquid Glass
const THEME = {
  รายรับ: {
    accent: '#0F4C5C',      // Deep Teal (น้ำเงินเขียวหรูหรา)
    accentDark: '#082D37',  // สีเข้มสำหรับเน้นข้อความ
    soft: '#E8F6F8',        // ขาวอมฟ้าใสๆ
    pale: '#D1EDF2',        // ฟ้าอ่อน
    title: 'บันทึกรายรับแล้ว',
    amountLabel: 'เงินเข้า',
    sign: '+',
    icon: '💎',             // เปลี่ยนไอคอนให้ดู Wealth
  },
  รายจ่าย: {
    accent: '#8B5A2B',      // Golden Brown (น้ำตาลทอง)
    accentDark: '#5C4033',  // สีน้ำตาลเข้มสำหรับเน้นข้อความ
    soft: '#FCF8F2',        // ขาวอมทอง
    pale: '#F5EBE1',        // ทองอ่อน
    title: 'บันทึกรายจ่ายแล้ว',
    amountLabel: 'เงินออก',
    sign: '-',
    icon: '🏷️',             
  },
};

function makeText(text, options = {}) {
  return {
    type: 'text',
    text,
    size: options.size || 'sm',
    color: options.color || '#334155',
    weight: options.weight,
    align: options.align,
    flex: options.flex,
    margin: options.margin,
    wrap: options.wrap,
    maxLines: options.maxLines,
  };
}

function makeDetailRow(label, value) {
  return {
    type: 'box',
    layout: 'horizontal',
    margin: 'sm',
    contents: [
      makeText(label, { flex: 2, color: '#64748B' }),
      makeText(value, { flex: 4, align: 'end', color: '#0F172A', weight: 'bold', wrap: true }),
    ],
  };
}

// 👇 อัปเดตฟังก์ชันให้รับทั้ง debuffInfo และ savingInfo (AWA)
function generateTransactionFlex(data, debuffInfo = null, savingInfo = null) {
  const { item, amount, category, type, date } = data;
  const theme = THEME[type] || THEME['รายจ่าย'];
  const categoryText = `${CATEGORY_EMOJI[category] || '📌'} ${category}`;
  const comment = getCategoryComment(category);
  const amountText = `${theme.sign}${formatAmount(amount)} บาท`;

  const flexMessage = {
    type: 'flex',
    altText: `${theme.title}: ${amountText} ${item}`,
    contents: {
      type: 'bubble',
      size: 'kilo',
      header: {
        type: 'box',
        layout: 'vertical',
        paddingAll: '18px',
        backgroundColor: theme.accent,
        contents: [
          makeText(`${theme.icon} ${theme.title}`, {
            size: 'lg',
            color: '#FFFFFF',
            weight: 'bold',
          }),
          makeText('เก็บเข้าบัญชีเรียบร้อย', {
            size: 'xs',
            color: '#F8FAFC',
            margin: 'xs',
          }),
        ],
      },
      body: {
        type: 'box',
        layout: 'vertical',
        paddingAll: '18px',
        backgroundColor: '#FFFFFF',
        contents: [
          {
            type: 'box',
            layout: 'vertical',
            backgroundColor: theme.soft,
            cornerRadius: '16px',
            paddingAll: '16px',
            contents: [
              makeText(theme.amountLabel, {
                size: 'xs',
                color: theme.accentDark,
                weight: 'bold',
              }),
              makeText(amountText, {
                size: 'xxl',
                color: theme.accent,
                weight: 'bold',
                margin: 'xs',
                maxLines: 1,
              }),
            ],
          },
          {
            type: 'separator',
            margin: 'lg',
            color: '#E2E8F0',
          },
          makeDetailRow('รายการ', item),
          makeDetailRow('หมวด', categoryText),
          makeDetailRow('วันที่', date),
          {
            type: 'box',
            layout: 'vertical',
            margin: 'lg',
            paddingAll: '12px',
            cornerRadius: '14px',
            backgroundColor: theme.pale,
            contents: [
              makeText(comment, {
                color: theme.accentDark,
                wrap: true,
              }),
            ],
          },
        ],
      },
    },
  };

  // ==========================================
  // 🧠 ตรรกะแสดงผลกล่อง Recovery Debuff (เปลี่ยนสีเป็นโทนทอง/น้ำตาล)
  // ==========================================
  if (debuffInfo) {
    if (debuffInfo.isDebuffed) {
      flexMessage.contents.body.contents.push({
        type: 'box',
        layout: 'vertical',
        margin: 'xl',
        paddingAll: '14px',
        cornerRadius: '8px',
        backgroundColor: '#FCF8F2', // พื้นหลังทองอ่อน
        borderColor: '#DAA520',     // ขอบสีทอง
        borderWidth: '2px',
        contents: [
          makeText('⚠️ OVERSPENDING DEBUFF!', { color: '#B8860B', weight: 'bold', size: 'xs' }),
          makeText(`งบพรุ่งนี้ถูกหักเหลือ: ฿${formatAmount(debuffInfo.tomorrowBudget)}`, { color: '#8B5A2B', size: 'md', weight: 'bold', margin: 'sm' }),
          makeText(`(วันนี้คุณใช้เกินไป ฿${formatAmount(debuffInfo.penaltyAmount)})`, { color: '#B8860B', size: 'xxs', margin: 'xs' })
        ]
      });
    } else {
      flexMessage.contents.body.contents.push({
        type: 'box',
        layout: 'vertical',
        margin: 'xl',
        paddingAll: '12px',
        cornerRadius: '8px',
        backgroundColor: '#E8F6F8',
        contents: [
          makeText('✅ SAFE ZONE', { color: '#0F4C5C', weight: 'bold', size: 'xs' }),
          makeText(`ยอดเยี่ยม! วันนี้เหลือเงินทอน: ฿${formatAmount(debuffInfo.remainingToday)}`, { color: '#082D37', size: 'sm', weight: 'bold', margin: 'sm' })
        ]
      });
    }
  }

  // ==========================================
  // 💰 ตรรกะแสดงผลกล่อง Automated Wealth Allocation (เปลี่ยนสีเป็นโทนน้ำเงินเขียว)
  // ==========================================
  if (savingInfo) {
    const allocationRows = savingInfo.allocations.map(alloc => ({
      type: 'box',
      layout: 'horizontal',
      margin: 'xs',
      contents: [
        makeText(`• ${alloc.goalName}`, { flex: 3, color: '#0F4C5C', size: 'xs' }),
        makeText(`฿${formatAmount(alloc.allocatedAmount)}`, { flex: 2, align: 'end', color: '#0F4C5C', weight: 'bold', size: 'xs' })
      ]
    }));

    flexMessage.contents.body.contents.push({
      type: 'box',
      layout: 'vertical',
      margin: 'xl',
      paddingAll: '14px',
      cornerRadius: '8px',
      backgroundColor: '#E8F6F8', // สีฟ้าใสน้ำทะเล
      borderColor: '#17A2B8',     // ขอบสีฟ้าสว่าง
      borderWidth: '2px',
      contents: [
        makeText('👑 PAY YOURSELF FIRST (AWA)', { color: '#0F4C5C', weight: 'bold', size: 'xs' }),
        { type: 'separator', margin: 'sm', color: '#B2EBF2' },
        
        { type: 'box', layout: 'vertical', margin: 'sm', contents: allocationRows },
        
        { type: 'separator', margin: 'sm', color: '#B2EBF2' },
        makeText(`💵 หักออมสำเร็จรวม: ฿${formatAmount(savingInfo.totalSaved)}`, { color: '#082D37', size: 'sm', weight: 'bold', margin: 'sm' }),
        makeText(`💎 ยอดโอนเข้า Daily Budget: ฿${formatAmount(savingInfo.remainingDailyBudget)}`, { color: '#0F4C5C', size: 'xs', weight: 'bold', margin: 'xs' })
      ]
    });
  }

  return flexMessage;
}

module.exports = { generateTransactionFlex };