const BaseModel = require('./BaseModel');
const SlugRedirect = require('./SlugRedirect');

/**
 * Model bản tin làng nghề (`news`).
 */
class NewsModel extends BaseModel {
  static tableName = 'news';

  static slugColumn = 'slug';

  static slugFallback = 'tin-tuc';

  /**
   * Danh sách bản tin đã xuất bản, sắp xếp mới nhất trước.
   * @param {{ limit?: number, offset?: number }} [options]
   * @returns {Object[]}
   */
  findPublished({ limit = 20, offset = 0 } = {}) {
    return this.db.all(`
      SELECT id, title, slug, excerpt, body, cover_image, is_published, published_at, created_at
      FROM news
      WHERE is_published = 1
      ORDER BY published_at DESC, created_at DESC
      LIMIT ? OFFSET ?
    `, [limit, offset]);
  }

  /**
   * Tìm bản tin theo `slug`.
   * @param {string} slug
   * @returns {Object|null|undefined}
   */
  findBySlug(slug) {
    if (!slug) return null;
    return this.db.get(`
      SELECT id, title, slug, excerpt, body, cover_image, is_published, published_at, created_at, updated_at
      FROM news
      WHERE slug = ?
    `, [slug]);
  }

  /**
   * Tìm bản tin theo `id`.
   * @param {number|string} id
   * @returns {Object|null|undefined}
   */
  findById(id) {
    if (!id) return null;
    return this.db.get(`
      SELECT id, title, slug, excerpt, body, cover_image, is_published, published_at, created_at, updated_at
      FROM news
      WHERE id = ?
    `, [id]);
  }

  /**
   * Danh sách toàn bộ bản tin cho trang quản trị.
   * @param {{ limit?: number, offset?: number }} [options]
   * @returns {Object[]}
   */
  findAllAdmin({ limit = 50, offset = 0 } = {}) {
    return this.db.all(`
      SELECT id, title, slug, excerpt, cover_image, is_published, published_at, created_at, updated_at
      FROM news
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `, [limit, offset]);
  }

  /**
   * Tạo bản tin mới với slug duy nhất.
   * @param {{ title: string, excerpt?: string, body?: string, coverImage?: string|null, isPublished?: boolean }} data
   * @returns {{ id: number|null, slug: string }}
   */
  create({ title, excerpt, body, coverImage, isPublished }) {
    const slug = this.generateUniqueSlug(title);
    const now = this.db.now();
    const publishedAt = isPublished ? now : null;

    const id = super.create({
      title: title.trim(),
      slug,
      excerpt: excerpt ? excerpt.trim() : '',
      body: body ? body.trim() : '',
      cover_image: coverImage ? coverImage.trim() : null,
      is_published: isPublished ? 1 : 0,
      published_at: publishedAt,
      created_at: now,
      updated_at: now
    });

    return { id, slug };
  }

  /**
   * Cập nhật bản tin và lưu lịch sử đổi slug trong cùng giao dịch.
   * @param {number|string} id
   * @param {{ title: string, excerpt?: string, body?: string, coverImage?: string|null, isPublished?: boolean }} data
   * @returns {boolean}
   */
  update(id, { title, excerpt, body, coverImage, isPublished }) {
    return this.transaction(() => {
      const current = this.findById(id);
      if (!current) return false;

      let slug = current.slug;
      if (title && title.trim() !== current.title) {
        slug = this.generateUniqueSlug(title, { excludeId: current.id });
      }

      const now = this.db.now();
      const publishedAt = isPublished ? (current.published_at || now) : null;
      const cover = coverImage !== undefined ? (coverImage ? coverImage.trim() : null) : current.cover_image;

      const changes = this.db.update(
        this.table,
        {
          title: title.trim(),
          slug,
          excerpt: excerpt ? excerpt.trim() : '',
          body: body ? body.trim() : '',
          cover_image: cover,
          is_published: isPublished ? 1 : 0,
          published_at: publishedAt,
          updated_at: now
        },
        { id }
      );

      if (changes && slug !== current.slug) {
        SlugRedirect.withAdapter(this.db).record('news', current.slug, slug);
      }
      return changes > 0;
    }, { immediate: true });
  }

  /**
   * Xóa bản tin theo `id`.
   * @param {number|string} id
   * @returns {boolean}
   */
  delete(id) {
    return this.deleteById(id) > 0;
  }

  /**
   * Đếm số bản tin đã xuất bản.
   * @returns {number}
   */
  countPublished() {
    return this.countBy({ is_published: 1 });
  }

  /**
   * Đếm tổng số bản tin (bao gồm bản nháp).
   * @returns {number}
   */
  countAll() {
    return this.countBy();
  }
}

module.exports = new NewsModel();
module.exports.NewsModel = NewsModel;
