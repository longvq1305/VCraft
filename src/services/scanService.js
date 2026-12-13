const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const ModelScanJob = require('../models/ModelScanJob');
const Product = require('../models/Product');
const modelService = require('./modelService');
const scanPipeline = require('./scanPipeline');
const { VIEW_NAMES } = require('./scanGraph');

/**
 * Dựng 3D từ ảnh: nhận tệp (Multer ghi thẳng ra đĩa), kiểm tra, xếp hàng đợi và chạy tuần tự
 * từng job một trong process (nặng CPU/GPU). Pipeline thật nằm ở scanPipeline; test thay bằng runner giả.
 */

const DEFAULT_MAX_PHOTO_MB = 25;
const DEFAULT_MAX_QUEUE = 5;
const MIN_HEIGHT_CM = 1;
const MAX_HEIGHT_CM = 200;
const MAX_UPLOAD_FIELDS = 6;
const MAX_UPLOAD_FIELD_BYTES = 1024;
// Trần header mỗi phần của Busboy là 16 KiB; chừa thêm chỗ cho dấu phân cách multipart.
const MULTIPART_PART_OVERHEAD = 18 * 1024;
const VIEW_FIELDS = VIEW_NAMES.map((name) => ({ name: `view_${name}`, maxCount: 1 }));
const MAX_PHOTOS = VIEW_FIELDS.length;
const VIEW_LABELS = { front: 'Mặt trước', left: 'Bên trái', back: 'Mặt sau', right: 'Bên phải' };
const PHOTO_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const VIEWS_DIR = 'views';
/** Thư mục tạm của upload dở dang cũ hơn mức này (ms) bị dọn khi khởi động. */
const STALE_TEMP_MS = 60 * 60 * 1000;
const TEMP_PREFIX = 'tmp-';
const REMOVE_OPTIONS = { recursive: true, force: true, maxRetries: 10, retryDelay: 200 };

const GENERIC_FAILURE = 'Dựng 3D thất bại do lỗi không mong đợi. Vui lòng thử lại hoặc chụp bộ ảnh khác.';

const uploadingProducts = new Set();

/** @type {null|((context: Object) => Promise<Buffer>)} */
let runnerOverride = null;
let workerStarted = false;
let looping = false;
let loopPromise = Promise.resolve();
/** @type {null|{ jobId: number, controller: AbortController, reason: 'cancel'|'shutdown'|null }} */
let current = null;
/** @type {Array<() => void>} */
let idleWaiters = [];

/**
 * Tạo lỗi kiểm tra đầu vào/hàng đợi (thông báo tiếng Việt hiển thị trực tiếp cho nghệ nhân).
 * @param {string} message
 * @param {'INVALID_SCAN'|'SCAN_CONFLICT'|'QUEUE_FULL'} [code]
 * @returns {Error}
 */
function scanError(message, code = 'INVALID_SCAN') {
  const err = new Error(message);
  err.code = code;
  return err;
}

/** @returns {number} Dung lượng tối đa của mỗi ảnh (MB), đọc lúc gọi. */
function maxPhotoMb() {
  const value = Number(process.env.VCRAFT_SCAN_MAX_PHOTO_MB);
  return Number.isFinite(value) && value > 0 ? value : DEFAULT_MAX_PHOTO_MB;
}

/** @returns {number} Số job chờ tối đa toàn hệ thống, đọc lúc gọi. */
function maxQueue() {
  const value = Number.parseInt(process.env.VCRAFT_SCAN_MAX_QUEUE, 10);
  return Number.isInteger(value) && value >= 0 ? value : DEFAULT_MAX_QUEUE;
}

/**
 * Giới hạn hiển thị trên form tải ảnh.
 * @returns {{ maxPhotoMb: number, views: string[] }}
 */
function getLimits() {
  return { maxPhotoMb: maxPhotoMb(), views: VIEW_NAMES };
}

/** @returns {string} Thư mục gốc chứa các job (VCRAFT_SCAN_DIR, mặc định data/scans), đọc lúc gọi. */
function scanRoot() {
  return path.resolve(process.cwd(), process.env.VCRAFT_SCAN_DIR || 'data/scans');
}

/**
 * @param {number|string} jobId
 * @returns {string} Thư mục làm việc của job.
 */
function jobDir(jobId) {
  return path.join(scanRoot(), String(jobId));
}

/** Dọn thư mục khi xóa tác phẩm; worker tự dọn job đang chạy sau khi nhận tín hiệu hủy. */
function removeJobDir(jobId) {
  if (current?.jobId !== jobId) removeDirSync(jobDir(jobId));
}

/**
 * Máy chủ có thể dựng 3D: đủ công cụ ngoài, hoặc đang dùng runner giả của test.
 * @returns {boolean}
 */
function isAvailable() {
  return Boolean(runnerOverride) || scanPipeline.isToolchainAvailable();
}

/**
 * Thay runner chạy pipeline (chỉ dành cho test).
 * @param {null|((context: { job: Object, workDir: string, viewsDir: string, onStage: Function, signal: AbortSignal }) => Promise<Buffer>)} fn
 */
function setRunnerForTests(fn) {
  runnerOverride = fn || null;
}

/**
 * Xóa thư mục, bỏ qua mọi lỗi (thư mục rác không ảnh hưởng dữ liệu).
 * @param {string|null|undefined} dir
 */
function removeDirSync(dir) {
  if (!dir) return;
  try {
    fs.rmSync(dir, REMOVE_OPTIONS);
  } catch (err) {
    console.error('[vCraft] Không xóa được thư mục dựng 3D:', dir, err.message);
  }
}

/**
 * Xóa mọi thứ trong thư mục job, trừ các tên được giữ lại.
 * @param {string} dir
 * @param {(name: string) => boolean} keep
 */
async function clearDirExcept(dir, keep) {
  let entries = [];
  try {
    entries = await fs.promises.readdir(dir);
  } catch (err) {
    return;
  }
  for (const name of entries) {
    if (keep(name)) continue;
    try {
      await fs.promises.rm(path.join(dir, name), REMOVE_OPTIONS);
    } catch (err) {
      console.error('[vCraft] Không xóa được tệp dựng 3D:', name, err.message);
    }
  }
}

/** Chỉ thư mục ảnh gốc có ảnh mặt trước mới đủ đầu vào để chạy. */
function findInput(dir) {
  const viewsDir = path.join(dir, VIEWS_DIR);
  if (readDir(viewsDir).some((entry) => {
    if (!entry.isFile()) return false;
    const { name, ext } = path.parse(entry.name);
    return name === 'front' && PHOTO_EXTENSIONS.has(ext);
  })) {
    return viewsDir;
  }
}

/** @returns {fs.Dirent[]} Các mục trong thư mục nếu có thể đọc. */
function readDir(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true });
  } catch (err) {
    return [];
  }
}

/** Đọc phần đầu của tệp vào bộ đệm dùng để kiểm tra định dạng. */
async function readSignature(filePath, head) {
  const handle = await fs.promises.open(filePath, 'r');
  try {
    const { bytesRead } = await handle.read(head, 0, head.length, 0);
    return bytesRead;
  } finally {
    await handle.close();
  }
}

/** Kiểm tra chữ ký JPEG, PNG hoặc WebP, không tin MIME do trình duyệt gửi. */
async function hasPhotoSignature(filePath, head) {
  const size = await readSignature(filePath, head);
  return (size >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)
    || (size >= 4 && head[0] === 0x89 && head.toString('latin1', 1, 4) === 'PNG')
    || (size >= 12 && head.toString('latin1', 0, 4) === 'RIFF' && head.toString('latin1', 8, 12) === 'WEBP');
}

function invalidPhoto(view) {
  return scanError(`Ảnh ${VIEW_LABELS[view]} không phải ảnh JPG, PNG hoặc WebP hợp lệ.`);
}

/**
 * Chuẩn hóa chiều cao nghệ nhân nhập (cm).
 * @param {unknown} raw
 * @returns {number|null} null nếu để trống.
 * @throws {Error} INVALID_SCAN nếu ngoài 1–200.
 */
function parseHeightCm(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const value = Number(String(raw).trim().replace(',', '.'));
  if (!Number.isFinite(value) || value < MIN_HEIGHT_CM || value > MAX_HEIGHT_CM) {
    throw scanError(`Chiều cao thật phải từ ${MIN_HEIGHT_CM} đến ${MAX_HEIGHT_CM} cm.`);
  }
  return Math.round(value * 10) / 10;
}

/**
 * Kiểm tra điều kiện nhận job mới của tác phẩm (đồng bộ).
 * @param {number|string} productId
 * @throws {Error} SCAN_CONFLICT hoặc QUEUE_FULL.
 */
function assertCanEnqueue(productId) {
  if (ModelScanJob.findActiveByProduct(productId)) {
    throw scanError('Tác phẩm này đang có một lượt dựng 3D chưa xong. Hãy chờ hoặc hủy lượt đó trước.', 'SCAN_CONFLICT');
  }
  if (ModelScanJob.countQueued() >= maxQueue()) {
    throw scanError('Hàng đợi dựng 3D đang đầy. Vui lòng thử lại sau ít phút.', 'QUEUE_FULL');
  }
}

/** Kiểm tra quyền mà không tải ảnh và công đoạn của tác phẩm. */
function assertScanOwner(productId, artisanId) {
  if (!Product.countBy({ id: productId, artisan_id: artisanId })) {
    const err = new Error('Không tìm thấy tác phẩm hoặc bạn không có quyền chỉnh sửa.');
    err.status = 404;
    throw err;
  }
}

/** Dọn tệp upload; chỉ xóa cả thư mục nếu đó là thư mục tạm do Multer tạo. */
function discardUpload(files) {
  const tempDirs = new Set();
  for (const view of VIEW_NAMES) {
    const file = files[view];
    if (!file) continue;
    const dir = path.dirname(file.path);
    if (path.basename(dir).startsWith(TEMP_PREFIX) && path.dirname(dir) === scanRoot()) {
      tempDirs.add(dir);
    } else {
      removeDirSync(file.path);
    }
  }
  for (const dir of tempDirs) removeDirSync(dir);
}

/** Chèn job và đặt đầu vào vào thư mục riêng trước khi worker hoặc yêu cầu khác có thể chạy. */
function storeJob(data, writeInput) {
  // Tác phẩm có thể đã bị xóa trong lúc đọc chữ ký ảnh.
  assertScanOwner(data.productId, data.artisanId);
  assertCanEnqueue(data.productId);
  const jobId = ModelScanJob.createJob(data);
  const dir = jobDir(jobId);
  try {
    removeDirSync(dir); // Thư mục sót của lần chạy cũ trùng id (CSDL đã dựng lại).
    writeInput(dir);
  } catch (err) {
    ModelScanJob.deleteById(jobId);
    removeDirSync(dir);
    throw err;
  }
  return ModelScanJob.findById(jobId);
}

function moveUpload(filePath, destination) {
  try {
    fs.renameSync(filePath, destination);
  } catch (err) {
    fs.copyFileSync(filePath, destination); // Có thể nằm trên ổ đĩa khác.
  }
}

/**
 * Kiểm tra bộ ảnh đã tải, chuyển vào thư mục job và xếp hàng; luôn dọn thư mục tải tạm.
 * @param {{ productId: number, artisanId: number, files: Partial<Record<'front'|'left'|'back'|'right', { path: string }>>, heightCm?: unknown }} input
 * @returns {Promise<Object>} Hàng job vừa tạo.
 */
async function enqueuePhotos({ productId, artisanId, files, heightCm }) {
  let job;
  try {
    if (!files.front) {
      throw scanError('Vui lòng chọn ảnh mặt trước của tác phẩm.');
    }
    const height = parseHeightCm(heightCm);
    assertCanEnqueue(productId);
    const head = Buffer.alloc(12);
    let frameCount = 0;
    for (const view of VIEW_NAMES) {
      const file = files[view];
      if (!file) continue;
      if (!PHOTO_EXTENSIONS.has(path.extname(file.path).toLowerCase()) || !(await hasPhotoSignature(file.path, head))) {
        throw invalidPhoto(view);
      }
      frameCount++;
    }
    job = storeJob({ productId, artisanId, heightCm: height, frameCount }, (dir) => {
      const viewsDir = path.join(dir, VIEWS_DIR);
      fs.mkdirSync(viewsDir, { recursive: true });
      for (const view of VIEW_NAMES) {
        const file = files[view];
        if (!file) continue;
        const ext = path.extname(file.path).toLowerCase();
        moveUpload(file.path, path.join(viewsDir, `${view}${ext}`));
      }
    });
  } finally {
    discardUpload(files);
  }
  kick();
  return job;
}

/**
 * Dạng công khai của job cho JSON và view.
 * @param {Object|null|undefined} job Hàng model_scan_jobs.
 * @returns {Object|null}
 */
function toPublic(job) {
  if (!job) return null;
  return {
    id: job.id,
    sourceKind: job.source_kind,
    status: job.status,
    stage: job.stage ?? null,
    progress: job.progress ?? 0,
    queuePosition: job.status === 'queued' ? ModelScanJob.countQueuedBefore(job.id) : null,
    frameCount: job.frame_count ?? null,
    heightCm: job.height_cm ?? null,
    errorMessage: job.error_message ?? null,
    createdAt: job.created_at,
    startedAt: job.started_at ?? null,
    completedAt: job.completed_at ?? null
  };
}

/**
 * Hủy job đang chờ hoặc đang xử lý. Job đang xử lý: ngắt tín hiệu để kill cả cây tiến trình con;
 * thư mục job được xóa khi tiến trình đã dừng.
 * @param {number|string} jobId
 * @returns {boolean} true nếu job vừa chuyển sang cancelled.
 */
function cancelJob(jobId) {
  const job = ModelScanJob.findById(jobId);
  if (!job) return false;
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  if (job.status === 'queued') {
    const changed = ModelScanJob.transition(job.id, ['queued'], { status: 'cancelled', completed_at: now });
    if (!changed) return cancelJob(jobId); // Worker vừa nhận job: thử lại như job đang xử lý.
    removeDirSync(jobDir(job.id));
    return true;
  }
  if (job.status === 'processing') {
    ModelScanJob.transition(job.id, ['processing'], { status: 'cancelled', completed_at: now });
    if (current && current.jobId === job.id) {
      current.reason = 'cancel';
      current.controller.abort();
    } else {
      removeDirSync(jobDir(job.id));
    }
    return true;
  }
  return false;
}

/**
 * Đưa job processing sót lại (máy chủ tắt giữa chừng) về queued, giữ đầu vào, xóa phần còn lại.
 * Dọn luôn thư mục upload tạm bị bỏ dở.
 * @returns {number} Số job đã đưa về hàng đợi.
 */
function recoverInterruptedJobs() {
  let recovered = 0;
  for (const job of ModelScanJob.findProcessing()) {
    const dir = jobDir(job.id);
    const entries = readDir(dir);
    if (!findInput(dir)) {
      ModelScanJob.transition(job.id, ['processing'], {
        status: 'failed',
        error_message: 'Máy chủ khởi động lại và không còn ảnh mặt trước. Vui lòng tải lại ảnh.',
        completed_at: new Date().toISOString().slice(0, 19).replace('T', ' ')
      });
      for (const entry of entries) {
        if (entry.name !== 'pipeline.log') removeDirSync(path.join(dir, entry.name));
      }
      continue;
    }
    for (const entry of entries) {
      if (entry.name !== VIEWS_DIR) removeDirSync(path.join(dir, entry.name));
    }
    ModelScanJob.transition(job.id, ['processing'], { status: 'queued', stage: null, progress: 0, started_at: null });
    recovered++;
  }
  try {
    for (const entry of fs.readdirSync(scanRoot(), { withFileTypes: true })) {
      if (!entry.isDirectory() || !entry.name.startsWith(TEMP_PREFIX)) continue;
      const full = path.join(scanRoot(), entry.name);
      if (Date.now() - fs.statSync(full).mtimeMs > STALE_TEMP_MS) removeDirSync(full);
    }
  } catch (err) {
    // Chưa có thư mục gốc: không có gì để dọn.
  }
  return recovered;
}

/**
 * Ghi giai đoạn/tiến độ của job đang chạy (bỏ qua nếu job không còn processing).
 * @param {number} jobId
 * @param {string} stage
 * @param {number} progress
 * @param {{ frameCount?: number }} [extra]
 */
function recordStage(jobId, stage, progress, extra = {}) {
  try {
    const fields = { stage, progress: Math.max(0, Math.min(100, Math.round(progress))) };
    if (extra.frameCount !== undefined) fields.frame_count = extra.frameCount;
    ModelScanJob.transition(jobId, ['processing'], fields);
  } catch (err) {
    console.error('[vCraft] Không ghi được tiến độ dựng 3D:', err.message);
  }
}

/**
 * Chạy một job: runner → chuẩn hóa GLB → lưu → gắn vào tác phẩm → dọn thư mục.
 * Không bao giờ reject: mọi lỗi được log và ghi thành failed.
 * @param {Object} job Hàng job đang queued.
 * @returns {Promise<void>}
 */
async function processJob(job) {
  const now = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
  if (!ModelScanJob.transition(job.id, ['queued'], { status: 'processing', stage: null, progress: 0, started_at: now() })) {
    return; // Đã bị hủy giữa lúc chọn và bắt đầu.
  }
  const controller = new AbortController();
  current = { jobId: job.id, controller, reason: null };
  const workDir = jobDir(job.id);
  const viewsDir = findInput(workDir);
  let savedPath = null;

  try {
    if (!viewsDir) {
      throw Object.assign(new Error('Không thấy đầu vào của job'), {
        userMessage: job.source_kind === 'video'
          ? 'Dựng 3D từ video đã ngừng hỗ trợ. Vui lòng tải ảnh chụp tác phẩm (1–4 góc).'
          : 'Không tìm thấy ảnh mặt trước đã tải lên. Vui lòng tải lại ảnh.'
      });
    }
    const runner = runnerOverride || scanPipeline.runPipeline;
    const glb = await runner({
      job: ModelScanJob.findById(job.id) || job,
      workDir,
      viewsDir,
      onStage: (stage, progress, extra) => recordStage(job.id, stage, progress, extra),
      signal: controller.signal
    });
    if (controller.signal.aborted) {
      throw Object.assign(new Error('Đã hủy'), { code: 'SCAN_ABORTED' });
    }

    const normalized = await modelService.normalizeGlb(glb);
    savedPath = await modelService.saveModel(normalized);
    if (controller.signal.aborted) {
      throw Object.assign(new Error('Đã hủy'), { code: 'SCAN_ABORTED' });
    }
    // Từ đây đến khi ghi succeeded không có await: hủy không thể xen vào giữa.
    const attached = Product.setModel(job.product_id, job.artisan_id, { modelPath: savedPath, sizeBytes: normalized.length });
    if (!attached) {
      throw Object.assign(new Error('Tác phẩm không còn tồn tại'), { userMessage: 'Tác phẩm đã bị xóa nên không thể gắn mô hình 3D.' });
    }
    savedPath = null; // Đã gắn vào CSDL: tệp không còn là rác.
    const changed = ModelScanJob.transition(job.id, ['processing'], {
      status: 'succeeded', stage: 'postprocess', progress: 100, completed_at: now()
    });
    modelService.deleteModelFile(attached.previousPath);
    if (!changed) {
      console.error('[vCraft] Job dựng 3D', job.id, 'không còn ở trạng thái processing khi hoàn tất.');
    }
  } catch (err) {
    modelService.deleteModelFile(savedPath);
    const reason = current && current.reason;
    if (err.code === 'SCAN_ABORTED' || controller.signal.aborted) {
      if (reason === 'shutdown') {
        ModelScanJob.transition(job.id, ['processing'], { status: 'queued', stage: null, progress: 0, started_at: null });
      }
      // reason === 'cancel': cancelJob đã ghi cancelled.
    } else {
      console.error('[vCraft] Dựng 3D thất bại (job', job.id, '):', err.stack || err.message);
      const message = err.userMessage || (err.code === 'INVALID_MODEL' ? err.message : GENERIC_FAILURE);
      ModelScanJob.transition(job.id, ['processing'], { status: 'failed', error_message: message, completed_at: now() });
    }
  } finally {
    current = null;
    try {
      const final = ModelScanJob.findById(job.id);
      if (final && final.status === 'failed') {
        // Giữ pipeline.log để chẩn đoán; bỏ ảnh cho đỡ tốn đĩa.
        await clearDirExcept(workDir, (name) => name === 'pipeline.log');
      } else if (final && final.status === 'queued') {
        await clearDirExcept(workDir, (name) => name === VIEWS_DIR); // Dừng máy chủ: giữ đầu vào để chạy lại.
      } else {
        await fs.promises.rm(workDir, REMOVE_OPTIONS);
      }
    } catch (err) {
      console.error('[vCraft] Không dọn được thư mục job', job.id, err.message);
    }
  }
}

/**
 * Vòng lặp worker: lấy job chờ cũ nhất, chạy tuần tự đến khi hết hoặc bị dừng.
 * @returns {Promise<void>}
 */
async function loop() {
  looping = true;
  try {
    while (workerStarted) {
      const job = ModelScanJob.findNextQueued();
      if (!job) break;
      await processJob(job);
    }
  } catch (err) {
    console.error('[vCraft] Worker dựng 3D gặp lỗi:', err);
  } finally {
    looping = false;
    const waiters = idleWaiters;
    idleWaiters = [];
    waiters.forEach((resolve) => resolve());
  }
}

/** Đánh thức worker nếu đã khởi động và đang rảnh. */
function kick() {
  if (workerStarted && !looping) {
    loopPromise = loop();
  }
}

/** Khởi động worker (chỉ gọi từ server.js hoặc test). */
function startWorker() {
  workerStarted = true;
  kick();
}

/**
 * Dừng worker: ngắt job đang chạy (job được trả về hàng đợi) và chờ nó dọn xong.
 * @returns {Promise<void>}
 */
async function stopWorker() {
  workerStarted = false;
  if (current) {
    current.reason = 'shutdown';
    current.controller.abort();
  }
  await loopPromise;
}

/**
 * @returns {Promise<void>} Resolve khi worker không còn job đang xử lý và không còn job chờ (hoặc chưa khởi động).
 */
function waitForIdle() {
  if (!looping) return Promise.resolve();
  return new Promise((resolve) => idleWaiters.push(resolve));
}

/**
 * Thông báo lỗi Multer/kiểm tra thành flash tiếng Việt.
 * @param {Error} err
 * @returns {string}
 */
function uploadErrorMessage(err) {
  if (err.code === 'INVALID_SCAN') return err.message;
  if (['LIMIT_FIELD_COUNT', 'LIMIT_PART_COUNT', 'LIMIT_FIELD_VALUE'].includes(err.code)) {
    return 'Biểu mẫu dựng 3D có quá nhiều trường hoặc dữ liệu nhập quá dài.';
  }
  if (err.code === 'LIMIT_FILE_SIZE') return `Mỗi ảnh không được vượt quá ${maxPhotoMb()} MB.`;
  if (err.code === 'LIMIT_FILE_COUNT') return `Chỉ được tải lên tối đa ${MAX_PHOTOS} ảnh mỗi lần.`;
  if (err.code === 'LIMIT_UNEXPECTED_FILE') return 'Trường tải ảnh không hợp lệ; mỗi góc chỉ nhận một tệp.';
  return 'Lỗi khi tải ảnh lên.';
}

/** Ngừng lưu tệp trước khi dọn thư mục tạm; stream cuối dọn sau khi fd đóng. */
function discardScanUpload(state) {
  if (state.closed) return;
  state.closed = true;
  if (!state.streams.size) removeDirSync(state.dir);
  else for (const stream of state.streams) stream.destroy();
}

/**
 * Ghi từng tệp ra đĩa; giữ stream cho đến khi đóng fd để có thể dọn khi mất kết nối.
 * Multer tự xử lý lỗi đọc của file.stream; không báo lại lỗi đó qua callback lưu tệp.
 */
function scanDiskStorage(state) {
  return {
    _handleFile(req, file, cb) {
      if (state.closed) return cb(new Error('Đã dừng nhận tệp.'));
      if (!state.dir) {
        const dir = path.join(scanRoot(), `${TEMP_PREFIX}${crypto.randomUUID()}`);
        try {
          fs.mkdirSync(dir, { recursive: true });
        } catch (err) {
          return cb(err);
        }
        state.dir = dir;
      }
      const ext = path.extname(file.originalname || '').toLowerCase();
      const filename = `${crypto.randomUUID()}${ext}`;
      const filePath = path.join(state.dir, filename);
      const output = fs.createWriteStream(filePath);
      state.streams.add(output);

      let readFailed = false;
      const onReadError = () => {
        readFailed = true;
        output.destroy();
      };
      file.stream.once('error', onReadError);
      output.once('error', () => file.stream.resume());
      output.once('close', () => {
        state.streams.delete(output);
        file.stream.removeListener('error', onReadError);
        if (state.closed) {
          if (!state.streams.size) removeDirSync(state.dir);
          return;
        }
        if (readFailed) return;
        if (output.errored) return cb(output.errored);
        return cb(null, { destination: state.dir, filename, path: filePath, size: output.bytesWritten });
      });
      file.stream.pipe(output);
    },
    _removeFile(req, file, cb) {
      if (!file.path) return cb(null);
      fs.unlink(file.path, cb);
    }
  };
}

function createScanMulter(maxFileBytes, state) {
  return multer({
    storage: scanDiskStorage(state),
    fileFilter(req, file, cb) {
      if (PHOTO_EXTENSIONS.has(path.extname(file.originalname || '').toLowerCase())) return cb(null, true);
      return cb(invalidPhoto(file.fieldname.slice('view_'.length)));
    },
    limits: {
      // Busboy báo lỗi ngay tại ngưỡng; ảnh bằng đúng giới hạn vẫn hợp lệ.
      fileSize: maxFileBytes + 1,
      files: MAX_PHOTOS,
      fields: MAX_UPLOAD_FIELDS,
      fieldSize: MAX_UPLOAD_FIELD_BYTES,
      parts: MAX_PHOTOS + MAX_UPLOAD_FIELDS + 1
    }
  }).fields(VIEW_FIELDS);
}

/** Xả phần body chưa đọc trước khi trả lỗi, tránh reset socket khi client còn gửi. */
function drainUpload(req, send) {
  if (req.readableEnded) return send();
  req.once('end', send);
  req.resume();
}

/**
 * Kiểm tra sở hữu, công cụ, job đang chạy và hàng đợi TRƯỚC khi Multer nhận tệp.
 * Lỗi → xóa thư mục tạm, flash, quay về trang sửa.
 * @type {import('express').RequestHandler}
 */
function uploadScanPhotos(req, res, next) {
  const productId = Number.parseInt(req.params.id, 10);
  const editUrl = `/artisan/products/${req.params.id}/edit#model-3d`;
  const reject = (message) => drainUpload(req, () => {
    if (typeof req.flash === 'function') req.flash('error', message);
    return res.redirect(editUrl);
  });

  try {
    assertScanOwner(productId, req.session.user.id);
    if (!isAvailable()) {
      return reject('Máy chủ chưa cài bộ dựng 3D (ComfyUI + Pixal3D).');
    }
    assertCanEnqueue(productId);
  } catch (err) {
    if (err.code === 'SCAN_CONFLICT' || err.code === 'QUEUE_FULL') return reject(err.message);
    return drainUpload(req, () => next(err));
  }

  if (uploadingProducts.has(productId)) {
    return reject('Tác phẩm này đang được tải ảnh dựng 3D. Hãy chờ lượt tải đó hoàn tất.');
  }
  const maxFileBytes = Math.floor(maxPhotoMb() * 1024 * 1024);
  const maxBodyBytes = MAX_PHOTOS * maxFileBytes
    + (MAX_PHOTOS + MAX_UPLOAD_FIELDS + 1) * MULTIPART_PART_OVERHEAD
    + MAX_UPLOAD_FIELDS * MAX_UPLOAD_FIELD_BYTES;
  if (Number(req.get('Content-Length')) > maxBodyBytes) {
    return reject('Tổng dung lượng ảnh tải lên vượt quá giới hạn.');
  }

  const state = { dir: null, streams: new Set(), closed: false };
  uploadingProducts.add(productId);
  // Không xóa thư mục trước khi đóng fd của những tệp còn đang ghi.
  res.once('close', () => {
    discardScanUpload(state);
    uploadingProducts.delete(productId);
  });
  createScanMulter(maxFileBytes, state)(req, res, (err) => {
    if (state.closed || res.destroyed) return;
    if (!err) return next();
    discardScanUpload(state);
    return reject(uploadErrorMessage(err));
  });
}

module.exports = {
  getLimits,
  isAvailable,
  uploadScanPhotos,
  enqueuePhotos,
  cancelJob,
  removeJobDir,
  startWorker,
  stopWorker,
  recoverInterruptedJobs,
  setRunnerForTests,
  waitForIdle,
  toPublic
};
