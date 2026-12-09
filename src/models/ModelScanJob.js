const BaseModel = require('./BaseModel');

/** Các trạng thái chưa kết thúc: job còn chiếm chỗ của tác phẩm. */
const ACTIVE_STATUSES = ['queued', 'processing'];

/**
 * Truy vấn công việc dựng 3D (model_scan_jobs). Lượt dựng mới dùng ảnh; schema vẫn đọc được lịch sử cũ.
 * Hàng đợi, hủy và chạy pipeline nằm ở scanService.
 */
class ModelScanJobModel extends BaseModel {
  static tableName = 'model_scan_jobs';

  /**
   * Tạo job dựng từ ảnh chụp ở trạng thái chờ (cột video_name chỉ còn cho dữ liệu cũ).
   * @param {{ productId: number, artisanId: number, heightCm?: number|null, frameCount?: number|null }} data
   * @returns {number} id job.
   */
  createJob({ productId, artisanId, heightCm = null, frameCount = null }) {
    return this.create({
      product_id: productId,
      artisan_id: artisanId,
      source_kind: 'photos',
      status: 'queued',
      progress: 0,
      height_cm: heightCm,
      frame_count: frameCount,
      created_at: this.db.now(),
      updated_at: this.db.now()
    });
  }

  /**
   * Job mới nhất của tác phẩm (mọi trạng thái).
   * @param {number|string} productId
   * @returns {Object|undefined}
   */
  findLatestByProduct(productId) {
    return this.db.get(
      'SELECT * FROM model_scan_jobs WHERE product_id = ? ORDER BY id DESC LIMIT 1',
      [productId]
    );
  }

  /**
   * Job đang chờ hoặc đang xử lý của tác phẩm.
   * @param {number|string} productId
   * @returns {Object|undefined}
   */
  findActiveByProduct(productId) {
    return this.db.get(
      `SELECT * FROM model_scan_jobs WHERE product_id = ? AND status IN ('queued', 'processing') ORDER BY id DESC LIMIT 1`,
      [productId]
    );
  }

  /** @returns {Array<{id: number, status: string}>} Các lượt dựng cần dọn khi xóa tác phẩm của nghệ nhân. */
  findStatusesByProduct(productId, artisanId) {
    return this.db.all(
      'SELECT id, status FROM model_scan_jobs WHERE product_id = (SELECT id FROM products WHERE id = ? AND artisan_id = ?)',
      [productId, artisanId]
    );
  }

  /**
   * Job chờ cũ nhất (hàng đợi FIFO theo id).
   * @returns {Object|undefined}
   */
  findNextQueued() {
    return this.db.get(`SELECT * FROM model_scan_jobs WHERE status = 'queued' ORDER BY id ASC LIMIT 1`);
  }

  /** @returns {Object[]} Mọi job đang xử lý (chỉ khác rỗng sau khi máy chủ tắt giữa chừng). */
  findProcessing() {
    return this.db.all(`SELECT * FROM model_scan_jobs WHERE status = 'processing' ORDER BY id ASC`);
  }

  /** @returns {number} Tổng số job đang chờ trong hệ thống. */
  countQueued() {
    return this.countBy({ status: 'queued' });
  }

  /**
   * Số job chờ được tạo trước job này (vị trí 0 = đầu hàng đợi).
   * @param {number|string} jobId
   * @returns {number}
   */
  countQueuedBefore(jobId) {
    return this.db.get(
      `SELECT COUNT(*) AS count FROM model_scan_jobs WHERE status = 'queued' AND id < ?`,
      [jobId]
    ).count;
  }

  /**
   * Cập nhật trường tùy ý và dấu thời gian.
   * @param {number|string} id
   * @param {Object<string, *>} fields Tên cột snake_case.
   * @returns {number} Số dòng thay đổi.
   */
  touch(id, fields) {
    return this.updateById(id, { ...fields, updated_at: this.db.now() });
  }

  /**
   * Cập nhật chỉ khi job còn ở một trong các trạng thái cho phép (tránh ghi đè job đã bị hủy).
   * @param {number|string} id
   * @param {string[]} fromStatuses
   * @param {Object<string, *>} fields
   * @returns {number} Số dòng thay đổi.
   */
  transition(id, fromStatuses, fields) {
    const columns = Object.keys(fields);
    const params = columns.map((column) => fields[column]);
    const sets = columns.map((column) => `${this.db.quoteIdentifier(column)} = ?`);
    sets.push('updated_at = CURRENT_TIMESTAMP');
    const sql = `UPDATE model_scan_jobs SET ${sets.join(', ')} WHERE id = ? AND status IN (${fromStatuses.map(() => '?').join(', ')})`;
    return this.db.run(sql, [...params, id, ...fromStatuses]).changes;
  }
}

module.exports = new ModelScanJobModel();
module.exports.ModelScanJobModel = ModelScanJobModel;
module.exports.ACTIVE_STATUSES = ACTIVE_STATUSES;
