const { formatAmount } = require('./textReplies');

// 🎨 ธีม Liquid Glass (หมวดออมเงิน)
const THEME = {
  main: '#0F4C5C',    // Deep Teal
  soft: '#E8F6F8',    // Soft Aqua
  accent: '#17A2B8',  // Aqua
  gold: '#B8860B',    // Gold สำหรับเป้าหมายที่สำเร็จแล้ว
};

function generateGoalsFlex(goals) {
  if (!goals || goals.length === 0) {
    return { 
      type: 'text', 
      text: 'คุณยังไม่มีเป้าหมายการออมครับ 🎯\nลองพิมพ์: #ตั้งเป้าหมาย ซื้อ GTR R34 3000000' 
    };
  }

  // สร้างรายการเป้าหมายแต่ละอัน (หลอด Progress Bar)
  const goalBoxes = goals.map(goal => {
    // ป้องกันค่า null หรือ undefined
    const current = parseFloat(goal.current_amount || 0);
    const target = parseFloat(goal.target_amount || 1);
    const name = goal.goal_name || 'เป้าหมาย';
    
    // คำนวณเปอร์เซ็นต์ (ไม่ให้เกิน 100%)
    let percentage = Math.round((current / target) * 100);
    if (percentage > 100) percentage = 100;

    const isCompleted = percentage === 100;
    const barColor = isCompleted ? THEME.gold : THEME.accent;
    const titleColor = isCompleted ? THEME.gold : THEME.main;

    return {
      type: 'box',
      layout: 'vertical',
      backgroundColor: THEME.soft,
      cornerRadius: '12px',
      paddingAll: '14px',
      margin: 'md',
      contents: [
        {
          type: 'box',
          layout: 'horizontal',
          contents: [
            makeText(isCompleted ? `👑 ${name}` : `🎯 ${name}`, { flex: 3, color: titleColor, weight: 'bold' }),
            makeText(`${percentage}%`, { flex: 1, align: 'end', color: barColor, weight: 'bold' })
          ]
        },
        makeText(`฿${formatAmount(current)} / ฿${formatAmount(target)}`, { 
          size: 'xs', color: '#64748B', margin: 'xs' 
        }),
        // 📊 หลอด Progress Bar
        {
          type: 'box',
          layout: 'vertical',
          margin: 'sm',
          backgroundColor: '#CBD5E1', // สีพื้นหลังหลอด (เทาอ่อน)
          height: '6px',
          cornerRadius: '3px',
          contents: [
            {
              type: 'box',
              layout: 'vertical',
              backgroundColor: barColor, // สีน้ำเงินเขียว หรือ สีทอง
              height: '6px',
              cornerRadius: '3px',
              width: `${percentage}%` // 🌟 ความยาวหลอดวิ่งตามเปอร์เซ็นต์จริง
            }
          ]
        }
      ]
    };
  });

  return {
    type: 'flex',
    altText: 'อัปเดตความคืบหน้าเป้าหมายการออมของคุณ 🎯',
    contents: {
      type: 'bubble',
      size: 'mega',
      header: {
        type: 'box',
        layout: 'vertical',
        paddingAll: '20px',
        backgroundColor: THEME.main,
        contents: [
          makeText('💎 Saving Progress', { size: 'lg', color: '#FFFFFF', weight: 'bold' }),
          makeText('ความคืบหน้าเป้าหมายของคุณ', { size: 'xs', color: '#B2EBF2' })
        ]
      },
      body: {
        type: 'box',
        layout: 'vertical',
        paddingAll: '16px',
        backgroundColor: '#FFFFFF',
        contents: goalBoxes
      }
    }
  };
}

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
  };
}

module.exports = { generateGoalsFlex };