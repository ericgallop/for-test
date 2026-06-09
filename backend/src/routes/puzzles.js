/**
 * routes/puzzles.js — Tactics training endpoints.
 */

const express = require('express');
const puzzleService = require('../services/puzzleService');
const { requireAuth } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { ApiError } = require('../middleware/errorHandler');

const router = express.Router();

/**
 * GET /api/puzzles/themes
 * Supported puzzle themes.
 */
router.get('/themes', (req, res) => {
  res.json({ themes: puzzleService.THEMES });
});

/**
 * GET /api/puzzles/daily
 * The deterministic puzzle of the day.
 */
router.get('/daily', (req, res, next) => {
  try {
    res.json({ puzzle: puzzleService.dailyPuzzle() });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/puzzles/next?theme=fork
 * Next puzzle near the user's puzzle rating.
 */
router.get('/next', requireAuth, (req, res, next) => {
  try {
    const puzzle = puzzleService.nextPuzzle(req.user.id, {
      theme: req.query.theme || null,
    });
    res.json({ puzzle });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/puzzles/me/stats
 * Per-theme accuracy and current solve streak.
 */
router.get('/me/stats', requireAuth, (req, res, next) => {
  try {
    res.json(puzzleService.userPuzzleStats(req.user.id));
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/puzzles/:id
 */
router.get('/:id', requireAuth, (req, res, next) => {
  try {
    const puzzleId = parseInt(req.params.id, 10);
    if (Number.isNaN(puzzleId)) throw new ApiError(400, 'Invalid puzzle id');
    res.json({ puzzle: puzzleService.getPuzzle(puzzleId) });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/puzzles/:id/attempts
 * Submit the user's moves for grading. Body: { movesUci: ["e2e4", ...] }
 */
router.post(
  '/:id/attempts',
  requireAuth,
  validateBody({
    movesUci: { type: 'array', required: true },
    timeSpentMs: { type: 'integer', min: 0 },
  }),
  (req, res, next) => {
    try {
      const puzzleId = parseInt(req.params.id, 10);
      if (Number.isNaN(puzzleId)) throw new ApiError(400, 'Invalid puzzle id');
      const result = puzzleService.submitAttempt(req.user.id, puzzleId, {
        movesUci: req.body.movesUci,
        timeSpentMs: req.body.timeSpentMs,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

module.exports = router;
