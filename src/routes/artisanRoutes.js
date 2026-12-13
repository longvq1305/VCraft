const express = require('express');
const router = express.Router();
const artisanController = require('../controllers/artisanController');
const { requireAuth, requireRole, requireApprovedArtisan } = require('../middleware/auth');
const { validateCsrf } = require('../middleware/csrf');
const imageService = require('../services/imageService');
const modelService = require('../services/modelService');
const scanService = require('../services/scanService');

// Require authentication for all artisan routes
router.use(requireAuth);

// Artisan dashboard and profile view
router.get('/dashboard', requireRole('artisan'), artisanController.dashboard);
router.get('/profile', requireRole('artisan'), artisanController.profileForm);

// Profile mutation requires approved artisan status
router.put(
  '/profile',
  requireApprovedArtisan,
  imageService.uploadProfileImages,
  validateCsrf,
  artisanController.updateProfile
);
router.delete('/profile/gallery', requireApprovedArtisan, artisanController.deleteProfileGalleryImage);

// Product management routes (approved artisans only)
router.get('/products/new', requireApprovedArtisan, artisanController.newProductForm);
router.post(
  '/products',
  requireApprovedArtisan,
  imageService.uploadProductImages,
  validateCsrf,
  artisanController.createProduct
);

router.get('/products/:id(\\d+)/edit', requireApprovedArtisan, artisanController.editProductForm);
router.put(
  '/products/:id(\\d+)',
  requireApprovedArtisan,
  imageService.uploadProductImages,
  validateCsrf,
  artisanController.updateProduct
);

router.post(
  '/products/:id(\\d+)/steps',
  requireApprovedArtisan,
  imageService.uploadStepImage,
  validateCsrf,
  artisanController.addStep
);

router.put(
  '/products/:id(\\d+)/steps/:stepId(\\d+)',
  requireApprovedArtisan,
  imageService.uploadStepImage,
  validateCsrf,
  artisanController.updateStep
);

router.delete(
  '/products/:id(\\d+)/steps/:stepId(\\d+)',
  requireApprovedArtisan,
  artisanController.deleteStep
);

router.delete(
  '/products/:id(\\d+)/images/:imageId(\\d+)',
  requireApprovedArtisan,
  artisanController.deleteImage
);

router.put(
  '/products/:id(\\d+)/model',
  requireApprovedArtisan,
  modelService.uploadProductModel,
  validateCsrf,
  artisanController.uploadModel
);

router.delete('/products/:id(\\d+)/model', requireApprovedArtisan, artisanController.deleteModel);

// Dựng 3D từ ảnh: tải multipart (CSRF kiểm sau Multer), hủy, và trạng thái job mới nhất.
router.post(
  '/products/:id(\\d+)/scans/photos',
  requireApprovedArtisan,
  scanService.uploadScanPhotos,
  validateCsrf,
  artisanController.createPhotoScan
);
router.post('/products/:id(\\d+)/scans/:scanId(\\d+)/cancel', requireApprovedArtisan, artisanController.cancelScan);
router.get('/products/:id(\\d+)/scans/latest.json', requireApprovedArtisan, artisanController.latestScanJson);

router.delete('/products/:id(\\d+)', requireApprovedArtisan, artisanController.deleteProduct);

module.exports = router;
