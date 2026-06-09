/**
 * routes/leaderboard.js — Rankings and platform stats.
 */

const express = require('express');
const statsService = require('../services/statsService');
const { optionalAuth } = require('../middleware/auth');
const { validateQuery } = require('../middleware/validate');

const router = express.Router();

/**
 * GET /api/leaderboard?by=rating|puzzle&limit=25
 * Top players. Includes the requesting user's rank when authenticated.
 */
router.get(
  '/',
  optionalAuth,
  validateQuery({
    by: { type: 'string', enum: ['rating', 'puzzle'] },
    limit: { type: 'integer', min: 1, max: 100 },
  }),
  (req, res, next) => {
    try {
      const by = req.query.by || 'rating';
      const limit = req.query.limit || 25;
      const players = statsService.leaderboard({ limit, by });
      const myRank = req.user ? statsService.userRank(req.user.id, by) : null;
      res.json({ by, players, myRank });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /api/leaderboard/platform-stats
 * Aggregate counts for the home page hero section.
 */
router.get('/platform-stats', (req, res, next) => {
  try {
    res.json(statsService.platformStats());
  } catch (err) {
    next(err);
  }
});

module.exports = router;
