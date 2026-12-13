const Artisan = require('../models/Artisan');
const Product = require('../models/Product');
const BaseModel = require('../models/BaseModel');
const imageService = require('../services/imageService');
const { isValidVietnamesePhone, parseCoordinateInRange } = require('../utils/validators');
const modelService = require('../services/modelService');
const scanService = require('../services/scanService');
const ModelScanJob = require('../models/ModelScanJob');

function setFlash(req, type, message) {
  if (typeof req.flash === 'function') {
    req.flash(type, message);
  } else if (req.session) {
    req.session.flash = req.session.flash || [];
    req.session.flash.push({ type, message });
  }
}

const artisanController = {
  dashboard(req, res, next) {
    try {
      const userId = req.session.user.id;
      const profile = Artisan.findByUserId(userId);
      const { totalProducts, publishedCount, draftCount } = Product.countArtisanStats(userId);
      const { perPage, offset, pagination } = BaseModel.resolvePagination(req.query.page, 10, totalProducts);
      const products = Product.findByArtisanId(userId, { limit: perPage, offset });

      res.render('artisan/dashboard', {
        title: 'Bảng điều khiển Nghệ nhân - vCraft',
        profile,
        products,
        pagination,
        totalProducts,
        publishedCount,
        draftCount
      });
    } catch (err) {
      next(err);
    }
  },

  profileForm(req, res, next) {
    try {
      const userId = req.session.user.id;
      const profile = Artisan.findByUserId(userId);

      res.render('artisan/profile', {
        title: 'Hồ sơ Xưởng thủ công - vCraft',
        profile,
        values: null,
        errors: []
      });
    } catch (err) {
      next(err);
    }
  },

  async updateProfile(req, res, next) {
    try {
      const userId = req.session.user.id;
      const {
        workshop_name,
        story,
        address,
        latitude,
        longitude,
        visiting_hours,
        categories,
        phone,
        is_open
      } = req.body;

      const existingProfile = Artisan.findByUserId(userId);
      const errors = [];

      if (!workshop_name || !workshop_name.trim()) {
        errors.push('Tên xưởng thủ công không được để trống.');
      }
      if (phone && phone.trim() && !isValidVietnamesePhone(phone)) {
        errors.push('Số điện thoại liên hệ không đúng định dạng Việt Nam (ví dụ: 0912345678 hoặc +84912345678).');
      }

      const latCheck = parseCoordinateInRange(latitude, -90, 90);
      if (!latCheck.valid) {
        errors.push('Vĩ độ (Latitude) phải là số trong khoảng [-90, 90].');
      }
      const lngCheck = parseCoordinateInRange(longitude, -180, 180);
      if (!lngCheck.valid) {
        errors.push('Kinh độ (Longitude) phải là số trong khoảng [-180, 180].');
      }

      if (errors.length > 0) {
        return res.status(400).render('artisan/profile', {
          title: 'Hồ sơ Xưởng thủ công - vCraft',
          profile: existingProfile,
          values: req.body,
          errors
        });
      }

      const profileData = {
        workshop_name: workshop_name.trim(),
        story: story ? story.trim() : '',
        address: address ? address.trim() : '',
        latitude: latCheck.empty ? null : latCheck.value,
        longitude: lngCheck.empty ? null : lngCheck.value,
        visiting_hours: visiting_hours ? visiting_hours.trim() : '',
        categories: categories ? categories.trim() : '',
        phone: phone ? phone.trim() : '',
        is_open: is_open === '1' || is_open === 'on' || is_open === true
      };

      const createdUploads = [];
      try {
        // Handle cover image upload
        if (req.files && req.files['cover_image'] && req.files['cover_image'][0]) {
          profileData.cover_image = await imageService.processAndSaveImage(
            req.files['cover_image'][0].buffer
          );
          createdUploads.push(profileData.cover_image);
        }

        // Handle certificate image upload
        if (req.files && req.files['certificate_image'] && req.files['certificate_image'][0]) {
          profileData.certificate_image = await imageService.processAndSaveImage(
            req.files['certificate_image'][0].buffer
          );
          createdUploads.push(profileData.certificate_image);
        }

        // Handle gallery images upload
        let overflowGalleryPaths = [];
        if (req.files && req.files['gallery_images'] && req.files['gallery_images'].length > 0) {
          const newGalleryPaths = await imageService.processMultipleImages(
            req.files['gallery_images'].map((f) => f.buffer)
          );
          createdUploads.push(...newGalleryPaths);

          const currentGallery = existingProfile && Array.isArray(existingProfile.gallery_images)
            ? existingProfile.gallery_images
            : [];

          // Max 8 gallery images
          const combinedGallery = [...currentGallery, ...newGalleryPaths];
          profileData.gallery_images = combinedGallery.slice(0, 8);
          overflowGalleryPaths = combinedGallery.slice(8).filter((p) => newGalleryPaths.includes(p));
        }

        Artisan.updateProfile(userId, profileData);

        if (profileData.cover_image && existingProfile?.cover_image && existingProfile.cover_image !== profileData.cover_image) {
          imageService.safeDeleteUpload(existingProfile.cover_image);
        }
        if (profileData.certificate_image && existingProfile?.certificate_image && existingProfile.certificate_image !== profileData.certificate_image) {
          imageService.safeDeleteUpload(existingProfile.certificate_image);
        }
        overflowGalleryPaths.forEach((p) => imageService.safeDeleteUpload(p));
      } catch (uploadOrDbErr) {
        createdUploads.forEach((p) => imageService.safeDeleteUpload(p));
        throw uploadOrDbErr;
      }

      setFlash(req, 'success', 'Hồ sơ xưởng thủ công đã được cập nhật thành công.');
      res.redirect('/artisan/profile');
    } catch (err) {
      next(err);
    }
  },

  /** Xóa một ảnh khỏi bộ sưu tập ảnh xưởng và dọn file trên ổ đĩa. */
  deleteProfileGalleryImage(req, res, next) {
    try {
      const userId = req.session.user.id;
      const imagePath = typeof req.body?.image_path === 'string' ? req.body.image_path.trim() : '';
      const existingProfile = Artisan.findByUserId(userId);
      const currentGallery = existingProfile && Array.isArray(existingProfile.gallery_images)
        ? existingProfile.gallery_images
        : [];

      const targetIndex = imagePath ? currentGallery.indexOf(imagePath) : -1;
      if (targetIndex === -1) {
        setFlash(req, 'error', 'Không tìm thấy ảnh cần xóa trong thư viện xưởng.');
        return res.redirect('/artisan/profile');
      }

      const updatedGallery = currentGallery.filter((_, idx) => idx !== targetIndex);
      Artisan.updateProfile(userId, { gallery_images: updatedGallery });
      imageService.safeDeleteUpload(imagePath);

      setFlash(req, 'success', 'Đã xóa ảnh khỏi thư viện xưởng.');
      return res.redirect('/artisan/profile');
    } catch (err) {
      return next(err);
    }
  },

  newProductForm(req, res, next) {
    try {
      const categories = Product.findDistinctCategories();
      res.render('artisan/products/new', {
        title: 'Đăng tác phẩm mới - vCraft',
        categories,
        values: {},
        errors: []
      });
    } catch (err) {
      next(err);
    }
  },

  async createProduct(req, res, next) {
    try {
      const userId = req.session.user.id;
      const { name, category, description, price, inventory, status } = req.body;
      const errors = [];

      if (!name || !name.trim()) {
        errors.push('Tên tác phẩm không được để trống.');
      }
      if (!category || !category.trim()) {
        errors.push('Danh mục tác phẩm không được để trống.');
      }
      if (!description || !description.trim()) {
        errors.push('Mô tả tác phẩm không được để trống.');
      }

      const numPrice = price === undefined || price === null || String(price).trim() === '' ? NaN : Number(price);
      if (!Number.isFinite(numPrice) || numPrice < 0) {
        errors.push('Giá tác phẩm phải là số không âm.');
      }

      const numInventory = inventory === undefined || inventory === null || String(inventory).trim() === '' ? NaN : Number(inventory);
      if (!Number.isInteger(numInventory) || numInventory < 0) {
        errors.push('Số lượng tồn kho phải là số nguyên không âm.');
      }

      const hasHeroFile = Boolean(req.files && req.files['hero_image'] && req.files['hero_image'][0]);
      if (!hasHeroFile) {
        errors.push('Vui lòng tải lên ảnh đại diện chính (hero image) cho tác phẩm.');
      }

      if (errors.length > 0) {
        const categories = Product.findDistinctCategories();
        return res.status(400).render('artisan/products/new', {
          title: 'Đăng tác phẩm mới - vCraft',
          categories,
          values: req.body,
          errors
        });
      }

      const createdUploads = [];
      let product;
      try {
        const heroImagePath = await imageService.processAndSaveImage(
          req.files['hero_image'][0].buffer
        );
        createdUploads.push(heroImagePath);

        // Optional additional gallery images (up to 8)
        let galleryPaths = [];
        if (req.files && req.files['gallery_images'] && req.files['gallery_images'].length > 0) {
          galleryPaths = await imageService.processMultipleImages(
            req.files['gallery_images'].map((f) => f.buffer)
          );
          createdUploads.push(...galleryPaths);
        }

        product = Product.create(
          userId,
          {
            name: name.trim(),
            category: category.trim(),
            description: description.trim(),
            price: numPrice,
            inventory: numInventory,
            hero_image: heroImagePath,
            status: status === 'published' ? 'published' : 'draft'
          },
          galleryPaths
        );
      } catch (uploadOrDbErr) {
        createdUploads.forEach((p) => imageService.safeDeleteUpload(p));
        throw uploadOrDbErr;
      }

      setFlash(req, 'success', `Tác phẩm "${product.name}" đã được tạo thành công.`);
      res.redirect(`/artisan/products/${product.id}/edit`);
    } catch (err) {
      next(err);
    }
  },

  editProductForm(req, res, next) {
    try {
      const userId = req.session.user.id;
      const productId = parseInt(req.params.id, 10);

      const product = Product.findByIdAndArtisanId(productId, userId);
      if (!product) {
        const err = new Error('Không tìm thấy tác phẩm hoặc bạn không có quyền truy cập.');
        err.status = 404;
        return next(err);
      }

      const categories = Product.findDistinctCategories();

      res.render('artisan/products/edit', {
        title: `Chỉnh sửa tác phẩm: ${product.name} - vCraft`,
        product,
        categories,
        values: null,
        errors: [],
        latestScan: scanService.toPublic(ModelScanJob.findLatestByProduct(product.id)),
        scanAvailable: scanService.isAvailable(),
        scanLimits: scanService.getLimits()
      });
    } catch (err) {
      next(err);
    }
  },

  async updateProduct(req, res, next) {
    try {
      const userId = req.session.user.id;
      const productId = parseInt(req.params.id, 10);

      const product = Product.findByIdAndArtisanId(productId, userId);
      if (!product) {
        const err = new Error('Không tìm thấy tác phẩm hoặc bạn không có quyền chỉnh sửa.');
        err.status = 404;
        return next(err);
      }

      const { name, category, description, price, inventory, status } = req.body;
      const errors = [];

      if (!name || !name.trim()) {
        errors.push('Tên tác phẩm không được để trống.');
      }
      if (!category || !category.trim()) {
        errors.push('Danh mục tác phẩm không được để trống.');
      }
      if (!description || !description.trim()) {
        errors.push('Mô tả tác phẩm không được để trống.');
      }

      const numPrice = price === undefined || price === null || String(price).trim() === '' ? NaN : Number(price);
      if (!Number.isFinite(numPrice) || numPrice < 0) {
        errors.push('Giá tác phẩm phải là số không âm.');
      }

      const numInventory = inventory === undefined || inventory === null || String(inventory).trim() === '' ? NaN : Number(inventory);
      if (!Number.isInteger(numInventory) || numInventory < 0) {
        errors.push('Số lượng tồn kho phải là số nguyên không âm.');
      }

      if (errors.length > 0) {
        const categories = Product.findDistinctCategories();
        return res.status(400).render('artisan/products/edit', {
          title: `Chỉnh sửa tác phẩm: ${product.name} - vCraft`,
          product,
          categories,
          values: req.body,
          errors,
          latestScan: scanService.toPublic(ModelScanJob.findLatestByProduct(product.id)),
          scanAvailable: scanService.isAvailable(),
          scanLimits: scanService.getLimits()
        });
      }

      const updateData = {
        name: name.trim(),
        category: category.trim(),
        description: description.trim(),
        price: numPrice,
        inventory: numInventory,
        status: status === 'published' ? 'published' : 'draft'
      };

      const createdUploads = [];
      try {
        // Handle replacement hero image if uploaded
        if (req.files && req.files['hero_image'] && req.files['hero_image'][0]) {
          updateData.hero_image = await imageService.processAndSaveImage(
            req.files['hero_image'][0].buffer
          );
          createdUploads.push(updateData.hero_image);
        }

        // Handle additional gallery images
        let newGalleryPaths = [];
        if (req.files && req.files['gallery_images'] && req.files['gallery_images'].length > 0) {
          newGalleryPaths = await imageService.processMultipleImages(
            req.files['gallery_images'].map((f) => f.buffer)
          );
          createdUploads.push(...newGalleryPaths);
        }

        Product.update(productId, userId, updateData, newGalleryPaths);
      } catch (uploadOrDbErr) {
        createdUploads.forEach((p) => imageService.safeDeleteUpload(p));
        throw uploadOrDbErr;
      }

      if (updateData.hero_image && product.hero_image && product.hero_image !== updateData.hero_image) {
        imageService.safeDeleteUpload(product.hero_image);
      }

      setFlash(req, 'success', 'Thông tin tác phẩm đã được cập nhật thành công.');
      res.redirect(`/artisan/products/${productId}/edit`);
    } catch (err) {
      next(err);
    }
  },

  deleteProduct(req, res, next) {
    try {
      const userId = req.session.user.id;
      const productId = parseInt(req.params.id, 10);

      // Lưu danh sách trước khi xóa dây chuyền các hàng job; hủy job còn hoạt động trước khi xóa.
      const scans = ModelScanJob.findStatusesByProduct(productId, userId);
      for (const scan of scans) {
        if (ModelScanJob.ACTIVE_STATUSES.includes(scan.status)) scanService.cancelJob(scan.id);
      }
      const deleted = Product.delete(productId, userId);
      // Chỉ xóa tệp sau khi CSDL đã xóa thành công.
      if (deleted) {
        imageService.safeDeleteUpload(deleted.hero_image);
        (deleted.images || []).forEach((img) => imageService.safeDeleteUpload(img.image_path));
        (deleted.steps || []).forEach((step) => imageService.safeDeleteUpload(step.image_path));
        modelService.deleteModelFile(deleted.model_path);
        for (const scan of scans) scanService.removeJobDir(scan.id);
      }

      setFlash(req, 'success', 'Tác phẩm đã được xóa thành công.');
      res.redirect('/artisan/dashboard');
    } catch (err) {
      next(err);
    }
  },

  async addStep(req, res, next) {
    try {
      const userId = req.session.user.id;
      const productId = parseInt(req.params.id, 10);

      const product = Product.findByIdAndArtisanId(productId, userId);
      if (!product) {
        const err = new Error('Không tìm thấy tác phẩm hoặc bạn không có quyền thêm công đoạn chế tác.');
        err.status = 404;
        return next(err);
      }

      const { title, description, occurred_at } = req.body;

      if (!title || !title.trim()) {
        setFlash(req, 'error', 'Tiêu đề công đoạn chế tác không được để trống.');
        return res.redirect(`/artisan/products/${productId}/edit#timeline`);
      }

      let imagePath = null;
      try {
        if (req.file) {
          imagePath = await imageService.processAndSaveImage(req.file.buffer);
        }

        Product.addStep(productId, userId, {
          title: title.trim(),
          description: description ? description.trim() : '',
          occurred_at: occurred_at || new Date().toISOString(),
          image_path: imagePath
        });
      } catch (uploadOrDbErr) {
        if (imagePath) imageService.safeDeleteUpload(imagePath);
        throw uploadOrDbErr;
      }

      setFlash(req, 'success', 'Đã thêm công đoạn chế tác vào nhật ký minh bạch.');
      res.redirect(`/artisan/products/${productId}/edit#timeline`);
    } catch (err) {
      next(err);
    }
  },

  /** Cập nhật công đoạn chế tác và thay ảnh tư liệu mới nếu có. */
  async updateStep(req, res, next) {
    try {
      const userId = req.session.user.id;
      const productId = parseInt(req.params.id, 10);
      const stepId = parseInt(req.params.stepId, 10);

      const product = Product.findByIdAndArtisanId(productId, userId);
      if (!product) {
        const err = new Error('Không tìm thấy tác phẩm hoặc bạn không có quyền chỉnh sửa công đoạn chế tác.');
        err.status = 404;
        return next(err);
      }

      const existingStep = (product.steps || []).find((s) => s.id === stepId);
      if (!existingStep) {
        const err = new Error('Không tìm thấy công đoạn chế tác cần chỉnh sửa.');
        err.status = 404;
        return next(err);
      }

      const { title, description, occurred_at } = req.body;
      if (!title || !title.trim()) {
        setFlash(req, 'error', 'Tiêu đề công đoạn chế tác không được để trống.');
        return res.redirect(`/artisan/products/${productId}/edit#timeline`);
      }

      let newImagePath;
      try {
        if (req.file) {
          newImagePath = await imageService.processAndSaveImage(req.file.buffer);
        }

        Product.updateStep(stepId, productId, userId, {
          title: title.trim(),
          description: description !== undefined ? description.trim() : existingStep.description,
          occurred_at: occurred_at && occurred_at.trim() ? occurred_at.trim() : existingStep.occurred_at,
          image_path: newImagePath !== undefined ? newImagePath : existingStep.image_path
        });
      } catch (uploadOrDbErr) {
        if (newImagePath) imageService.safeDeleteUpload(newImagePath);
        throw uploadOrDbErr;
      }

      if (newImagePath && existingStep.image_path && existingStep.image_path !== newImagePath) {
        imageService.safeDeleteUpload(existingStep.image_path);
      }

      setFlash(req, 'success', 'Đã cập nhật công đoạn chế tác.');
      return res.redirect(`/artisan/products/${productId}/edit#timeline`);
    } catch (err) {
      return next(err);
    }
  },

  deleteStep(req, res, next) {
    try {
      const userId = req.session.user.id;
      const productId = parseInt(req.params.id, 10);
      const stepId = parseInt(req.params.stepId, 10);

      const deletedStep = Product.deleteStep(stepId, productId, userId);
      if (deletedStep && deletedStep.image_path) {
        imageService.safeDeleteUpload(deletedStep.image_path);
      }

      setFlash(req, 'success', 'Đã xóa công đoạn chế tác.');
      res.redirect(`/artisan/products/${productId}/edit#timeline`);
    } catch (err) {
      next(err);
    }
  },

  deleteImage(req, res, next) {
    try {
      const userId = req.session.user.id;
      const productId = parseInt(req.params.id, 10);
      const imageId = parseInt(req.params.imageId, 10);

      const deletedImage = Product.deleteImage(imageId, productId, userId);
      if (deletedImage && deletedImage.image_path) {
        imageService.safeDeleteUpload(deletedImage.image_path);
      }

      setFlash(req, 'success', 'Đã xóa hình ảnh khỏi bộ sưu tập tác phẩm.');
      res.redirect(`/artisan/products/${productId}/edit#gallery`);
    } catch (err) {
      next(err);
    }
  },

  async uploadModel(req, res, next) {
    let newModelPath = null;
    try {
      const userId = req.session.user.id;
      const productId = parseInt(req.params.id, 10);

      const product = Product.findByIdAndArtisanId(productId, userId);
      if (!product) {
        const err = new Error('Không tìm thấy tác phẩm hoặc bạn không có quyền chỉnh sửa.');
        err.status = 404;
        return next(err);
      }

      const editUrl = `/artisan/products/${productId}/edit`;
      if (!req.file) {
        setFlash(req, 'error', 'Vui lòng chọn một tệp mô hình 3D (.glb) để tải lên.');
        return res.redirect(editUrl);
      }

      let glb;
      try {
        glb = await modelService.normalizeGlb(req.file.buffer);
      } catch (err) {
        if (err.code !== 'INVALID_MODEL') throw err;
        setFlash(req, 'error', err.message);
        return res.redirect(editUrl);
      }

      newModelPath = await modelService.saveModel(glb);
      const result = Product.setModel(productId, userId, {
        modelPath: newModelPath,
        sizeBytes: glb.length
      });
      if (!result) {
        const err = new Error('Không tìm thấy tác phẩm hoặc bạn không có quyền chỉnh sửa.');
        err.status = 404;
        throw err;
      }
      newModelPath = null; // Đã gắn vào CSDL: tệp không còn là rác.
      modelService.deleteModelFile(result.previousPath);

      setFlash(req, 'success', 'Đã tải mô hình 3D lên thành công.');
      res.redirect(editUrl);
    } catch (err) {
      // Lỗi CSDL hoặc lỗi khác sau khi ghi tệp: không để lại tệp mồ côi.
      modelService.deleteModelFile(newModelPath);
      next(err);
    }
  },

  deleteModel(req, res, next) {
    try {
      const userId = req.session.user.id;
      const productId = parseInt(req.params.id, 10);

      const result = Product.clearModel(productId, userId);
      if (!result) {
        const err = new Error('Không tìm thấy tác phẩm hoặc bạn không có quyền chỉnh sửa.');
        err.status = 404;
        return next(err);
      }
      modelService.deleteModelFile(result.previousPath);

      setFlash(
        req,
        result.previousPath ? 'success' : 'error',
        result.previousPath ? 'Đã xóa mô hình 3D của tác phẩm.' : 'Tác phẩm chưa có mô hình 3D để xóa.'
      );
      res.redirect(`/artisan/products/${productId}/edit`);
    } catch (err) {
      next(err);
    }
  },

  async createPhotoScan(req, res, next) {
    const productId = parseInt(req.params.id, 10);
    const artisanId = req.session.user.id;
    const editUrl = `/artisan/products/${productId}/edit#model-3d`;
    try {
      if (!Product.countBy({ id: productId, artisan_id: artisanId })) {
        const err = new Error('Không tìm thấy tác phẩm hoặc bạn không có quyền chỉnh sửa.');
        err.status = 404;
        return next(err);
      }
      const { view_front, view_left, view_back, view_right } = req.files || {};
      const job = await scanService.enqueuePhotos({
        productId,
        artisanId,
        files: { front: view_front?.[0], left: view_left?.[0], back: view_back?.[0], right: view_right?.[0] },
        heightCm: req.body?.height_cm
      });
      setFlash(req, 'success', `Đã nhận ${job.frame_count} ảnh. Mô hình 3D sẽ được AI dựng tự động trên máy chủ (thường 10–20 phút); bạn có thể rời trang và quay lại sau.`);
    } catch (err) {
      if (!['INVALID_SCAN', 'SCAN_CONFLICT', 'QUEUE_FULL'].includes(err.code)) return next(err);
      setFlash(req, 'error', err.message);
    }
    return res.redirect(editUrl);
  },

  cancelScan(req, res, next) {
    try {
      const userId = req.session.user.id;
      const productId = parseInt(req.params.id, 10);

      const product = Product.findByIdAndArtisanId(productId, userId);
      const job = product ? ModelScanJob.findById(parseInt(req.params.scanId, 10)) : null;
      if (!product || !job || job.product_id !== productId) {
        const err = new Error('Không tìm thấy lượt dựng 3D hoặc bạn không có quyền truy cập.');
        err.status = 404;
        return next(err);
      }

      if (scanService.cancelJob(job.id)) {
        setFlash(req, 'success', 'Đã hủy lượt dựng 3D.');
      } else {
        setFlash(req, 'error', 'Lượt dựng 3D này đã kết thúc nên không thể hủy.');
      }
      res.redirect(`/artisan/products/${productId}/edit#model-3d`);
    } catch (err) {
      next(err);
    }
  },

  latestScanJson(req, res, next) {
    try {
      const userId = req.session.user.id;
      const productId = parseInt(req.params.id, 10);

      res.set('Cache-Control', 'no-store');
      const product = Product.findByIdAndArtisanId(productId, userId);
      if (!product) {
        return res.status(404).json({ error: 'Không tìm thấy tác phẩm hoặc bạn không có quyền truy cập.' });
      }
      return res.json({ scan: scanService.toPublic(ModelScanJob.findLatestByProduct(productId)) });
    } catch (err) {
      next(err);
    }
  }
};

module.exports = artisanController;
