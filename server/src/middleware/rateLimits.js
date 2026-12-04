const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

/**
 * MemoryStore note:
 * Uses express-rate-limit's default in-memory store.
 * Rate limit counters reset whenever the server restarts and are NOT shared
 * between multiple server instances or cluster workers.
 */

/**
 * Base configuration for Furry Tales rate limits.
 */
const RATE_LIMIT_CONFIG = {
  loginEmail: { max: 8, windowMs: 15 * 60 * 1000 },
  loginIp: { max: 30, windowMs: 15 * 60 * 1000 },
  signup: { max: 5, windowMs: 60 * 60 * 1000 },
  applications: { max: 10, windowMs: 60 * 60 * 1000 },
  orders: { max: 10, windowMs: 60 * 60 * 1000 },
  location: { max: 10, windowMs: 60 * 60 * 1000 },
  favorites: { max: 120, windowMs: 60 * 60 * 1000 },
  global: { max: 300, windowMs: 15 * 60 * 1000 },
};

/**
 * Standard 429 error response body.
 */
const RATE_LIMIT_MESSAGE = {
  error: 'Too many attempts. Please wait a few minutes and try again.',
};

/**
 * Calculates rate limit multiplier from environment.
 * Development helper only: integer between 1 and 100 (default 1).
 * STRICTLY IGNORED in production (NODE_ENV === 'production').
 *
 * @param {object} [env=process.env]
 * @returns {number}
 */
function getRateLimitMultiplier(env = process.env) {
  if (env.NODE_ENV === 'production') {
    return 1;
  }
  const raw = env.RATE_LIMIT_MULTIPLIER;
  if (!raw) return 1;
  const num = parseInt(raw, 10);
  if (Number.isInteger(num) && num >= 1 && num <= 100) {
    return num;
  }
  return 1;
}

/**
 * Login key generator for (IP, email) pair.
 * key = ip + "|" + the trimmed lowercased email (or just ip if missing or not string).
 * Capped at 150 characters.
 * Uses IPv6-safe helper ipKeyGenerator.
 *
 * @param {import('express').Request} req
 * @returns {string}
 */
function loginEmailKeyGenerator(req) {
  const ip = ipKeyGenerator(req.ip || '');
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const key = email ? `${ip}|${email}` : ip;
  return key.slice(0, 150);
}

/**
 * User-based key generator for authenticated endpoints.
 * Sits after requireAuth and uses user.id as key.
 * Falls back to IP if req.user is absent.
 *
 * @param {import('express').Request} req
 * @returns {string}
 */
function userKeyGenerator(req) {
  if (req.user?.id) {
    return String(req.user.id);
  }
  return ipKeyGenerator(req.ip || '');
}

/**
 * Factory to create rate limiters with standard Furry Tales configuration.
 *
 * @param {object} options
 * @returns {import('express').RequestHandler}
 */
function createLimiter(options = {}) {
  const baseLimit = options.limit ?? options.max ?? 10;
  const multiplier = options.applyMultiplier === false ? 1 : getRateLimitMultiplier();
  const limit = baseLimit * multiplier;

  const { max, applyMultiplier, ...rest } = options;

  return rateLimit({
    standardHeaders: true,
    legacyHeaders: false,
    statusCode: 429,
    message: RATE_LIMIT_MESSAGE,
    ...rest,
    limit,
  });
}

// ── Rate limiter instances ───────────────────────────────────────────────────

// Global safety net: 300 req / 15m per IP
const globalLimiter = createLimiter({
  windowMs: RATE_LIMIT_CONFIG.global.windowMs,
  limit: RATE_LIMIT_CONFIG.global.max,
});

// Login per IP: 30 failed attempts / 15m
const loginIpLimiter = createLimiter({
  windowMs: RATE_LIMIT_CONFIG.loginIp.windowMs,
  limit: RATE_LIMIT_CONFIG.loginIp.max,
  skipSuccessfulRequests: true,
});

// Login per (IP, email): 8 failed attempts / 15m
const loginEmailLimiter = createLimiter({
  windowMs: RATE_LIMIT_CONFIG.loginEmail.windowMs,
  limit: RATE_LIMIT_CONFIG.loginEmail.max,
  keyGenerator: loginEmailKeyGenerator,
  skipSuccessfulRequests: true,
});

// Signup: 5 req / hour per IP (runs before multer and validation)
const signupLimiter = createLimiter({
  windowMs: RATE_LIMIT_CONFIG.signup.windowMs,
  limit: RATE_LIMIT_CONFIG.signup.max,
});

// Applications: 10 / hour per user
const applicationLimiter = createLimiter({
  windowMs: RATE_LIMIT_CONFIG.applications.windowMs,
  limit: RATE_LIMIT_CONFIG.applications.max,
  keyGenerator: userKeyGenerator,
});

// Orders: 10 / hour per user
const orderLimiter = createLimiter({
  windowMs: RATE_LIMIT_CONFIG.orders.windowMs,
  limit: RATE_LIMIT_CONFIG.orders.max,
  keyGenerator: userKeyGenerator,
});

// Location: 10 / hour per user
const locationLimiter = createLimiter({
  windowMs: RATE_LIMIT_CONFIG.location.windowMs,
  limit: RATE_LIMIT_CONFIG.location.max,
  keyGenerator: userKeyGenerator,
});

// Favorites (add and remove): 120 / hour per user
const favoritesLimiter = createLimiter({
  windowMs: RATE_LIMIT_CONFIG.favorites.windowMs,
  limit: RATE_LIMIT_CONFIG.favorites.max,
  keyGenerator: userKeyGenerator,
});

module.exports = {
  RATE_LIMIT_CONFIG,
  RATE_LIMIT_MESSAGE,
  getRateLimitMultiplier,
  loginEmailKeyGenerator,
  userKeyGenerator,
  createLimiter,
  globalLimiter,
  loginIpLimiter,
  loginEmailLimiter,
  signupLimiter,
  applicationLimiter,
  orderLimiter,
  locationLimiter,
  favoritesLimiter,
};
