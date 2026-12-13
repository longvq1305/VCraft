const BaseModel = require('./BaseModel');

const DEFAULT_LATITUDE = 21.0285;
const DEFAULT_LONGITUDE = 105.8542;

/**
 * Chuẩn hóa cột gallery_images từ chuỗi JSON hoặc mảng thành mảng đường dẫn ảnh.
 * @param {string|string[]|null|undefined} galleryImages
 * @returns {string[]}
 */
function parseGallery(galleryImages) {
  if (!galleryImages) return [];
  if (Array.isArray(galleryImages)) return galleryImages;
  try {
    const parsed = JSON.parse(galleryImages);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

/**
 * Chuẩn hóa tọa độ địa lý về số thực hoặc giá trị dự phòng khi bỏ trống.
 * @param {*} value
 * @param {number} fallback
 * @returns {number}
 */
function parseCoordinate(value, fallback) {
  if (value !== undefined && value !== null && value !== '') {
    const num = Number(value);
    if (!Number.isNaN(num)) return num;
  }
  return fallback;
}

/**
 * Dựng mệnh đề lọc dùng chung cho truy vấn danh sách và đếm xưởng đã duyệt.
 * @param {{ category?: string, q?: string }} [filters]
 * @returns {{ whereSql: string, params: Array<*> }}
 */
function buildApprovedFilter({ category, q } = {}) {
  let whereSql = " WHERE u.status = 'approved' AND u.role = 'artisan' ";
  const params = [];

  if (category && category.trim()) {
    whereSql += ' AND (ap.categories LIKE ? OR ap.categories LIKE ? OR ap.categories LIKE ?) ';
    const cat = category.trim();
    params.push(`%${cat}%`, `%, ${cat}%`, `${cat},%`);
  }

  if (q && q.trim()) {
    whereSql += ' AND (ap.workshop_name LIKE ? OR ap.story LIKE ? OR ap.address LIKE ? OR u.full_name LIKE ?) ';
    const queryParam = `%${q.trim()}%`;
    params.push(queryParam, queryParam, queryParam, queryParam);
  }

  return { whereSql, params };
}

/**
 * Model hồ sơ xưởng thủ công của nghệ nhân (bảng `artisan_profiles`).
 */
class ArtisanModel extends BaseModel {
  static tableName = 'artisan_profiles';

  static slugColumn = 'slug';

  static slugFallback = 'xuong-thu-cong';

  /**
   * Tìm hồ sơ xưởng theo `user_id` của nghệ nhân.
   * @param {number|string} userId
   * @returns {Object|null}
   */
  findByUserId(userId) {
    const row = this.db.get(`
      SELECT
        ap.*,
        u.full_name AS artisan_name,
        u.email,
        u.status AS user_status,
        u.role
      FROM artisan_profiles ap
      JOIN users u ON ap.user_id = u.id
      WHERE ap.user_id = ?
    `, [userId]);

    if (row) {
      row.gallery_images = parseGallery(row.gallery_images);
    }
    return row || null;
  }

  /**
   * Tìm hồ sơ xưởng theo `slug` (không lọc trạng thái duyệt).
   * @param {string} slug
   * @returns {Object|null}
   */
  findBySlug(slug) {
    const row = this.db.get(`
      SELECT
        ap.*,
        u.full_name AS artisan_name,
        u.email,
        u.status AS user_status,
        u.role
      FROM artisan_profiles ap
      JOIN users u ON ap.user_id = u.id
      WHERE ap.slug = ?
    `, [slug]);

    if (row) {
      row.gallery_images = parseGallery(row.gallery_images);
    }
    return row || null;
  }

  /**
   * Tìm hồ sơ xưởng đã được phê duyệt theo `slug`.
   * @param {string} slug
   * @returns {Object|null}
   */
  findApprovedBySlug(slug) {
    const row = this.findBySlug(slug);
    if (!row || row.user_status !== 'approved') {
      return null;
    }
    return row;
  }

  /**
   * Danh sách xưởng nghệ nhân đã được duyệt theo bộ lọc ngành nghề và từ khóa.
   * @param {{ category?: string, q?: string, limit?: number, offset?: number }} [options]
   * @returns {Object[]}
   */
  findAllApproved({ category, q, limit = 50, offset = 0 } = {}) {
    const { whereSql, params } = buildApprovedFilter({ category, q });
    const sql = `
      SELECT
        ap.*,
        u.full_name AS artisan_name,
        (
          SELECT COUNT(*)
          FROM products p
          WHERE p.artisan_id = ap.user_id AND p.status = 'published'
        ) AS product_count
      FROM artisan_profiles ap
      JOIN users u ON ap.user_id = u.id
      ${whereSql}
      ORDER BY ap.is_open DESC, ap.id ASC
      LIMIT ? OFFSET ?
    `;

    return this.db.all(sql, [...params, limit, offset]).map((row) => {
      row.gallery_images = parseGallery(row.gallery_images);
      return row;
    });
  }

  /**
   * Đếm số xưởng nghệ nhân đã duyệt khớp bộ lọc.
   * @param {{ category?: string, q?: string }} [options]
   * @returns {number}
   */
  countApproved({ category, q } = {}) {
    const { whereSql, params } = buildApprovedFilter({ category, q });
    const row = this.db.get(`
      SELECT COUNT(*) AS total
      FROM artisan_profiles ap
      JOIN users u ON ap.user_id = u.id
      ${whereSql}
    `, params);
    return row ? row.total : 0;
  }

  /**
   * Danh sách xưởng đã duyệt có tọa độ để hiển thị trên bản đồ làng nghề.
   * @returns {Object[]}
   */
  findForMap() {
    return this.db.all(`
      SELECT
        ap.id,
        ap.user_id,
        ap.slug,
        ap.workshop_name,
        ap.story,
        ap.address,
        ap.latitude,
        ap.longitude,
        ap.is_open,
        ap.visiting_hours,
        ap.categories,
        ap.cover_image,
        ap.phone,
        u.full_name AS artisan_name
      FROM artisan_profiles ap
      JOIN users u ON ap.user_id = u.id
      WHERE u.status = 'approved'
        AND ap.latitude IS NOT NULL
        AND ap.longitude IS NOT NULL
      ORDER BY ap.workshop_name ASC
    `);
  }

  /**
   * Danh sách xưởng nổi bật cho trang chủ.
   * @param {number} [limit=6]
   * @returns {Object[]}
   */
  findFeatured(limit = 6) {
    return this.db.all(`
      SELECT
        ap.*,
        u.full_name AS artisan_name,
        (
          SELECT COUNT(*)
          FROM products p
          WHERE p.artisan_id = ap.user_id AND p.status = 'published'
        ) AS product_count
      FROM artisan_profiles ap
      JOIN users u ON ap.user_id = u.id
      WHERE u.status = 'approved' AND u.role = 'artisan'
      ORDER BY ap.is_open DESC, ap.id ASC
      LIMIT ?
    `, [limit]).map((row) => {
      row.gallery_images = parseGallery(row.gallery_images);
      return row;
    });
  }

  /**
   * Tập các ngành nghề thủ công từ những xưởng đã được phê duyệt.
   * @returns {string[]}
   */
  getAllCategories() {
    const rows = this.db.all(`
      SELECT ap.categories
      FROM artisan_profiles ap
      JOIN users u ON ap.user_id = u.id
      WHERE u.status = 'approved' AND ap.categories IS NOT NULL AND ap.categories != ''
    `);

    const categorySet = new Set();
    for (const row of rows) {
      const parts = row.categories.split(',').map((c) => c.trim()).filter(Boolean);
      for (const part of parts) {
        categorySet.add(part);
      }
    }
    return Array.from(categorySet).sort();
  }

  /**
   * Tạo hồ sơ xưởng mới cho nghệ nhân.
   * @param {number} userId
   * @param {Object} profileData
   * @returns {Object|null}
   */
  createProfile(userId, profileData = {}) {
    const slug = this.generateUniqueSlug(profileData.workshop_name || 'xuong-thu-cong');
    const now = this.db.now();
    const galleryJson = JSON.stringify(profileData.gallery_images || []);
    const phone = profileData.phone && String(profileData.phone).trim()
      ? String(profileData.phone).trim()
      : null;

    this.create({
      user_id: userId,
      slug,
      workshop_name: profileData.workshop_name || '',
      story: profileData.story || 'Gìn giữ và phát huy tinh hoa làng nghề truyền thống.',
      address: profileData.address || 'Việt Nam',
      latitude: parseCoordinate(profileData.latitude, DEFAULT_LATITUDE),
      longitude: parseCoordinate(profileData.longitude, DEFAULT_LONGITUDE),
      is_open: profileData.is_open ? 1 : 0,
      visiting_hours: profileData.visiting_hours || '',
      categories: profileData.categories || 'Thủ công mỹ nghệ',
      phone,
      cover_image: profileData.cover_image || null,
      gallery_images: galleryJson,
      certificate_image: profileData.certificate_image || null,
      created_at: now,
      updated_at: now
    });

    return this.findByUserId(userId);
  }

  /**
   * Cập nhật hồ sơ xưởng của nghệ nhân (tự tạo mới nếu chưa có hồ sơ).
   * @param {number} userId
   * @param {Object} profileData
   * @returns {Object|null}
   */
  updateProfile(userId, profileData = {}) {
    const existing = this.findByUserId(userId);
    if (!existing) {
      return this.createProfile(userId, profileData);
    }

    let slug = existing.slug;
    if (!slug && profileData.workshop_name) {
      slug = this.generateUniqueSlug(profileData.workshop_name, { excludeId: existing.id });
    }

    const coverImage = profileData.cover_image !== undefined ? profileData.cover_image : existing.cover_image;
    const certificateImage = profileData.certificate_image !== undefined ? profileData.certificate_image : existing.certificate_image;

    let galleryJson = existing.gallery_images ? JSON.stringify(existing.gallery_images) : '[]';
    if (profileData.gallery_images !== undefined) {
      galleryJson = JSON.stringify(profileData.gallery_images);
    }

    const fallbackLat = existing.latitude != null ? existing.latitude : DEFAULT_LATITUDE;
    const fallbackLng = existing.longitude != null ? existing.longitude : DEFAULT_LONGITUDE;

    this.db.update(
      this.table,
      {
        slug,
        workshop_name: profileData.workshop_name !== undefined ? profileData.workshop_name : existing.workshop_name,
        story: profileData.story !== undefined ? (profileData.story || 'Gìn giữ và phát huy tinh hoa làng nghề truyền thống.') : existing.story,
        address: profileData.address !== undefined ? (profileData.address || 'Việt Nam') : existing.address,
        latitude: parseCoordinate(profileData.latitude, fallbackLat),
        longitude: parseCoordinate(profileData.longitude, fallbackLng),
        is_open: profileData.is_open !== undefined ? (profileData.is_open ? 1 : 0) : existing.is_open,
        visiting_hours: profileData.visiting_hours !== undefined ? profileData.visiting_hours : existing.visiting_hours,
        categories: profileData.categories !== undefined ? (profileData.categories || 'Thủ công mỹ nghệ') : existing.categories,
        phone: profileData.phone !== undefined ? profileData.phone : existing.phone,
        cover_image: coverImage,
        gallery_images: galleryJson,
        certificate_image: certificateImage,
        updated_at: this.db.now()
      },
      { user_id: userId }
    );

    return this.findByUserId(userId);
  }
}

module.exports = new ArtisanModel();
module.exports.ArtisanModel = ArtisanModel;
