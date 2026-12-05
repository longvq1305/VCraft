/**
 * Các hàm kiểm tra hợp thức dữ liệu đầu vào dùng chung trên server.
 */

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const VN_PHONE_REGEX = /^(?:0|\+84)[1-9]\d{8,9}$/;

/**
 * Kiểm tra địa chỉ email đúng định dạng chuẩn.
 * @param {*} email
 * @returns {boolean}
 */
function isValidEmail(email) {
  if (typeof email !== 'string') return false;
  return EMAIL_REGEX.test(email.trim());
}

/**
 * Kiểm tra số điện thoại Việt Nam hợp lệ (đầu `0` hoặc `+84`, 10-11 chữ số).
 * @param {*} phone
 * @returns {boolean}
 */
function isValidVietnamesePhone(phone) {
  if (typeof phone !== 'string') return false;
  const normalized = phone.trim().replace(/[\s.-]/g, '');
  return VN_PHONE_REGEX.test(normalized);
}

/**
 * Kiểm tra tọa độ địa lý trong miền hợp lệ [min, max].
 * Giá trị rỗng được xem là không nhập (`empty: true, valid: true`).
 * @param {*} rawValue
 * @param {number} min
 * @param {number} max
 * @returns {{ empty: boolean, valid: boolean, value: number|null }}
 */
function parseCoordinateInRange(rawValue, min, max) {
  if (rawValue === undefined || rawValue === null || String(rawValue).trim() === '') {
    return { empty: true, valid: true, value: null };
  }
  const num = Number(rawValue);
  if (!Number.isFinite(num) || num < min || num > max) {
    return { empty: false, valid: false, value: null };
  }
  return { empty: false, valid: true, value: num };
}

module.exports = {
  EMAIL_REGEX,
  VN_PHONE_REGEX,
  isValidEmail,
  isValidVietnamesePhone,
  parseCoordinateInRange
};
