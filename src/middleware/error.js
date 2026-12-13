const { formatCurrency, formatDate, getStatusBadge } = require('../utils/formatters');

/**
 * Bổ sung biến mà layout (header/footer) cần khi lỗi xảy ra trước localsMiddleware
 * (body JSON hỏng, body quá lớn, lỗi session store).
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
function ensureViewLocals(req, res) {
  const defaults = {
    currentPath: req.path || '/',
    currentUrl: req.originalUrl || '/',
    currentUser: null,
    csrfToken: '',
    flash: [],
    showDemoAccounts: false,
    formatCurrency,
    formatDate,
    getStatusBadge
  };
  for (const [key, value] of Object.entries(defaults)) {
    if (res.locals[key] === undefined) {
      res.locals[key] = value;
    }
  }
}

/**
 * Kiểm tra yêu cầu thuộc `/api/*` hoặc mong muốn phản hồi JSON.
 * @param {import('express').Request} req
 * @returns {boolean}
 */
function wantsJsonResponse(req) {
  return Boolean(
    (req.originalUrl && req.originalUrl.startsWith('/api'))
    || req.xhr
    || (req.headers.accept && req.headers.accept.includes('application/json'))
  );
}

/**
 * Trả lỗi 404 bằng HTML hoặc JSON khi không có route khớp.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @returns {import('express').Response|void}
 */
function notFoundHandler(req, res) {
  res.status(404);
  if (wantsJsonResponse(req)) {
    return res.json({
      ok: false,
      error: 'Không tìm thấy trang hoặc tài nguyên yêu cầu.',
      status: 404
    });
  }
  return res.render('errors/404', {
    title: 'Không tìm thấy trang - 404',
    message: 'Trang bạn đang tìm kiếm không tồn tại hoặc đã được di chuyển.'
  });
}

/**
 * Ghi log và trả lỗi tập trung cho yêu cầu.
 * @param {Error & {status?: number, statusCode?: number}} err
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next Tham số bắt buộc của middleware lỗi Express.
 * @returns {import('express').Response|void}
 */
function errorHandler(err, req, res, next) {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) {
    console.error('[App Error]', err);
  }
  ensureViewLocals(req, res);
  res.status(status);

  const isProdServerErr = status >= 500 && process.env.NODE_ENV === 'production';
  const message = isProdServerErr
    ? 'Đã có lỗi hệ thống xảy ra. Vui lòng thử lại sau.'
    : (err.message || 'Đã có lỗi hệ thống xảy ra. Vui lòng thử lại sau.');

  if (wantsJsonResponse(req)) {
    return res.json({ ok: false, error: message, status });
  }

  if (status === 400) {
    return res.render('errors/400', {
      title: 'Yêu cầu không hợp lệ - 400',
      message
    });
  }

  if (status === 403) {
    return res.render('errors/403', {
      title: 'Không có quyền truy cập - 403',
      message
    });
  }

  if (status === 404) {
    return res.render('errors/404', {
      title: 'Không tìm thấy - 404',
      message
    });
  }

  if (status === 409) {
    return res.render('errors/409', {
      title: 'Xung đột dữ liệu - 409',
      message
    });
  }

  if (status === 429) {
    return res.render('errors/429', {
      title: 'Quá nhiều yêu cầu - 429',
      message
    });
  }

  return res.render('errors/500', {
    title: 'Lỗi máy chủ - 500',
    message: process.env.NODE_ENV === 'development' ? err.stack : 'Đã có lỗi xảy ra trong quá trình xử lý yêu cầu.'
  });
}

module.exports = {
  notFoundHandler,
  errorHandler
};
