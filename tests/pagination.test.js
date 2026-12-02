const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const request = require('supertest');

const testDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'vcraft-pagination-'));
process.env.DB_FILE = path.join(testDirectory, 'pagination.db');
process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'test-pagination-session-secret-32chars';

const { adapter, initializeDatabase, seedDatabase } = require('../src/config/database');
const Product = require('../src/models/Product');
const News = require('../src/models/News');
const User = require('../src/models/User');
const quoteService = require('../src/services/quoteService');
const app = require('../app');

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

  // Bổ sung dữ liệu đủ lớn để vượt ngưỡng 1 trang trên các danh sách
  const artisan = adapter.get('SELECT id FROM users WHERE email = ?', ['gom.battrang@vcraft.vn']);
  for (let i = 1; i <= 14; i++) {
    Product.create(artisan.id, {
      name: `Tác phẩm phân trang ${String(i).padStart(2, '0')}`,
      category: 'Gốm sứ',
      description: 'Sản phẩm phục vụ kiểm thử phân trang động.',
      price: 100000 + i * 10000,
      inventory: 2,
      hero_image: '/images/heritage/vintage-pottery.webp',
      status: 'published'
    });
  }

  for (let i = 1; i <= 13; i++) {
    User.createApprovedArtisanByAdmin({
      fullName: `Nghệ nhân Phân Trang ${i}`,
      email: `artisan.page${i}@vcraft.vn`,
      password: 'Password@123',
      workshopName: `Xưởng Phân Trang ${String(i).padStart(2, '0')}`,
      address: 'Hà Nội',
      categories: 'Gốm sứ',
      isOpen: true
    });
  }

  for (let i = 1; i <= 12; i++) {
    News.create({
      title: `Bản tin phân trang ${String(i).padStart(2, '0')}`,
      excerpt: 'Tóm tắt bản tin phân trang.',
      body: '<p>Nội dung chi tiết.</p>',
      isPublished: true
    });
  }

  const buyer = adapter.get('SELECT id FROM users WHERE email = ?', ['buyer@vcraft.vn']);
  const futureDeadline = new Date(Date.now() + 14 * 24 * 3600 * 1000).toISOString().slice(0, 10);
  for (let i = 1; i <= 13; i++) {
    quoteService.createQuote({
      buyerId: buyer.id,
      title: `Yêu cầu báo giá phân trang ${String(i).padStart(2, '0')}`,
      description: 'Mô tả yêu cầu phục vụ kiểm thử phân trang.',
      category: 'Gốm sứ',
      quantity: 10,
      deadline: futureDeadline
    });
  }
});

test.after(() => {
  try {
    adapter.close();
  } finally {
    fs.rmSync(testDirectory, { recursive: true, force: true });
  }
});

test('Phân trang /catalog, /workshops và /news giữ query params và hiển thị thanh phân trang', async () => {
  const catalogP1 = await request(app).get('/catalog?category=G%E1%BB%91m%20s%E1%BB%A9&sort=price_asc').expect(200);
  assert.match(catalogP1.text, /class="pagination mt-3"/);
  assert.match(catalogP1.text, /category=G%E1%BB%91m%20s%E1%BB%A9&amp;sort=price_asc&amp;page=2/);

  const catalogP2 = await request(app).get('/catalog?category=G%E1%BB%91m%20s%E1%BB%A9&sort=price_asc&page=2').expect(200);
  assert.match(catalogP2.text, /aria-current="page">2</);
  assert.match(catalogP2.text, /rel="prev"/);

  const wsP1 = await request(app).get('/workshops?category=G%E1%BB%91m%20s%E1%BB%A9').expect(200);
  assert.match(wsP1.text, /class="pagination mt-3"/);
  assert.match(wsP1.text, /category=G%E1%BB%91m%20s%E1%BB%A9&amp;page=2/);

  const wsP2 = await request(app).get('/workshops?category=G%E1%BB%91m%20s%E1%BB%A9&page=2').expect(200);
  assert.match(wsP2.text, /aria-current="page">2</);

  const newsP1 = await request(app).get('/news').expect(200);
  assert.match(newsP1.text, /class="pagination mt-3"/);
  assert.match(newsP1.text, /href="\/news\?page=2"/);

  const newsP2 = await request(app).get('/news?page=2').expect(200);
  assert.match(newsP2.text, /aria-current="page">2</);
});

test('Phân trang /quotes và /artisan/dashboard giữ nguyên thống kê tổng và điều hướng đúng trang', async () => {
  const buyer = await login('buyer@vcraft.vn', 'Buyer@123');
  const quotesP1 = await buyer.get('/quotes').expect(200);
  assert.match(quotesP1.text, /href="\/quotes\?page=2"/);

  const quotesP2 = await buyer.get('/quotes?page=2').expect(200);
  assert.match(quotesP2.text, /aria-current="page">2</);

  const artisan = await login('gom.battrang@vcraft.vn', 'Artisan@123');
  const artisanP1 = await artisan.get('/artisan/dashboard').expect(200);
  assert.match(artisanP1.text, /href="\/artisan\/dashboard\?page=2"/);

  const artisanP2 = await artisan.get('/artisan/dashboard?page=2').expect(200);
  assert.match(artisanP2.text, /aria-current="page">2</);
});

test('Phân trang /admin (giữ query params các bảng) và /admin/news', async () => {
  const admin = await login('admin@vcraft.vn', 'Admin@123');

  const adminRes = await admin.get('/admin?approvedPage=2&quotesPage=2').expect(200);
  assert.match(adminRes.text, /data-pagination-param="approvedPage"/);
  assert.match(adminRes.text, /data-pagination-param="quotesPage"/);
  assert.match(adminRes.text, /data-pagination-param="productsPage"/);
  // Giữ query của bảng khác khi chuyển trang bảng productsPage
  assert.match(adminRes.text, /approvedPage=2&amp;quotesPage=2&amp;productsPage=2#recent-products/);

  const adminNewsP1 = await admin.get('/admin/news').expect(200);
  assert.match(adminNewsP1.text, /href="\/admin\/news\?page=2"/);

  const adminNewsP2 = await admin.get('/admin/news?page=2').expect(200);
  assert.match(adminNewsP2.text, /aria-current="page">2</);
});
