const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const sharp = require('sharp');
const request = require('supertest');

const testDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'vcraft-api-'));
process.env.DB_FILE = path.join(testDirectory, 'api.db');
process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'test-api-session-secret-32chars-0001';

const { adapter, initializeDatabase, seedDatabase } = require('../src/config/database');
const News = require('../src/models/News');
const quoteService = require('../src/services/quoteService');
const app = require('../app');

const uploadsDir = path.resolve(__dirname, '../public/uploads');
const createdUploadFiles = new Set();
let samplePngBuffer;

function trackUpload(webPath) {
  if (webPath && webPath.startsWith('/uploads/')) {
    createdUploadFiles.add(path.join(uploadsDir, path.basename(webPath)));
  }
}

function csrfFromHtml(response) {
  const match = response.text.match(/name="_csrf" value="([^"]+)"/);
  assert.ok(match, 'Trang phải có token CSRF');
  return match[1];
}

async function loginAndGetCsrf(email, password) {
  const agent = request.agent(app);
  const page = await agent.get('/auth/login').expect(200);
  await agent.post('/auth/login').type('form').send({ _csrf: csrfFromHtml(page), email, password }).expect(302);
  const home = await agent.get('/').expect(200);
  return { agent, csrf: csrfFromHtml(home) };
}

test.before(async () => {
  initializeDatabase();
  seedDatabase();
  samplePngBuffer = await sharp({
    create: { width: 16, height: 16, channels: 3, background: { r: 120, g: 70, b: 40 } }
  }).png().toBuffer();
});

test.after(() => {
  for (const filePath of createdUploadFiles) {
    try {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch (_) {}
  }
  try {
    adapter.close();
  } finally {
    fs.rmSync(testDirectory, { recursive: true, force: true });
  }
});

test('GET /api/products, /api/workshops và /api/search/suggest trả JSON chuẩn và 404 JSON cho route lạ', async () => {
  const prodRes = await request(app).get('/api/products?sort=price_asc&limit=2&page=1').expect(200);
  assert.equal(prodRes.body.ok, true);
  assert.ok(Array.isArray(prodRes.body.items));
  assert.ok(Array.isArray(prodRes.body.data));
  assert.ok(prodRes.body.items.length <= 2);
  assert.equal(typeof prodRes.body.totalCount, 'number');
  assert.equal(prodRes.body.pagination.perPage, 2);
  assert.equal(prodRes.body.filters.sort, 'price_asc');

  const wsRes = await request(app).get('/api/workshops?limit=2&page=1').expect(200);
  assert.equal(wsRes.body.ok, true);
  assert.ok(Array.isArray(wsRes.body.items));
  assert.ok(wsRes.body.items.length >= 1);
  assert.equal(wsRes.body.pagination.page, 1);

  const suggestRes = await request(app).get('/api/search/suggest?q=G%E1%BB%91m&type=all').expect(200);
  assert.equal(suggestRes.body.ok, true);
  assert.ok(Array.isArray(suggestRes.body.products));
  assert.ok(Array.isArray(suggestRes.body.workshops));
  assert.ok(suggestRes.body.products.length <= 5);
  assert.ok(suggestRes.body.workshops.length <= 5);
  assert.ok(suggestRes.body.products.length >= 1 || suggestRes.body.workshops.length >= 1);

  const emptySuggest = await request(app).get('/api/search/suggest?q=').expect(200);
  assert.deepEqual(emptySuggest.body.products, []);
  assert.deepEqual(emptySuggest.body.workshops, []);

  // Route /api lạ trả JSON 404 kể cả không gửi Accept: application/json
  const notFound = await request(app).get('/api/nonexistent-endpoint').expect(404);
  assert.equal(notFound.body.ok, false);
  assert.equal(notFound.body.status, 404);
  assert.ok(notFound.body.error);
});

test('API bảo vệ RBAC (401/403 JSON) và kiểm tra CSRF token', async () => {
  const createdNews = News.create({
    title: 'Tin tức API RBAC test',
    excerpt: 'Tóm tắt',
    body: '<p>Nội dung</p>',
    isPublished: true
  });

  // Không có CSRF -> 403 JSON
  const noCsrf = await request(app)
    .delete(`/api/admin/news/${createdNews.id}`)
    .expect(403);
  assert.equal(noCsrf.body.ok, false);
  assert.match(noCsrf.body.error, /CSRF/);

  // Buyer đã đăng nhập nhưng không phải admin -> gửi kèm CSRF hợp lệ vẫn bị 403 JSON
  const { agent: buyerAgent, csrf: buyerCsrf } = await loginAndGetCsrf('buyer@vcraft.vn', 'Buyer@123');
  const forbidden = await buyerAgent
    .delete(`/api/admin/news/${createdNews.id}`)
    .set('X-CSRF-Token', buyerCsrf)
    .expect(403);
  assert.equal(forbidden.body.ok, false);
  assert.equal(forbidden.body.status, 403);

  // Chưa đăng nhập gọi API cần auth (GET hoặc POST có token không hợp lệ không qua -> test bằng PATCH khi có session mới hay GET?
  // Thử tạo quote -> chưa login không có CSRF sẽ 403, còn với session buyer gọi endpoint artisan -> 403 JSON)
  const artisanOnly = await buyerAgent
    .post('/api/quotes/1/start')
    .set('X-CSRF-Token', buyerCsrf)
    .expect(403);
  assert.equal(artisanOnly.body.ok, false);
  assert.equal(artisanOnly.body.status, 403);
});

test('Admin API: PATCH trạng thái nghệ nhân và DELETE bản tin trả JSON chuẩn', async () => {
  const { agent: adminAgent, csrf: adminCsrf } = await loginAndGetCsrf('admin@vcraft.vn', 'Admin@123');
  const pending = adapter.get("SELECT id FROM users WHERE email = 'maytre.phuvinh@vcraft.vn'");
  assert.ok(pending);

  const approveRes = await adminAgent
    .patch(`/api/admin/artisans/${pending.id}/status`)
    .set('X-CSRF-Token', adminCsrf)
    .send({ status: 'approved' })
    .expect(200);
  assert.equal(approveRes.body.ok, true);
  assert.equal(approveRes.body.artisan.status, 'approved');
  assert.ok(approveRes.body.stats);

  const suspendRes = await adminAgent
    .patch(`/api/admin/artisans/${pending.id}/status`)
    .set('X-CSRF-Token', adminCsrf)
    .send({ status: 'suspended' })
    .expect(200);
  assert.equal(suspendRes.body.ok, true);
  assert.equal(suspendRes.body.artisan.status, 'suspended');

  const article = News.create({
    title: 'Bản tin xóa qua API',
    excerpt: 'Tóm tắt xóa qua API',
    body: '<p>Nội dung</p>',
    isPublished: false
  });

  const deleteRes = await adminAgent
    .delete(`/api/admin/news/${article.id}`)
    .set('X-CSRF-Token', adminCsrf)
    .expect(200);
  assert.equal(deleteRes.body.ok, true);
  assert.equal(deleteRes.body.id, article.id);
  assert.equal(News.findById(article.id), undefined);
});

test('Artisan API: thêm/sửa/xóa bước chế tác (multipart + CSRF), xóa ảnh sản phẩm và gallery xưởng', async () => {
  const { agent: artisanAgent, csrf: artisanCsrf } = await loginAndGetCsrf('gom.battrang@vcraft.vn', 'Artisan@123');
  const artisanUser = adapter.get("SELECT id FROM users WHERE email = 'gom.battrang@vcraft.vn'");
  const product = adapter.get('SELECT * FROM products WHERE artisan_id = ? LIMIT 1', [artisanUser.id]);

  // Thêm bước với _csrf trong form field (multer + validateCsrf)
  const addStepRes = await artisanAgent
    .post(`/api/artisan/products/${product.id}/steps`)
    .field('_csrf', artisanCsrf)
    .field('title', 'Bước API mới')
    .field('description', 'Mô tả bước API')
    .attach('image', samplePngBuffer, 'api-step.png')
    .expect(201);
  assert.equal(addStepRes.body.ok, true);
  const stepId = addStepRes.body.step.id;
  trackUpload(addStepRes.body.step.image_path);

  // Sửa bước qua PUT + X-CSRF-Token
  const updateStepRes = await artisanAgent
    .put(`/api/artisan/products/${product.id}/steps/${stepId}`)
    .set('X-CSRF-Token', artisanCsrf)
    .field('title', 'Bước API đã sửa')
    .field('description', 'Mô tả đã cập nhật')
    .expect(200);
  assert.equal(updateStepRes.body.ok, true);
  assert.equal(updateStepRes.body.step.title, 'Bước API đã sửa');

  // Xóa bước qua DELETE API
  const delStepRes = await artisanAgent
    .delete(`/api/artisan/products/${product.id}/steps/${stepId}`)
    .set('X-CSRF-Token', artisanCsrf)
    .expect(200);
  assert.equal(delStepRes.body.ok, true);
  assert.equal(fs.existsSync(path.join(uploadsDir, path.basename(addStepRes.body.step.image_path))), false);

  // Xóa ảnh gallery xưởng qua API
  const fakeGalleryWeb = `/uploads/api-ws-${Date.now()}.webp`;
  const fakeGalleryDisk = path.join(uploadsDir, path.basename(fakeGalleryWeb));
  fs.writeFileSync(fakeGalleryDisk, samplePngBuffer);
  createdUploadFiles.add(fakeGalleryDisk);
  adapter.update(
    'artisan_profiles',
    { gallery_images: JSON.stringify([fakeGalleryWeb]) },
    { user_id: artisanUser.id }
  );

  const delGalleryRes = await artisanAgent
    .delete('/api/artisan/profile/gallery')
    .set('X-CSRF-Token', artisanCsrf)
    .send({ image_path: fakeGalleryWeb })
    .expect(200);
  assert.equal(delGalleryRes.body.ok, true);
  assert.deepEqual(delGalleryRes.body.gallery_images, []);
  assert.equal(fs.existsSync(fakeGalleryDisk), false);
});

test('Quotes API: send -> bids -> accept -> start -> deliver trả JSON chuẩn', async () => {
  const { agent: buyerAgent, csrf: buyerCsrf } = await loginAndGetCsrf('buyer@vcraft.vn', 'Buyer@123');
  const { agent: artisanAgent, csrf: artisanCsrf } = await loginAndGetCsrf('gom.battrang@vcraft.vn', 'Artisan@123');

  const buyerUser = adapter.get("SELECT id FROM users WHERE email = 'buyer@vcraft.vn'");
  const deadline = new Date(Date.now() + 10 * 24 * 3600 * 1000).toISOString().slice(0, 10);
  const completionDate = new Date(Date.now() + 14 * 24 * 3600 * 1000).toISOString().slice(0, 10);

  const draft = quoteService.createQuote({
    buyerId: buyerUser.id,
    title: 'Đặt lọ gốm qua JSON API',
    description: 'Kiểm thử toàn bộ luồng báo giá qua /api/quotes',
    category: 'Gốm sứ',
    quantity: 20,
    deadline
  });

  const sendRes = await buyerAgent
    .post(`/api/quotes/${draft.id}/send`)
    .set('X-CSRF-Token', buyerCsrf)
    .send({})
    .expect(200);
  assert.equal(sendRes.body.ok, true);
  assert.equal(sendRes.body.quote.status, 'sent');

  const bidRes = await artisanAgent
    .post(`/api/quotes/${draft.id}/bids`)
    .set('X-CSRF-Token', artisanCsrf)
    .send({ unitPrice: 300000, leadDays: 10, completionDate, note: 'Cam kết đúng tiến độ' })
    .expect(200);
  assert.equal(bidRes.body.ok, true);
  assert.equal(bidRes.body.quote.status, 'bidding');

  const acceptRes = await buyerAgent
    .post(`/api/quotes/${draft.id}/accept`)
    .set('X-CSRF-Token', buyerCsrf)
    .send({ bidId: bidRes.body.bid.id, version: bidRes.body.quote.version })
    .expect(200);
  assert.equal(acceptRes.body.ok, true);
  assert.equal(acceptRes.body.quote.status, 'accepted');

  const startRes = await artisanAgent
    .post(`/api/quotes/${draft.id}/start`)
    .set('X-CSRF-Token', artisanCsrf)
    .send({})
    .expect(200);
  assert.equal(startRes.body.ok, true);
  assert.equal(startRes.body.quote.status, 'in_production');

  const deliverRes = await artisanAgent
    .post(`/api/quotes/${draft.id}/deliver`)
    .set('X-CSRF-Token', artisanCsrf)
    .send({})
    .expect(200);
  assert.equal(deliverRes.body.ok, true);
  assert.equal(deliverRes.body.quote.status, 'delivered');
});
