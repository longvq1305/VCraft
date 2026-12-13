const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');

const MODELS_DIR = path.resolve(__dirname, '../../public/uploads/models');
const MODELS_WEB_PREFIX = '/uploads/models/';

/** Dung lượng tối đa của một tệp mô hình 3D (byte). */
const MAX_MODEL_BYTES = 30 * 1024 * 1024;

const GLB_MAGIC = 0x46546c67; // "glTF" (little-endian)
const GLB_VERSION = 2;
const CHUNK_TYPE_JSON = 0x4e4f534a; // "JSON"
const GLB_PREFIX_BYTES = 20; // Header 12 byte + chunk length 4 byte + chunk type 4 byte

/**
 * Phần mở rộng glTF mà `<model-viewer>` hiển thị được mà không cần bộ giải mã tải từ CDN
 * (CSP của vCraft chặn các bộ giải mã Draco, KTX2/BasisU và Meshopt đặt ở domain ngoài).
 */
const ALLOWED_REQUIRED_EXTENSIONS = new Set([
  'KHR_mesh_quantization',
  'KHR_texture_transform',
  'KHR_materials_unlit',
  'KHR_materials_emissive_strength',
  'KHR_materials_clearcoat',
  'KHR_materials_transmission',
  'KHR_materials_volume',
  'KHR_materials_ior',
  'KHR_materials_specular',
  'KHR_materials_sheen',
  'KHR_materials_iridescence',
  'KHR_materials_variants',
  'KHR_lights_punctual',
  'EXT_texture_webp'
]);

/** Phần mở rộng vật liệu cũ mà trình xem không còn hỗ trợ; server tự chuyển sang metallic-roughness. */
const SPEC_GLOSS_EXTENSION = 'KHR_materials_pbrSpecularGlossiness';

/** Phần mở rộng nén cần bộ giải mã ngoài; lỗi với chúng được khuyên xuất lại không nén. */
const COMPRESSION_EXTENSIONS = new Set([
  'KHR_draco_mesh_compression',
  'EXT_meshopt_compression',
  'KHR_texture_basisu'
]);

/**
 * Tạo lỗi kiểm tra mô hình (thông báo tiếng Việt hiển thị trực tiếp cho nghệ nhân).
 * @param {string} message
 * @returns {Error}
 */
function modelError(message) {
  const error = new Error(message);
  error.code = 'INVALID_MODEL';
  return error;
}

/**
 * Đọc và kiểm tra cấu trúc GLB (không tin đuôi tệp hay mimetype), chưa xét phần mở rộng.
 * @param {Buffer} buffer Nội dung tệp tải lên.
 * @returns {object} Phần mô tả glTF (chunk JSON đã parse).
 * @throws {Error} Lỗi có `code = 'INVALID_MODEL'` và thông báo tiếng Việt.
 */
function parseGlb(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < GLB_PREFIX_BYTES) {
    throw modelError('Tệp không phải mô hình GLB hợp lệ (quá ngắn).');
  }
  if (buffer.readUInt32LE(0) !== GLB_MAGIC) {
    throw modelError('Tệp không phải định dạng GLB (thiếu dấu hiệu "glTF"). Hãy xuất mô hình từ ứng dụng quét ở định dạng GLB.');
  }
  if (buffer.readUInt32LE(4) !== GLB_VERSION) {
    throw modelError('Chỉ hỗ trợ GLB phiên bản 2.');
  }
  if (buffer.readUInt32LE(8) !== buffer.length) {
    throw modelError('Tệp GLB bị hỏng hoặc tải lên chưa đầy đủ (độ dài khai báo không khớp).');
  }
  if (buffer.readUInt32LE(16) !== CHUNK_TYPE_JSON) {
    throw modelError('Tệp GLB không hợp lệ (khối dữ liệu đầu tiên phải là JSON).');
  }

  const jsonLength = buffer.readUInt32LE(12);
  if (GLB_PREFIX_BYTES + jsonLength > buffer.length) {
    throw modelError('Tệp GLB bị hỏng (khối JSON vượt quá độ dài tệp).');
  }

  let gltf;
  try {
    gltf = JSON.parse(buffer.toString('utf8', GLB_PREFIX_BYTES, GLB_PREFIX_BYTES + jsonLength));
  } catch (err) {
    throw modelError('Tệp GLB không hợp lệ (không đọc được phần mô tả JSON).');
  }
  if (!gltf || typeof gltf !== 'object' || Array.isArray(gltf)) {
    throw modelError('Tệp GLB không hợp lệ (phần mô tả JSON sai cấu trúc).');
  }
  if (!gltf.asset || gltf.asset.version !== '2.0') {
    throw modelError('Tệp GLB phải khai báo asset.version là "2.0".');
  }

  for (const key of ['buffers', 'images']) {
    const items = gltf[key];
    if (items === undefined) continue;
    if (!Array.isArray(items)) {
      throw modelError('Tệp GLB không hợp lệ (phần mô tả JSON sai cấu trúc).');
    }
    for (const item of items) {
      if (item && item.uri !== undefined && !(typeof item.uri === 'string' && /^data:/i.test(item.uri))) {
        throw modelError('Tệp GLB không tự chứa dữ liệu (tham chiếu tới tệp hoặc địa chỉ ngoài). Hãy xuất lại thành một tệp GLB duy nhất.');
      }
    }
  }

  for (const key of ['extensionsRequired', 'extensionsUsed']) {
    if (gltf[key] !== undefined && !Array.isArray(gltf[key])) {
      throw modelError(`Tệp GLB không hợp lệ (${key} sai cấu trúc).`);
    }
  }
  return gltf;
}

/**
 * Từ chối nếu `extensionsRequired` có phần mở rộng ngoài danh sách cho phép.
 * @param {object} gltf
 * @param {Set<string>} [tolerated] Phần mở rộng được bỏ qua vì sẽ được chuyển đổi.
 * @throws {Error} Lỗi `INVALID_MODEL`; chỉ khuyên "xuất không nén" khi có phần mở rộng nén bị chặn.
 */
function assertSupportedExtensions(gltf, tolerated = new Set()) {
  const unsupported = (gltf.extensionsRequired || [])
    .filter((name) => !ALLOWED_REQUIRED_EXTENSIONS.has(name) && !tolerated.has(name));
  if (unsupported.length === 0) return;

  let message = `Mô hình dùng phần mở rộng chưa được hỗ trợ: ${unsupported.map(String).join(', ')}.`;
  if (unsupported.some((name) => COMPRESSION_EXTENSIONS.has(name))) {
    message += ' Hãy xuất lại GLB không nén (tắt Draco, Meshopt, KTX2/Basis) rồi tải lên.';
  }
  if (unsupported.some((name) => !COMPRESSION_EXTENSIONS.has(name))) {
    message += ' Trình xem 3D của vCraft không hỗ trợ phần mở rộng này; hãy xuất lại GLB không dùng nó (vật liệu PBR metallic-roughness chuẩn).';
  }
  throw modelError(message);
}

/**
 * Kiểm tra toàn bộ nội dung GLB: cấu trúc, tính tự chứa và danh sách phần mở rộng cho phép.
 * @param {Buffer} buffer Nội dung tệp.
 * @returns {void}
 * @throws {Error} Lỗi có `code = 'INVALID_MODEL'` và thông báo tiếng Việt.
 */
function validateGlb(buffer) {
  assertSupportedExtensions(parseGlb(buffer));
}

/**
 * Chuyển vật liệu specular-glossiness sang metallic-roughness bằng glTF-Transform.
 * Tải thư viện khi cần (nặng, kéo theo sharp qua ndarray-pixels) và chỉ dùng bản CJS của gói.
 * @param {Buffer} buffer GLB đã qua kiểm tra cấu trúc.
 * @returns {Promise<Buffer>}
 */
async function convertSpecGlossToMetalRough(buffer) {
  try {
    const { NodeIO } = require('@gltf-transform/core');
    const { ALL_EXTENSIONS } = require('@gltf-transform/extensions');
    const { metalRough } = require('@gltf-transform/functions');

    const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
    const document = await io.readBinary(new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength));
    await document.transform(metalRough());
    const output = await io.writeBinary(document);
    return Buffer.from(output.buffer, output.byteOffset, output.byteLength);
  } catch (err) {
    console.error('Không chuyển được GLB specular-glossiness sang metallic-roughness:', err);
    throw modelError(
      'Mô hình dùng vật liệu Specular-Glossiness cũ và vCraft không tự chuyển đổi được. ' +
      'Hãy xuất lại GLB với vật liệu PBR metallic-roughness (chuẩn glTF 2.0).'
    );
  }
}

/**
 * Chuẩn hóa GLB trước khi lưu: kiểm tra cấu trúc; nếu có vật liệu specular-glossiness
 * (`KHR_materials_pbrSpecularGlossiness`) thì chuyển sang metallic-roughness; rồi kiểm tra lại
 * toàn bộ (danh sách phần mở rộng, 30 MB) trên tệp kết quả.
 * @param {Buffer} buffer Nội dung tệp tải lên.
 * @returns {Promise<Buffer>} GLB sẽ được lưu (có thể khác tệp gốc).
 * @throws {Error} Lỗi có `code = 'INVALID_MODEL'` và thông báo tiếng Việt.
 */
async function normalizeGlb(buffer) {
  const gltf = parseGlb(buffer);
  const usesSpecGloss = [gltf.extensionsRequired, gltf.extensionsUsed]
    .some((list) => Array.isArray(list) && list.includes(SPEC_GLOSS_EXTENSION));
  if (!usesSpecGloss) {
    assertSupportedExtensions(gltf);
    // Tệp tải lên đã bị Multer chặn ở 30 MB; GLB do bộ dựng 3D sinh ra chỉ được kiểm ở đây.
    if (buffer.length > MAX_MODEL_BYTES) {
      throw modelError('Mô hình 3D vượt quá 30MB.');
    }
    return buffer;
  }

  // Từ chối sớm phần mở rộng khác không hỗ trợ (vd. Draco) trước khi mất công chuyển đổi.
  assertSupportedExtensions(gltf, new Set([SPEC_GLOSS_EXTENSION]));
  const converted = await convertSpecGlossToMetalRough(buffer);
  validateGlb(converted);
  if (converted.length > MAX_MODEL_BYTES) {
    throw modelError('Sau khi chuyển vật liệu sang chuẩn mới, mô hình vượt quá 30MB. Hãy giảm độ chi tiết hoặc kích thước texture khi xuất GLB.');
  }
  return converted;
}

/**
 * Ghi tệp GLB vào public/uploads/models với tên ngẫu nhiên.
 * @param {Buffer} buffer Nội dung đã qua `normalizeGlb`.
 * @returns {Promise<string>} Đường dẫn web: /uploads/models/<uuid>.glb
 */
async function saveModel(buffer) {
  await fs.promises.mkdir(MODELS_DIR, { recursive: true });
  const filename = `${crypto.randomUUID()}.glb`;
  await fs.promises.writeFile(path.join(MODELS_DIR, filename), buffer, { flag: 'wx' });
  return `${MODELS_WEB_PREFIX}${filename}`;
}

/**
 * Xóa tệp mô hình nếu đường dẫn nằm trong /uploads/models/ (chặn path traversal bằng basename).
 * @param {string|null|undefined} webPath
 * @returns {void}
 */
function deleteModelFile(webPath) {
  if (!webPath || typeof webPath !== 'string') return;
  if (!webPath.startsWith(MODELS_WEB_PREFIX)) return;

  const fullPath = path.join(MODELS_DIR, path.basename(webPath));
  try {
    fs.rmSync(fullPath, { force: true });
  } catch (err) {
    // Bỏ qua lỗi xóa: tệp mồ côi không ảnh hưởng dữ liệu.
  }
}

const modelMulter = multer({
  storage: multer.memoryStorage(),
  fileFilter(req, file, cb) {
    if (path.extname(file.originalname || '').toLowerCase() === '.glb') {
      return cb(null, true);
    }
    return cb(modelError('Chỉ chấp nhận tệp mô hình 3D định dạng .glb.'), false);
  },
  limits: {
    fileSize: MAX_MODEL_BYTES,
    files: 1
  }
});

/**
 * Bọc Multer: lỗi tải lên thành flash tiếng Việt rồi quay về trang sửa tác phẩm.
 * @param {import('express').RequestHandler} multerMiddleware
 * @returns {import('express').RequestHandler}
 */
function wrapModelMulter(multerMiddleware) {
  return (req, res, next) => {
    multerMiddleware(req, res, (err) => {
      if (!err) return next();

      let message = 'Lỗi khi tải mô hình 3D lên.';
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          message = 'Dung lượng mô hình vượt quá giới hạn 30MB. Hãy giảm số ảnh/độ chi tiết khi xuất GLB.';
        } else if (err.code === 'LIMIT_FILE_COUNT') {
          message = 'Chỉ được tải lên một mô hình mỗi lần.';
        } else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
          message = 'Trường tải mô hình không hợp lệ.';
        } else {
          message = `Lỗi tải mô hình: ${err.message}`;
        }
      } else if (err.code === 'INVALID_MODEL') {
        message = err.message;
      }

      if (typeof req.flash === 'function') {
        req.flash('error', message);
      }
      return res.redirect(`/artisan/products/${req.params.id}/edit`);
    });
  };
}

/** Middleware nhận đúng một tệp ở trường `model_file` vào `req.file`. */
const uploadProductModel = wrapModelMulter(modelMulter.single('model_file'));

module.exports = {
  MAX_MODEL_BYTES,
  ALLOWED_REQUIRED_EXTENSIONS,
  uploadProductModel,
  validateGlb,
  normalizeGlb,
  saveModel,
  deleteModelFile
};
