const test = require('node:test');
const assert = require('node:assert/strict');
const { createTestDatabase } = require('./helpers/testDatabase');
const BaseModel = require('../src/models/BaseModel');
const Artisan = require('../src/models/Artisan');
const Product = require('../src/models/Product');
const News = require('../src/models/News');
const SlugRedirect = require('../src/models/SlugRedirect');

test('Artisan, Product, News kế thừa BaseModel và hoạt động qua DatabaseAdapter', async (t) => {
  let db;
  let artisanModel;
  let productModel;
  let newsModel;
  let artisanUserId;

  t.beforeEach(() => {
    db = createTestDatabase();
    artisanModel = Artisan.withAdapter(db);
    productModel = Product.withAdapter(db);
    newsModel = News.withAdapter(db);

    artisanUserId = db.insert('users', {
      full_name: 'Nghệ nhân Kiểm Thử',
      email: 'artisan.model@vcraft.vn',
      password_hash: '$2a$10$abcdefghijklmnopqrstuvwxyz012345',
      role: 'artisan',
      status: 'approved'
    });
  });

  t.afterEach(() => {
    if (db) db.close();
  });

  await t.test('Các model kế thừa BaseModel đúng chuẩn', () => {
    assert.ok(Artisan instanceof BaseModel);
    assert.ok(Product instanceof BaseModel);
    assert.ok(News instanceof BaseModel);
    assert.ok(artisanModel instanceof BaseModel);
    assert.ok(productModel instanceof BaseModel);
    assert.ok(newsModel instanceof BaseModel);
  });

  await t.test('Artisan.createProfile không crash và lưu đúng phone cùng đầy đủ 16 cột', () => {
    const created = artisanModel.createProfile(artisanUserId, {
      workshop_name: 'Xưởng Gốm Sơn Hà',
      story: 'Lò gốm cổ truyền bên sông Hồng.',
      address: 'Bát Tràng, Hà Nội',
      latitude: 20.977,
      longitude: 105.918,
      is_open: true,
      visiting_hours: '08:00 - 17:00',
      categories: 'Gốm sứ',
      phone: '  0912345678  ',
      cover_image: '/uploads/cover.webp',
      gallery_images: ['/uploads/g1.webp', '/uploads/g2.webp'],
      certificate_image: '/uploads/cert.webp'
    });

    assert.ok(created);
    assert.equal(created.user_id, artisanUserId);
    assert.equal(created.workshop_name, 'Xưởng Gốm Sơn Hà');
    assert.equal(created.phone, '0912345678');
    assert.equal(created.is_open, 1);
    assert.equal(created.cover_image, '/uploads/cover.webp');
    assert.deepEqual(created.gallery_images, ['/uploads/g1.webp', '/uploads/g2.webp']);
    assert.equal(created.certificate_image, '/uploads/cert.webp');
    assert.ok(created.slug.startsWith('xuong-gom-son-ha'));
  });

  await t.test('Artisan.createProfile xử lý phone trống thành null và updateProfile cập nhật chính xác', () => {
    const secondUserId = db.insert('users', {
      full_name: 'Nghệ nhân Thứ Hai',
      email: 'artisan2.model@vcraft.vn',
      password_hash: '$2a$10$abcdefghijklmnopqrstuvwxyz012345',
      role: 'artisan',
      status: 'approved'
    });

    const created = artisanModel.createProfile(secondUserId, {
      workshop_name: 'Xưởng Lụa Cổ',
      phone: '   '
    });

    assert.equal(created.phone, null);
    assert.deepEqual(created.gallery_images, []);

    const updated = artisanModel.updateProfile(secondUserId, {
      phone: '0987654321',
      is_open: true
    });
    assert.equal(updated.phone, '0987654321');
    assert.equal(updated.is_open, 1);
    assert.equal(updated.workshop_name, 'Xưởng Lụa Cổ');
  });

  await t.test('Product CRUD, lọc và công đoạn chế tác chạy qua DatabaseAdapter', () => {
    artisanModel.createProfile(artisanUserId, {
      workshop_name: 'Xưởng Sơn Mài',
      categories: 'Sơn mài',
      phone: '0909111222'
    });

    const created = productModel.create(
      artisanUserId,
      {
        name: 'Bình Sơn Mài Sen Vàng',
        category: 'Sơn mài',
        description: 'Chế tác thủ công 12 lớp sơn ta.',
        price: 1500000,
        inventory: 5,
        hero_image: '/uploads/hero.webp',
        status: 'published'
      },
      ['/uploads/detail1.webp']
    );

    assert.ok(created);
    assert.equal(created.slug, 'binh-son-mai-sen-vang');
    assert.equal(created.images.length, 1);
    assert.equal(productModel.countPublished({ category: 'Sơn mài' }), 1);
    assert.equal(productModel.findPublished({ category: 'Sơn mài' }).length, 1);

    const step = productModel.addStep(created.id, artisanUserId, {
      title: 'Phủ sơn cánh gián',
      description: 'Ủ ẩm tự nhiên 48 giờ'
    });
    assert.equal(step.title, 'Phủ sơn cánh gián');

    const updatedStep = productModel.updateStep(step.id, created.id, artisanUserId, {
      title: 'Phủ sơn then truyền thống',
      description: 'Đánh bóng bằng lá chuối khô'
    });
    assert.equal(updatedStep.title, 'Phủ sơn then truyền thống');
    assert.equal(updatedStep.description, 'Đánh bóng bằng lá chuối khô');

    productModel.deleteStep(step.id, created.id, artisanUserId);
    productModel.deleteImage(created.images[0].id, created.id, artisanUserId);
    const afterCleanup = productModel.findById(created.id);
    assert.equal(afterCleanup.steps.length, 0);
    assert.equal(afterCleanup.images.length, 0);

    productModel.delete(created.id, artisanUserId);
    assert.equal(productModel.findById(created.id), null);
  });

  await t.test('News CRUD và đổi slug ghi nhận SlugRedirect qua DatabaseAdapter', () => {
    const created = newsModel.create({
      title: 'Làng nghề Bát Tràng mùa lễ hội',
      excerpt: 'Không khí chế tác rộn ràng.',
      body: '<p>Nội dung bài viết.</p>',
      isPublished: true
    });

    assert.ok(created.id);
    assert.equal(newsModel.countAll(), 1);
    assert.equal(newsModel.countPublished(), 1);

    const updated = newsModel.update(created.id, {
      title: 'Lễ hội Gốm Bát Tràng 2026',
      excerpt: 'Cập nhật mới.',
      body: '<p>Nội dung cập nhật.</p>',
      isPublished: true
    });
    assert.equal(updated, true);

    const article = newsModel.findById(created.id);
    assert.equal(article.slug, 'le-hoi-gom-bat-trang-2026');
    assert.equal(
      SlugRedirect.withAdapter(db).resolve('news', created.slug),
      'le-hoi-gom-bat-trang-2026'
    );

    assert.equal(newsModel.delete(created.id), true);
    assert.equal(newsModel.countAll(), 0);
  });
});
