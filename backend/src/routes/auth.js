/**
 * routes/auth.js — Registration, login, logout, current-user endpoint.
 */

const express = require('express');
const userService = require('../services/userService');
const { requireAuth, extractToken } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');
const { validateBody } = require('../middleware/validate');
const { sanitizeUser } = require('../utils/helpers');

const router = express.Router();

/**
 * POST /api/auth/register
 * Create an account and return a session token.
 */
router.post(
  '/register',
  authLimiter,
  validateBody({
    username: { type: 'string', required: true, minLength: 3, maxLength: 24 },
    email: { type: 'string', required: true, maxLength: 120 },
    password: { type: 'string', required: true, minLength: 8, maxLength: 128 },
    displayName: { type: 'string', maxLength: 50 },
  }),
  (req, res, next) => {
    try {
      const { username, email, password, displayName } = req.body;
      const result = userService.register({ username, email, password, displayName });
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /api/auth/login
 * Exchange credentials for a session token.
 */
router.post(
  '/login',
  authLimiter,
  validateBody({
    username: { type: 'string', required: true },
    password: { type: 'string', required: true },
  }),
  (req, res, next) => {
    try {
      const { username, password } = req.body;
      const result = userService.login({
        username,
        password,
        userAgent: req.headers['user-agent'] || '',
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /api/auth/logout
 * Invalidate the current session token.
 */
router.post('/logout', requireAuth, (req, res, next) => {
  try {
    userService.logout(extractToken(req));
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/auth/me
 * Return the authenticated user.
 */
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

module.exports = router;
