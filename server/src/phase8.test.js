/**
 * Phase 8A Security & Hardening Tests
 * Uses only node:test and node:assert.
 */
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const sharp = require('sharp');

const { processImage, ImageError } = require('./utils/imageProcessing');
const {
  RATE_LIMIT_CONFIG,
  createLimiter,
  loginEmailKeyGenerator,
  getRateLimitMultiplier,
} = require('./middleware/rateLimits');
const { validateEnv } = require('./config/env');
const { computeLineTotal } = require('./controllers/orders.controller');

// ── 8(a): Image helper tests ──────────────────────────────────────────────────
describe('Phase 8A — processImage helper', () => {
  it('three garbage bytes [255, 216, 255] throw ImageError', async () => {
    const corruptBuffer = Buffer.from([255, 216, 255]);
    await assert.rejects(
      async () => {
        await processImage(corruptBuffer);
      },
      (err) => {
        assert.ok(err instanceof ImageError, 'Error must be an instance of ImageError');
        return true;
      }
    );
  });

  it('wide PNG (3000x100) is re-encoded to WebP at most 1600px wide', async () => {
    const widePng = await sharp({
      create: { width: 3000, height: 100, channels: 3, background: '#888' },
    })
      .png()
      .toBuffer();

    const webpBuffer = await processImage(widePng);
    const meta = await sharp(webpBuffer).metadata();

    assert.equal(meta.format, 'webp', 'Output format must be webp');
    assert.ok(meta.width <= 1600, `Width ${meta.width} must be <= 1600`);
    assert.equal(meta.width, 1600, 'Longest side must be resized to exactly 1600');
  });

  it('100x100 image stays 100x100 (never upscaled)', async () => {
    const smallPng = await sharp({
      create: { width: 100, height: 100, channels: 3, background: '#888' },
    })
      .png()
      .toBuffer();

    const webpBuffer = await processImage(smallPng);
    const meta = await sharp(webpBuffer).metadata();

    assert.equal(meta.format, 'webp', 'Output format must be webp');
    assert.equal(meta.width, 100, 'Width must remain 100 (no upscaling)');
    assert.equal(meta.height, 100, 'Height must remain 100 (no upscaling)');
  });

  it('strips EXIF metadata from uploaded JPEG', async () => {
    const jpegWithExif = await sharp({
      create: { width: 200, height: 200, channels: 3, background: '#888' },
    })
      .jpeg()
      .withExif({
        IFD0: {
          Copyright: 'Furry Tales Test',
          ImageDescription: 'Private photo metadata',
        },
      })
      .toBuffer();

    const inputMeta = await sharp(jpegWithExif).metadata();
    assert.ok(inputMeta.exif, 'Test fixture JPEG must contain EXIF metadata');

    const webpBuffer = await processImage(jpegWithExif);
    const outputMeta = await sharp(webpBuffer).metadata();

    assert.equal(outputMeta.format, 'webp', 'Output format must be webp');
    assert.equal(outputMeta.exif, undefined, 'Output image must not contain EXIF metadata');
  });
});

// ── 8(b): Rate limit tests ───────────────────────────────────────────────────
describe('Phase 8A — Rate limits', () => {
  it('exported config holds the expected values', () => {
    assert.equal(RATE_LIMIT_CONFIG.loginEmail.max, 8);
    assert.equal(RATE_LIMIT_CONFIG.loginEmail.windowMs, 15 * 60 * 1000);

    assert.equal(RATE_LIMIT_CONFIG.loginIp.max, 30);
    assert.equal(RATE_LIMIT_CONFIG.loginIp.windowMs, 15 * 60 * 1000);

    assert.equal(RATE_LIMIT_CONFIG.signup.max, 5);
    assert.equal(RATE_LIMIT_CONFIG.signup.windowMs, 60 * 60 * 1000);

    assert.equal(RATE_LIMIT_CONFIG.applications.max, 10);
    assert.equal(RATE_LIMIT_CONFIG.applications.windowMs, 60 * 60 * 1000);

    assert.equal(RATE_LIMIT_CONFIG.orders.max, 10);
    assert.equal(RATE_LIMIT_CONFIG.orders.windowMs, 60 * 60 * 1000);

    assert.equal(RATE_LIMIT_CONFIG.location.max, 10);
    assert.equal(RATE_LIMIT_CONFIG.location.windowMs, 60 * 60 * 1000);

    assert.equal(RATE_LIMIT_CONFIG.favorites.max, 120);
    assert.equal(RATE_LIMIT_CONFIG.favorites.windowMs, 60 * 60 * 1000);

    assert.equal(RATE_LIMIT_CONFIG.global.max, 300);
    assert.equal(RATE_LIMIT_CONFIG.global.windowMs, 15 * 60 * 1000);
  });

  it('throwaway Express app with max 2 returns 429 on 3rd request and keeps separate counters', async () => {
    const origMultiplier = process.env.RATE_LIMIT_MULTIPLIER;
    const origNodeEnv = process.env.NODE_ENV;
    delete process.env.RATE_LIMIT_MULTIPLIER;
    process.env.NODE_ENV = 'test';

    const app = express();
    const testLimiter = createLimiter({
      limit: 2,
      windowMs: 60 * 1000,
      keyGenerator: (req) => req.headers['x-test-key'] || 'default',
    });
    app.get('/test-limit', testLimiter, (req, res) => res.json({ ok: true }));

    async function sendWithKey(port, key) {
      const res = await fetch(`http://127.0.0.1:${port}/test-limit`, {
        headers: { 'x-test-key': key },
      });
      const body = await res.json();
      return {
        status: res.status,
        body,
        headers: Object.fromEntries(res.headers.entries()),
      };
    }

    const server = app.listen(0);
    try {
      const port = server.address().port;

      // Key A: 200, 200, then 429
      const a1 = await sendWithKey(port, 'A');
      assert.equal(a1.status, 200);

      const a2 = await sendWithKey(port, 'A');
      assert.equal(a2.status, 200);

      const a3 = await sendWithKey(port, 'A');
      assert.equal(a3.status, 429);
      assert.deepEqual(a3.body, {
        error: 'Too many attempts. Please wait a few minutes and try again.',
      });
      assert.ok(a3.headers['retry-after'], 'Response must have Retry-After header');

      // Key B: independent counter -> 200, 200, then 429
      const b1 = await sendWithKey(port, 'B');
      assert.equal(b1.status, 200);

      const b2 = await sendWithKey(port, 'B');
      assert.equal(b2.status, 200);

      const b3 = await sendWithKey(port, 'B');
      assert.equal(b3.status, 429);

      // Key C: fresh counter -> 200
      const c1 = await sendWithKey(port, 'C');
      assert.equal(c1.status, 200);

      // Key A: still limited -> 429
      const a4 = await sendWithKey(port, 'A');
      assert.equal(a4.status, 429);
    } finally {
      await new Promise((resolve) => server.close(resolve));
      if (origMultiplier === undefined) {
        delete process.env.RATE_LIMIT_MULTIPLIER;
      } else {
        process.env.RATE_LIMIT_MULTIPLIER = origMultiplier;
      }
      if (origNodeEnv === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = origNodeEnv;
      }
    }
  });

  it('login key function distinguishes emails from same IP and IPs for same email', () => {
    const key1 = loginEmailKeyGenerator({ ip: '192.168.1.50', body: { email: 'userA@test.com' } });
    const key2 = loginEmailKeyGenerator({ ip: '192.168.1.50', body: { email: 'userB@test.com' } });
    assert.notEqual(key1, key2, 'Two different emails from same IP must have different keys');

    const key3 = loginEmailKeyGenerator({ ip: '192.168.1.51', body: { email: 'userA@test.com' } });
    assert.notEqual(key1, key3, 'Same email from two different IPs must have different keys');

    // Missing email falls back to IP
    const keyNoEmail = loginEmailKeyGenerator({ ip: '192.168.1.50' });
    assert.equal(keyNoEmail, '192.168.1.50');

    // Email is trimmed and lowercased
    const keyNormalized = loginEmailKeyGenerator({ ip: '192.168.1.50', body: { email: '  UserA@Test.COM  ' } });
    assert.equal(key1, keyNormalized);
  });

  it('RATE_LIMIT_MULTIPLIER applies outside production and is ignored in production', () => {
    // In production, always 1 regardless of multiplier
    assert.equal(getRateLimitMultiplier({ NODE_ENV: 'production', RATE_LIMIT_MULTIPLIER: '10' }), 1);
    assert.equal(getRateLimitMultiplier({ NODE_ENV: 'production', RATE_LIMIT_MULTIPLIER: '100' }), 1);

    // Outside production, multiplier is applied
    assert.equal(getRateLimitMultiplier({ NODE_ENV: 'development', RATE_LIMIT_MULTIPLIER: '5' }), 5);
    assert.equal(getRateLimitMultiplier({ NODE_ENV: 'test', RATE_LIMIT_MULTIPLIER: '10' }), 10);

    // Default is 1 when missing or invalid
    assert.equal(getRateLimitMultiplier({ NODE_ENV: 'development' }), 1);
    assert.equal(getRateLimitMultiplier({ NODE_ENV: 'development', RATE_LIMIT_MULTIPLIER: 'invalid' }), 1);
    assert.equal(getRateLimitMultiplier({ NODE_ENV: 'development', RATE_LIMIT_MULTIPLIER: '0' }), 1);
    assert.equal(getRateLimitMultiplier({ NODE_ENV: 'development', RATE_LIMIT_MULTIPLIER: '101' }), 1);
  });
});

// ── 8(c): validateEnv tests ──────────────────────────────────────────────────
describe('Phase 8A — validateEnv', () => {
  it('missing JWT_SECRET is a problem in any environment', () => {
    const problemsDev = validateEnv({ DATABASE_URL: 'postgres://localhost/db', NODE_ENV: 'development' });
    assert.ok(problemsDev.some((p) => p.includes('JWT_SECRET')));

    const problemsProd = validateEnv({
      DATABASE_URL: 'postgres://localhost/db',
      FRONTEND_URL: 'https://furrytales.example.com',
      NODE_ENV: 'production',
    });
    assert.ok(problemsProd.some((p) => p.includes('JWT_SECRET')));
  });

  it('in production, short JWT_SECRET, http:// FRONTEND_URL and weird COOKIE_SAMESITE are problems', () => {
    const env = {
      DATABASE_URL: 'postgres://prod/db',
      JWT_SECRET: 'short_secret', // 12 chars < 32
      FRONTEND_URL: 'http://insecure.example.com', // not https://
      COOKIE_SAMESITE: 'weird',
      NODE_ENV: 'production',
    };

    const problems = validateEnv(env);
    assert.ok(problems.some((p) => p.includes('at least 32 characters')));
    assert.ok(problems.some((p) => p.includes('https://')));
    assert.ok(problems.some((p) => p.includes('COOKIE_SAMESITE must be one of')));
  });

  it('valid production configuration returns no problems', () => {
    const validProd = {
      DATABASE_URL: 'postgres://prod/db',
      JWT_SECRET: 'this-is-a-very-long-production-jwt-secret-with-more-than-32-chars',
      FRONTEND_URL: 'https://furrytales.example.com',
      COOKIE_SAMESITE: 'lax',
      NODE_ENV: 'production',
    };

    const problems = validateEnv(validProd);
    assert.equal(problems.length, 0, `Expected 0 problems, got: ${JSON.stringify(problems)}`);
  });
});

// ── 8(d): computeLineTotal tests ─────────────────────────────────────────────
describe('Phase 8A — computeLineTotal', () => {
  it('("199.99", 3) gives "599.97"', () => {
    assert.equal(computeLineTotal('199.99', 3), '599.97');
  });

  it('("0.10", 3) gives "0.30"', () => {
    assert.equal(computeLineTotal('0.10', 3), '0.30');
  });

  it('("0.01", 1) gives "0.01"', () => {
    assert.equal(computeLineTotal('0.01', 1), '0.01');
  });
});
