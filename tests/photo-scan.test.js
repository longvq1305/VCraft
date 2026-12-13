const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const { once } = require('node:events');
const os = require('node:os');
const path = require('node:path');
const request = require('supertest');
const sharp = require('sharp');
const { buildMinimalGlb, makeScanJpeg, okRunner, createFakeComfyFiles } = require('./helpers/scanFixtures');

// Tách CSDL và thư mục scan khỏi máy chủ đang chạy và các tiến trình test khác.
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vcraft-photo-scan-'));
const scanDir = path.join(root, 'scans');
const comfyDir = path.join(root, 'ComfyUI_windows_portable');
process.env.DB_FILE = path.join(root, 'scan.db');
process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'test-photo-scan-session-secret-32chars';
process.env.VCRAFT_COMFYUI_DIR = comfyDir;
delete process.env.VCRAFT_COMFYUI_PYTHON;
process.env.VCRAFT_SCAN_DIR = scanDir;

const { adapter, initializeDatabase, seedDatabase } = require('../src/config/database');
const ModelScanJob = require('../src/models/ModelScanJob');
const Product = require('../src/models/Product');
const modelService = require('../src/services/modelService');
const scanService = require('../src/services/scanService');
const { prepareViews, requiredFiles } = require('../src/services/scanPipeline');
const { createTestDatabase, seedTestUsers } = require('./helpers/testDatabase');
const app = require('../app');

const GOM_EMAIL = 'gom.battrang@vcraft.vn';
const LUA_EMAIL = 'lua.vanphuc@vcraft.vn';
const BUYER_EMAIL = 'buyer@vcraft.vn';
const sessions = new Map();
let jpeg;
let productCounter = 0;

function resetLimits() {
  delete process.env.VCRAFT_SCAN_MAX_PHOTO_MB;
  delete process.env.VCRAFT_SCAN_MAX_QUEUE;
}

test.before(async () => {
  initializeDatabase();
  seedDatabase();
  createFakeComfyFiles();
  resetLimits();
  jpeg = await makeScanJpeg();
});

test.afterEach(async () => {
  await scanService.stopWorker();
  scanService.setRunnerForTests(null);
  adapter.run('DELETE FROM model_scan_jobs');
  fs.rmSync(scanDir, { recursive: true, force: true });
  resetLimits();
});

test.after(() => {
  try {
    for (const { model_path: modelPath } of adapter.all('SELECT model_path FROM products WHERE model_path IS NOT NULL')) {
      modelService.deleteModelFile(modelPath);
    }
  } finally {
    adapter.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

function csrf(response) {
  const field = response.text.match(/name="_csrf" value="([^"]+)"/);
  assert.ok(field, 'Trang phải có token CSRF');
  return field[1];
}

async function session(email = GOM_EMAIL) {
  if (!sessions.has(email)) {
    const agent = request.agent(app);
    const login = await agent.get('/auth/login').expect(200);
    const isBuyer = email === BUYER_EMAIL;
    const password = isBuyer ? 'Buyer@123' : 'Artisan@123';
    const submitted = await agent.post('/auth/login').type('form').send({ email, password, _csrf: csrf(login) }).expect(302);
    const cookie = submitted.headers['set-cookie'].map((entry) => entry.split(';', 1)[0]).join('; ');
    const token = csrf(await agent.get(isBuyer ? '/quotes/new' : '/artisan/profile').expect(200));
    sessions.set(email, { agent, token, cookie });
  }
  return sessions.get(email);
}

function createProduct(email = GOM_EMAIL) {
  const artisan = adapter.get('SELECT id FROM users WHERE email = ?', [email]);
  return Product.create(artisan.id, {
    name: `Bình chụp bộ ảnh ${++productCounter}`,
    category: 'Gốm',
    description: 'Mô tả thử nghiệm',
    price: 100000,
    inventory: 1,
    status: 'published'
  });
}

const productUrl = (product) => `/artisan/products/${product.id}`;
const editUrl = (product) => `${productUrl(product)}/edit`;
const scansUrl = (product) => `${productUrl(product)}/scans`;
const photosUrl = (product) => `${scansUrl(product)}/photos`;
const latestJson = (agent, product) => agent.get(`${scansUrl(product)}/latest.json`).expect(200);
const cancelUrl = (product, job) => `${scansUrl(product)}/${job.id}/cancel`;
const jobDir = (id) => path.join(scanDir, String(id));
const listScanDir = () => fs.existsSync(scanDir) ? fs.readdirSync(scanDir).sort() : [];

/** Một lần gửi multipart; token null mô phỏng yêu cầu thiếu CSRF. */
function postPhotos({ agent, token }, product, { files = { front: {} }, height } = {}) {
  const req = agent.post(photosUrl(product));
  if (token !== null) req.field('_csrf', token);
  if (height !== undefined) req.field('height_cm', String(height));
  for (const [view, { bytes = jpeg, name = `${view}.jpg` }] of Object.entries(files)) {
    req.attach(`view_${view}`, bytes, name);
  }
  return req;
}

async function giveModel(t, product) {
  const glb = buildMinimalGlb();
  const modelPath = await modelService.saveModel(glb);
  t.after(() => modelService.deleteModelFile(modelPath));
  Product.setModel(product.id, product.artisan_id, { modelPath, sizeBytes: glb.length });
  return modelPath;
}

function modelExists(modelPath) {
  return fs.existsSync(path.join(__dirname, '../public/uploads/models', path.basename(modelPath)));
}

/** Mở cổng ngẫu nhiên để gửi từng đoạn multipart và chủ động ngắt giữa một tệp. */
async function openUploadServer(t) {
  const server = http.createServer(app).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => {
    server.close(resolve);
    server.closeAllConnections();
  }));
  return server.address().port;
}

const boundary = 'scan-test-boundary';
const endMultipart = `\r\n--${boundary}--\r\n`;

function startUpload(port, { cookie, token }, url, field, filename, data) {
  const req = http.request({
    host: '127.0.0.1', port, method: 'POST', path: url,
    headers: { cookie, 'Content-Type': `multipart/form-data; boundary=${boundary}` }
  });
  const response = new Promise((resolve, reject) => {
    req.once('error', reject);
    req.once('response', (res) => {
      res.once('error', reject);
      res.once('end', () => resolve(res));
      res.resume();
    });
  });
  req.write(`--${boundary}\r\nContent-Disposition: form-data; name="_csrf"\r\n\r\n${token}\r\n`);
  req.write(`--${boundary}\r\nContent-Disposition: form-data; name="${field}"; filename="${filename}"\r\nContent-Type: application/octet-stream\r\n\r\n`);
  req.write(data);
  return { req, response };
}

/** Quan sát fd ghi thật để ngắt đúng lúc, không dùng thời gian chờ ước lượng. */
function nextUploadStream(t) {
  const createWriteStream = fs.createWriteStream;
  return new Promise((resolve) => {
    t.mock.method(fs, 'createWriteStream', (...args) => {
      const writer = createWriteStream(...args);
      writer.once('open', () => resolve(writer));
      return writer;
    }, { times: 1 });
  });
}

async function enqueueViaUpload(product, options) {
  await postPhotos(await session(), product, options).expect(302).expect('Location', `${editUrl(product)}#model-3d`);
  const job = ModelScanJob.findLatestByProduct(product.id);
  assert.ok(job, 'Ảnh đã tải lên phải tạo job');
  return job;
}

async function assertRejected(product, options, message) {
  const before = listScanDir();
  const owner = await session();
  await postPhotos(owner, product, options).expect(302).expect('Location', `${editUrl(product)}#model-3d`);
  const page = await owner.agent.get(editUrl(product)).expect(200);
  assert.match(page.text, /alert alert-error/);
  assert.match(page.text, message);
  assert.equal(ModelScanJob.findLatestByProduct(product.id), undefined);
  assert.deepEqual(listScanDir(), before);
}

test('Bốn góc JPEG, PNG, WebP tạo job photos, runner đọc đúng đầu vào và thay mô hình cũ', async (t) => {
  const product = createProduct();
  const png = await sharp(jpeg).png().toBuffer();
  const webp = await sharp(jpeg).webp().toBuffer();
  const job = await enqueueViaUpload(product, {
    height: '14,5',
    files: {
      right: { name: 'anh.jpeg' },
      left: { name: 'anh.png', bytes: png },
      back: { name: 'anh.webp', bytes: webp },
      front: { name: 'anh.JPG' }
    }
  });
  const { agent } = await session();
  const oldPath = await giveModel(t, product);
  const page = await agent.get(editUrl(product)).expect(200);
  assert.match(page.text, /alert alert-success/);
  assert.match(page.text, /Đã nhận 4 ảnh\. Mô hình 3D sẽ được AI dựng tự động trên máy chủ \(thường 10–20 phút\)/);
  const response = await latestJson(agent, product);
  assert.equal(response.headers['cache-control'], 'no-store');
  assert.deepEqual(response.body, { scan: {
    id: job.id, sourceKind: 'photos', status: 'queued', stage: null, progress: 0, queuePosition: 0,
    frameCount: 4, heightCm: 14.5, errorMessage: null, createdAt: job.created_at, startedAt: null, completedAt: null
  } });
  assert.equal(job.source_kind, 'photos');
  assert.equal(job.video_name, null);
  assert.equal(job.registered_count, null);
  assert.equal(job.frame_count, 4);
  assert.deepEqual(listScanDir(), [String(job.id)]);
  const viewsDir = path.join(jobDir(job.id), 'views');
  scanService.setRunnerForTests(async (ctx) => {
    assert.equal(ctx.viewsDir, viewsDir);
    const expected = { 'back.webp': webp, 'front.jpg': jpeg, 'left.png': png, 'right.jpeg': jpeg };
    assert.deepEqual(fs.readdirSync(ctx.viewsDir).sort(), Object.keys(expected));
    for (const [name, bytes] of Object.entries(expected)) {
      assert.deepEqual(fs.readFileSync(path.join(ctx.viewsDir, name)), bytes);
    }
    ctx.onStage('prepare', 5, { frameCount: 4 });
    return okRunner(ctx);
  });
  scanService.startWorker();
  await scanService.waitForIdle();
  const completed = ModelScanJob.findById(job.id);
  assert.equal(completed.status, 'succeeded', completed.error_message);
  assert.equal(completed.frame_count, 4);
  const modelPath = Product.findById(product.id).model_path;
  assert.match(modelPath, /^\/uploads\/models\/[\da-f-]+\.glb$/);
  assert.notEqual(modelPath, oldPath);
  assert.equal(modelExists(oldPath), false);
  assert.equal(modelExists(modelPath), true);
  assert.deepEqual(listScanDir(), []);
});

test('Thiếu ảnh mặt trước báo lỗi dù có ảnh bên trái; chỉ mặt trước cũng tạo được job', async () => {
  const product = createProduct();
  const { agent } = await session();
  assert.deepEqual((await latestJson(agent, product)).body, { scan: null });
  for (const files of [{}, { left: {} }]) {
    await assertRejected(product, { files }, /Vui lòng chọn ảnh mặt trước của tác phẩm\./);
  }
  const job = await enqueueViaUpload(product);
  assert.equal(job.frame_count, 1);
  assert.equal(job.height_cm, null);
  assert.deepEqual(fs.readdirSync(path.join(jobDir(job.id), 'views')), ['front.jpg']);
});

test('Từ chối gửi hai tệp ở cùng một góc, dọn cả ảnh đã nhận trước đó', async () => {
  const product = createProduct();
  const owner = await session();
  await postPhotos(owner, product).attach('view_front', jpeg, 'mat-truoc-khac.jpg')
    .expect(302).expect('Location', `${editUrl(product)}#model-3d`);
  assert.match((await owner.agent.get(editUrl(product)).expect(200)).text, /mỗi góc chỉ nhận một tệp/);
  assert.equal(ModelScanJob.findLatestByProduct(product.id), undefined);
  assert.deepEqual(listScanDir(), []);
});

test('Thiếu một trọng số ComfyUI thì từ chối lượt tải trước khi ghi ảnh', async (t) => {
  const weight = requiredFiles().find((file) => file.endsWith('birefnet.safetensors'));
  fs.rmSync(weight);
  t.after(createFakeComfyFiles);
  await assertRejected(createProduct(), {}, /Máy chủ chưa cài bộ dựng 3D \(ComfyUI \+ Pixal3D\)\./);
});

test('Từ chối tệp giả JPEG, phần mở rộng khác, trường tải sai và chiều cao ngoài khoảng', async () => {
  const product = createProduct();
  await assertRejected(product, { files: { front: {}, left: { bytes: Buffer.from('không phải jpg') } } }, /Ảnh Bên trái không phải ảnh JPG, PNG hoặc WebP hợp lệ\./);
  await assertRejected(product, { files: { front: {}, back: { name: 'anh.gif' } } }, /Ảnh Mặt sau không phải ảnh JPG, PNG hoặc WebP hợp lệ\./);
  await assertRejected(product, { files: { unknown: {} } }, /Trường tải ảnh không hợp lệ/);
  for (const height of [0.9, 200.1, 'cao']) {
    await assertRejected(product, { height }, /Chiều cao thật phải từ 1 đến 200 cm\./);
  }
  for (const height of [1, 200]) {
    assert.equal((await enqueueViaUpload(createProduct(), { height })).height_cm, height);
  }
});

test('Giới hạn dung lượng ảnh được đọc từ môi trường và áp dụng cho từng tệp', async () => {
  const product = createProduct();
  const limitMb = jpeg.length / (1024 * 1024);
  process.env.VCRAFT_SCAN_MAX_PHOTO_MB = String(limitMb);
  const aboveLimit = Buffer.concat([jpeg, Buffer.from([0])]);
  await assertRejected(product, { files: { front: {}, left: { bytes: aboveLimit } } }, /Mỗi ảnh không được vượt quá.*MB\./);
  const job = await enqueueViaUpload(product, { files: { front: {}, left: {}, back: {}, right: {} } });
  assert.equal(job.frame_count, 4, 'Từng ảnh đúng giới hạn vẫn chấp nhận dù tổng dung lượng lớn hơn');
});

test('Form quá nhiều trường hoặc Content-Length quá lớn trả 302 và không để lại tệp', async () => {
  const product = createProduct();
  const owner = await session();
  const location = `${editUrl(product)}#model-3d`;
  const manyFields = postPhotos(owner, product);
  for (let i = 0; i < 6; i++) manyFields.field(`extra_${i}`, 'x');
  await manyFields.expect(302).expect('Location', location);
  assert.match((await owner.agent.get(editUrl(product)).expect(200)).text, /Biểu mẫu dựng 3D có quá nhiều trường/);
  assert.deepEqual(listScanDir(), []);

  process.env.VCRAFT_SCAN_MAX_PHOTO_MB = '0.001';
  await assertRejected(product, {
    files: { front: { bytes: Buffer.alloc(256 * 1024), name: 'anh.gif' } }
  }, /Tổng dung lượng ảnh tải lên vượt quá giới hạn\./);
});

test('Ngắt giữa lúc tải ảnh đóng fd, dọn tệp và mở lại lượt tải', { timeout: 5000 }, async (t) => {
  const port = await openUploadServer(t);
  const product = createProduct();
  const owner = await session();
  const opened = nextUploadStream(t);
  const { req, response } = startUpload(port, owner, photosUrl(product), 'view_front', 'goc.jpg', jpeg);
  const interrupted = assert.rejects(response, { code: 'ECONNRESET' });
  const writer = await opened;
  assert.equal(writer.closed, false);
  const tempDir = path.dirname(writer.path);
  assert.deepEqual(listScanDir(), [path.basename(tempDir)]);

  await postPhotos(owner, product, { files: { unknown: {} } }).expect(302).expect('Location', `${editUrl(product)}#model-3d`);
  const page = await owner.agent.get(editUrl(product)).expect(200);
  assert.match(page.text, /Tác phẩm này đang được tải ảnh dựng 3D/);
  const closed = once(writer, 'close');
  req.destroy();
  await Promise.all([interrupted, closed]);
  assert.equal(writer.fd, null);
  assert.deepEqual(listScanDir(), []);
  assert.equal(ModelScanJob.findLatestByProduct(product.id), undefined);
  assert.equal((await enqueueViaUpload(product)).source_kind, 'photos');
});

test('Multer từ chối phần mở rộng khi client vẫn gửi dữ liệu và trả được 302', { timeout: 5000 }, async (t) => {
  const port = await openUploadServer(t);
  const product = createProduct();
  const owner = await session();
  const { req, response } = startUpload(port, owner, photosUrl(product), 'view_front', 'anh.gif', Buffer.alloc(512 * 1024));
  req.end(endMultipart);
  const result = await response;
  assert.equal(result.statusCode, 302);
  assert.equal(result.headers.location, `${editUrl(product)}#model-3d`);
  assert.match((await owner.agent.get(editUrl(product)).expect(200)).text, /Ảnh Mặt trước không phải ảnh JPG/);
  assert.equal(ModelScanJob.findLatestByProduct(product.id), undefined);
  assert.deepEqual(listScanDir(), []);
});

test('Tác phẩm bị xóa sau khi bắt đầu tải ảnh trả 404 thay vì lỗi khóa ngoại', { timeout: 5000 }, async (t) => {
  const product = createProduct();
  const owner = await session();
  const port = await openUploadServer(t);
  const opened = nextUploadStream(t);
  const { req, response } = startUpload(port, owner, photosUrl(product), 'view_front', 'goc.jpg', jpeg);
  await opened;
  await owner.agent.delete(productUrl(product)).type('form').send({ _csrf: owner.token }).expect(302);
  req.end(endMultipart);
  assert.equal((await response).statusCode, 404);
  assert.deepEqual(listScanDir(), []);
});

test('Thiếu hoặc sai CSRF trả 403 và dọn ảnh tạm; tuyến video cũ không còn', async () => {
  const product = createProduct();
  const { agent, token } = await session();
  for (const invalidToken of [null, 'sai-token']) {
    await postPhotos({ agent, token: invalidToken }, product).set('Accept', 'application/json').expect(403);
  }
  assert.equal(ModelScanJob.findLatestByProduct(product.id), undefined);
  assert.deepEqual(listScanDir(), []);
  for (const url of [scansUrl(product), `${photosUrl(product)}/extra`, `${scansUrl(product)}/1/cancel`, '/artisan/products/not-an-id/scans/photos']) {
    await agent.post(url).field('height_cm', '20').set('Accept', 'application/json').expect(403);
  }
  await agent.post(scansUrl(product)).set('X-CSRF-Token', token).field('height_cm', '20').expect(404);
});

test('Chỉ nghệ nhân sở hữu được tải ảnh, xem trạng thái hoặc hủy job', async () => {
  const product = createProduct();
  const job = await enqueueViaUpload(product);
  const other = await session(LUA_EMAIL);
  const buyer = await session(BUYER_EMAIL);
  for (const [{ agent, token }, status] of [[other, 404], [buyer, 403]]) {
    await postPhotos({ agent, token }, product).expect(status);
    await agent.get(`${scansUrl(product)}/latest.json`).expect(status);
    await agent.post(cancelUrl(product, job)).type('form').send({ _csrf: token }).expect(status);
  }
  assert.equal(ModelScanJob.findById(job.id).status, 'queued');
  assert.deepEqual(listScanDir(), [String(job.id)]);
});

test('Job đang hoạt động và hàng đợi đầy bị chặn trước Multer; có chỗ trống thì nhận lại', async () => {
  process.env.VCRAFT_SCAN_MAX_QUEUE = '1';
  const product = createProduct();
  const otherProduct = createProduct();
  const owner = await session();
  const existing = await enqueueViaUpload(product);
  const assertConflict = async () => {
    await postPhotos(owner, product, { files: { unknown: {} } }).expect(302).expect('Location', `${editUrl(product)}#model-3d`);
    assert.match((await owner.agent.get(editUrl(product)).expect(200)).text, /đang có một lượt dựng 3D chưa xong/);
    assert.equal(ModelScanJob.findLatestByProduct(product.id).id, existing.id);
    assert.deepEqual(listScanDir(), [String(existing.id)]);
  };
  await assertConflict();
  await assertRejected(otherProduct, { files: { unknown: {} } }, /Hàng đợi dựng 3D đang đầy/);

  scanService.setRunnerForTests(({ signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  }));
  scanService.startWorker();
  assert.equal(ModelScanJob.findById(existing.id).status, 'processing');
  await assertConflict();
  assert.equal((await enqueueViaUpload(otherProduct)).status, 'queued');
});

test('Hủy job đang chờ xóa thư mục; hủy lại không ghi đè và trang trạng thái trả job mới nhất', async (t) => {
  const product = createProduct();
  const job = await enqueueViaUpload(product);
  const modelPath = await giveModel(t, product);
  const { agent, token } = await session();
  const cancel = () => agent.post(cancelUrl(product, job)).type('form').send({ _csrf: token })
    .expect(302).expect('Location', `${editUrl(product)}#model-3d`);
  await cancel();
  const cancelled = (await latestJson(agent, product)).body.scan;
  assert.equal(cancelled.status, 'cancelled');
  assert.ok(cancelled.completedAt);
  assert.equal(cancelled.queuePosition, null);
  assert.equal(Product.findById(product.id).model_path, modelPath);
  assert.deepEqual(listScanDir(), []);
  await cancel();
  assert.match((await agent.get(editUrl(product)).expect(200)).text, /đã kết thúc nên không thể hủy/);
  assert.deepEqual((await latestJson(agent, product)).body.scan, cancelled);
  const next = await enqueueViaUpload(product);
  assert.notEqual(next.id, job.id);
  assert.equal((await latestJson(agent, product)).body.scan.id, next.id);
});

test('Hủy job đang xử lý gửi abort cho runner, giữ mô hình cũ và dọn thư mục', async (t) => {
  const product = createProduct();
  const job = await enqueueViaUpload(product);
  const modelPath = await giveModel(t, product);
  let aborted = false;
  scanService.setRunnerForTests(({ workDir, signal, onStage }) => {
    fs.writeFileSync(path.join(workDir, 'pipeline.log'), 'đang chạy');
    onStage('structure', 39);
    return new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => {
        aborted = true;
        reject(signal.reason);
      }, { once: true });
    });
  });
  scanService.startWorker();
  const { agent, token } = await session();
  const { scan } = (await latestJson(agent, product)).body;
  assert.deepEqual([scan.status, scan.stage, scan.progress], ['processing', 'structure', 39]);
  await agent.post(cancelUrl(product, job)).type('form').send({ _csrf: token })
    .expect(302).expect('Location', `${editUrl(product)}#model-3d`);
  await scanService.waitForIdle();
  assert.equal(aborted, true);
  assert.equal((await latestJson(agent, product)).body.scan.status, 'cancelled');
  assert.equal(Product.findById(product.id).model_path, modelPath);
  assert.equal(modelExists(modelPath), true);
  assert.deepEqual(listScanDir(), []);
  await scanService.stopWorker();
  assert.equal((await enqueueViaUpload(product)).status, 'queued');
});

test('Worker chạy tuần tự theo FIFO và API cập nhật vị trí hàng đợi', async () => {
  const products = [createProduct(), createProduct(), createProduct()];
  const jobs = [];
  for (const product of products) jobs.push(await enqueueViaUpload(product));
  const { agent } = await session();
  const positions = () => Promise.all(products.map(async (product) => (await latestJson(agent, product)).body.scan.queuePosition));
  const firstDone = Promise.withResolvers();
  const order = [];
  scanService.setRunnerForTests(async (ctx) => {
    order.push(ctx.job.id);
    if (ctx.job.id === jobs[0].id) await firstDone.promise;
    return okRunner(ctx);
  });
  assert.deepEqual(await positions(), [0, 1, 2]);
  scanService.startWorker();
  try {
    assert.deepEqual(await positions(), [null, 0, 1]);
    assert.deepEqual(order, [jobs[0].id]);
  } finally {
    firstDone.resolve();
  }
  await scanService.waitForIdle();
  assert.deepEqual(order, jobs.map((job) => job.id));
  assert.deepEqual(jobs.map((job) => ModelScanJob.findById(job.id).status), ['succeeded', 'succeeded', 'succeeded']);
  assert.deepEqual(listScanDir(), []);
});

test('Khôi phục và dừng worker: giữ ảnh gốc và frame_count, dọn phần dựng dở', async () => {
  const job = await enqueueViaUpload(createProduct());
  const dir = jobDir(job.id);
  const markPartial = () => {
    fs.mkdirSync(path.join(dir, 'input'));
    fs.writeFileSync(path.join(dir, 'pipeline.log'), 'đang chạy');
  };
  const stale = path.join(scanDir, 'tmp-stale');
  fs.mkdirSync(stale);
  const oldDate = new Date(Date.now() - 2 * 60 * 60 * 1000);
  fs.utimesSync(stale, oldDate, oldDate);
  ModelScanJob.touch(job.id, { status: 'processing', stage: 'shape', progress: 20, started_at: '2026-01-01 00:00:00' });
  markPartial();

  assert.equal(scanService.recoverInterruptedJobs(), 1);
  const recovered = ModelScanJob.findById(job.id);
  assert.deepEqual([recovered.status, recovered.stage, recovered.progress, recovered.started_at], ['queued', null, 0, null]);
  assert.deepEqual(listScanDir(), [String(job.id)]);
  assert.deepEqual(fs.readdirSync(dir), ['views']);
  assert.deepEqual(fs.readFileSync(path.join(dir, 'views', 'front.jpg')), jpeg);

  scanService.setRunnerForTests(({ signal }) => {
    markPartial();
    return new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    });
  });
  scanService.startWorker();
  assert.equal(ModelScanJob.findById(job.id).status, 'processing');
  await scanService.stopWorker();
  const stopped = ModelScanJob.findById(job.id);
  assert.equal(stopped.status, 'queued');
  assert.equal(stopped.frame_count, 1);
  assert.deepEqual([stopped.stage, stopped.progress, stopped.started_at], [null, 0, null]);
  assert.deepEqual(fs.readdirSync(dir), ['views']);
  assert.deepEqual(fs.readFileSync(path.join(dir, 'views', 'front.jpg')), jpeg);
  scanService.setRunnerForTests(okRunner);
  scanService.startWorker();
  await scanService.waitForIdle();
  assert.equal(ModelScanJob.findById(job.id).status, 'succeeded');
});

test('Khôi phục job mất ảnh và worker gặp thư mục thiếu mặt trước: đánh dấu thất bại', async () => {
  const lost = await enqueueViaUpload(createProduct());
  const missingFront = await enqueueViaUpload(createProduct(), { files: { front: {}, left: {} } });
  fs.rmSync(path.join(jobDir(lost.id), 'views'), { recursive: true });
  fs.rmSync(path.join(jobDir(missingFront.id), 'views', 'front.jpg'));
  for (const job of [lost, missingFront]) {
    fs.writeFileSync(path.join(jobDir(job.id), 'pipeline.log'), 'nhật ký cũ');
  }
  ModelScanJob.touch(lost.id, { status: 'processing' });
  assert.equal(scanService.recoverInterruptedJobs(), 0);
  scanService.setRunnerForTests(okRunner);
  scanService.startWorker();
  await scanService.waitForIdle();
  for (const job of [lost, missingFront]) {
    const failed = ModelScanJob.findById(job.id);
    assert.equal(failed.status, 'failed');
    assert.match(failed.error_message, /Vui lòng tải lại ảnh\./);
    assert.deepEqual(fs.readdirSync(jobDir(job.id)), ['pipeline.log']);
  }
});

test('Lỗi dựng ảnh giữ mô hình cũ và pipeline.log; xóa tác phẩm dọn cả thư mục của job đã kết thúc', async (t) => {
  const product = createProduct();
  const job = await enqueueViaUpload(product);
  const modelPath = await giveModel(t, product);
  scanService.setRunnerForTests(async ({ workDir }) => {
    fs.writeFileSync(path.join(workDir, 'pipeline.log'), 'chẩn đoán');
    fs.mkdirSync(path.join(workDir, 'input'));
    throw Object.assign(new Error('Không đủ chi tiết'), { userMessage: 'Vui lòng chụp lại bộ ảnh.' });
  });
  scanService.startWorker();
  await scanService.waitForIdle();
  await scanService.stopWorker();
  const failed = ModelScanJob.findById(job.id);
  assert.equal(failed.status, 'failed');
  assert.equal(failed.error_message, 'Vui lòng chụp lại bộ ảnh.');
  assert.equal(Product.findById(product.id).model_path, modelPath);
  assert.equal(modelExists(modelPath), true);
  assert.deepEqual(fs.readdirSync(jobDir(job.id)), ['pipeline.log']);
  assert.equal(fs.readFileSync(path.join(jobDir(job.id), 'pipeline.log'), 'utf8'), 'chẩn đoán');

  const pending = await enqueueViaUpload(product);
  const unrelated = await enqueueViaUpload(createProduct());
  const { agent, token } = await session();
  await agent.delete(productUrl(product)).type('form').send({ _csrf: token }).expect(302).expect('Location', '/artisan/dashboard');
  assert.equal(ModelScanJob.findById(job.id), undefined);
  assert.equal(ModelScanJob.findById(pending.id), undefined);
  assert.deepEqual(listScanDir(), [String(unrelated.id)]);
});

test('Lỗi runner nội bộ không lộ chi tiết qua latest.json và lỗi GLB không ghi đè mô hình', async (t) => {
  const product = createProduct();
  const job = await enqueueViaUpload(product);
  const modelPath = await giveModel(t, product);
  scanService.setRunnerForTests(async () => { throw new Error('chi tiết nội bộ'); });
  scanService.startWorker();
  await scanService.waitForIdle();
  await scanService.stopWorker();
  const { agent } = await session();
  const { scan } = (await latestJson(agent, product)).body;
  assert.equal(scan.status, 'failed');
  assert.match(scan.errorMessage, /Dựng 3D thất bại.*chụp bộ ảnh khác/);
  assert.doesNotMatch(scan.errorMessage, /chi tiết nội bộ/);

  const next = await enqueueViaUpload(product);
  scanService.setRunnerForTests(async () => Buffer.from('không phải GLB'));
  scanService.startWorker();
  await scanService.waitForIdle();
  assert.equal(ModelScanJob.findById(next.id).status, 'failed');
  assert.equal(Product.findById(product.id).model_path, modelPath);
  assert.equal(modelExists(modelPath), true);
});

test('Migration từ v4 giữ mô hình đã có và áp dụng khóa ngoại/xóa dây chuyền cho job ảnh', () => {
  const legacy = createTestDatabase();
  try {
    seedTestUsers(legacy);
    legacy.run(`INSERT INTO products (id, artisan_id, slug, name, category, description, price, inventory, status, model_path)
                VALUES (10, 2, 'binh-v4', 'Bình v4', 'Gốm', 'Mô tả cũ', 100000, 1, 'published', '/uploads/models/cu.glb')`);
    legacy.exec('DROP TABLE model_scan_jobs');
    legacy.setSchemaVersion(4);
    initializeDatabase(legacy);
    initializeDatabase(legacy);
    assert.equal(legacy.get('SELECT model_path FROM products WHERE id = 10').model_path, '/uploads/models/cu.glb');
    const insert = (productId, status) => legacy.run(
      `INSERT INTO model_scan_jobs (product_id, artisan_id, source_kind, status) VALUES (?, 2, 'photos', ?)`, [productId, status]
    );
    assert.throws(() => insert(99999, 'queued'), /FOREIGN KEY|constraint/i);
    assert.throws(() => insert(10, 'bogus'), /CHECK|constraint/i);
    insert(10, 'queued');
    assert.equal(legacy.get('SELECT source_kind FROM model_scan_jobs WHERE product_id = 10').source_kind, 'photos');
    legacy.run('DELETE FROM products WHERE id = 10');
    assert.equal(legacy.get('SELECT COUNT(*) AS n FROM model_scan_jobs').n, 0);
  } finally {
    legacy.close();
  }
});

test('Migration v5 → v6 giữ nguyên các hàng video và ràng buộc source_kind', () => {
  const legacy = createTestDatabase();
  try {
    seedTestUsers(legacy);
    legacy.exec('ALTER TABLE model_scan_jobs DROP COLUMN source_kind');
    legacy.setSchemaVersion(5);
    legacy.run(`INSERT INTO products (id, artisan_id, slug, name, category, description, price, inventory, status)
                VALUES (10, 2, 'binh-v5', 'Bình v5', 'Gốm', 'Mô tả cũ', 100000, 1, 'published')`);
    legacy.run(`INSERT INTO model_scan_jobs (id, product_id, artisan_id, status, stage, progress, video_name, height_cm, frame_count)
                VALUES (11, 10, 2, 'succeeded', 'postprocess', 100, 'binh.mp4', 15.5, 80),
                       (12, 10, 2, 'queued', NULL, 0, 'binh-moi.mov', NULL, NULL)`);
    const list = () => legacy.all('SELECT * FROM model_scan_jobs ORDER BY id');
    const oldRows = list();
    initializeDatabase(legacy);
    assert.equal(legacy.getSchemaVersion(), 6);
    assert.deepEqual(list(), oldRows.map((row) => ({ ...row, source_kind: 'video' })));
    assert.throws(() => legacy.run("UPDATE model_scan_jobs SET source_kind = 'unknown' WHERE id = 12"), /CHECK/);
    assert.throws(() => legacy.run('UPDATE model_scan_jobs SET source_kind = NULL WHERE id = 12'), /NOT NULL/);
    legacy.run("UPDATE model_scan_jobs SET source_kind = 'photos' WHERE id = 12");
    const migratedRows = list();
    legacy.setSchemaVersion(5); // Cột đã có, chưa cập nhật phiên bản.
    initializeDatabase(legacy);
    assert.equal(legacy.getSchemaVersion(), 6);
    assert.deepEqual(list(), migratedRows);
  } finally {
    legacy.close();
  }
});

test('Pixal3D nhận JPEG đúng góc, xoay EXIF, làm phẳng nền trong suốt và không phóng lớn', async () => {
  const viewsDir = path.join(root, 'raw-views');
  const inputDir = path.join(root, 'prepared-views');
  fs.mkdirSync(viewsDir);
  const rotated = await makeScanJpeg({ width: 48, height: 24, orientation: 6 });
  const transparent = await sharp({
    create: { width: 24, height: 48, channels: 4, background: { r: 40, g: 100, b: 60, alpha: 0 } }
  }).png().toBuffer();
  fs.writeFileSync(path.join(viewsDir, 'front.jpg'), rotated);
  fs.writeFileSync(path.join(viewsDir, 'left.png'), transparent);
  fs.writeFileSync(path.join(viewsDir, 'right.jpeg'), await makeScanJpeg({ width: 2400, height: 1200 }));
  assert.deepEqual(await prepareViews(viewsDir, inputDir), { front: 'front.jpg', left: 'left.jpg', right: 'right.jpg' });

  const metadata = (view) => sharp(path.join(inputDir, `${view}.jpg`)).metadata();
  const front = await metadata('front');
  assert.deepEqual([front.format, front.width, front.height], ['jpeg', 24, 48]);
  assert.ok(front.orientation === undefined || front.orientation === 1, 'Không áp dụng hướng EXIF lần thứ hai');
  const flat = await sharp(path.join(inputDir, 'left.jpg')).raw().toBuffer();
  assert.ok(flat.every((channel) => channel === 255), 'Nền trong suốt phải chuyển thành trắng');
  const right = await metadata('right');
  assert.deepEqual([right.width, right.height], [2048, 1024]);

  fs.writeFileSync(path.join(viewsDir, 'back.jpg'), Buffer.from([0xff, 0xd8, 0xff]));
  await assert.rejects(prepareViews(viewsDir, inputDir), { userMessage: /Không đọc được một ảnh đã tải lên\./ });
});
