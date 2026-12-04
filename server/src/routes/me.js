const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { locationLimiter } = require('../middleware/rateLimits');
const { updateMyLocation } = require('../controllers/me.controller');

const router = express.Router();

// PATCH /api/me/location (requireAuth + requireRole('adopter'), 10/hr per user)
router.patch('/location', requireAuth, requireRole('adopter'), locationLimiter, updateMyLocation);

module.exports = router;
