const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const request = require('supertest');

// Dùng file riêng và đặt môi trường trước khi nạp DB hoặc ứng dụng.
const testDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'vcraft-model-'));
process.env.DB_FILE = path.join(testDirectory, 'model.db');
process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'test-product-model-session-secret-32chars';

const { adapter, initializeDatabase, seedDatabase } = require('../src/config/database');
const Product = require('../src/models/Product');
const sharp = require('sharp');
const { Document, NodeIO } = require('@gltf-transform/core');
const { ALL_EXTENSIONS, KHRMaterialsPBRSpecularGlossiness } = require('@gltf-transform/extensions');
const modelService = require('../src/services/modelService');
const { createTestDatabase, seedTestUsers } = require('./helpers/testDatabase');
const app = require('../app');

const MODELS_DIR = path.resolve(__dirname, '../public/uploads/models');
// Thư mục mô hình dùng chung với các file test khác chạy song song: chỉ theo dõi và xóa tệp do saveModel
// của CHÍNH tiến trình test này tạo (theo đường dẫn cụ thể), không liệt kê cả thư mục.
const createdModelPaths = [];
const originalSaveModel = modelService.saveModel;

const productSlug = 'binh-hoa-men-ran-co-hoa-tiet-hoa-sen';
const MODEL_VIEWER_SCRIPT = '<script type="module" src="/vendor/model-viewer/model-viewer.min.js"></script>';

test.before(() => {
  initializeDatabase();
  seedDatabase();
  modelService.saveModel = async (...args) => {
    const webPath = await originalSaveModel.apply(modelService, args);
    createdModelPaths.push(webPath);
    return webPath;
  };
});

test.after(() => {
  modelService.saveModel = originalSaveModel;
  try {
    adapter.close();
  } finally {
    fs.rmSync(testDirectory, { recursive: true, force: true });
    // Chỉ dọn tệp mô hình do test này tạo; không đụng tệp của test khác hay tệp có sẵn.
    for (const webPath of createdModelPaths) {
      fs.rmSync(path.join(MODELS_DIR, path.basename(webPath)), { force: true });
    }
    // Không xóa thư mục: test khác chạy song song có thể đang ghi vào đó.
  }
});

/** Lấy token CSRF từ trường ẩn trong trang HTML thật. */
function csrf(response) {
  const match = response.text.match(/name="_csrf" value="([^"]+)"/);
  assert.ok(match, 'Trang phải có token CSRF');
  return match[1];
}

/** Tạo phiên đăng nhập như trình duyệt thông qua form. */
async function login(email, password) {
  const agent = request.agent(app);
  const page = await agent.get('/auth/login').expect(200);
  await agent.post('/auth/login').type('form').send({ _csrf: csrf(page), email, password }).expect(302);
  return agent;
}

/** Căn độ dài tới bội số của 4 bằng ký tự đệm. */
function pad4(buffer, fill) {
  const remainder = buffer.length % 4;
  return remainder === 0 ? buffer : Buffer.concat([buffer, Buffer.alloc(4 - remainder, fill)]);
}

/**
 * Dựng GLB tối thiểu: header 12 byte + một chunk JSON đệm khoảng trắng.
 * @param {object} [json]
 * @param {{ declaredLength?: number }} [options] Ghi đè độ dài khai báo ở header để tạo tệp hỏng.
 * @returns {Buffer}
 */
function buildGlb(json = { asset: { version: '2.0' } }, { declaredLength } = {}) {
  const jsonChunk = pad4(Buffer.from(JSON.stringify(json), 'utf8'), 0x20);
  const total = 12 + 8 + jsonChunk.length;
  const header = Buffer.alloc(20);
  header.write('glTF', 0, 'ascii');
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(declaredLength ?? total, 8);
  header.writeUInt32LE(jsonChunk.length, 12);
  header.writeUInt32LE(0x4e4f534a, 16);
  return Buffer.concat([header, jsonChunk]);
}

/** Tệp PNG thật nhưng đổi đuôi thành .glb. */
const FAKE_GLB = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]);

/** Các tệp mô hình do chính test này tạo mà còn trên đĩa (đường dẫn web, đã sắp xếp). */
function modelFiles() {
  return createdModelPaths.filter((webPath) => fs.existsSync(path.join(MODELS_DIR, path.basename(webPath)))).sort();
}

/** Đọc phần mô tả JSON của một tệp GLB. */
function readGlbJson(buffer) {
  return JSON.parse(buffer.toString('utf8', 20, 20 + buffer.readUInt32LE(12)));
}

/**
 * Dựng GLB vật liệu specular-glossiness như KIRI Engine xuất: có texture PNG nhỏ cho
 * specularGlossinessTexture và khai báo extensionsRequired.
 * @returns {Promise<Buffer>}
 */
async function buildSpecGlossGlb() {
  const document = new Document();
  const extension = document.createExtension(KHRMaterialsPBRSpecularGlossiness).setRequired(true);
  const buffer = document.createBuffer();
  const png = await sharp(Buffer.alloc(8 * 8 * 4, 180), { raw: { width: 8, height: 8, channels: 4 } }).png().toBuffer();
  const texture = document.createTexture('specGloss').setImage(new Uint8Array(png)).setMimeType('image/png');
  const specGloss = extension.createPBRSpecularGlossiness()
    .setSpecularGlossinessTexture(texture)
    .setGlossinessFactor(0.6);
  const material = document.createMaterial('men').setExtension('KHR_materials_pbrSpecularGlossiness', specGloss);
  const position = document.createAccessor().setType('VEC3').setBuffer(buffer)
    .setArray(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]));
  const primitive = document.createPrimitive().setAttribute('POSITION', position).setMaterial(material);
  document.createScene().addChild(document.createNode().setMesh(document.createMesh().addPrimitive(primitive)));
  const output = await new NodeIO().registerExtensions(ALL_EXTENSIONS).writeBinary(document);
  return Buffer.from(output.buffer, output.byteOffset, output.byteLength);
}

function modelRow(productId) {
  return adapter.get('SELECT model_path, model_size_bytes FROM products WHERE id = ?', [productId]);
}

function diskPath(webPath) {
  return path.join(MODELS_DIR, path.basename(webPath));
}

/** Tạo tác phẩm mới cho nghệ nhân để mỗi test không đụng dữ liệu của test khác. */
function createProduct(artisanEmail, name) {
  const artisan = adapter.get('SELECT id FROM users WHERE email = ?', [artisanEmail]);
  return Product.create(artisan.id, { name, category: 'Gốm', description: 'Mô tả thử nghiệm', price: 100000, inventory: 1, status: 'published' });
}

/** Gửi form tải mô hình như trình duyệt (multipart, ?_method=PUT). */
function uploadModel(agent, productId, token, file) {
  const req = agent.post(`/artisan/products/${productId}/model?_method=PUT`);
  if (token !== null) req.field('_csrf', token);
  if (file) req.attach('model_file', file.buffer, { filename: file.filename, contentType: file.contentType || 'model/gltf-binary' });
  return req;
}

const GOM_EMAIL = 'gom.battrang@vcraft.vn';
const GOM_PASSWORD = 'Artisan@123';

test('Nghệ nhân sở hữu tải GLB hợp lệ: lưu model_path, kích thước và tệp trên đĩa', async () => {
  const product = createProduct(GOM_EMAIL, 'Bình thử mô hình 1');
  const artisan = await login(GOM_EMAIL, GOM_PASSWORD);
  const token = csrf(await artisan.get(`/artisan/products/${product.id}/edit`).expect(200));
  const glb = buildGlb();
  const before = modelFiles();

  await uploadModel(artisan, product.id, token, { buffer: glb, filename: 'binh.glb' })
    .expect(302).expect('Location', `/artisan/products/${product.id}/edit`);

  const row = modelRow(product.id);
  assert.match(row.model_path, /^\/uploads\/models\/[0-9a-f-]{36}\.glb$/);
  assert.equal(row.model_size_bytes, glb.length);
  assert.ok(fs.existsSync(diskPath(row.model_path)));
  assert.deepEqual(fs.readFileSync(diskPath(row.model_path)), glb);
  assert.equal(modelFiles().length, before.length + 1);

  // Tệp tĩnh được phục vụ với đúng Content-Type và giữ nosniff.
  const served = await request(app).get(row.model_path).expect(200);
  assert.equal(served.headers['content-type'], 'model/gltf-binary');
  assert.equal(served.headers['x-content-type-options'], 'nosniff');
});

test('Tải lại tệp khác: tệp cũ bị xóa và model_path đổi', async () => {
  const product = createProduct(GOM_EMAIL, 'Bình thử mô hình 2');
  const artisan = await login(GOM_EMAIL, GOM_PASSWORD);
  const token = csrf(await artisan.get(`/artisan/products/${product.id}/edit`).expect(200));

  await uploadModel(artisan, product.id, token, { buffer: buildGlb(), filename: 'a.glb' }).expect(302);
  const first = modelRow(product.id).model_path;
  const second = buildGlb({ asset: { version: '2.0' }, scenes: [{ name: 'mới' }] });
  await uploadModel(artisan, product.id, token, { buffer: second, filename: 'b.GLB' }).expect(302);

  const row = modelRow(product.id);
  assert.notEqual(row.model_path, first);
  assert.equal(row.model_size_bytes, second.length);
  assert.equal(fs.existsSync(diskPath(first)), false, 'Tệp cũ phải bị xóa');
  assert.ok(fs.existsSync(diskPath(row.model_path)));
});

test('Tệp không hợp lệ bị từ chối: CSDL không đổi và không có tệp mới', async () => {
  const product = createProduct(GOM_EMAIL, 'Bình thử mô hình 3');
  const artisan = await login(GOM_EMAIL, GOM_PASSWORD);
  const token = csrf(await artisan.get(`/artisan/products/${product.id}/edit`).expect(200));
  const before = modelFiles();
  const editUrl = `/artisan/products/${product.id}/edit`;

  const bad = {
    'PNG đổi đuôi .glb': { buffer: FAKE_GLB, filename: 'binh.glb', contentType: 'image/png' },
    'GLB có uri ngoài': {
      buffer: buildGlb({ asset: { version: '2.0' }, buffers: [{ byteLength: 4, uri: 'https://evil.example/x.bin' }] }),
      filename: 'ngoai.glb'
    },
    'GLB có uri tệp cục bộ': {
      buffer: buildGlb({ asset: { version: '2.0' }, images: [{ uri: 'texture.png' }] }),
      filename: 'cucbo.glb'
    },
    'GLB khai báo sai độ dài': { buffer: buildGlb(undefined, { declaredLength: 9999 }), filename: 'sai.glb' },
    'GLB sai asset.version': { buffer: buildGlb({ asset: { version: '1.0' } }), filename: 'v1.glb' },
    'GLB yêu cầu Draco': {
      buffer: buildGlb({ asset: { version: '2.0' }, extensionsRequired: ['KHR_draco_mesh_compression'] }),
      filename: 'draco.glb'
    },
    'Đuôi tệp không phải .glb': { buffer: buildGlb(), filename: 'binh.gltf' },
    'Tệp quá 30 MB': { buffer: Buffer.concat([buildGlb(), Buffer.alloc(30 * 1024 * 1024)]), filename: 'lon.glb' }
  };

  for (const [label, file] of Object.entries(bad)) {
    await uploadModel(artisan, product.id, token, file).expect(302).expect('Location', editUrl);
    assert.equal(modelRow(product.id).model_path, null, `${label}: CSDL không được đổi`);
    assert.deepEqual(modelFiles(), before, `${label}: không được ghi tệp`);
  }

  // Thiếu tệp
  await uploadModel(artisan, product.id, token, null).expect(302).expect('Location', editUrl);
  assert.equal(modelRow(product.id).model_path, null);
  assert.deepEqual(modelFiles(), before);

  // Phần mở rộng không cần bộ giải mã ngoài vẫn được chấp nhận.
  const ok = buildGlb({ asset: { version: '2.0' }, extensionsRequired: ['KHR_mesh_quantization', 'KHR_texture_transform'] });
  await uploadModel(artisan, product.id, token, { buffer: ok, filename: 'luong-tu.glb' }).expect(302);
  assert.ok(modelRow(product.id).model_path);
});

test('GLB specular-glossiness (KIRI Engine) được tự chuyển sang metallic-roughness khi tải lên', async () => {
  const product = createProduct(GOM_EMAIL, 'Bình thử mô hình spec-gloss');
  const artisan = await login(GOM_EMAIL, GOM_PASSWORD);
  const token = csrf(await artisan.get(`/artisan/products/${product.id}/edit`).expect(200));
  const original = await buildSpecGlossGlb();
  assert.ok(readGlbJson(original).extensionsRequired.includes('KHR_materials_pbrSpecularGlossiness'));

  await uploadModel(artisan, product.id, token, { buffer: original, filename: 'kiri.glb' })
    .expect(302).expect('Location', `/artisan/products/${product.id}/edit`);

  const row = modelRow(product.id);
  assert.ok(row.model_path, 'Mô hình phải được lưu');
  const saved = fs.readFileSync(diskPath(row.model_path));
  assert.equal(row.model_size_bytes, saved.length, 'Kích thước lưu theo tệp sau chuyển đổi');
  assert.notEqual(saved.length, original.length);
  console.log(`[spec-gloss] kích thước GLB trước/sau chuyển đổi: ${original.length} / ${saved.length} byte`);

  const json = readGlbJson(saved);
  assert.ok(!(json.extensionsRequired || []).includes('KHR_materials_pbrSpecularGlossiness'));
  assert.ok(!JSON.stringify(json).includes('pbrSpecularGlossiness'));
  const material = json.materials[0];
  assert.ok(material.pbrMetallicRoughness, 'Phải có vật liệu metallic-roughness');
  assert.ok(material.pbrMetallicRoughness.metallicRoughnessTexture, 'Texture glossiness phải thành metallicRoughness');
  assert.ok(material.extensions.KHR_materials_ior);
  assert.ok(material.extensions.KHR_materials_specular);
  assert.equal(saved.readUInt32LE(8), saved.length);
});

test('Thông báo lỗi phần mở rộng: chỉ khuyên tắt nén khi là Draco/Meshopt/KTX2', async () => {
  const product = createProduct(GOM_EMAIL, 'Bình thử thông báo');
  const artisan = await login(GOM_EMAIL, GOM_PASSWORD);
  const token = csrf(await artisan.get(`/artisan/products/${product.id}/edit`).expect(200));
  const editUrl = `/artisan/products/${product.id}/edit`;
  const before = modelFiles();

  /** Tải tệp bị từ chối rồi đọc thông báo flash hiển thị ở trang sửa. */
  async function rejectedPage(extensionsRequired, extensionsUsed) {
    const json = { asset: { version: '2.0' }, extensionsRequired };
    if (extensionsUsed) json.extensionsUsed = extensionsUsed;
    await uploadModel(artisan, product.id, token, { buffer: buildGlb(json), filename: 'ext.glb' })
      .expect(302).expect('Location', editUrl);
    return (await artisan.get(editUrl).expect(200)).text;
  }

  const draco = await rejectedPage(['KHR_draco_mesh_compression']);
  assert.ok(draco.includes('KHR_draco_mesh_compression'));
  assert.ok(draco.includes('tắt Draco, Meshopt, KTX2/Basis'), 'Draco phải được khuyên xuất lại không nén');

  const other = await rejectedPage(['VENDOR_phan_mo_rong_la']);
  assert.ok(other.includes('VENDOR_phan_mo_rong_la'));
  assert.ok(other.includes('không hỗ trợ phần mở rộng này'));
  assert.ok(!other.includes('tắt Draco'), 'Phần mở rộng khác không được nhắc nén');

  // Specular-glossiness kèm Draco: bị chặn vì Draco, trước khi chuyển đổi.
  const mixed = await rejectedPage(
    ['KHR_materials_pbrSpecularGlossiness', 'KHR_draco_mesh_compression'],
    ['KHR_materials_pbrSpecularGlossiness', 'KHR_draco_mesh_compression']
  );
  assert.ok(mixed.includes('KHR_draco_mesh_compression'));
  assert.ok(!mixed.includes('Specular-Glossiness cũ'));

  assert.equal(modelRow(product.id).model_path, null);
  assert.deepEqual(modelFiles(), before);
});

test('Nghệ nhân khác không tải được mô hình lên tác phẩm không phải của mình', async () => {
  const product = createProduct(GOM_EMAIL, 'Bình thử mô hình 4');
  const other = await login('lua.vanphuc@vcraft.vn', 'Artisan@123');
  const token = csrf(await other.get('/artisan/profile').expect(200));
  const before = modelFiles();

  await uploadModel(other, product.id, token, { buffer: buildGlb(), filename: 'binh.glb' }).expect(404);
  assert.equal(modelRow(product.id).model_path, null);
  assert.deepEqual(modelFiles(), before);

  // Xóa mô hình của người khác cũng bị chặn và không đổi dữ liệu.
  Product.setModel(product.id, product.artisan_id, { modelPath: '/uploads/models/khong-ton-tai.glb', sizeBytes: 10 });
  await other.post(`/artisan/products/${product.id}/model`).type('form').send({ _csrf: token, _method: 'DELETE' }).expect(404);
  assert.equal(modelRow(product.id).model_path, '/uploads/models/khong-ton-tai.glb');

  // Người mua không có quyền.
  const buyer = await login('buyer@vcraft.vn', 'Buyer@123');
  const buyerToken = csrf(await buyer.get('/quotes/new').expect(200));
  await uploadModel(buyer, product.id, buyerToken, { buffer: buildGlb(), filename: 'binh.glb' }).expect(403);
  assert.deepEqual(modelFiles(), before);
});

test('Thiếu hoặc sai _csrf: 403 và không ghi tệp', async () => {
  const product = createProduct(GOM_EMAIL, 'Bình thử mô hình 5');
  const artisan = await login(GOM_EMAIL, GOM_PASSWORD);
  const token = csrf(await artisan.get(`/artisan/products/${product.id}/edit`).expect(200));
  const before = modelFiles();
  const file = { buffer: buildGlb(), filename: 'binh.glb' };

  await uploadModel(artisan, product.id, null, file).expect(403);
  await uploadModel(artisan, product.id, 'sai-token', file).expect(403);
  assert.equal(modelRow(product.id).model_path, null);
  assert.deepEqual(modelFiles(), before);

  await uploadModel(artisan, product.id, token, file).expect(302);
  const saved = modelRow(product.id).model_path;
  await artisan.post(`/artisan/products/${product.id}/model`).type('form').send({ _method: 'DELETE' }).expect(403);
  assert.equal(modelRow(product.id).model_path, saved);
  assert.ok(fs.existsSync(diskPath(saved)));
});

test('Xóa mô hình: model_path về NULL và tệp bị xóa', async () => {
  const product = createProduct(GOM_EMAIL, 'Bình thử mô hình 6');
  const artisan = await login(GOM_EMAIL, GOM_PASSWORD);
  const token = csrf(await artisan.get(`/artisan/products/${product.id}/edit`).expect(200));
  await uploadModel(artisan, product.id, token, { buffer: buildGlb(), filename: 'binh.glb' }).expect(302);
  const saved = modelRow(product.id).model_path;
  assert.ok(fs.existsSync(diskPath(saved)));

  await artisan.post(`/artisan/products/${product.id}/model`).type('form').send({ _csrf: token, _method: 'DELETE' })
    .expect(302).expect('Location', `/artisan/products/${product.id}/edit`);

  assert.deepEqual(modelRow(product.id), { model_path: null, model_size_bytes: null });
  assert.equal(fs.existsSync(diskPath(saved)), false);

  // Xóa lần hai khi không còn mô hình: vẫn chuyển hướng, không lỗi.
  await artisan.post(`/artisan/products/${product.id}/model`).type('form').send({ _csrf: token, _method: 'DELETE' }).expect(302);
});

test('Xóa tác phẩm: tệp mô hình bị xóa', async () => {
  const product = createProduct(GOM_EMAIL, 'Bình thử mô hình 7');
  const artisan = await login(GOM_EMAIL, GOM_PASSWORD);
  const token = csrf(await artisan.get(`/artisan/products/${product.id}/edit`).expect(200));
  await uploadModel(artisan, product.id, token, { buffer: buildGlb(), filename: 'binh.glb' }).expect(302);
  const saved = modelRow(product.id).model_path;
  assert.ok(fs.existsSync(diskPath(saved)));

  await artisan.post(`/artisan/products/${product.id}`).type('form').send({ _csrf: token, _method: 'DELETE' }).expect(302);

  assert.equal(adapter.get('SELECT id FROM products WHERE id = ?', [product.id]), undefined);
  assert.equal(fs.existsSync(diskPath(saved)), false);
});

test('deleteModelFile chỉ xóa trong /uploads/models/ và chặn path traversal', () => {
  const modelService = require('../src/services/modelService');
  fs.mkdirSync(MODELS_DIR, { recursive: true });
  const outside = path.resolve(MODELS_DIR, '..', `giu-lai-${process.pid}.webp`);
  fs.writeFileSync(outside, 'x');
  try {
    modelService.deleteModelFile('/uploads/models/../' + path.basename(outside));
    modelService.deleteModelFile(`/uploads/${path.basename(outside)}`);
    modelService.deleteModelFile(null);
    assert.ok(fs.existsSync(outside), 'Không được xóa tệp ngoài thư mục models');
  } finally {
    fs.rmSync(outside, { force: true });
  }
});

test('Trang tác phẩm và trang sửa hiển thị đúng đánh dấu 3D', async () => {
  const withModel = createProduct(GOM_EMAIL, 'Bình có mô hình 3D');
  const withoutModel = createProduct(GOM_EMAIL, 'Bình không mô hình 3D');
  Product.setModel(withModel.id, withModel.artisan_id, { modelPath: '/uploads/models/mau-hien-thi.glb', sizeBytes: 2 * 1024 * 1024 });

  const shown = await request(app).get(`/products/${withModel.slug}`).expect(200);
  assert.ok(shown.text.includes(MODEL_VIEWER_SCRIPT), 'Phải nạp model-viewer khi có mô hình');
  assert.ok(shown.text.includes('data-model-src="/uploads/models/mau-hien-thi.glb"'));

  const plain = await request(app).get(`/products/${withoutModel.slug}`).expect(200);
  assert.ok(!plain.text.includes('model-viewer.min.js'));
  assert.ok(!plain.text.includes('data-model-src'));

  // Một trang tác phẩm có sẵn từ dữ liệu mẫu cũng không được nạp model-viewer.
  const seeded = await request(app).get(`/products/${productSlug}`).expect(200);
  assert.ok(!seeded.text.includes('model-viewer.min.js'));
  assert.ok(!seeded.text.includes('data-model-src'));

  // Trang sửa: form tải lên multipart và form xóa riêng, đặt ngoài form sửa tác phẩm.
  const artisan = await login(GOM_EMAIL, GOM_PASSWORD);
  const edit = await artisan.get(`/artisan/products/${withModel.id}/edit`).expect(200);
  assert.ok(edit.text.includes(`action="/artisan/products/${withModel.id}/model?_method=PUT"`));
  assert.match(edit.text, /enctype="multipart\/form-data"/);
  assert.ok(edit.text.includes('name="model_file"'));
  assert.ok(edit.text.includes(`action="/artisan/products/${withModel.id}/model"`));
  assert.match(edit.text, /name="_method" value="DELETE"/);
  assertNoNestedForms(edit.text);

  const editPlain = await artisan.get(`/artisan/products/${withoutModel.id}/edit`).expect(200);
  assert.ok(editPlain.text.includes('name="model_file"'));
  assert.ok(!editPlain.text.includes(`action="/artisan/products/${withoutModel.id}/model"`), 'Chưa có mô hình thì không có form xóa');
});

/** Không có thẻ <form> nào mở khi một <form> khác chưa đóng. */
function assertNoNestedForms(html) {
  let depth = 0;
  for (const match of html.matchAll(/<(\/?)form\b/gi)) {
    depth += match[1] ? -1 : 1;
    assert.ok(depth <= 1, 'Form không được lồng nhau');
  }
}

test('Migration v3 → v4: giữ dữ liệu cũ và thêm hai cột mô hình', () => {
  const legacy = createTestDatabase();
  try {
    seedTestUsers(legacy);
    legacy.run(`
      INSERT INTO products (artisan_id, slug, name, category, description, price, inventory, hero_image, status)
      VALUES (2, 'binh-cu', 'Bình cũ', 'Gốm', 'Mô tả cũ', 250000, 3, '/uploads/cu.webp', 'published')
    `);
    // Đưa CSDL về hình dạng schema v3 (chưa có cột mô hình).
    legacy.exec('ALTER TABLE products DROP COLUMN model_path; ALTER TABLE products DROP COLUMN model_size_bytes;');
    legacy.setSchemaVersion(3);
    const columns = () => legacy.all('PRAGMA table_info(products)').map((c) => c.name);
    assert.ok(!columns().includes('model_path'));

    initializeDatabase(legacy);

    assert.equal(legacy.getSchemaVersion(), 6);
    assert.ok(columns().includes('model_path'));
    assert.ok(columns().includes('model_size_bytes'));
    const row = legacy.get('SELECT * FROM products WHERE slug = ?', ['binh-cu']);
    assert.equal(row.name, 'Bình cũ');
    assert.equal(row.price, 250000);
    assert.equal(row.inventory, 3);
    assert.equal(row.hero_image, '/uploads/cu.webp');
    assert.equal(row.model_path, null);
    assert.equal(row.model_size_bytes, null);

    // Chạy lại không lỗi (idempotent).
    initializeDatabase(legacy);
    assert.equal(legacy.getSchemaVersion(), 6);
  } finally {
    legacy.close();
  }
});

test('Product.setModel/clearModel chỉ đổi khi đúng chủ và trả { previousPath } hoặc null', () => {
  const product = createProduct(GOM_EMAIL, 'Bình thử mô hình model');
  const owner = product.artisan_id;
  const stranger = adapter.get('SELECT id FROM users WHERE email = ?', ['lua.vanphuc@vcraft.vn']).id;

  assert.equal(Product.setModel(product.id, stranger, { modelPath: '/uploads/models/x.glb', sizeBytes: 1 }), null);
  assert.equal(Product.clearModel(product.id, stranger), null);
  assert.equal(Product.setModel(999999, owner, { modelPath: '/uploads/models/x.glb', sizeBytes: 1 }), null);
  assert.equal(modelRow(product.id).model_path, null);

  assert.deepEqual(Product.setModel(product.id, owner, { modelPath: '/uploads/models/a.glb', sizeBytes: 5 }), { previousPath: null });
  assert.deepEqual(Product.setModel(product.id, owner, { modelPath: '/uploads/models/b.glb', sizeBytes: 6 }), { previousPath: '/uploads/models/a.glb' });
  assert.equal(Product.findBySlug(product.slug).model_path, '/uploads/models/b.glb');
  assert.equal(Product.findByIdAndArtisanId(product.id, owner).model_size_bytes, 6);
  assert.deepEqual(Product.clearModel(product.id, owner), { previousPath: '/uploads/models/b.glb' });
  assert.equal(Product.findByIdAndArtisanId(product.id, owner).model_path, null);
});
