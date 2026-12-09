const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const { requiredFiles } = require('../../src/services/scanPipeline');

/** Căn độ dài tới bội số của 4 bằng ký tự đệm. */
function pad4(buffer, fill) {
  const remainder = buffer.length % 4;
  return remainder === 0 ? buffer : Buffer.concat([buffer, Buffer.alloc(4 - remainder, fill)]);
}

/** Dựng GLB tối thiểu, hợp lệ với bộ kiểm tra tệp tải lên. */
function buildMinimalGlb() {
  const jsonChunk = pad4(Buffer.from('{"asset":{"version":"2.0"}}', 'utf8'), 0x20);
  const header = Buffer.alloc(20);
  header.write('glTF', 0, 'ascii');
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(20 + jsonChunk.length, 8);
  header.writeUInt32LE(jsonChunk.length, 12);
  header.writeUInt32LE(0x4e4f534a, 16);
  return Buffer.concat([header, jsonChunk]);
}

/** Tạo JPEG nhỏ phục vụ tải ảnh và kiểm tra chiều EXIF. */
function makeScanJpeg({ width = 24, height = 16, orientation = 1 } = {}) {
  return sharp({ create: { width, height, channels: 3, background: '#c98c64' } })
    .withMetadata({ orientation })
    .jpeg()
    .toBuffer();
}

/** Runner giả chỉ cần đọc được thư mục đầu vào, không khởi động ComfyUI. */
async function okRunner({ viewsDir }) {
  await fs.promises.access(viewsDir, fs.constants.R_OK);
  return buildMinimalGlb();
}

/** Tạo các tệp mà scanPipeline kiểm tra dưới VCRAFT_COMFYUI_DIR của test. */
function createFakeComfyFiles() {
  for (const file of requiredFiles()) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, '');
  }
}

module.exports = { buildMinimalGlb, makeScanJpeg, okRunner, createFakeComfyFiles };
