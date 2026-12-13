const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const sharp = require('sharp');
const request = require('supertest');

const testDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'vcraft-features-'));
process.env.DB_FILE = path.join(testDirectory, 'features.db');
process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'test-api-and-features-secret-32chars';

const { adapter, initializeDatabase, seedDatabase } = require('../src/config/database');
const Product = require('../src/models/Product');
const User = require('../src/models/User');
const quoteService = require('../src/services/quoteService');
const app = require('../app');

const uploadsDir = path.resolve(__dirname, '../public/uploads');
const createdUploadFiles = new Set();
let samplePngBuffer;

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

test.before(async () => {
  initializeDatabase();
  seedDatabase();
  samplePngBuffer = await sharp({
    create: { width: 12, height: 12, channels: 3, background: { r: 100, g: 60, b: 40 } }
  }).png().toBuffer();

  const artisan = adapter.get("SELECT id FROM users WHERE email = 'gom.battrang@vcraft.vn'");
  for (let i = 1; i <= 13; i++) {
    Product.create(artisan.id, {
      name: `Tác phẩm Kiểm Thử ${i}`,
      category: 'Gốm sứ',
      description: 'Sản phẩm phục vụ kiểm thử API và phân trang.',
      price: 200000 + i * 15000,
      inventory: 4,
      hero_image: '/images/heritage/vintage-pottery.webp',
      status: 'published'
    });
  }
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

test('API công khai (/api/products, /api/workshops, /api/search/suggest) và phân trang các route chính', async () => {
  const apiProducts = await request(app).get('/api/products?category=G%E1%BB%91m%20s%E1%BB%A9&page=2&limit=5').expect(200);
  assert.equal(apiProducts.body.ok, true);
  assert.equal(apiProducts.body.pagination.page, 2);
  assert.equal(apiProducts.body.items.length, 5);

  const apiWorkshops = await request(app).get('/api/workshops?q=B%C3%A1t%20Tr%C3%A0ng').expect(200);
  assert.equal(apiWorkshops.body.ok, true);
  assert.ok(apiWorkshops.body.items.length >= 1);

  const apiSuggest = await request(app).get('/api/search/suggest?q=B%C3%A1t%20Tr%C3%A0ng').expect(200);
  assert.equal(apiSuggest.body.ok, true);
  assert.ok(apiSuggest.body.products.length <= 5);
  assert.ok(apiSuggest.body.workshops.length <= 5);

  const catalogPage = await request(app).get('/catalog?page=2').expect(200);
  assert.match(catalogPage.text, /aria-current="page">2</);

  const newsPage = await request(app).get('/news?page=1').expect(200);
  assert.equal(newsPage.status, 200);
});

test('Validation phía server: email regex, SĐT Việt Nam, tọa độ [-90,90]/[-180,180] và integer inventory', async () => {
  // 1. Đăng ký với email thiếu TLD và SĐT sai định dạng -> 400 + giữ giá trị
  const regPage = await request(app).get('/auth/register?role=artisan').expect(200);
  assert.match(regPage.text, /<datalist id="craft-categories-list">/);

  const agent = request.agent(app);
  const regForm = await agent.get('/auth/register?role=artisan').expect(200);
  const badReg = await agent.post('/auth/register').type('form').send({
    _csrf: csrf(regForm),
    role: 'artisan',
    fullName: 'Nguyễn Văn Thử',
    email: 'invalid@nodot',
    password: 'Password@123',
    confirmPassword: 'Password@123',
    workshopName: 'Xưởng Test Validation',
    categories: 'Gốm sứ',
    address: 'Hà Nội',
    phone: '12345'
  }).expect(400);
  assert.match(badReg.text, /email/i);
  assert.match(badReg.text, /Số điện thoại/);

  // 2. Admin tạo nghệ nhân với email/SĐT/tọa độ sai -> 400
  const admin = await login('admin@vcraft.vn', 'Admin@123');
  const adminNewPage = await admin.get('/admin/artisans/new').expect(200);
  assert.match(adminNewPage.text, /<datalist id="craft-categories-list">/);

  const badAdminArtisan = await admin.post('/admin/artisans/new').type('form').send({
    _csrf: csrf(adminNewPage),
    fullName: 'Nghệ nhân Test',
    email: 'admin-bad@localhost',
    password: 'Password@123',
    phone: '0999',
    workshopName: 'Xưởng Tọa Độ Lỗi',
    categories: 'Gốm sứ',
    address: 'Hà Nội',
    latitude: '95',
    longitude: '190'
  }).expect(400);
  assert.match(badAdminArtisan.text, /\[-90, 90\]/);
  assert.match(badAdminArtisan.text, /\[-180, 180\]/);
  assert.match(badAdminArtisan.text, /Số điện thoại/);

  // 3. Tạo sản phẩm với inventory số thập phân 1.5 -> 400 + sticky form giữ lại dữ liệu đã gõ
  const artisan = await login('gom.battrang@vcraft.vn', 'Artisan@123');
  const newProdPage = await artisan.get('/artisan/products/new').expect(200);
  assert.match(newProdPage.text, /data-vnd-preview="product-price-preview"/);
  assert.match(newProdPage.text, /data-slug-preview="product-slug-preview"/);

  const badProduct = await artisan.post('/artisan/products')
    .field('_csrf', csrf(newProdPage))
    .field('name', 'Bình Gốm Sticky Form')
    .field('category', 'Gốm sứ')
    .field('description', 'Mô tả sticky vẫn còn nguyên khi lỗi')
    .field('price', '1500000')
    .field('inventory', '1.5')
    .field('status', 'draft')
    .expect(400);
  assert.match(badProduct.text, /số nguyên không âm/);
  assert.match(badProduct.text, /value="Bình Gốm Sticky Form"/);
  assert.match(badProduct.text, /value="1500000"/);
  assert.match(badProduct.text, /Mô tả sticky vẫn còn nguyên khi lỗi/);
});

test('Sticky form ở hồ sơ xưởng, sửa sản phẩm, và sửa step + xóa gallery xưởng', async () => {
  const artisan = await login('gom.battrang@vcraft.vn', 'Artisan@123');
  const artisanUser = adapter.get("SELECT id FROM users WHERE email = 'gom.battrang@vcraft.vn'");
  const product = adapter.get('SELECT * FROM products WHERE artisan_id = ? LIMIT 1', [artisanUser.id]);

  // Sticky form ở /artisan/profile khi tọa độ hoặc SĐT sai
  const profilePage = await artisan.get('/artisan/profile').expect(200);
  assert.match(profilePage.text, /<datalist id="craft-categories-list">/);
  assert.match(profilePage.text, /data-slug-preview="workshop-slug-preview"/);

  const badProfile = await artisan.post('/artisan/profile?_method=PUT')
    .field('_csrf', csrf(profilePage))
    .field('workshop_name', 'Tên Xưởng Sticky')
    .field('phone', '0123')
    .field('latitude', '-91')
    .field('longitude', '105.8')
    .expect(400);
  assert.match(badProfile.text, /value="Tên Xưởng Sticky"/);
  assert.match(badProfile.text, /value="0123"/);

  // Sticky form ở /artisan/products/:id/edit khi inventory sai
  const editPage = await artisan.get(`/artisan/products/${product.id}/edit`).expect(200);
  const badUpdate = await artisan.post(`/artisan/products/${product.id}?_method=PUT`)
    .field('_csrf', csrf(editPage))
    .field('name', 'Tên Đã Sửa Sticky')
    .field('category', 'Gốm sứ')
    .field('description', 'Mô tả đã sửa giữ nguyên')
    .field('price', '950000')
    .field('inventory', '2.7')
    .expect(400);
  assert.match(badUpdate.text, /value="Tên Đã Sửa Sticky"/);
  assert.match(badUpdate.text, /Mô tả đã sửa giữ nguyên/);

  // Sửa công đoạn chế tác qua PUT và xóa gallery xưởng qua DELETE
  const step = Product.addStep(product.id, artisanUser.id, { title: 'Công đoạn cũ', description: 'Ghi chú cũ' });
  await artisan.post(`/artisan/products/${product.id}/steps/${step.id}?_method=PUT`)
    .field('_csrf', csrf(editPage))
    .field('title', 'Công đoạn đã sửa')
    .field('description', 'Ghi chú mới')
    .expect(302);
  const updatedStep = adapter.get('SELECT * FROM production_steps WHERE id = ?', [step.id]);
  assert.equal(updatedStep.title, 'Công đoạn đã sửa');

  const fakeWeb = `/uploads/features-ws-${Date.now()}.webp`;
  const fakeDisk = path.join(uploadsDir, path.basename(fakeWeb));
  fs.writeFileSync(fakeDisk, samplePngBuffer);
  createdUploadFiles.add(fakeDisk);
  adapter.update('artisan_profiles', { gallery_images: JSON.stringify([fakeWeb]) }, { user_id: artisanUser.id });

  await artisan.post('/artisan/profile/gallery')
    .type('form')
    .send({ _csrf: csrf(profilePage), _method: 'DELETE', image_path: fakeWeb })
    .expect(302);
  assert.equal(fs.existsSync(fakeDisk), false);
});

test('Quotes show có minDate + hook chuyển đổi trực tiếp, news-form có slug preview, và validation.js được phục vụ', async () => {
  const buyerUser = adapter.get("SELECT id FROM users WHERE email = 'buyer@vcraft.vn'");
  const deadline = new Date(Date.now() + 10 * 24 * 3600 * 1000).toISOString().slice(0, 10);
  const quote = quoteService.createQuote({
    buyerId: buyerUser.id,
    title: 'Đặt bộ ấm chén kiểm thử live conversion',
    description: 'Kiểm tra minDate và hook chuyển đổi giá/ngày.',
    category: 'Gốm sứ',
    quantity: 15,
    deadline
  });
  quoteService.sendQuote({ quoteId: quote.id, buyerId: buyerUser.id });

  const artisan = await login('gom.battrang@vcraft.vn', 'Artisan@123');
  const quoteShow = await artisan.get(`/quotes/${quote.id}`).expect(200);
  assert.match(quoteShow.text, /data-bid-date-sync/);
  assert.match(quoteShow.text, /data-vnd-preview="bid-unit-price-preview"/);
  assert.match(quoteShow.text, /data-quote-quantity="15"/);
  assert.match(quoteShow.text, /id="completionDate"[\s\S]*min="\d{4}-\d{2}-\d{2}"/);

  // GET /quotes/new prefill từ query ?category=...&product=...
  const buyer = await login('buyer@vcraft.vn', 'Buyer@123');
  const prefillNew = await buyer.get('/quotes/new?category=G%E1%BB%91m%20s%E1%BB%A9&product=B%C3%ACnh%20Hoa').expect(200);
  assert.match(prefillNew.text, /Đặt chế tác theo mẫu: Bình Hoa/);

  // Admin news-form có slug preview
  const admin = await login('admin@vcraft.vn', 'Admin@123');
  const newsForm = await admin.get('/admin/news/new').expect(200);
  assert.match(newsForm.text, /data-slug-preview="news-slug-preview"/);

  // Asset /js/validation.js
  const valJs = await request(app).get('/js/validation.js').expect(200);
  assert.match(valJs.text, /initFormValidation/);
  assert.match(valJs.text, /initLiveConversions/);
});
