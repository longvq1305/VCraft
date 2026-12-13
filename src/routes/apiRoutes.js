const express = require('express');
const router = express.Router();
const apiController = require('../controllers/apiController');
const { requireAuth, requireRole, requireApprovedArtisan } = require('../middleware/auth');
const { validateCsrf } = require('../middleware/csrf');
const { apiReadLimiter, searchSuggestLimiter } = require('../middleware/rateLimiter');
const imageService = require('../services/imageService');

const requireAdmin = [requireAuth, requireRole('admin')];
const requireBuyer = [requireAuth, requireRole('buyer')];

router.use(apiReadLimiter);

// Public read endpoints
router.get('/products', apiController.listProducts);
router.get('/workshops', apiController.listWorkshops);
router.get('/search/suggest', searchSuggestLimiter, apiController.searchSuggest);

// Admin mutation endpoints
router.patch('/admin/artisans/:id(\\d+)/status', requireAdmin, apiController.updateArtisanStatus);
router.delete('/admin/news/:id(\\d+)', requireAdmin, apiController.deleteNews);

// Artisan mutation endpoints
router.post(
  '/artisan/products/:id(\\d+)/steps',
  requireApprovedArtisan,
  imageService.uploadStepImage,
  validateCsrf,
  apiController.addProductStep
);
router.put(
  '/artisan/products/:id(\\d+)/steps/:stepId(\\d+)',
  requireApprovedArtisan,
  imageService.uploadStepImage,
  validateCsrf,
  apiController.updateProductStep
);
router.delete('/artisan/products/:id(\\d+)/steps/:stepId(\\d+)', requireApprovedArtisan, apiController.deleteProductStep);
router.delete('/artisan/products/:id(\\d+)/images/:imageId(\\d+)', requireApprovedArtisan, apiController.deleteProductImage);
router.delete('/artisan/profile/gallery', requireApprovedArtisan, apiController.deleteProfileGalleryImage);

// Quote workflow mutation endpoints
router.post('/quotes/:id(\\d+)/send', requireBuyer, apiController.sendQuote);
router.post('/quotes/:id(\\d+)/bids', requireApprovedArtisan, apiController.submitQuoteBid);
router.post('/quotes/:id(\\d+)/accept', requireBuyer, apiController.acceptQuoteBid);
router.post('/quotes/:id(\\d+)/start', requireApprovedArtisan, apiController.startQuoteProduction);
router.post('/quotes/:id(\\d+)/deliver', requireApprovedArtisan, apiController.deliverQuote);

module.exports = router;
