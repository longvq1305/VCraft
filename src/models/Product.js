const BaseModel = require('./BaseModel');
const { NotFoundError } = require('../errors/AppError');

/**
 * Dựng điều kiện lọc và mảng tham số dùng chung cho truy vấn sản phẩm đã xuất bản.
 * @param {{ category?: string, workshopSlug?: string, q?: string }} [filters]
 * @returns {{ whereSql: string, params: Array<*> }}
 */
function buildPublishedFilter({ category, workshopSlug, q } = {}) {
  let whereSql = " WHERE p.status = 'published' AND u.status = 'approved' ";
  const params = [];

  if (category && category.trim()) {
    whereSql += ' AND p.category = ? ';
    params.push(category.trim());
  }

  if (workshopSlug && workshopSlug.trim()) {
    whereSql += ' AND ap.slug = ? ';
    params.push(workshopSlug.trim());
  }

  if (q && q.trim()) {
    whereSql += ' AND (p.name LIKE ? OR p.description LIKE ? OR ap.workshop_name LIKE ?) ';
    const queryParam = `%${q.trim()}%`;
    params.push(queryParam, queryParam, queryParam);
  }

  return { whereSql, params };
}

/**
 * Model tác phẩm thủ công (`products`), ảnh chi tiết (`product_images`) và công đoạn chế tác (`production_steps`).
 */
class ProductModel extends BaseModel {
  static tableName = 'products';

  static slugColumn = 'slug';

  static slugFallback = 'tac-pham';

  /**
   * Gắn danh sách ảnh chi tiết và nhật ký công đoạn vào đối tượng sản phẩm.
   * @param {Object|undefined} product
   * @returns {Object|null}
   */
  attachMediaAndSteps(product) {
    if (!product) return null;

    product.images = this.db.all(`
      SELECT * FROM product_images
      WHERE product_id = ?
      ORDER BY sort_order ASC, id ASC
    `, [product.id]);

    product.steps = this.db.all(`
      SELECT * FROM production_steps
      WHERE product_id = ?
      ORDER BY occurred_at ASC, sort_order ASC, id ASC
    `, [product.id]);

    return product;
  }

  /**
   * Tìm tác phẩm theo `id`, kèm thông tin xưởng và danh sách ảnh/công đoạn.
   * @param {number|string} id
   * @returns {Object|null}
   */
  findById(id) {
    const product = this.db.get(`
      SELECT
        p.*,
        u.full_name AS artisan_name,
        u.status AS artisan_status,
        ap.workshop_name,
        ap.slug AS workshop_slug,
        ap.address AS workshop_address,
        ap.phone AS workshop_phone,
        ap.cover_image AS workshop_cover,
        ap.is_open AS workshop_is_open
      FROM products p
      JOIN users u ON p.artisan_id = u.id
      LEFT JOIN artisan_profiles ap ON ap.user_id = u.id
      WHERE p.id = ?
    `, [id]);

    return this.attachMediaAndSteps(product);
  }

  /**
   * Tìm tác phẩm theo `id` thuộc quyền sở hữu của `artisanId`.
   * @param {number|string} id
   * @param {number|string} artisanId
   * @returns {Object|null}
   */
  findByIdAndArtisanId(id, artisanId) {
    const product = this.db.get(`
      SELECT
        p.*,
        u.full_name AS artisan_name,
        ap.workshop_name,
        ap.slug AS workshop_slug
      FROM products p
      JOIN users u ON p.artisan_id = u.id
      LEFT JOIN artisan_profiles ap ON ap.user_id = u.id
      WHERE p.id = ? AND p.artisan_id = ?
    `, [id, artisanId]);

    return this.attachMediaAndSteps(product);
  }

  /**
   * Tìm tác phẩm theo `slug`, kèm thông tin xưởng, ảnh và công đoạn chế tác.
   * @param {string} slug
   * @returns {Object|null}
   */
  findBySlug(slug) {
    const product = this.db.get(`
      SELECT
        p.*,
        u.full_name AS artisan_name,
        u.status AS artisan_status,
        ap.workshop_name,
        ap.slug AS workshop_slug,
        ap.address AS workshop_address,
        ap.phone AS workshop_phone,
        ap.cover_image AS workshop_cover,
        ap.is_open AS workshop_is_open,
        ap.story AS workshop_story
      FROM products p
      JOIN users u ON p.artisan_id = u.id
      LEFT JOIN artisan_profiles ap ON ap.user_id = u.id
      WHERE p.slug = ?
    `, [slug]);

    return this.attachMediaAndSteps(product);
  }

  /**
   * Danh sách tác phẩm thuộc một nghệ nhân (kèm số lượng ảnh và công đoạn).
   * @param {number|string} artisanId
   * @param {{ limit?: number, offset?: number }} [options]
   * @returns {Object[]}
   */
  findByArtisanId(artisanId, { limit, offset = 0 } = {}) {
    let sql = `
      SELECT
        p.*,
        (SELECT COUNT(*) FROM product_images pi WHERE pi.product_id = p.id) AS image_count,
        (SELECT COUNT(*) FROM production_steps ps WHERE ps.product_id = p.id) AS step_count
      FROM products p
      WHERE p.artisan_id = ?
      ORDER BY p.updated_at DESC, p.id DESC
    `;
    const params = [artisanId];

    if (limit !== undefined) {
      sql += ' LIMIT ? OFFSET ?';
      params.push(limit, offset);
    }

    return this.db.all(sql, params);
  }

  /**
   * Thống kê tổng số tác phẩm, số đã xuất bản và bản nháp của một nghệ nhân.
   * @param {number|string} artisanId
   * @returns {{ totalProducts: number, publishedCount: number, draftCount: number }}
   */
  countArtisanStats(artisanId) {
    const row = this.db.get(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS published,
        SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) AS draft
      FROM products
      WHERE artisan_id = ?
    `, [artisanId]);

    return {
      totalProducts: row?.total || 0,
      publishedCount: row?.published || 0,
      draftCount: row?.draft || 0
    };
  }

  /**
   * Danh sách tác phẩm đã xuất bản của xưởng đã duyệt theo bộ lọc và sắp xếp.
   * @param {{ category?: string, workshopSlug?: string, q?: string, sort?: string, limit?: number, offset?: number }} [options]
   * @returns {Object[]}
   */
  findPublished({ category, workshopSlug, q, sort = 'newest', limit = 24, offset = 0 } = {}) {
    const { whereSql, params } = buildPublishedFilter({ category, workshopSlug, q });

    let orderSql = ' ORDER BY p.created_at DESC, p.id DESC ';
    if (sort === 'price_asc') {
      orderSql = ' ORDER BY p.price ASC, p.id DESC ';
    } else if (sort === 'price_desc') {
      orderSql = ' ORDER BY p.price DESC, p.id DESC ';
    }

    const sql = `
      SELECT
        p.*,
        u.full_name AS artisan_name,
        ap.workshop_name,
        ap.slug AS workshop_slug,
        ap.address AS workshop_address,
        ap.is_open AS workshop_is_open
      FROM products p
      JOIN users u ON p.artisan_id = u.id
      LEFT JOIN artisan_profiles ap ON ap.user_id = u.id
      ${whereSql}
      ${orderSql}
      LIMIT ? OFFSET ?
    `;

    return this.db.all(sql, [...params, limit, offset]);
  }

  /**
   * Đếm số tác phẩm đã xuất bản khớp bộ lọc.
   * @param {{ category?: string, workshopSlug?: string, q?: string }} [options]
   * @returns {number}
   */
  countPublished({ category, workshopSlug, q } = {}) {
    const { whereSql, params } = buildPublishedFilter({ category, workshopSlug, q });
    const row = this.db.get(`
      SELECT COUNT(*) AS total
      FROM products p
      JOIN users u ON p.artisan_id = u.id
      LEFT JOIN artisan_profiles ap ON ap.user_id = u.id
      ${whereSql}
    `, params);

    return row ? row.total : 0;
  }

  /**
   * Danh sách tác phẩm nổi bật cho trang chủ.
   * @param {number} [limit=8]
   * @returns {Object[]}
   */
  findFeatured(limit = 8) {
    return this.db.all(`
      SELECT
        p.*,
        u.full_name AS artisan_name,
        ap.workshop_name,
        ap.slug AS workshop_slug
      FROM products p
      JOIN users u ON p.artisan_id = u.id
      LEFT JOIN artisan_profiles ap ON ap.user_id = u.id
      WHERE p.status = 'published' AND u.status = 'approved'
      ORDER BY (p.model_path IS NOT NULL) DESC, p.id ASC
      LIMIT ?
    `, [limit]);
  }

  /**
   * Danh sách tác phẩm đã xuất bản theo slug của xưởng.
   * @param {string} workshopSlug
   * @param {number} [limit=12]
   * @returns {Object[]}
   */
  findByWorkshopSlug(workshopSlug, limit = 12) {
    return this.db.all(`
      SELECT
        p.*,
        u.full_name AS artisan_name,
        ap.workshop_name,
        ap.slug AS workshop_slug
      FROM products p
      JOIN users u ON p.artisan_id = u.id
      JOIN artisan_profiles ap ON ap.user_id = u.id
      WHERE ap.slug = ? AND p.status = 'published' AND u.status = 'approved'
      ORDER BY p.created_at DESC
      LIMIT ?
    `, [workshopSlug, limit]);
  }

  /**
   * Các tác phẩm cùng danh mục (trừ sản phẩm hiện tại).
   * @param {number|string} productId
   * @param {string} category
   * @param {number} [limit=4]
   * @returns {Object[]}
   */
  getRelatedProducts(productId, category, limit = 4) {
    return this.db.all(`
      SELECT
        p.*,
        u.full_name AS artisan_name,
        ap.workshop_name,
        ap.slug AS workshop_slug
      FROM products p
      JOIN users u ON p.artisan_id = u.id
      LEFT JOIN artisan_profiles ap ON ap.user_id = u.id
      WHERE p.status = 'published'
        AND u.status = 'approved'
        AND p.category = ?
        AND p.id != ?
      ORDER BY p.id DESC
      LIMIT ?
    `, [category, productId, limit]);
  }

  /**
   * Danh sách danh mục hiện có từ các sản phẩm đã xuất bản.
   * @returns {string[]}
   */
  findDistinctCategories() {
    const rows = this.db.all(`
      SELECT DISTINCT p.category
      FROM products p
      JOIN users u ON p.artisan_id = u.id
      WHERE p.status = 'published' AND u.status = 'approved' AND p.category IS NOT NULL AND p.category != ''
      ORDER BY p.category ASC
    `);

    return rows.map((r) => r.category);
  }

  /**
   * Tạo tác phẩm mới và ảnh gallery đi kèm trong một transaction.
   * @param {number} artisanId
   * @param {Object} data
   * @param {string[]} [galleryImagePaths]
   * @returns {Object|null}
   */
  create(artisanId, data, galleryImagePaths = []) {
    const slug = this.generateUniqueSlug(data.name);
    const now = this.db.now();
    const status = data.status === 'published' ? 'published' : 'draft';
    const price = Math.max(0, Number(data.price) || 0);
    const inventory = Math.max(0, Number(data.inventory) || 0);

    const newId = this.transaction(() => {
      const productId = super.create({
        artisan_id: artisanId,
        slug,
        name: data.name.trim(),
        category: data.category.trim(),
        description: data.description ? data.description.trim() : '',
        price,
        inventory,
        hero_image: data.hero_image || null,
        status,
        created_at: now,
        updated_at: now
      });

      if (Array.isArray(galleryImagePaths) && galleryImagePaths.length > 0) {
        galleryImagePaths.forEach((imgPath, idx) => {
          this.db.insert('product_images', {
            product_id: productId,
            image_path: imgPath,
            alt_text: data.name.trim(),
            sort_order: idx + 1
          });
        });
      }

      return productId;
    });

    return this.findById(newId);
  }

  /**
   * Cập nhật tác phẩm và nối thêm ảnh gallery mới (nếu có) trong một transaction.
   * @param {number|string} id
   * @param {number|string} artisanId
   * @param {Object} data
   * @param {string[]} [newGalleryImagePaths]
   * @returns {Object|null}
   */
  update(id, artisanId, data, newGalleryImagePaths = []) {
    const existing = this.findByIdAndArtisanId(id, artisanId);
    if (!existing) {
      throw new NotFoundError('Không tìm thấy tác phẩm hoặc bạn không có quyền chỉnh sửa.');
    }

    const price = data.price !== undefined ? Math.max(0, Number(data.price) || 0) : existing.price;
    const inventory = data.inventory !== undefined ? Math.max(0, Number(data.inventory) || 0) : existing.inventory;
    const status = data.status !== undefined ? (data.status === 'published' ? 'published' : 'draft') : existing.status;
    const heroImage = data.hero_image !== undefined ? data.hero_image : existing.hero_image;

    this.transaction(() => {
      this.db.update(
        this.table,
        {
          name: data.name !== undefined ? data.name.trim() : existing.name,
          category: data.category !== undefined ? data.category.trim() : existing.category,
          description: data.description !== undefined ? data.description.trim() : existing.description,
          price,
          inventory,
          hero_image: heroImage,
          status,
          updated_at: this.db.now()
        },
        { id, artisan_id: artisanId }
      );

      if (Array.isArray(newGalleryImagePaths) && newGalleryImagePaths.length > 0) {
        const maxOrderRow = this.db.get(`
          SELECT COALESCE(MAX(sort_order), 0) AS max_order
          FROM product_images
          WHERE product_id = ?
        `, [id]);
        let startOrder = (maxOrderRow ? maxOrderRow.max_order : 0) + 1;

        newGalleryImagePaths.forEach((imgPath) => {
          this.db.insert('product_images', {
            product_id: id,
            image_path: imgPath,
            alt_text: data.name || existing.name,
            sort_order: startOrder++
          });
        });
      }
    });

    return this.findById(id);
  }

  /**
   * Xóa tác phẩm cùng các ảnh và công đoạn chế tác liên quan trong transaction.
   * @param {number|string} id
   * @param {number|string} artisanId
   * @returns {Object} Bản ghi đã bị xóa.
   */
  delete(id, artisanId) {
    const existing = this.findByIdAndArtisanId(id, artisanId);
    if (!existing) {
      throw new NotFoundError('Không tìm thấy tác phẩm hoặc bạn không có quyền xóa.');
    }

    this.transaction(() => {
      this.db.delete('production_steps', { product_id: id });
      this.db.delete('product_images', { product_id: id });
      this.db.delete(this.table, { id, artisan_id: artisanId });
    });

    return existing;
  }

  /**
   * Thêm một công đoạn vào nhật ký chế tác của tác phẩm.
   * @param {number|string} productId
   * @param {number|string} artisanId
   * @param {{ title: string, description?: string, occurred_at?: string, image_path?: string|null }} stepData
   * @returns {Object}
   */
  addStep(productId, artisanId, stepData) {
    const existing = this.findByIdAndArtisanId(productId, artisanId);
    if (!existing) {
      throw new NotFoundError('Không tìm thấy tác phẩm hoặc bạn không có quyền thêm nhật ký chế tác.');
    }

    const maxOrderRow = this.db.get(`
      SELECT COALESCE(MAX(sort_order), 0) AS max_order
      FROM production_steps
      WHERE product_id = ?
    `, [productId]);
    const nextOrder = (maxOrderRow ? maxOrderRow.max_order : 0) + 1;

    const occurredAt = stepData.occurred_at || new Date().toISOString();

    const stepId = this.db.insert('production_steps', {
      product_id: productId,
      title: stepData.title.trim(),
      description: stepData.description ? stepData.description.trim() : '',
      occurred_at: occurredAt,
      image_path: stepData.image_path || null,
      sort_order: nextOrder
    });

    return this.db.get('SELECT * FROM production_steps WHERE id = ?', [stepId]);
  }

  /**
   * Cập nhật một công đoạn chế tác của tác phẩm thuộc quyền sở hữu nghệ nhân.
   * @param {number|string} stepId
   * @param {number|string} productId
   * @param {number|string} artisanId
   * @param {{ title?: string, description?: string, occurred_at?: string, image_path?: string|null }} stepData
   * @returns {Object} Công đoạn sau khi cập nhật.
   */
  updateStep(stepId, productId, artisanId, stepData) {
    const existing = this.findByIdAndArtisanId(productId, artisanId);
    if (!existing) {
      throw new NotFoundError('Không tìm thấy tác phẩm hoặc bạn không có quyền chỉnh sửa công đoạn này.');
    }

    const step = this.db.get(
      'SELECT * FROM production_steps WHERE id = ? AND product_id = ?',
      [stepId, productId]
    );
    if (!step) {
      throw new NotFoundError('Không tìm thấy giai đoạn chế tác.');
    }

    const title = stepData.title !== undefined ? stepData.title.trim() : step.title;
    const description = stepData.description !== undefined ? stepData.description.trim() : step.description;
    const occurredAt = stepData.occurred_at !== undefined && stepData.occurred_at !== ''
      ? stepData.occurred_at
      : step.occurred_at;
    const imagePath = stepData.image_path !== undefined ? stepData.image_path : step.image_path;

    this.db.update(
      'production_steps',
      {
        title,
        description,
        occurred_at: occurredAt,
        image_path: imagePath
      },
      { id: stepId, product_id: productId }
    );

    return this.db.get('SELECT * FROM production_steps WHERE id = ?', [stepId]);
  }

  /**
   * Xóa một công đoạn chế tác khỏi tác phẩm.
   * @param {number|string} stepId
   * @param {number|string} productId
   * @param {number|string} artisanId
   * @returns {Object}
   */
  deleteStep(stepId, productId, artisanId) {
    const existing = this.findByIdAndArtisanId(productId, artisanId);
    if (!existing) {
      throw new NotFoundError('Không tìm thấy tác phẩm hoặc bạn không có quyền xóa công đoạn này.');
    }

    const step = this.db.get('SELECT * FROM production_steps WHERE id = ? AND product_id = ?', [stepId, productId]);
    if (!step) {
      throw new NotFoundError('Không tìm thấy giai đoạn chế tác.');
    }

    this.db.delete('production_steps', { id: stepId, product_id: productId });
    return step;
  }

  /**
   * Xóa một ảnh chi tiết khỏi bộ sưu tập của tác phẩm.
   * @param {number|string} imageId
   * @param {number|string} productId
   * @param {number|string} artisanId
   * @returns {Object}
   */
  deleteImage(imageId, productId, artisanId) {
    const existing = this.findByIdAndArtisanId(productId, artisanId);
    if (!existing) {
      throw new NotFoundError('Không tìm thấy tác phẩm hoặc bạn không có quyền xóa ảnh.');
    }

    const image = this.db.get('SELECT * FROM product_images WHERE id = ? AND product_id = ?', [imageId, productId]);
    if (!image) {
      throw new NotFoundError('Không tìm thấy hình ảnh.');
    }

    this.db.delete('product_images', { id: imageId, product_id: productId });
    return image;
  }

  /**
   * Gắn (hoặc thay) mô hình 3D của tác phẩm; chỉ khi tác phẩm thuộc nghệ nhân.
   * @param {number} productId
   * @param {number} artisanId
   * @param {{ modelPath: string, sizeBytes: number }} model
   * @returns {{ previousPath: string|null }|null} Đường dẫn mô hình cũ (để xóa tệp), hoặc null nếu không tìm thấy tác phẩm của nghệ nhân.
   */
  setModel(productId, artisanId, { modelPath, sizeBytes }) {
    return this.replaceModel(productId, artisanId, modelPath, sizeBytes);
  }

  /**
   * Gỡ mô hình 3D khỏi tác phẩm; chỉ khi tác phẩm thuộc nghệ nhân.
   * @param {number} productId
   * @param {number} artisanId
   * @returns {{ previousPath: string|null }|null} Đường dẫn mô hình cũ, hoặc null nếu không tìm thấy tác phẩm của nghệ nhân.
   */
  clearModel(productId, artisanId) {
    return this.replaceModel(productId, artisanId, null, null);
  }

  /**
   * Ghi cột mô hình 3D trong một transaction và trả về đường dẫn cũ.
   * @param {number} productId
   * @param {number} artisanId
   * @param {string|null} modelPath
   * @param {number|null} sizeBytes
   * @returns {{ previousPath: string|null }|null}
   */
  replaceModel(productId, artisanId, modelPath, sizeBytes) {
    return this.transaction(() => {
      const existing = this.db.get('SELECT model_path FROM products WHERE id = ? AND artisan_id = ?', [productId, artisanId]);
      if (!existing) return null;
      this.db.update(
        this.table,
        { model_path: modelPath, model_size_bytes: sizeBytes, updated_at: this.db.now() },
        { id: productId, artisan_id: artisanId }
      );
      return { previousPath: existing.model_path || null };
    });
  }
}

module.exports = new ProductModel();
module.exports.ProductModel = ProductModel;
