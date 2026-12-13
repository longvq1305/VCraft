const User = require('../models/User');
const News = require('../models/News');
const BaseModel = require('../models/BaseModel');
const dashboardService = require('../services/dashboardService');
const imageService = require('../services/imageService');
const { ValidationError } = require('../errors/AppError');
const { isValidEmail, isValidVietnamesePhone, parseCoordinateInRange } = require('../utils/validators');

function asText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function isSafeCoverImageUrl(rawUrl) {
  if (rawUrl === undefined || rawUrl === null) return true;
  const trimmed = String(rawUrl).trim();
  if (!trimmed) return true;
  if (/^\/(?!\/|\\)\S*$/.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch (_) {
    return false;
  }
}

const adminController = {
  /**
   * GET /admin — thống kê, danh sách nghệ nhân theo trạng thái và hoạt động gần đây có phân trang.
   */
  getDashboard(req, res) {
    try {
      const stats = dashboardService.getStats();

      const pendingPageInfo = BaseModel.resolvePagination(
        req.query.pendingPage, 10, User.countArtisans({ status: 'pending' })
      );
      const approvedPageInfo = BaseModel.resolvePagination(
        req.query.approvedPage, 10, User.countArtisans({ status: 'approved' })
      );
      const suspendedPageInfo = BaseModel.resolvePagination(
        req.query.suspendedPage, 10, User.countArtisans({ status: 'suspended' })
      );
      const quotesPageInfo = BaseModel.resolvePagination(
        req.query.quotesPage, 10, dashboardService.countQuotes()
      );
      const productsPageInfo = BaseModel.resolvePagination(
        req.query.productsPage, 10, dashboardService.countProducts()
      );

      const pendingArtisans = User.listArtisans({
        status: 'pending',
        limit: pendingPageInfo.perPage,
        offset: pendingPageInfo.offset
      });
      const approvedArtisans = User.listArtisans({
        status: 'approved',
        limit: approvedPageInfo.perPage,
        offset: approvedPageInfo.offset
      });
      const suspendedArtisans = User.listArtisans({
        status: 'suspended',
        limit: suspendedPageInfo.perPage,
        offset: suspendedPageInfo.offset
      });
      const recentProducts = dashboardService.getRecentProducts(productsPageInfo.perPage, productsPageInfo.offset);
      const recentQuotes = dashboardService.getRecentQuotes(quotesPageInfo.perPage, quotesPageInfo.offset);

      const pendingPagination = pendingPageInfo.pagination;
      const approvedPagination = approvedPageInfo.pagination;
      const suspendedPagination = suspendedPageInfo.pagination;
      const quotesPagination = quotesPageInfo.pagination;
      const productsPagination = productsPageInfo.pagination;

      res.render('admin/dashboard', {
        title: 'Bàn Làm Việc Quản Trị Viên - vCraft',
        stats,
        pendingArtisans,
        approvedArtisans,
        suspendedArtisans,
        recentProducts,
        recentQuotes,
        pendingPagination,
        approvedPagination,
        suspendedPagination,
        quotesPagination,
        productsPagination,
        adminQuery: req.query
      });
    } catch (err) {
      console.error('Admin dashboard error:', err);
      res.status(500).render('errors/500', {
        title: 'Lỗi máy chủ',
        message: 'Không thể tải dữ liệu bảng điều khiển quản trị.'
      });
    }
  },

  /** Hiển thị biểu mẫu tạo tài khoản nghệ nhân. */
  getNewArtisan(req, res) {
    res.render('admin/artisan-new', {
      title: 'Tạo Tài Khoản Nghệ Nhân Mới - Quản Trị',
      values: {},
      errors: []
    });
  },

  /** Kiểm tra hồ sơ và tạo tài khoản nghệ nhân đã duyệt. */
  postNewArtisan(req, res) {
    const {
      fullName,
      email,
      password,
      workshopName,
      address,
      phone,
      categories,
      story,
      latitude,
      longitude,
      isOpen,
      visitingHours
    } = req.body;

    const errors = [];
    const safeFullName = asText(fullName);
    const safeEmail = asText(email);
    const safePassword = typeof password === 'string' ? password : '';
    const safeWorkshopName = asText(workshopName);
    const safeAddress = asText(address);
    const safeCategories = asText(categories);
    const safePhone = asText(phone);

    if (!safeFullName) errors.push('Vui lòng nhập họ và tên nghệ nhân.');
    if (!isValidEmail(safeEmail)) errors.push('Vui lòng nhập địa chỉ email hợp lệ.');
    if (!safePassword || safePassword.length < 6) errors.push('Mật khẩu tối thiểu 6 ký tự.');
    if (!safeWorkshopName) errors.push('Vui lòng nhập tên xưởng / thương hiệu thủ công.');
    if (!safeAddress) errors.push('Vui lòng nhập địa chỉ làng nghề.');
    if (!safeCategories) errors.push('Vui lòng nhập danh mục nghề thủ công.');
    if (safePhone && !isValidVietnamesePhone(safePhone)) {
      errors.push('Số điện thoại không đúng định dạng Việt Nam (ví dụ: 0912345678 hoặc +84912345678).');
    }

    const latCheck = parseCoordinateInRange(latitude, -90, 90);
    if (!latCheck.valid) errors.push('Vĩ độ (Latitude) phải nằm trong khoảng [-90, 90].');
    const lngCheck = parseCoordinateInRange(longitude, -180, 180);
    if (!lngCheck.valid) errors.push('Kinh độ (Longitude) phải nằm trong khoảng [-180, 180].');

    if (safeEmail) {
      const existing = User.findByEmail(safeEmail);
      if (existing) {
        errors.push('Địa chỉ email này đã tồn tại trong hệ thống.');
      }
    }

    if (errors.length > 0) {
      return res.status(400).render('admin/artisan-new', {
        title: 'Tạo Tài Khoản Nghệ Nhân Mới - Quản Trị',
        values: req.body,
        errors
      });
    }

    try {
      User.createApprovedArtisanByAdmin({
        fullName,
        email,
        password,
        workshopName,
        address,
        phone,
        categories,
        story,
        latitude: latCheck.empty ? 21.0285 : latCheck.value,
        longitude: lngCheck.empty ? 105.8542 : lngCheck.value,
        isOpen: isOpen === '1' || isOpen === 'on' || isOpen === true,
        visitingHours
      });

      if (req.flash) {
        req.flash('success', `Đã tạo thành công tài khoản nghệ nhân "${fullName.trim()}" (Xưởng: ${workshopName.trim()}) và cấp quyền hoạt động ngay!`);
      }
      res.redirect('/admin');
    } catch (err) {
      console.error('Error creating artisan by admin:', err);
      res.status(500).render('admin/artisan-new', {
        title: 'Tạo Tài Khoản Nghệ Nhân Mới - Quản Trị',
        values: req.body,
        errors: ['Không thể tạo tài khoản nghệ nhân. Vui lòng kiểm tra lại dữ liệu.']
      });
    }
  },

  /** Cập nhật trạng thái duyệt của nghệ nhân, kể cả khi khôi phục tài khoản. */
  patchArtisanStatus(req, res, next) {
    const { status } = req.body;
    if (status !== 'approved' && status !== 'suspended') {
      return next(new ValidationError('Trạng thái nghệ nhân phải là approved hoặc suspended.'));
    }

    const id = Number(req.params.id);
    const artisan = User.getArtisanDetail(id);
    if (!artisan) {
      if (req.flash) req.flash('error', 'Không tìm thấy hồ sơ nghệ nhân yêu cầu.');
      return res.redirect('/admin');
    }

    User.updateStatus(id, status);
    if (req.flash) {
      if (status === 'approved') {
        const action = artisan.status === 'suspended' ? 'khôi phục' : 'phê duyệt';
        req.flash('success', `Đã ${action} tài khoản nghệ nhân "${artisan.full_name}".`);
      } else {
        req.flash('info', `Đã tạm ngưng tài khoản nghệ nhân "${artisan.full_name}".`);
      }
    }
    return res.redirect('/admin');
  },

  /** Hiển thị danh sách bản tin có phân trang cho quản trị viên. */
  getNewsList(req, res) {
    const total = News.countAll();
    const { perPage, offset, pagination } = BaseModel.resolvePagination(req.query.page, 12, total);
    const articles = News.findAllAdmin({ limit: perPage, offset });

    res.render('admin/news-list', {
      title: 'Quản Lý Bản Tin Làng Nghề - Quản Trị',
      articles,
      pagination
    });
  },

  /** Hiển thị biểu mẫu soạn bản tin. */
  getNewsNew(req, res) {
    res.render('admin/news-form', {
      title: 'Soạn Bản Tin Mới - Quản Trị',
      article: null,
      values: {},
      errors: []
    });
  },

  /** Kiểm tra và lưu bản tin mới. */
  postNewsNew(req, res) {
    const { title, excerpt, body, coverImage, isPublished } = req.body;
    const errors = [];

    if (!asText(title)) errors.push('Vui lòng nhập tiêu đề bản tin.');
    if (!asText(excerpt)) errors.push('Vui lòng nhập tóm tắt ngắn.');
    if (!asText(body)) errors.push('Vui lòng nhập nội dung bản tin.');
    if (!isSafeCoverImageUrl(coverImage)) {
      errors.push('Đường dẫn ảnh bìa không hợp lệ (chỉ chấp nhận URL http/https hoặc đường dẫn nội bộ /...).');
    }

    if (errors.length > 0) {
      return res.status(400).render('admin/news-form', {
        title: 'Soạn Bản Tin Mới - Quản Trị',
        article: null,
        values: req.body,
        errors
      });
    }

    try {
      const created = News.create({
        title,
        excerpt,
        body,
        coverImage,
        isPublished: isPublished === '1' || isPublished === 'on' || isPublished === true
      });

      if (req.flash) {
        req.flash('success', 'Đã lưu bản tin thành công!');
      }
      res.redirect('/admin/news');
    } catch (err) {
      console.error('Error creating news:', err);
      res.status(500).render('admin/news-form', {
        title: 'Soạn Bản Tin Mới - Quản Trị',
        article: null,
        values: req.body,
        errors: ['Lỗi khi tạo bản tin.']
      });
    }
  },

  /** Hiển thị biểu mẫu chỉnh sửa bản tin. */
  getNewsEdit(req, res) {
    const id = parseInt(req.params.id, 10);
    const article = News.findById(id);
    if (!article) {
      if (req.flash) req.flash('error', 'Không tìm thấy bài viết yêu cầu.');
      return res.redirect('/admin/news');
    }

    res.render('admin/news-form', {
      title: `Chỉnh sửa: ${article.title} - Quản Trị`,
      article,
      values: article,
      errors: []
    });
  },

  /** Kiểm tra và cập nhật bản tin. */
  postNewsEdit(req, res) {
    const id = parseInt(req.params.id, 10);
    const article = News.findById(id);
    if (!article) {
      if (req.flash) req.flash('error', 'Không tìm thấy bài viết yêu cầu.');
      return res.redirect('/admin/news');
    }

    const { title, excerpt, body, coverImage, isPublished } = req.body;
    const errors = [];

    if (!asText(title)) errors.push('Vui lòng nhập tiêu đề bản tin.');
    if (!asText(excerpt)) errors.push('Vui lòng nhập tóm tắt ngắn.');
    if (!asText(body)) errors.push('Vui lòng nhập nội dung bản tin.');
    if (!isSafeCoverImageUrl(coverImage)) {
      errors.push('Đường dẫn ảnh bìa không hợp lệ (chỉ chấp nhận URL http/https hoặc đường dẫn nội bộ /...).');
    }

    if (errors.length > 0) {
      return res.status(400).render('admin/news-form', {
        title: `Chỉnh sửa: ${article.title} - Quản Trị`,
        article,
        values: req.body,
        errors
      });
    }

    try {
      const updated = News.update(id, {
        title,
        excerpt,
        body,
        coverImage,
        isPublished: isPublished === '1' || isPublished === 'on' || isPublished === true
      });

      const nextCover = coverImage !== undefined ? (coverImage ? coverImage.trim() : null) : article.cover_image;
      if (updated && article.cover_image && nextCover !== article.cover_image) {
        imageService.safeDeleteUpload(article.cover_image);
      }

      if (req.flash) {
        req.flash('success', 'Đã cập nhật bản tin thành công!');
      }
      res.redirect('/admin/news');
    } catch (err) {
      console.error('Error updating news:', err);
      res.status(500).render('admin/news-form', {
        title: `Chỉnh sửa: ${article.title} - Quản Trị`,
        article,
        values: req.body,
        errors: ['Lỗi khi cập nhật bản tin.']
      });
    }
  },

  /** Xóa bản tin và quay lại danh sách. */
  postNewsDelete(req, res) {
    const id = parseInt(req.params.id, 10);
    const article = News.findById(id);
    const deleted = News.delete(id);
    if (deleted && article && article.cover_image) {
      imageService.safeDeleteUpload(article.cover_image);
    }
    if (req.flash) {
      req.flash('success', 'Đã xóa bản tin thành công.');
    }
    res.redirect('/admin/news');
  }
};

module.exports = adminController;
