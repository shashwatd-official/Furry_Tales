'use strict';

const prisma = require('../config/db');
const { haversineKm } = require('../utils/distance');
const { animalIdParamSchema } = require('../validators/favorites.validators');

/**
 * Coordinate validator matching animals.controller.js
 */
function isValidCoord(lat, lon) {
  if (lat === null || lat === undefined || lon === null || lon === undefined) {
    return false;
  }
  const nLat = Number(lat);
  const nLon = Number(lon);
  if (isNaN(nLat) || isNaN(nLon)) return false;
  return nLat >= -90 && nLat <= 90 && nLon >= -180 && nLon <= 180;
}

/**
 * GET /api/favorites
 * List current adopter's visible favorites (up to 200).
 * Sorted by favorite created_at desc, ties by favorite id asc.
 * Computes distance same as GET /api/animals.
 * Calculates unavailable_count = total saved - visible saved (never < 0).
 */
async function getFavorites(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  const userId = req.user.id;

  // Total saved favorites by this adopter (visible + hidden)
  const totalSaved = await prisma.favorite.count({
    where: { user_id: userId },
  });

  // Query visible favorites up to 200
  // Visibility: animal.status = 'available' AND center.status = 'approved'
  const favorites = await prisma.favorite.findMany({
    where: {
      user_id: userId,
      animal: {
        status: 'available',
        center: {
          status: 'approved',
        },
      },
    },
    take: 200,
    orderBy: [
      { created_at: 'desc' },
      { id: 'asc' },
    ],
    select: {
      id: true,
      created_at: true,
      animal: {
        select: {
          id: true,
          name: true,
          category: true,
          age_months: true,
          gender: true,
          size: true,
          center: {
            select: {
              name: true,
              city: true,
              latitude: true,
              longitude: true,
            },
          },
          photos: {
            select: { url: true },
            take: 1,
            orderBy: { position: 'asc' },
          },
        },
      },
    },
  });

  // Total visible favorites
  const totalVisible = await prisma.favorite.count({
    where: {
      user_id: userId,
      animal: {
        status: 'available',
        center: {
          status: 'approved',
        },
      },
    },
  });

  const unavailable_count = Math.max(0, totalSaved - totalVisible);

  // User location check
  const userLat = req.user?.latitude;
  const userLon = req.user?.longitude;
  const userHasLocation = isValidCoord(userLat, userLon);

  // Map to exact list card fields
  const animals = favorites.map((f) => {
    const a = f.animal;
    let distance_km = null;
    const centerLat = a.center?.latitude;
    const centerLon = a.center?.longitude;

    if (userHasLocation && isValidCoord(centerLat, centerLon)) {
      const d = haversineKm(
        Number(userLat),
        Number(userLon),
        Number(centerLat),
        Number(centerLon)
      );
      distance_km = Math.round(d * 10) / 10;
    }

    return {
      id: a.id,
      name: a.name,
      category: a.category,
      age_months: a.age_months,
      gender: a.gender,
      size: a.size,
      photo_url: a.photos[0]?.url ?? null,
      distance_km,
      center_name: a.center?.name ?? '',
      center_city: a.center?.city ?? '',
    };
  });

  return res.status(200).json({
    animals,
    unavailable_count,
    has_location: userHasLocation,
  });
}

/**
 * POST /api/favorites/:animalId
 * Add an animal to the adopter's favorites.
 * Validates UUID. Enforces animal visibility rule (404 if missing or not visible).
 * Uses DB unique constraint (P2002) for idempotency.
 */
async function addFavorite(req, res) {
  const parsed = animalIdParamSchema.safeParse(req.params.animalId);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid animal ID.' });
  }

  const animalId = parsed.data;

  // VISIBILITY RULE: status 'available' AND center.status 'approved'
  const animal = await prisma.animal.findFirst({
    where: {
      id: animalId,
      status: 'available',
      center: {
        status: 'approved',
      },
    },
    select: { id: true },
  });

  if (!animal) {
    return res.status(404).json({ error: 'Animal not found' });
  }

  try {
    await prisma.favorite.create({
      data: {
        user_id: req.user.id,
        animal_id: animalId,
      },
    });
  } catch (err) {
    if (err.code === 'P2002') {
      // Already favorited — idempotent success
    } else {
      throw err;
    }
  }

  return res.status(200).json({ favorited: true });
}

/**
 * DELETE /api/favorites/:animalId
 * Remove an animal from the adopter's favorites.
 * Validates UUID.
 * Works even if animal is hidden/removed.
 * deleteMany scoped to req.user.id.
 */
async function removeFavorite(req, res) {
  const parsed = animalIdParamSchema.safeParse(req.params.animalId);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid animal ID.' });
  }

  const animalId = parsed.data;

  await prisma.favorite.deleteMany({
    where: {
      user_id: req.user.id,
      animal_id: animalId,
    },
  });

  return res.status(200).json({ favorited: false });
}

module.exports = {
  getFavorites,
  addFavorite,
  removeFavorite,
};

