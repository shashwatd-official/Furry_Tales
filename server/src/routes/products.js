const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { listProducts } = require('../controllers/products.controller');

const router = express.Router();

// All product browsing requires authentication (any role)
router.use(requireAuth);

// GET /api/products — list active products
router.get('/', listProducts);

module.exports = router;
