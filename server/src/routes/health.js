const express = require('express');
const prisma = require('../config/db');

const router = express.Router();

// GET /api/health - returns only status and database connectivity and nothing sensitive
router.get('/health', async (req, res) => {
  try {
    // Check database connection by executing a simple query
    await prisma.$queryRaw`SELECT 1`;
    return res.status(200).json({
      status: 'ok',
      database: 'connected',
    });
  } catch (error) {
    console.error('Health check DB error:', error.message);
    return res.status(503).json({
      status: 'error',
      database: 'disconnected',
    });
  }
});

module.exports = router;
