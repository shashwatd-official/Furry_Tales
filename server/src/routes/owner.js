const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const {
  listCenters,
  approveCenter,
  rejectCenter,
  suspendCenter,
  reinstateCenter,
  getDocument,
} = require('../controllers/owner.controller');
const {
  listOwnerProducts,
  createOwnerProduct,
  updateOwnerProduct,
  archiveOwnerProduct,
  uploadOwnerProductImage,
} = require('../controllers/ownerProduct.controller');
const {
  listOwnerOrders,
  updateOwnerOrderStatus,
} = require('../controllers/ownerOrders.controller');
const { singleProductImageUpload } = require('../utils/imageUpload');

const router = express.Router();

// All routes under /api/owner/* require authentication and the 'owner' role.
// 401 if not logged in, 403 if wrong role.
router.use(requireAuth, requireRole('owner'));

// ── Centers ──────────────────────────────────────────────────────────────────
router.get('/centers', listCenters);
router.get('/centers/:id/document', getDocument);
router.patch('/centers/:id/approve', approveCenter);
router.patch('/centers/:id/reject', rejectCenter);
router.patch('/centers/:id/suspend', suspendCenter);
router.patch('/centers/:id/reinstate', reinstateCenter);

// ── Products (Phase 7) ──────────────────────────────────────────────────────
router.get('/products', listOwnerProducts);
router.post('/products', createOwnerProduct);
router.patch('/products/:id', updateOwnerProduct);
router.delete('/products/:id', archiveOwnerProduct);
router.post('/products/:id/image', singleProductImageUpload, uploadOwnerProductImage);

// ── Orders (Phase 7) ────────────────────────────────────────────────────────
router.get('/orders', listOwnerOrders);
router.patch('/orders/:id/status', updateOwnerOrderStatus);

module.exports = router;
