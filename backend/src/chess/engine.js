/**
 * engine.js — Built-in AI opponent.
 *
 * A classic minimax search with alpha-beta pruning, a handcrafted evaluation
 * function (material + piece-square tables + mobility + king safety), and
 * an opening book lookup for the first moves. Difficulty levels map to
 * search depth and evaluation noise.
 */

const { PIECE_VALUES, colorOf, fileOf, rankOf } = require('./board');
const { legalMoves, applyMove, undoMove, isInCheck, gameStatus } = require('./rules');
const { moveToUci } = require('./notation');
const { lookupOpening } = require('./openings');

// Piece-square tables from white's perspective (index 0 = a1).
const PAWN_TABLE = [
  0, 0, 0, 0, 0, 0, 0, 0,
  5, 10, 10, -20, -20, 10, 10, 5,
  5, -5, -10, 0, 0, -10, -5, 5,
  0, 0, 0, 20, 20, 0, 0, 0,
  5, 5, 10, 25, 25, 10, 5, 5,
  10, 10, 20, 30, 30, 20, 10, 10,
  50, 50, 50, 50, 50, 50, 50, 50,
  0, 0, 0, 0, 0, 0, 0, 0,
];

const KNIGHT_TABLE = [
  -50, -40, -30, -30, -30, -30, -40, -50,
  -40, -20, 0, 5, 5, 0, -20, -40,
  -30, 5, 10, 15, 15, 10, 5, -30,
  -30, 0, 15, 20, 20, 15, 0, -30,
  -30, 5, 15, 20, 20, 15, 5, -30,
  -30, 0, 10, 15, 15, 10, 0, -30,
  -40, -20, 0, 0, 0, 0, -20, -40,
  -50, -40, -30, -30, -30, -30, -40, -50,
];

const BISHOP_TABLE = [
  -20, -10, -10, -10, -10, -10, -10, -20,
  -10, 5, 0, 0, 0, 0, 5, -10,
  -10, 10, 10, 10, 10, 10, 10, -10,
  -10, 0, 10, 10, 10, 10, 0, -10,
  -10, 5, 5, 10, 10, 5, 5, -10,
  -10, 0, 5, 10, 10, 5, 0, -10,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -20, -10, -10, -10, -10, -10, -10, -20,
];

const ROOK_TABLE = [
  0, 0, 0, 5, 5, 0, 0, 0,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  5, 10, 10, 10, 10, 10, 10, 5,
  0, 0, 0, 0, 0, 0, 0, 0,
];

const QUEEN_TABLE = [
  -20, -10, -10, -5, -5, -10, -10, -20,
  -10, 0, 5, 0, 0, 0, 0, -10,
  -10, 5, 5, 5, 5, 5, 0, -10,
  0, 0, 5, 5, 5, 5, 0, -5,
  -5, 0, 5, 5, 5, 5, 0, -5,
  -10, 0, 5, 5, 5, 5, 0, -10,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -20, -10, -10, -5, -5, -10, -10, -20,
];

const KING_MIDGAME_TABLE = [
  20, 30, 10, 0, 0, 10, 30, 20,
  20, 20, 0, 0, 0, 0, 20, 20,
  -10, -20, -20, -20, -20, -20, -20, -10,
  -20, -30, -30, -40, -40, -30, -30, -20,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
];

const TABLES = {
  p: PAWN_TABLE,
  n: KNIGHT_TABLE,
  b: BISHOP_TABLE,
  r: ROOK_TABLE,
  q: QUEEN_TABLE,
  k: KING_MIDGAME_TABLE,
};

const DIFFICULTY_PRESETS = {
  beginner: { depth: 1, noise: 120, useBook: false },
  easy: { depth: 2, noise: 60, useBook: true },
  medium: { depth: 3, noise: 20, useBook: true },
  hard: { depth: 4, noise: 0, useBook: true },
};

const CHECKMATE_SCORE = 100000;

/**
 * Static evaluation of the position from white's perspective (centipawns).
 */
function evaluate(board) {
  let score = 0;
  for (let i = 0; i < 64; i += 1) {
    const piece = board.squares[i];
    if (piece === null) continue;
    const type = piece.toLowerCase();
    const value = PIECE_VALUES[type];
    const table = TABLES[type];

    if (colorOf(piece) === 'w') {
      score += value + table[i];
    } else {
      // Mirror the table vertically for black
      const mirrored = (7 - rankOf(i)) * 8 + fileOf(i);
      score -= value + table[mirrored];
    }
  }

  // Small mobility bonus for the side to move
  const mobility = legalMoves(board).length;
  score += board.turn === 'w' ? mobility * 2 : -mobility * 2;

  return score;
}

/**
 * Order moves to improve alpha-beta pruning: captures first (MVV-LVA),
 * then promotions, then quiet moves.
 */
function orderMoves(board, moves) {
  return moves
    .map((move) => {
      let priority = 0;
      if (move.isCapture) {
        const victim = board.squares[move.to];
        const attacker = board.squares[move.from];
        const victimValue = victim ? PIECE_VALUES[victim.toLowerCase()] : 100;
        const attackerValue = attacker ? PIECE_VALUES[attacker.toLowerCase()] : 100;
        priority = 10000 + victimValue - attackerValue / 10;
      }
      if (move.promotion === 'q') priority += 9000;
      if (move.isCastle) priority += 500;
      return { move, priority };
    })
    .sort((a, b) => b.priority - a.priority)
    .map((entry) => entry.move);
}

/**
 * Minimax with alpha-beta pruning. Returns the score from white's perspective.
 */
function minimax(board, depth, alpha, beta, maximizing) {
  if (depth === 0) {
    return evaluate(board);
  }

  const moves = orderMoves(board, legalMoves(board));
  if (moves.length === 0) {
    if (isInCheck(board, board.turn)) {
      // Mated: bad for the side to move. Prefer faster mates.
      return maximizing ? -CHECKMATE_SCORE - depth : CHECKMATE_SCORE + depth;
    }
    return 0; // stalemate
  }

  if (maximizing) {
    let best = -Infinity;
    for (const move of moves) {
      applyMove(board, move);
      best = Math.max(best, minimax(board, depth - 1, alpha, beta, false));
      undoMove(board);
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  }

  let best = Infinity;
  for (const move of moves) {
    applyMove(board, move);
    best = Math.min(best, minimax(board, depth - 1, alpha, beta, true));
    undoMove(board);
    beta = Math.min(beta, best);
    if (beta <= alpha) break;
  }
  return best;
}

/**
 * Choose the engine's move for the current position.
 *
 * @param {Board} board - current position (will not be permanently mutated)
 * @param {string} difficulty - beginner | easy | medium | hard
 * @param {string[]} uciHistory - prior moves in UCI form, for book lookup
 * @returns {{ move, score, source }} or null if no legal moves
 */
function chooseMove(board, difficulty = 'medium', uciHistory = []) {
  const preset = DIFFICULTY_PRESETS[difficulty] || DIFFICULTY_PRESETS.medium;

  // Opening book
  if (preset.useBook && uciHistory.length < 16) {
    const bookUci = lookupOpening(uciHistory);
    if (bookUci) {
      const { uciToMove } = require('./notation');
      const bookMove = uciToMove(board, bookUci);
      if (bookMove) {
        return { move: bookMove, score: 0, source: 'book' };
      }
    }
  }

  const moves = orderMoves(board, legalMoves(board));
  if (moves.length === 0) return null;

  const maximizing = board.turn === 'w';
  let bestMove = moves[0];
  let bestScore = maximizing ? -Infinity : Infinity;

  for (const move of moves) {
    applyMove(board, move);
    let score = minimax(board, preset.depth - 1, -Infinity, Infinity, !maximizing);
    undoMove(board);

    // Difficulty noise makes weaker levels play imperfectly
    if (preset.noise > 0) {
      score += (Math.random() - 0.5) * 2 * preset.noise;
    }

    if (maximizing ? score > bestScore : score < bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }

  return { move: bestMove, score: Math.round(bestScore), source: 'search' };
}

/**
 * Evaluate a position and return analysis info for the analysis endpoint:
 * best line, score, and per-move scores for the top alternatives.
 */
function analyzePosition(board, depth = 3, topN = 3) {
  const moves = orderMoves(board, legalMoves(board));
  const status = gameStatus(board);
  if (moves.length === 0) {
    return { status, score: null, bestMoves: [] };
  }

  const maximizing = board.turn === 'w';
  const scored = [];

  for (const move of moves) {
    applyMove(board, move);
    const score = minimax(board, depth - 1, -Infinity, Infinity, !maximizing);
    undoMove(board);
    scored.push({ uci: moveToUci(move), score: Math.round(score) });
  }

  scored.sort((a, b) => (maximizing ? b.score - a.score : a.score - b.score));

  return {
    status,
    score: scored[0].score,
    bestMoves: scored.slice(0, topN),
  };
}

module.exports = {
  evaluate,
  chooseMove,
  analyzePosition,
  minimax,
  orderMoves,
  DIFFICULTY_PRESETS,
};
