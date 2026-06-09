/**
 * routes/games.js — Game lifecycle endpoints.
 */

const express = require('express');
const gameService = require('../services/gameService');
const { requireAuth } = require('../middleware/auth');
const { validateBody, validateQuery } = require('../middleware/validate');
const { parsePagination } = require('../utils/helpers');
const { ApiError } = require('../middleware/errorHandler');

const router = express.Router();

/**
 * POST /api/games
 * Start a new game (vs AI, local hot-seat, or correspondence).
 */
router.post(
  '/',
  requireAuth,
  validateBody({
    mode: { type: 'string', enum: ['ai', 'local', 'correspondence'] },
    aiDifficulty: { type: 'string', enum: ['beginner', 'easy', 'medium', 'hard'] },
    aiColor: { type: 'string', enum: ['w', 'b'] },
    opponentId: { type: 'integer' },
    timeControlSeconds: { type: 'integer', min: 60, max: 7200 },
    incrementSeconds: { type: 'integer', min: 0, max: 60 },
    rated: { type: 'boolean' },
  }),
  (req, res, next) => {
    try {
      const game = gameService.createGame({
        userId: req.user.id,
        mode: req.body.mode || 'ai',
        aiDifficulty: req.body.aiDifficulty || 'medium',
        aiColor: req.body.aiColor || 'b',
        opponentId: req.body.opponentId || null,
        timeControlSeconds: req.body.timeControlSeconds || null,
        incrementSeconds: req.body.incrementSeconds || 0,
        rated: req.body.rated !== false,
      });
      res.status(201).json({ game });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /api/games
 * List my games, filterable by status (active|finished).
 */
router.get(
  '/',
  requireAuth,
  validateQuery({
    status: { type: 'string', enum: ['active', 'finished'] },
    page: { type: 'integer', min: 1 },
    pageSize: { type: 'integer', min: 1, max: 100 },
  }),
  (req, res, next) => {
    try {
      const { page, pageSize } = parsePagination(req.query);
      const result = gameService.listGames(req.user.id, {
        status: req.query.status,
        page,
        pageSize,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /api/games/:id
 * Fetch one game with its move list.
 */
router.get('/:id', requireAuth, (req, res, next) => {
  try {
    const gameId = parseInt(req.params.id, 10);
    if (Number.isNaN(gameId)) throw new ApiError(400, 'Invalid game id');
    const game = gameService.getGame(gameId);
    const moves = gameService.getGameMoves(gameId);
    res.json({ game, moves });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/games/:id/moves
 * Play a move (SAN like "Nf3" or UCI like "g1f3").
 */
router.post(
  '/:id/moves',
  requireAuth,
  validateBody({
    move: { type: 'string', required: true, maxLength: 10 },
  }),
  (req, res, next) => {
    try {
      const gameId = parseInt(req.params.id, 10);
      if (Number.isNaN(gameId)) throw new ApiError(400, 'Invalid game id');
      const game = gameService.makeMove(gameId, req.user.id, req.body.move);
      const moves = gameService.getGameMoves(gameId);
      res.json({ game, moves });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /api/games/:id/legal-moves?square=e2
 * Legal destination moves for a square (UCI strings), for UI hints.
 */
router.get('/:id/legal-moves', requireAuth, (req, res, next) => {
  try {
    const gameId = parseInt(req.params.id, 10);
    if (Number.isNaN(gameId)) throw new ApiError(400, 'Invalid game id');
    const { square } = req.query;
    if (!square || !/^[a-h][1-8]$/.test(square)) {
      throw new ApiError(400, 'square query param required, e.g. ?square=e2');
    }
    const moves = gameService.getLegalMovesForSquare(gameId, square);
    res.json({ square, moves });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/games/:id/resign
 */
router.post('/:id/resign', requireAuth, (req, res, next) => {
  try {
    const gameId = parseInt(req.params.id, 10);
    if (Number.isNaN(gameId)) throw new ApiError(400, 'Invalid game id');
    const game = gameService.resignGame(gameId, req.user.id);
    res.json({ game });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/games/:id/draw
 * Agree to a draw.
 */
router.post('/:id/draw', requireAuth, (req, res, next) => {
  try {
    const gameId = parseInt(req.params.id, 10);
    if (Number.isNaN(gameId)) throw new ApiError(400, 'Invalid game id');
    const game = gameService.agreeDraw(gameId, req.user.id);
    res.json({ game });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/games/:id/pgn
 * Export the game as a PGN document.
 */
router.get('/:id/pgn', requireAuth, (req, res, next) => {
  try {
    const gameId = parseInt(req.params.id, 10);
    if (Number.isNaN(gameId)) throw new ApiError(400, 'Invalid game id');
    const pgn = gameService.exportPgn(gameId);
    res.type('application/x-chess-pgn');
    res.set('Content-Disposition', `attachment; filename="game-${gameId}.pgn"`);
    res.send(pgn);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
