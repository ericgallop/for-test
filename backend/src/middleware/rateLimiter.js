/**
 * rateLimiter.js — In-memory sliding-window rate limiter.
 * Suitable for a single-process deployment; swap for Redis in production.
 */

const config = require('../config');

const buckets = new Map();

function cleanup(now, windowMs) {
  // Periodically prune stale buckets to bound memory.
  if (buckets.size > 10000) {
    for (const [key, entry] of buckets) {
      if (now - entry.windowStart > windowMs * 2) {
        buckets.delete(key);
      }
    }
  }
}

/**
 * Create a rate-limiting middleware.
 * @param {object} options - { windowMs, maxRequests, keyPrefix }
 */
function createRateLimiter(options = {}) {
  const windowMs = options.windowMs || config.rateLimit.windowMs;
  const maxRequests = options.maxRequests || config.rateLimit.maxRequests;
  const keyPrefix = options.keyPrefix || 'global';

  return function rateLimiter(req, res, next) {
    const now = Date.now();
    const key = `${keyPrefix}:${req.ip || 'unknown'}`;

    let entry = buckets.get(key);
    if (!entry || now - entry.windowStart >= windowMs) {
      entry = { windowStart: now, count: 0 };
      buckets.set(key, entry);
    }

    entry.count += 1;
    cleanup(now, windowMs);

    const remaining = Math.max(0, maxRequests - entry.count);
    res.set('X-RateLimit-Limit', String(maxRequests));
    res.set('X-RateLimit-Remaining', String(remaining));

    if (entry.count > maxRequests) {
      const retryAfter = Math.ceil((entry.windowStart + windowMs - now) / 1000);
      res.set('Retry-After', String(retryAfter));
      return res.status(429).json({
        error: 'Too many requests, please slow down',
        retryAfterSeconds: retryAfter,
      });
    }

    return next();
  };
}

/** Stricter limiter for auth endpoints to slow brute-force attempts. */
const authLimiter = createRateLimiter({
  windowMs: config.rateLimit.authWindowMs,
  maxRequests: config.rateLimit.authMaxRequests,
  keyPrefix: 'auth',
});

/** Default API-wide limiter. */
const apiLimiter = createRateLimiter({ keyPrefix: 'api' });

module.exports = { createRateLimiter, authLimiter, apiLimiter };
