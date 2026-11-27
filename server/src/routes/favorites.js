'use strict';

const router = require('express').Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const {
  getFavorites,
  addFavorite,
  removeFavorite,
} = require('../controllers/favorites.controller');

// Only adopters have favorites
const adopterOnly = [requireAuth, requireRole('adopter')];

router.get('/', adopterOnly, getFavorites);
router.post('/:animalId', adopterOnly, addFavorite);
router.delete('/:animalId', adopterOnly, removeFavorite);

module.exports = router;

