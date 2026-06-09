/**
 * routes/users.js — Profiles, preferences, search, rating history.
 */

const express = require('express');
const userService = require('../services/userService');
const statsService = require('../services/statsService');
const { getRatingHistory } = require('../services/ratingService');
const { requireAuth } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { ApiError } = require('../middleware/errorHandler');

const router = express.Router();

/**
 * GET /api/users/search?q=prefix
 */
router.get('/search', requireAuth, (req, res, next) => {
  try {
    const results = userService.searchUsers(req.query.q || '', 10);
    res.json({ users: results });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/users/me/preferences
 */
router.get('/me/preferences', requireAuth, (req, res, next) => {
  try {
    res.json({ preferences: userService.getPreferences(req.user.id) });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/users/me/preferences
 * Update board theme, piece set, sound, etc.
 */
router.patch('/me/preferences', requireAuth, (req, res, next) => {
  try {
    const preferences = userService.updatePreferences(req.user.id, req.body);
    res.json({ preferences });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/users/me
 * Update profile fields.
 */
router.patch(
  '/me',
  requireAuth,
  validateBody({
    displayName: { type: 'string', maxLength: 50 },
    bio: { type: 'string', maxLength: 500 },
    country: { type: 'string', maxLength: 60 },
    avatarColor: { type: 'string', pattern: /^#[0-9a-fA-F]{6}$/ },
  }),
  (req, res, next) => {
    try {
      const user = userService.updateProfile(req.user.id, req.body);
      res.json({ user });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /api/users/me/rating-history?kind=game|puzzle
 */
router.get('/me/rating-history', requireAuth, (req, res, next) => {
  try {
    const kind = req.query.kind === 'puzzle' ? 'puzzle' : 'game';
    const history = getRatingHistory(req.user.id, kind, 200);
    res.json({ kind, history });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/users/:username
 * Public profile with stats, color breakdown, and favorite openings.
 */
router.get('/:username', (req, res, next) => {
  try {
    const { username } = req.params;
    if (!/^[a-zA-Z0-9_-]{3,24}$/.test(username)) {
      throw new ApiError(400, 'Invalid username');
    }
    const profile = userService.getProfile(username);
    const breakdown = statsService.colorBreakdown(profile.user.id);
    const openings = statsService.favoriteOpenings(profile.user.id);
    const rank = statsService.userRank(profile.user.id);
    res.json({ ...profile, breakdown, openings, rank });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
