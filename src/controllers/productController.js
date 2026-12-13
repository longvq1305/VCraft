const crypto = require('crypto');
const QRCode = require('qrcode');
const Product = require('../models/Product');
const { REQUEST_TOKEN_PATTERN } = require('../services/orderService');

/**
 * Kết xuất trang sản phẩm, kèm lỗi và dữ liệu đã nhập nếu đặt mua không thành công.
 * Form đặt mua mang một mã chống gửi trùng; khi hiển thị lại sau lỗi thì giữ mã cũ
 * (chưa có đơn nào dùng mã đó vì giao dịch lỗi đã rollback).
 * @param {import('express').Response} res
 * @param {Object} product
 * @param {{formData: Object, message: string}} [orderError]
 */
function renderProductPage(res, product, orderError = null) {
  const previousToken = orderError?.formData?.requestToken;
  return res.render('products/show', {
    title: `${product.name} - vCraft`,
    product,
    relatedProducts: Product.getRelatedProducts(product.id, product.category, 4),
    orderError,
    orderRequestToken: typeof previousToken === 'string' && REQUEST_TOKEN_PATTERN.test(previousToken)
      ? previousToken
      : crypto.randomUUID()
  });
}

const VALID_HOST_PATTERN = /^(?:[a-zA-Z0-9.-]+|\[[a-fA-F0-9:]+\])(?::\d{1,5})?$/;

function isPubliclyVisible(product) {
  return Boolean(product && product.status === 'published' && product.artisan_status === 'approved');
}

function canViewProduct(req, product) {
  if (isPubliclyVisible(product)) return true;
  const currentUser = req.session && req.session.user;
  if (!currentUser || !product) return false;
  return currentUser.role === 'admin' || currentUser.id === product.artisan_id;
}

function resolveQrOrigin(req) {
  const configured = typeof process.env.APP_BASE_URL === 'string' ? process.env.APP_BASE_URL.trim() : '';
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }
  const protocol = req.protocol === 'https' ? 'https' : 'http';
  const rawHost = String(req.get('host') || '').trim();
  const safeHost = VALID_HOST_PATTERN.test(rawHost) ? rawHost : 'localhost:3000';
  return `${protocol}://${safeHost}`;
}

const productController = {
  /** Hiển thị chi tiết tác phẩm và form đặt mua. */
  show(req, res, next) {
    try {
      const { slug } = req.params;
      const product = Product.findBySlug(slug);

      if (!product || !canViewProduct(req, product)) {
        const err = new Error('Không tìm thấy tác phẩm này.');
        err.status = 404;
        return next(err);
      }

      return renderProductPage(res, product);
    } catch (err) {
      next(err);
    }
  },

  /** Hiển thị nhật ký chế tác của tác phẩm. */
  story(req, res, next) {
    try {
      const { slug } = req.params;
      const product = Product.findBySlug(slug);

      if (!product || !canViewProduct(req, product)) {
        const err = new Error('Không tìm thấy tác phẩm hoặc hành trình chế tác.');
        err.status = 404;
        return next(err);
      }

      const qrUrl = `/products/${product.slug}/qr.png`;

      res.render('products/story', {
        title: `Hành trình chế tác & Nguồn gốc: ${product.name} - vCraft`,
        product,
        qrUrl
      });
    } catch (err) {
      next(err);
    }
  },

  /** Sinh ảnh QR trỏ đến nhật ký chế tác hiện tại. */
  async qrCode(req, res, next) {
    try {
      const { slug } = req.params;
      const product = Product.findBySlug(slug);

      if (!product || !canViewProduct(req, product)) {
        return res.status(404).send('Không tìm thấy tác phẩm.');
      }

      // Absolute URL to story page using validated origin
      const origin = resolveQrOrigin(req);
      const storyUrl = `${origin}/products/${encodeURIComponent(product.slug)}/story`;

      // Generate QR code buffer matching visual system (deep ink on warm ivory)
      const buffer = await QRCode.toBuffer(storyUrl, {
        type: 'png',
        width: 320,
        margin: 2,
        color: {
          dark: '#1C2826',
          light: '#FAF7F2'
        }
      });

      res.type('image/png');
      if (isPubliclyVisible(product)) {
        res.set('Cache-Control', 'public, max-age=3600');
        res.set('Vary', 'Host');
      } else {
        res.set('Cache-Control', 'private, no-store');
      }
      return res.send(buffer);
    } catch (err) {
      next(err);
    }
  }
};

module.exports = productController;
module.exports.renderProductPage = renderProductPage;
