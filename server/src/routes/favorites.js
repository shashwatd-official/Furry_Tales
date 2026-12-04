'use strict';

const router = require('express').Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const { favoritesLimiter } = require('../middleware/rateLimits');
const {
  getFavorites,
  addFavorite,
  removeFavorite,
} = require('../controllers/favorites.controller');

// Only adopters have favorites
const adopterOnly = [requireAuth, requireRole('adopter')];

router.get('/', adopterOnly, getFavorites);
router.post('/:animalId', adopterOnly, favoritesLimiter, addFavorite);
router.delete('/:animalId', adopterOnly, favoritesLimiter, removeFavorite);

module.exports = router;
