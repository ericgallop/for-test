/**
 * routes/analysis.js — Position analysis and saved positions for study.
 */

const express = require('express');
const { Board } = require('../chess/board');
const { analyzePosition } = require('../chess/engine');
const { legalMoves } = require('../chess/rules');
const { moveToUci, moveToSan } = require('../chess/notation');
const { queryOne, queryAll, run } = require('../db/database');
const { requireAuth } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { ApiError } = require('../middleware/errorHandler');
const config = require('../config');

const router = express.Router();

/**
 * POST /api/analysis
 * Analyze an arbitrary FEN position. Body: { fen, depth? }
 */
router.post(
  '/',
  requireAuth,
  validateBody({
    fen: { type: 'string', required: true, maxLength: 100 },
    depth: { type: 'integer', min: 1, max: config.engine.maxAnalysisDepth },
  }),
  (req, res, next) => {
    try {
      let board;
      try {
        board = new Board(req.body.fen);
      } catch (e) {
        throw new ApiError(400, `Invalid FEN: ${e.message}`);
      }

      const depth = req.body.depth || config.engine.defaultAnalysisDepth;
      const analysis = analyzePosition(board, depth);

      // Also include SAN for each candidate to render nicely.
      const sanMoves = legalMoves(board).reduce((acc, move) => {
        acc[moveToUci(move)] = moveToSan(board, move);
        return acc;
      }, {});

      res.json({
        fen: req.body.fen,
        depth,
        status: analysis.status,
        score: analysis.score,
        bestMoves: analysis.bestMoves.map((m) => ({
          ...m,
          san: sanMoves[m.uci] || m.uci,
        })),
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /api/analysis/positions
 * List my saved positions.
 */
router.get('/positions', requireAuth, (req, res, next) => {
  try {
    const positions = queryAll(
      'SELECT * FROM saved_positions WHERE user_id = ? ORDER BY created_at DESC',
      [req.user.id],
    );
    res.json({ positions });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/analysis/positions
 * Save a position for later study. Body: { name, fen, notes? }
 */
router.post(
  '/positions',
  requireAuth,
  validateBody({
    name: { type: 'string', required: true, minLength: 1, maxLength: 80 },
    fen: { type: 'string', required: true, maxLength: 100 },
    notes: { type: 'string', maxLength: 2000 },
  }),
  (req, res, next) => {
    try {
      try {
        // Validate FEN before persisting.
        // eslint-disable-next-line no-new
        new Board(req.body.fen);
      } catch (e) {
        throw new ApiError(400, `Invalid FEN: ${e.message}`);
      }
      const result = run(
        `INSERT INTO saved_positions (user_id, name, fen, notes)
         VALUES (?, ?, ?, ?)`,
        [req.user.id, req.body.name, req.body.fen, req.body.notes || ''],
      );
      const position = queryOne(
        'SELECT * FROM saved_positions WHERE id = ?',
        [result.lastInsertRowid],
      );
      res.status(201).json({ position });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * DELETE /api/analysis/positions/:id
 */
router.delete('/positions/:id', requireAuth, (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) throw new ApiError(400, 'Invalid position id');
    const position = queryOne('SELECT * FROM saved_positions WHERE id = ?', [id]);
    if (!position) throw new ApiError(404, 'Position not found');
    if (position.user_id !== req.user.id) {
      throw new ApiError(403, 'Not your saved position');
    }
    run('DELETE FROM saved_positions WHERE id = ?', [id]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
