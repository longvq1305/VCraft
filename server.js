require('dotenv').config();
const app = require('./app');
const { initializeDatabase, seedDatabase, bootstrapAdmin } = require('./src/config/database');
const scanService = require('./src/services/scanService');

const PORT = process.env.PORT || 3000;
const isProduction = process.env.NODE_ENV === 'production';

// Khởi tạo schema; production chỉ tạo admin từ biến môi trường, môi trường khác nạp dữ liệu demo.
try {
  initializeDatabase();
  if (isProduction) {
    bootstrapAdmin({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
    console.log('[vCraft] Cơ sở dữ liệu SQLite đã sẵn sàng.');
  } else {
    seedDatabase();
    console.log('[vCraft] Cơ sở dữ liệu SQLite đã được khởi tạo và nạp dữ liệu mẫu thành công.');
  }
} catch (err) {
  console.error('[vCraft] Lỗi khởi tạo cơ sở dữ liệu:', err);
  process.exit(1);
}

const server = app.listen(PORT, () => {
  console.log(`[vCraft] Máy chủ vCraft đang hoạt động tại: http://localhost:${PORT}`);
  if (process.env.NODE_ENV !== 'production') {
    console.log('[vCraft] Tài khoản thử nghiệm:');
    console.log('  - Quản trị viên: admin@vcraft.vn / Admin@123');
    console.log('  - Khách hàng:    buyer@vcraft.vn / Buyer@123');
    console.log('  - Nghệ nhân gốm: gom.battrang@vcraft.vn / Artisan@123');
    console.log('  - Nghệ nhân lụa: lua.vanphuc@vcraft.vn / Artisan@123');
  }
});
const uploadTimeoutMin = Number(process.env.VCRAFT_UPLOAD_TIMEOUT_MIN);
server.requestTimeout = (Number.isFinite(uploadTimeoutMin) && uploadTimeoutMin > 0 ? uploadTimeoutMin : 30) * 60_000;

// Dựng 3D từ ảnh: worker luôn chạy (rảnh thì không tốn gì) để job nhận sau khi chép đủ trọng số mà
// không khởi động lại máy chủ vẫn được xử lý; form tải ảnh tự khóa khi thiếu bộ dựng.
try {
  const recovered = scanService.recoverInterruptedJobs();
  if (recovered > 0) console.log(`[vCraft] Đã đưa ${recovered} job dựng 3D dở dang về hàng đợi.`);
  scanService.startWorker();
} catch (err) {
  console.error('[vCraft] Không khởi động được worker dựng 3D:', err);
}
console.log(scanService.isAvailable()
  ? '[vCraft] Dựng 3D từ ảnh (ComfyUI + Pixal3D) đã sẵn sàng.'
  : '[vCraft] Dựng 3D từ ảnh đang tắt: thiếu ComfyUI hoặc trọng số Pixal3D (xem VCRAFT_COMFYUI_DIR và README).');

// Graceful shutdown: dừng worker dựng 3D (kill tiến trình con, trả job về hàng đợi) rồi đóng máy chủ.
let shuttingDown = false;
function handleShutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n[vCraft] Nhận tín hiệu ${signal}. Đang đóng máy chủ an toàn...`);
  const workerStopped = scanService.stopWorker().catch((err) => {
    console.error('[vCraft] Lỗi khi dừng worker dựng 3D:', err);
  });
  server.close(async () => {
    await workerStopped;
    console.log('[vCraft] Máy chủ đã dừng.');
    process.exit(0);
  });
}

process.on('SIGINT', () => handleShutdown('SIGINT'));
process.on('SIGTERM', () => handleShutdown('SIGTERM'));
