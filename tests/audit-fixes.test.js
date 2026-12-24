const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const request = require('supertest');

const testDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'vcraft-audit-fixes-'));
process.env.DB_FILE = path.join(testDirectory, 'audit-fixes.db');
process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'test-audit-fixes-session-secret-32chars';

const { adapter, initializeDatabase, seedDatabase } = require('../src/config/database');
const Product = require('../src/models/Product');
const News = require('../src/models/News');
const { DashboardService } = require('../src/services/dashboardService');
const orderService = require('../src/services/orderService');
const { rateLimitExceededHandler } = require('../src/middleware/rateLimiter');
const { NotFoundError } = require('../src/errors/AppError');
const { createTestDatabase } = require('./helpers/testDatabase');
const app = require('../app');

const productSlug = 'binh-hoa-men-ran-co-hoa-tiet-hoa-sen';

function csrf(response) {
  const match = response.text.match(/name="_csrf" value="([^"]+)"/);
  assert.ok(match, 'Trang phải có token CSRF');
  return match[1];
}

async function login(email, password) {
  const agent = request.agent(app);
  const page = await agent.get('/auth/login').expect(200);
  await agent.post('/auth/login').type('form').send({ _csrf: csrf(page), email, password }).expect(302);
  return agent;
}

test.before(() => {
  initializeDatabase();
  seedDatabase();
});

test.after(() => {
  try {
    adapter.close();
  } finally {
    fs.rmSync(testDirectory, { recursive: true, force: true });
  }
});

test('imageService chống Open Redirect khi Multer báo lỗi với Referer ngoài ứng dụng', async () => {
  const artisan = await login('gom.battrang@vcraft.vn', 'Artisan@123');
  const form = await artisan.get('/artisan/products/new').expect(200);
  const res = await artisan
    .post('/artisan/products')
    .set('Referer', 'https://evil.example/phish')
    .field('_csrf', csrf(form))
    .attach('hero_image', Buffer.from('not an image'), {
      filename: 'evil.exe',
      contentType: 'application/octet-stream'
    })
    .expect(302);

  assert.equal(
    res.headers.location,
    '/artisan/products/new',
    `Location phải rơi về trang form GET hợp lệ, nhận: ${res.headers.location}`
  );
  assert.ok(!res.headers.location.includes('evil.example'));
});

test('Controller chống type-confusion (mảng trong req.body) trả 400 thay vì TypeError 500', async () => {
  const admin = await login('admin@vcraft.vn', 'Admin@123');
  const form = await admin.get('/admin/news/new').expect(200);
  const res = await admin
    .post('/admin/news')
    .type('form')
    .send({
      _csrf: csrf(form),
      title: ['mang-1', 'mang-2'],
      excerpt: ['tom-tat-1', 'tom-tat-2'],
      body: ['noi-dung-1', 'noi-dung-2']
    })
    .expect(400);
  assert.match(res.text, /tiêu đề bản tin/);
});

test('productController chặn bản nháp và nghệ nhân bị tạm ngưng trên show, story và qr.png', async () => {
  const artisanUser = adapter.get("SELECT id FROM users WHERE email = 'gom.battrang@vcraft.vn'");
  const draftProduct = Product.create(artisanUser.id, {
    name: 'Tác phẩm nháp kiểm thử bảo mật',
    category: 'Gốm sứ',
    description: 'Bản nháp không công khai.',
    price: 500000,
    inventory: 2,
    hero_image: '/images/heritage/vintage-pottery.webp',
    status: 'draft'
  });

  // Guest không được xem show, story hoặc qr.png của bản nháp
  await request(app).get(`/products/${draftProduct.slug}`).expect(404);
  await request(app).get(`/products/${draftProduct.slug}/story`).expect(404);
  await request(app).get(`/products/${draftProduct.slug}/qr.png`).expect(404);

  // Chủ sở hữu xem được qr.png với Cache-Control private, no-store
  const artisan = await login('gom.battrang@vcraft.vn', 'Artisan@123');
  const ownerQr = await artisan.get(`/products/${draftProduct.slug}/qr.png`).expect(200);
  assert.match(ownerQr.headers['cache-control'] || '', /private,\s*no-store/);

  // Khi nghệ nhân bị tạm ngưng, khách vãng lai không xem được sản phẩm đã xuất bản của nghệ nhân đó
  adapter.update('users', { status: 'suspended' }, { id: artisanUser.id });
  try {
    await request(app).get(`/products/${productSlug}`).expect(404);
    await request(app).get(`/products/${productSlug}/story`).expect(404);
    await request(app).get(`/products/${productSlug}/qr.png`).expect(404);
  } finally {
    adapter.update('users', { status: 'approved' }, { id: artisanUser.id });
  }

  // Host header bất hợp lệ trên qr.png vẫn tạo QR hợp lệ không văng 500 và có Vary: Host
  const forgedQr = await request(app)
    .get(`/products/${productSlug}/qr.png`)
    .set('Host', 'evil.com/phish#')
    .expect(200);
  assert.equal(forgedQr.headers['content-type'], 'image/png');
  assert.match(forgedQr.headers.vary || '', /Host/i);
});

test('rateLimitExceededHandler trả đúng lỗi status 429 (không chuyển hướng 302)', () => {
  let capturedErr = null;
  rateLimitExceededHandler({}, {}, (err) => {
    capturedErr = err;
  });
  assert.ok(capturedErr instanceof Error);
  assert.equal(capturedErr.status, 429);
});

test('adminController từ chối coverImage sử dụng giao thức javascript: với HTTP 400', async () => {
  const admin = await login('admin@vcraft.vn', 'Admin@123');
  const form = await admin.get('/admin/news/new').expect(200);
  const badRes = await admin
    .post('/admin/news')
    .type('form')
    .send({
      _csrf: csrf(form),
      title: 'Bài viết thử XSS',
      excerpt: 'Tóm tắt thử nghiệm',
      body: '<p>Nội dung an toàn</p>',
      coverImage: 'javascript:alert(1)',
      isPublished: '1'
    })
    .expect(400);
  assert.match(badRes.text, /Đường dẫn ảnh bìa không hợp lệ/);
});

test('urlRewrite chuyển hướng 301 đủ alias /san-pham, /xuong, /san-pham/:slug/story và /qr.png', async () => {
  await request(app).get('/san-pham?q=gom').expect(301).expect('Location', '/catalog?q=gom');
  await request(app).get('/xuong?category=Gom').expect(301).expect('Location', '/workshops?category=Gom');
  await request(app)
    .get(`/san-pham/${productSlug}/story?ref=qr`)
    .expect(301)
    .expect('Location', `/products/${productSlug}/story?ref=qr`);
  await request(app)
    .get(`/san-pham/${productSlug}/qr.png`)
    .expect(301)
    .expect('Location', `/products/${productSlug}/qr.png`);
});

test('Phân trang quá biên (?page=999) tự giới hạn về trang cuối hợp lệ thay vì trả danh sách rỗng', async () => {
  const apiRes = await request(app).get('/api/products?page=999&limit=4').expect(200);
  assert.equal(apiRes.body.ok, true);
  assert.equal(apiRes.body.pagination.page, apiRes.body.pagination.totalPages);
  assert.ok(apiRes.body.items.length > 0, 'Trang cuối được clamp phải có sản phẩm');

  const catalogRes = await request(app).get('/catalog?page=999').expect(200);
  assert.doesNotMatch(catalogRes.text, /Không tìm thấy tác phẩm phù hợp/);

  const buyer = await login('buyer@vcraft.vn', 'Buyer@123');
  const ordersRes = await buyer.get('/orders?page=999').expect(200);
  assert.equal(ordersRes.status, 200);
});

test('DashboardService dùng adapter được tiêm cho thống kê bản tin (this.news)', () => {
  const isolatedDb = createTestDatabase();
  try {
    News.withAdapter(isolatedDb).create({
      title: 'Bản tin cô lập',
      excerpt: 'Tóm tắt',
      body: '<p>Nội dung</p>',
      isPublished: true
    });
    const service = new DashboardService(isolatedDb);
    const stats = service.getStats();
    assert.equal(stats.newsTotal, 1);
    assert.equal(stats.newsPublished, 1);
  } finally {
    isolatedDb.close();
  }
});

test('OrderService chấp nhận số điện thoại Việt Nam có khoảng trắng/dấu gạch và chuẩn hóa khi lưu', () => {
  const buyer = adapter.get("SELECT id FROM users WHERE email = 'buyer@vcraft.vn'");
  const product = adapter.get('SELECT id, inventory FROM products WHERE slug = ?', [productSlug]);
  const { order, created } = orderService.placeOrder({
    buyerId: buyer.id,
    productId: product.id,
    quantity: 1,
    recipientName: 'Trần Thị Kiểm Thử',
    phone: '0901 234-567',
    shippingAddress: '12 Hàng Đào, Hà Nội',
    requestToken: crypto.randomUUID()
  });

  assert.equal(created, true);
  assert.equal(order.phone, '0901234567');
  // Hoàn tồn kho sau test
  orderService.cancelOrder({ orderId: order.id, buyerId: buyer.id });
});

test('Product.update / delete / deleteStep / deleteImage ném NotFoundError (404) khi không tìm thấy', () => {
  assert.throws(
    () => Product.update(999999, 999999, { name: 'Không tồn tại' }),
    (err) => err instanceof NotFoundError && (err.statusCode === 404 || err.status === 404)
  );
  assert.throws(
    () => Product.delete(999999, 999999),
    (err) => err instanceof NotFoundError && (err.statusCode === 404 || err.status === 404)
  );
  assert.throws(
    () => Product.deleteStep(999999, 999999, 999999),
    (err) => err instanceof NotFoundError && (err.statusCode === 404 || err.status === 404)
  );
  assert.throws(
    () => Product.deleteImage(999999, 999999, 999999),
    (err) => err instanceof NotFoundError && (err.statusCode === 404 || err.status === 404)
  );
});

test('heritage 3D assets and homepage diorama/lineages render cleanly', async () => {
  const cssRes = await request(app).get('/css/heritage-3d.css');
  assert.equal(cssRes.status, 200);
  assert.match(cssRes.text, /heritage-overture/);
  assert.match(cssRes.text, /heritage-3d-rig/);

  const jsRes = await request(app).get('/js/heritage-3d.js');
  assert.equal(jsRes.status, 200);
  assert.match(jsRes.text, /initHero3DDioramaAndSwitcher/);

  const homeRes = await request(app).get('/');
  assert.equal(homeRes.status, 200);
  assert.match(homeRes.text, /\/css\/heritage-3d\.css/);
  assert.match(homeRes.text, /\/js\/heritage-3d\.js/);
  assert.match(homeRes.text, /id="hero-artifact-title"/);
  assert.match(homeRes.text, /class="hero-village-switcher"/);
  assert.match(homeRes.text, /id="main-content"/);
  assert.match(homeRes.text, /id="heritage-overture"/);
  const craftTabMatches = homeRes.text.match(/data-craft-tab="[^"]+"/g) || [];
  assert.equal(craftTabMatches.length, 7, 'Trang chủ phải có nút Tất cả + 6 nhóm làng nghề');
});
