/**
 * ManageMoney LINE Bot
 * Entry point สำหรับ start server
 */
const { createApp } = require('./app');
const { config, validateConfig } = require('./config');
const { testConnection } = require('./services/transactionService');
// ❌ เอา const https = require('https'); ออกไปได้เลยครับ ไม่ต้องใช้แล้ว

validateConfig();

async function startServer() {
  try {
    console.log('🔌 กำลังเชื่อมต่อ Supabase...');
    const connected = await testConnection();
    if (!connected) {
      console.error('❌ ไม่สามารถเชื่อมต่อ Supabase ได้');
      console.error('📝 ตรวจสอบ SUPABASE_URL และ SUPABASE_ANON_KEY');
      process.exit(1);
    }

    const app = createApp();

    // 🚀 https://boom-financial-tracker.onrender.com/api/keep-alive
    app.get('/api/keep-alive', async (req, res) => {
        try {
            console.log('⏰ [Keep-Alive] กำลังรับแรงกระตุ้นจาก cron-job.org...');
            
            // สะกิดเฉยๆ ไม่ต้องเก็บค่าไว้พ่นออก Response
            await testConnection(); 
            
            console.log('✅ [Keep-Alive] สำเร็จ! Render ตื่น และ Supabase โดนสะกิดแล้ว');
            
            // คืนค่ากลับไปเป็นสตริงสั้นๆ แค่คำว่า OK เพื่อประหยัดพื้นที่ข้อมูลสุดๆ
            return res.status(200).send("OK");
            
        } catch (error) {
            console.error('❌ [Keep-Alive] เกิดข้อผิดพลาด:', error.message);
            return res.status(500).send("Failed");
        }
    });

    app.listen(config.port, () => {
      console.log('');
      console.log('╔══════════════════════════════════════════╗');
      console.log('║   💰 ManageMoney LINE Bot Started!       ║');
      console.log('╠══════════════════════════════════════════╣');
      console.log(`║   🌐 Port: ${config.port}                          ║`);
      console.log('║   📡 Webhook: /webhook                   ║');
      console.log(`║   🤖 AI: Gemini ${config.gemini.model}          ║`);
      console.log('║   🗄️  DB: Supabase                       ║');
      console.log('╚══════════════════════════════════════════╝');
      console.log('');
      
      // ❌ ลบ Block `setInterval` ตรงนี้ออกทั้งหมดเลยครับ
      
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

startServer();