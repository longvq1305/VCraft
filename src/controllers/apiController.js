const Artisan = require('../models/Artisan');
const Product = require('../models/Product');
const News = require('../models/News');
const User = require('../models/User');
const BaseModel = require('../models/BaseModel');
const dashboardService = require('../services/dashboardService');
const imageService = require('../services/imageService');
const quoteService = require('../services/quoteService');
const { ValidationError, NotFoundError } = require('../errors/AppError');
const { formatCurrency, formatDate, getStatusBadge } = require('../utils/formatters');

/**
 * Chuẩn hóa phản hồi JSON thành công.
 * @param {import('express').Response} res
 * @param {Object} [payload]
 * @param {number} [status=200]
 */
function asText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function sendSuccess(res, payload = {}, status = 200) {
  return res.status(status).json({ ok: true, ...payload });
}

const apiController = {
  /**
   * GET /api/products — lọc, sắp xếp và phân trang tác phẩm đã xuất bản.
   */
  listProducts(req, res, next) {
    try {
      const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
      const workshop = typeof req.query.workshop === 'string' ? req.query.workshop.trim() : '';
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const sort = typeof req.query.sort === 'string' && req.query.sort.trim() ? req.query.sort.trim() : 'newest';

      const totalCount = Product.countPublished({ category, workshopSlug: workshop, q });
      const { perPage, offset, pagination } = BaseModel.resolvePagination(req.query.page, req.query.limit || 12, totalCount);
      const items = Product.findPublished({
        category,
        workshopSlug: workshop,
        q,
        sort,
        limit: perPage,
        offset
      });

      return sendSuccess(res, {
        data: items,
        items,
        totalCount,
        pagination,
        filters: { category, workshop, q, sort }
      });
    } catch (err) {
      return next(err);
    }
  },

  /**
   * GET /api/workshops — lọc và phân trang xưởng thủ công đã duyệt.
   */
  listWorkshops(req, res, next) {
    try {
      const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

      const totalCount = Artisan.countApproved({ category, q });
      const { perPage, offset, pagination } = BaseModel.resolvePagination(req.query.page, req.query.limit || 12, totalCount);
      const items = Artisan.findAllApproved({
        category,
        q,
        limit: perPage,
        offset
      });

      return sendSuccess(res, {
        data: items,
        items,
        totalCount,
        pagination,
        filters: { category, q }
      });
    } catch (err) {
      return next(err);
    }
  },

  /**
   * GET /api/search/suggest — gợi ý tìm kiếm nhanh tối đa 5 sản phẩm và 5 xưởng.
   */
  searchSuggest(req, res, next) {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const rawType = typeof req.query.type === 'string' ? req.query.type.trim() : 'all';
      const type = ['products', 'workshops'].includes(rawType) ? rawType : 'all';

      if (q.length < 1) {
        return sendSuccess(res, {
          data: { products: [], workshops: [] },
          products: [],
          workshops: [],
          query: ''
        });
      }

      const products = (type === 'all' || type === 'products')
        ? Product.findPublished({ q, limit: 5, offset: 0 }).map((p) => ({
            id: p.id,
            name: p.name,
            slug: p.slug,
            category: p.category,
            price: p.price,
            formattedPrice: formatCurrency(p.price),
            hero_image: p.hero_image,
            workshop_name: p.workshop_name || p.artisan_name,
            workshop_slug: p.workshop_slug
          }))
        : [];

      const workshops = (type === 'all' || type === 'workshops')
        ? Artisan.findAllApproved({ q, limit: 5, offset: 0 }).map((w) => ({
            id: w.id,
            user_id: w.user_id,
            workshop_name: w.workshop_name,
            slug: w.slug,
            artisan_name: w.artisan_name,
            address: w.address,
            categories: w.categories,
            cover_image: w.cover_image,
            is_open: Boolean(w.is_open)
          }))
        : [];

      return sendSuccess(res, {
        data: { products, workshops },
        products,
        workshops,
        query: q
      });
    } catch (err) {
      return next(err);
    }
  },

  /**
   * PATCH /api/admin/artisans/:id/status — duyệt, tạm ngưng hoặc khôi phục nghệ nhân.
   */
  updateArtisanStatus(req, res, next) {
    try {
      const { status } = req.body;
      if (status !== 'approved' && status !== 'suspended') {
        throw new ValidationError('Trạng thái nghệ nhân phải là approved hoặc suspended.');
      }

      const id = Number(req.params.id);
      const existing = User.getArtisanDetail(id);
      if (!existing) {
        throw new NotFoundError('Không tìm thấy hồ sơ nghệ nhân yêu cầu.');
      }

      User.updateStatus(id, status);
      const updated = User.getArtisanDetail(id);
      const stats = dashboardService.getStats();

      let message = `Đã tạm ngưng tài khoản nghệ nhân "${existing.full_name}".`;
      if (status === 'approved') {
        const action = existing.status === 'suspended' ? 'khôi phục' : 'phê duyệt';
        message = `Đã ${action} tài khoản nghệ nhân "${existing.full_name}".`;
      }

      return sendSuccess(res, {
        data: { artisan: updated, previousStatus: existing.status, stats },
        artisan: updated,
        previousStatus: existing.status,
        stats,
        message
      });
    } catch (err) {
      return next(err);
    }
  },

  /**
   * DELETE /api/admin/news/:id — xóa bản tin và dọn ảnh bìa upload nếu có.
   */
  deleteNews(req, res, next) {
    try {
      const id = Number(req.params.id);
      const article = News.findById(id);
      if (!article) {
        throw new NotFoundError('Không tìm thấy bài viết yêu cầu.');
      }

      News.delete(id);
      if (article.cover_image) {
        imageService.safeDeleteUpload(article.cover_image);
      }

      return sendSuccess(res, {
        data: { id },
        id,
        message: 'Đã xóa bản tin thành công.'
      });
    } catch (err) {
      return next(err);
    }
  },

  /**
   * POST /api/artisan/products/:id/steps — thêm công đoạn chế tác (có thể kèm ảnh).
   */
  async addProductStep(req, res, next) {
    try {
      const userId = req.user.id;
      const productId = Number(req.params.id);

      const product = Product.findByIdAndArtisanId(productId, userId);
      if (!product) {
        throw new NotFoundError('Không tìm thấy tác phẩm hoặc bạn không có quyền thêm công đoạn chế tác.');
      }

      const { title, description, occurred_at } = req.body;
      const safeTitle = asText(title);
      if (!safeTitle) {
        throw new ValidationError('Tiêu đề công đoạn chế tác không được để trống.');
      }

      let imagePath = null;
      let step;
      try {
        if (req.file) {
          imagePath = await imageService.processAndSaveImage(req.file.buffer);
        }

        step = Product.addStep(productId, userId, {
          title: safeTitle,
          description: asText(description),
          occurred_at: asText(occurred_at) || new Date().toISOString(),
          image_path: imagePath
        });
      } catch (uploadOrDbErr) {
        if (imagePath) imageService.safeDeleteUpload(imagePath);
        throw uploadOrDbErr;
      }

      return sendSuccess(res, {
        data: { ...step, formattedDate: formatDate(step.occurred_at) },
        step: { ...step, formattedDate: formatDate(step.occurred_at) },
        message: 'Đã thêm công đoạn chế tác vào nhật ký minh bạch.'
      }, 201);
    } catch (err) {
      return next(err);
    }
  },

  /**
   * PUT /api/artisan/products/:id/steps/:stepId — cập nhật công đoạn chế tác.
   */
  async updateProductStep(req, res, next) {
    try {
      const userId = req.user.id;
      const productId = Number(req.params.id);
      const stepId = Number(req.params.stepId);

      const product = Product.findByIdAndArtisanId(productId, userId);
      if (!product) {
        throw new NotFoundError('Không tìm thấy tác phẩm hoặc bạn không có quyền chỉnh sửa công đoạn chế tác.');
      }

      const existingStep = (product.steps || []).find((s) => s.id === stepId);
      if (!existingStep) {
        throw new NotFoundError('Không tìm thấy công đoạn chế tác cần chỉnh sửa.');
      }

      const { title, description, occurred_at } = req.body;
      const safeTitle = asText(title);
      if (!safeTitle) {
        throw new ValidationError('Tiêu đề công đoạn chế tác không được để trống.');
      }

      let newImagePath;
      let updatedStep;
      try {
        if (req.file) {
          newImagePath = await imageService.processAndSaveImage(req.file.buffer);
        }

        updatedStep = Product.updateStep(stepId, productId, userId, {
          title: safeTitle,
          description: description !== undefined ? asText(description) : existingStep.description,
          occurred_at: asText(occurred_at) || existingStep.occurred_at,
          image_path: newImagePath !== undefined ? newImagePath : existingStep.image_path
        });
      } catch (uploadOrDbErr) {
        if (newImagePath) imageService.safeDeleteUpload(newImagePath);
        throw uploadOrDbErr;
      }

      if (newImagePath && existingStep.image_path && existingStep.image_path !== newImagePath) {
        imageService.safeDeleteUpload(existingStep.image_path);
      }

      return sendSuccess(res, {
        data: { ...updatedStep, formattedDate: formatDate(updatedStep.occurred_at) },
        step: { ...updatedStep, formattedDate: formatDate(updatedStep.occurred_at) },
        message: 'Đã cập nhật công đoạn chế tác.'
      });
    } catch (err) {
      return next(err);
    }
  },

  /**
   * DELETE /api/artisan/products/:id/steps/:stepId — xóa công đoạn chế tác và dọn ảnh.
   */
  deleteProductStep(req, res, next) {
    try {
      const userId = req.user.id;
      const productId = Number(req.params.id);
      const stepId = Number(req.params.stepId);

      const product = Product.findByIdAndArtisanId(productId, userId);
      if (!product || !(product.steps || []).some((s) => s.id === stepId)) {
        throw new NotFoundError('Không tìm thấy công đoạn chế tác cần xóa.');
      }

      const deletedStep = Product.deleteStep(stepId, productId, userId);
      if (deletedStep && deletedStep.image_path) {
        imageService.safeDeleteUpload(deletedStep.image_path);
      }

      return sendSuccess(res, {
        data: { id: stepId, productId },
        id: stepId,
        productId,
        message: 'Đã xóa công đoạn chế tác.'
      });
    } catch (err) {
      return next(err);
    }
  },

  /**
   * DELETE /api/artisan/products/:id/images/:imageId — xóa ảnh chi tiết sản phẩm.
   */
  deleteProductImage(req, res, next) {
    try {
      const userId = req.user.id;
      const productId = Number(req.params.id);
      const imageId = Number(req.params.imageId);

      const product = Product.findByIdAndArtisanId(productId, userId);
      if (!product || !(product.images || []).some((img) => img.id === imageId)) {
        throw new NotFoundError('Không tìm thấy hình ảnh cần xóa.');
      }

      const deletedImage = Product.deleteImage(imageId, productId, userId);
      if (deletedImage && deletedImage.image_path) {
        imageService.safeDeleteUpload(deletedImage.image_path);
      }

      return sendSuccess(res, {
        data: { id: imageId, productId },
        id: imageId,
        productId,
        message: 'Đã xóa hình ảnh khỏi bộ sưu tập tác phẩm.'
      });
    } catch (err) {
      return next(err);
    }
  },

  /**
   * DELETE /api/artisan/profile/gallery — xóa một ảnh trong thư viện xưởng.
   */
  deleteProfileGalleryImage(req, res, next) {
    try {
      const userId = req.user.id;
      const imagePath = typeof req.body?.image_path === 'string' ? req.body.image_path.trim() : '';
      const existingProfile = Artisan.findByUserId(userId);
      const currentGallery = existingProfile && Array.isArray(existingProfile.gallery_images)
        ? existingProfile.gallery_images
        : [];

      const targetIndex = imagePath ? currentGallery.indexOf(imagePath) : -1;
      if (targetIndex === -1) {
        throw new NotFoundError('Không tìm thấy ảnh cần xóa trong thư viện xưởng.');
      }

      const updatedGallery = currentGallery.filter((_, idx) => idx !== targetIndex);
      Artisan.updateProfile(userId, { gallery_images: updatedGallery });
      imageService.safeDeleteUpload(imagePath);

      return sendSuccess(res, {
        data: { gallery_images: updatedGallery, removed: imagePath },
        gallery_images: updatedGallery,
        removed: imagePath,
        message: 'Đã xóa ảnh khỏi thư viện xưởng.'
      });
    } catch (err) {
      return next(err);
    }
  },

  /**
   * POST /api/quotes/:id/send — người mua gửi yêu cầu báo giá tới nghệ nhân.
   */
  sendQuote(req, res, next) {
    try {
      const quote = quoteService.sendQuote({
        quoteId: req.params.id,
        buyerId: req.user.id
      });
      return sendSuccess(res, {
        data: { quote, statusBadge: getStatusBadge(quote.status) },
        quote,
        statusBadge: getStatusBadge(quote.status),
        message: 'Yêu cầu báo giá đã được gửi thành công đến các xưởng nghệ nhân phù hợp!'
      });
    } catch (err) {
      return next(err);
    }
  },

  /**
   * POST /api/quotes/:id/bids — nghệ nhân gửi hoặc cập nhật chào giá.
   */
  submitQuoteBid(req, res, next) {
    try {
      const { unitPrice, leadDays, completionDate, note } = req.body;
      const bid = quoteService.submitOrUpdateBid({
        quoteId: req.params.id,
        artisanId: req.user.id,
        unitPrice,
        leadDays,
        completionDate,
        note
      });
      const quote = quoteService.requireQuote(req.params.id);

      return sendSuccess(res, {
        data: {
          bid,
          quote,
          statusBadge: getStatusBadge(quote.status),
          formattedUnitPrice: formatCurrency(bid.unit_price),
          formattedTotal: formatCurrency(bid.unit_price * quote.quantity),
          formattedCompletionDate: formatDate(bid.completion_date)
        },
        bid,
        quote,
        statusBadge: getStatusBadge(quote.status),
        message: 'Báo giá chào của bạn đã được ghi nhận thành công!'
      });
    } catch (err) {
      return next(err);
    }
  },

  /**
   * POST /api/quotes/:id/accept — người mua chốt báo giá theo khóa lạc quan.
   */
  acceptQuoteBid(req, res, next) {
    try {
      const { bidId, version } = req.body;
      const quote = quoteService.acceptBid({
        quoteId: req.params.id,
        buyerId: req.user.id,
        bidId: Number(bidId),
        version: Number(version)
      });

      return sendSuccess(res, {
        data: { quote, statusBadge: getStatusBadge(quote.status) },
        quote,
        statusBadge: getStatusBadge(quote.status),
        message: 'Đã chốt báo giá thành công! Đơn hàng đã chuyển tiếp cho nghệ nhân.'
      });
    } catch (err) {
      return next(err);
    }
  },

  /**
   * POST /api/quotes/:id/start — nghệ nhân bắt đầu chế tác đơn đã chốt.
   */
  startQuoteProduction(req, res, next) {
    try {
      const quote = quoteService.startProduction({
        quoteId: req.params.id,
        artisanId: req.user.id
      });

      return sendSuccess(res, {
        data: { quote, statusBadge: getStatusBadge(quote.status) },
        quote,
        statusBadge: getStatusBadge(quote.status),
        message: 'Đã chuyển đơn hàng sang trạng thái: Đang sản xuất.'
      });
    } catch (err) {
      return next(err);
    }
  },

  /**
   * POST /api/quotes/:id/deliver — nghệ nhân xác nhận đã bàn giao đơn hàng.
   */
  deliverQuote(req, res, next) {
    try {
      const quote = quoteService.deliverQuote({
        quoteId: req.params.id,
        artisanId: req.user.id
      });

      return sendSuccess(res, {
        data: { quote, statusBadge: getStatusBadge(quote.status) },
        quote,
        statusBadge: getStatusBadge(quote.status),
        message: 'Đã hoàn thành và chuyển trạng thái đơn hàng sang: Đã giao hàng!'
      });
    } catch (err) {
      return next(err);
    }
  }
};

module.exports = apiController;
