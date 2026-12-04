const path = require('path');
// Load environment variables from the root .env file
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');

const { validateEnv } = require('./config/env');
const { globalLimiter } = require('./middleware/rateLimits');

// ── Startup environment check ─────────────────────────────────────────────────
const envProblems = validateEnv(process.env);
if (envProblems.length > 0) {
  console.error('Environment validation failed with the following problems:');
  for (const problem of envProblems) {
    console.error(` - ${problem}`);
  }
  process.exit(1);
}

const healthRoutes = require('./routes/health');
const authRoutes = require('./routes/auth');
const ownerRoutes = require('./routes/owner');
const centerRoutes = require('./routes/center');
const animalsRoutes = require('./routes/animals');
const meRoutes = require('./routes/me');
const applicationsRoutes = require('./routes/applications');
const favoritesRoutes = require('./routes/favorites');
const productsRoutes = require('./routes/products');
const ordersRoutes = require('./routes/orders');

const app = express();
const PORT = process.env.PORT || 5000;

// ── Security Headers & Proxy Configuration ────────────────────────────────────
app.use(helmet());
app.disable('x-powered-by');

// TRUST_PROXY: whole number from 0 to 3 (default 0).
// Sets app.set('trust proxy', n) so req.ip reflects the real visitor IP behind a reverse proxy.
// A wrong value makes every visitor share one rate limit (if 0 behind proxy)
// or lets client headers be spoofed (if set too high).
// It will be set to 1 on the live host.
const trustProxyVal = parseInt(process.env.TRUST_PROXY || '0', 10);
const trustProxy = (Number.isInteger(trustProxyVal) && trustProxyVal >= 0 && trustProxyVal <= 3) ? trustProxyVal : 0;
app.set('trust proxy', trustProxy);

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true, // required for cookies
}));
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use(cookieParser());

// ── Rate Limiting (Global Safety Net) ─────────────────────────────────────────
app.use('/api', globalLimiter);

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/owner', ownerRoutes);
app.use('/api/center', centerRoutes);
app.use('/api/animals', animalsRoutes);
app.use('/api/me', meRoutes);
app.use('/api/applications', applicationsRoutes);
app.use('/api/favorites', favoritesRoutes);
app.use('/api/products', productsRoutes);
app.use('/api/orders', ordersRoutes);

// ── Catch-all for unknown /api routes (returns 404 JSON, never HTML) ──────────
app.use('/api', (req, res) => {
  return res.status(404).json({ error: 'Not found' });
});

// ── Global error handler ──────────────────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  // Malformed JSON body
  if (err.type === 'entity.parse.failed' || (err instanceof SyntaxError && err.status === 400 && 'body' in err)) {
    return res.status(400).json({ error: "That request couldn't be read." });
  }

  // Payload too large (body over 100kb limit)
  if (err.type === 'entity.too.large' || err.status === 413 || err.statusCode === 413) {
    return res.status(413).json({ error: 'That request is too large.' });
  }

  // Multer errors
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'File is too large. Maximum size is 5 MB.' });
  }
  if (err.name === 'MulterError') {
    return res.status(400).json({ error: err.message });
  }

  // Zod validation errors
  if (err.name === 'ZodError' || Array.isArray(err.issues)) {
    const msg = err.issues.map((i) => i.message).join('; ');
    return res.status(400).json({ error: msg });
  }

  // Do NOT leak stack traces or internal details to the client
  console.error('Unhandled error:', err.message);
  return res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

// ── Start server ──────────────────────────────────────────────────────────────
if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

module.exports = app;
