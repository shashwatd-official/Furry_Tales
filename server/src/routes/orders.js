const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { orderLimiter } = require('../middleware/rateLimits');
const { placeOrder, getMyOrders } = require('../controllers/orders.controller');

const router = express.Router();

// All order routes require authentication
router.use(requireAuth);

// POST /api/orders — place an order (adopter only, 10/hr per user)
router.post('/', requireRole('adopter'), orderLimiter, placeOrder);

// GET /api/orders/mine — list own orders (adopter only)
router.get('/mine', requireRole('adopter'), getMyOrders);

module.exports = router;
