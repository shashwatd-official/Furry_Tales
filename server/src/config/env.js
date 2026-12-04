/**
 * Environment configuration validator.
 *
 * Exports a pure function validateEnv(env) that returns an array of problem strings.
 * Returns an empty array if all checks pass.
 *
 * Rules:
 * - Always requires DATABASE_URL and JWT_SECRET.
 * - In production (NODE_ENV === 'production'):
 *   - JWT_SECRET must be at least 32 characters long.
 *   - FRONTEND_URL must start with "https://".
 *   - COOKIE_SAMESITE (if set) must be one of: 'lax', 'strict', 'none'.
 * - NEVER prints or includes secret values in problem messages.
 *
 * @param {object} [env=process.env]
 * @returns {string[]} array of problem descriptions
 */
function validateEnv(env = process.env) {
  const problems = [];

  // Always required
  if (!env.DATABASE_URL || typeof env.DATABASE_URL !== 'string' || !env.DATABASE_URL.trim()) {
    problems.push('DATABASE_URL is required but missing or empty.');
  }

  if (!env.JWT_SECRET || typeof env.JWT_SECRET !== 'string' || !env.JWT_SECRET.trim()) {
    problems.push('JWT_SECRET is required but missing or empty.');
  }

  // Production-only requirements
  if (env.NODE_ENV === 'production') {
    if (env.JWT_SECRET && typeof env.JWT_SECRET === 'string' && env.JWT_SECRET.length < 32) {
      problems.push('JWT_SECRET must be at least 32 characters in production.');
    }

    if (!env.FRONTEND_URL || typeof env.FRONTEND_URL !== 'string' || !env.FRONTEND_URL.startsWith('https://')) {
      problems.push('FRONTEND_URL must start with "https://" in production.');
    }

    if (env.COOKIE_SAMESITE) {
      const sameSite = String(env.COOKIE_SAMESITE).trim().toLowerCase();
      if (!['lax', 'strict', 'none'].includes(sameSite)) {
        problems.push(`COOKIE_SAMESITE must be one of: lax, strict, none (received invalid value).`);
      }
    }
  }

  return problems;
}

module.exports = { validateEnv };
