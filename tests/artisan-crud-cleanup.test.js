const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const sharp = require('sharp');
const request = require('supertest');

const testDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'vcraft-artisan-crud-'));
process.env.DB_FILE = path.join(testDirectory, 'artisan-crud.db');
process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'test-artisan-crud-session-secret-32chars';

const { adapter, initializeDatabase, seedDatabase } = require('../src/config/database');
const News = require('../src/models/News');
const app = require('../app');

const uploadsDir = path.resolve(__dirname, '../public/uploads');
const createdUploadFiles = new Set();
let samplePngBuffer;

function diskPathFromWeb(webPath) {
  return path.join(uploadsDir, path.basename(webPath));
}

function trackUpload(webPath) {
  if (webPath && webPath.startsWith('/uploads/')) {
    createdUploadFiles.add(diskPathFromWeb(webPath));
  }
}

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
    create: { width: 16, height: 16, channels: 3, background: { r: 140, g: 50, b: 30 } }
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

test('Sửa công đoạn chế tác (multipart PUT) và dọn ảnh cũ trên ổ đĩa', async () => {
  const artisan = await login('gom.battrang@vcraft.vn', 'Artisan@123');
  const artisanUser = adapter.get('SELECT id FROM users WHERE email = ?', ['gom.battrang@vcraft.vn']);
  const product = adapter.get('SELECT * FROM products WHERE artisan_id = ? LIMIT 1', [artisanUser.id]);

  const editPage = await artisan.get(`/artisan/products/${product.id}/edit`).expect(200);
  const token = csrf(editPage);

  // Thêm bước mới kèm ảnh
  await artisan.post(`/artisan/products/${product.id}/steps`)
    .field('_csrf', token)
    .field('title', 'Bước tạo hình ban đầu')
    .field('description', 'Nhào đất sét trắng')
    .attach('image', samplePngBuffer, 'step1.png')
    .expect(302)
    .expect('Location', `/artisan/products/${product.id}/edit#timeline`);

  const createdStep = adapter.get(
    'SELECT * FROM production_steps WHERE product_id = ? AND title = ?',
    [product.id, 'Bước tạo hình ban đầu']
  );
  assert.ok(createdStep);
  assert.ok(createdStep.image_path && createdStep.image_path.startsWith('/uploads/'));
  trackUpload(createdStep.image_path);
  const firstImgDisk = diskPathFromWeb(createdStep.image_path);
  assert.equal(fs.existsSync(firstImgDisk), true);

  // Trang edit phải có nút và form sửa bước
  const editAfterAdd = await artisan.get(`/artisan/products/${product.id}/edit`).expect(200);
  assert.ok(editAfterAdd.text.includes(`action="/artisan/products/${product.id}/steps/${createdStep.id}?_method=PUT"`));

  // Sửa công đoạn và thay ảnh mới
  await artisan.post(`/artisan/products/${product.id}/steps/${createdStep.id}?_method=PUT`)
    .field('_csrf', csrf(editAfterAdd))
    .field('title', 'Bước tạo hình đã chỉnh sửa')
    .field('description', 'Vuốt tay trên bàn xoay')
    .attach('image', samplePngBuffer, 'step1-new.png')
    .expect(302)
    .expect('Location', `/artisan/products/${product.id}/edit#timeline`);

  const updatedStep = adapter.get('SELECT * FROM production_steps WHERE id = ?', [createdStep.id]);
  assert.equal(updatedStep.title, 'Bước tạo hình đã chỉnh sửa');
  assert.equal(updatedStep.description, 'Vuốt tay trên bàn xoay');
  assert.notEqual(updatedStep.image_path, createdStep.image_path);
  trackUpload(updatedStep.image_path);
  assert.equal(fs.existsSync(firstImgDisk), false, 'Ảnh công đoạn cũ phải bị xóa khỏi ổ đĩa');
  assert.equal(fs.existsSync(diskPathFromWeb(updatedStep.image_path)), true);

  // Xóa công đoạn -> ảnh hiện tại phải bị dọn sạch
  await artisan.post(`/artisan/products/${product.id}/steps/${createdStep.id}`)
    .type('form')
    .send({ _csrf: csrf(editAfterAdd), _method: 'DELETE' })
    .expect(302);

  assert.equal(adapter.get('SELECT * FROM production_steps WHERE id = ?', [createdStep.id]), undefined);
  assert.equal(fs.existsSync(diskPathFromWeb(updatedStep.image_path)), false);
});

test('Xóa từng ảnh trong gallery của xưởng và dọn file .webp trên ổ đĩa', async () => {
  const artisan = await login('gom.battrang@vcraft.vn', 'Artisan@123');
  const artisanUser = adapter.get('SELECT id FROM users WHERE email = ?', ['gom.battrang@vcraft.vn']);

  const profilePage = await artisan.get('/artisan/profile').expect(200);
  const token = csrf(profilePage);

  // Upload 2 ảnh vào gallery xưởng
  await artisan.post('/artisan/profile?_method=PUT')
    .field('_csrf', token)
    .field('workshop_name', 'Xưởng Gốm Bát Tràng Test Gallery')
    .attach('gallery_images', samplePngBuffer, 'g1.png')
    .attach('gallery_images', samplePngBuffer, 'g2.png')
    .expect(302)
    .expect('Location', '/artisan/profile');

  const profileAfterUpload = adapter.get('SELECT gallery_images FROM artisan_profiles WHERE user_id = ?', [artisanUser.id]);
  const gallery = JSON.parse(profileAfterUpload.gallery_images);
  const uploadedPaths = gallery.filter((p) => p.startsWith('/uploads/'));
  assert.ok(uploadedPaths.length >= 2);
  uploadedPaths.forEach(trackUpload);

  const targetToDelete = uploadedPaths[0];
  const targetDisk = diskPathFromWeb(targetToDelete);
  assert.equal(fs.existsSync(targetDisk), true);

  const profileWithGallery = await artisan.get('/artisan/profile').expect(200);
  assert.ok(profileWithGallery.text.includes('action="/artisan/profile/gallery"'));
  assert.ok(profileWithGallery.text.includes(`value="${targetToDelete}"`));

  // Xóa ảnh khỏi gallery xưởng
  await artisan.post('/artisan/profile/gallery')
    .type('form')
    .send({ _csrf: csrf(profileWithGallery), _method: 'DELETE', image_path: targetToDelete })
    .expect(302)
    .expect('Location', '/artisan/profile');

  const profileAfterDelete = adapter.get('SELECT gallery_images FROM artisan_profiles WHERE user_id = ?', [artisanUser.id]);
  const remainingGallery = JSON.parse(profileAfterDelete.gallery_images);
  assert.equal(remainingGallery.includes(targetToDelete), false);
  assert.equal(fs.existsSync(targetDisk), false, 'Ảnh gallery xưởng bị xóa phải bị xóa khỏi ổ đĩa');
});

test('Xóa sản phẩm và thay/xóa ảnh tin tức dọn sạch file .webp rác', async () => {
  const artisan = await login('gom.battrang@vcraft.vn', 'Artisan@123');
  const newForm = await artisan.get('/artisan/products/new').expect(200);

  const createRes = await artisan.post('/artisan/products')
    .field('_csrf', csrf(newForm))
    .field('name', 'Bình Gốm Test Cleanup')
    .field('category', 'Gốm sứ')
    .field('description', 'Sản phẩm kiểm tra dọn ảnh')
    .field('price', '500000')
    .field('inventory', '3')
    .field('status', 'draft')
    .attach('hero_image', samplePngBuffer, 'hero.png')
    .attach('gallery_images', samplePngBuffer, 'detail.png')
    .expect(302);

  const match = createRes.headers.location.match(/\/artisan\/products\/(\d+)\/edit/);
  assert.ok(match);
  const productId = Number(match[1]);

  const createdProduct = adapter.get('SELECT * FROM products WHERE id = ?', [productId]);
  const createdGallery = adapter.all('SELECT * FROM product_images WHERE product_id = ?', [productId]);
  assert.ok(createdProduct.hero_image);
  assert.equal(createdGallery.length, 1);
  trackUpload(createdProduct.hero_image);
  trackUpload(createdGallery[0].image_path);

  const heroDisk = diskPathFromWeb(createdProduct.hero_image);
  const galleryDisk = diskPathFromWeb(createdGallery[0].image_path);
  assert.equal(fs.existsSync(heroDisk), true);
  assert.equal(fs.existsSync(galleryDisk), true);

  // Xóa sản phẩm -> hero + gallery phải bị xóa khỏi ổ đĩa
  const editPage = await artisan.get(`/artisan/products/${productId}/edit`).expect(200);
  await artisan.post(`/artisan/products/${productId}`)
    .type('form')
    .send({ _csrf: csrf(editPage), _method: 'DELETE' })
    .expect(302);

  assert.equal(fs.existsSync(heroDisk), false, 'Hero image của sản phẩm đã xóa phải bị dọn');
  assert.equal(fs.existsSync(galleryDisk), false, 'Gallery image của sản phẩm đã xóa phải bị dọn');

  // Tin tức: thay/xóa cover_image nằm trong /uploads/
  const fakeCoverName = `news-cleanup-${Date.now()}.webp`;
  const fakeCoverWeb = `/uploads/${fakeCoverName}`;
  const fakeCoverDisk = diskPathFromWeb(fakeCoverWeb);
  fs.writeFileSync(fakeCoverDisk, samplePngBuffer);
  createdUploadFiles.add(fakeCoverDisk);

  const createdNews = News.create({
    title: 'Bản tin kiểm tra dọn ảnh',
    excerpt: 'Tóm tắt bản tin kiểm tra',
    body: '<p>Nội dung</p>',
    coverImage: fakeCoverWeb,
    isPublished: true
  });

  const admin = await login('admin@vcraft.vn', 'Admin@123');
  const newsEdit = await admin.get(`/admin/news/${createdNews.id}/edit`).expect(200);
  await admin.post(`/admin/news/${createdNews.id}`)
    .type('form')
    .send({ _csrf: csrf(newsEdit), _method: 'DELETE' })
    .expect(302)
    .expect('Location', '/admin/news');

  assert.equal(fs.existsSync(fakeCoverDisk), false, 'Ảnh bìa bản tin trong /uploads/ phải bị xóa khi xóa tin');
});
