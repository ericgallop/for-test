/**
 * gameService.js — Game lifecycle: creation, move application, AI replies,
 * resignation, draw handling, and PGN export.
 */

const { Board, STARTING_FEN } = require('../chess/board');
const {
  legalMoves,
  legalMovesFrom,
  applyMove,
  gameStatus,
  isInCheck,
} = require('../chess/rules');
const {
  moveToSan,
  sanToMove,
  uciToMove,
  moveToUci,
  buildPgn,
} = require('../chess/notation');
const { chooseMove } = require('../chess/engine');
const { identifyOpening } = require('../chess/openings');
const { queryOne, queryAll, run, withTransaction } = require('../db/database');
const { applyGameRatings } = require('./ratingService');
const { ApiError } = require('../middleware/errorHandler');
const { nowIso } = require('../utils/helpers');

const TERMINAL_STATUSES = new Set([
  'checkmate', 'stalemate', 'draw_fifty_move', 'draw_insufficient_material',
  'draw_agreed', 'resigned', 'aborted', 'timeout',
]);

/**
 * Create a new game. For mode 'ai', aiColor decides which side the
 * engine plays; if the engine is white it moves immediately.
 */
function createGame({
  userId,
  mode = 'ai',
  aiDifficulty = 'medium',
  aiColor = 'b',
  opponentId = null,
  timeControlSeconds = null,
  incrementSeconds = 0,
  rated = true,
}) {
  if (!['ai', 'local', 'correspondence'].includes(mode)) {
    throw new ApiError(400, `Unsupported game mode: ${mode}`);
  }

  let whiteId = null;
  let blackId = null;

  if (mode === 'ai') {
    if (aiColor === 'w') blackId = userId;
    else whiteId = userId;
  } else if (mode === 'correspondence') {
    if (!opponentId) throw new ApiError(400, 'Correspondence games need an opponent');
    whiteId = userId;
    blackId = opponentId;
  } else {
    whiteId = userId; // local hot-seat: same account controls both sides
    blackId = userId;
  }

  const timeMs = timeControlSeconds ? timeControlSeconds * 1000 : null;

  const result = run(
    `INSERT INTO games
      (white_player_id, black_player_id, ai_difficulty, ai_color, mode,
       current_fen, time_control_seconds, increment_seconds,
       white_time_remaining_ms, black_time_remaining_ms, rated)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      whiteId, blackId,
      mode === 'ai' ? aiDifficulty : null,
      mode === 'ai' ? aiColor : null,
      mode, STARTING_FEN,
      timeControlSeconds, incrementSeconds,
      timeMs, timeMs,
      mode === 'ai' ? 0 : (rated ? 1 : 0),
    ],
  );

  const gameId = result.lastInsertRowid;

  // Engine opens the game when it plays white.
  if (mode === 'ai' && aiColor === 'w') {
    playAiMove(gameId);
  }

  return getGame(gameId);
}

function getGame(gameId) {
  const game = queryOne('SELECT * FROM games WHERE id = ?', [gameId]);
  if (!game) throw new ApiError(404, `Game ${gameId} not found`);
  return game;
}

function getGameMoves(gameId) {
  return queryAll(
    'SELECT ply, san, uci, fen_after, is_capture, is_check, engine_score, created_at FROM moves WHERE game_id = ? ORDER BY ply',
    [gameId],
  );
}

function assertPlayerInGame(game, userId) {
  if (game.white_player_id !== userId && game.black_player_id !== userId) {
    throw new ApiError(403, 'You are not a player in this game');
  }
}

function assertPlayersTurn(game, userId) {
  const board = new Board(game.current_fen);
  const isWhiteTurn = board.turn === 'w';
  const playerIsWhite = game.white_player_id === userId;
  const playerIsBlack = game.black_player_id === userId;

  if (game.mode === 'local') return; // hot-seat: one account moves both sides
  if (isWhiteTurn && !playerIsWhite) throw new ApiError(409, 'Not your turn');
  if (!isWhiteTurn && !playerIsBlack) throw new ApiError(409, 'Not your turn');
}

/**
 * Apply a human move (SAN or UCI) to a game, persist it, update status,
 * trigger the AI reply when applicable, and settle ratings on game end.
 */
function makeMove(gameId, userId, moveInput) {
  return withTransaction(() => {
    const game = getGame(gameId);
    if (TERMINAL_STATUSES.has(game.status)) {
      throw new ApiError(409, `Game is over (${game.status})`);
    }
    assertPlayerInGame(game, userId);
    assertPlayersTurn(game, userId);

    const board = new Board(game.current_fen);
    const move = resolveMove(board, moveInput);
    if (!move) {
      throw new ApiError(400, `Illegal or unparseable move: ${moveInput}`);
    }

    recordMove(game, board, move);

    let updated = getGame(gameId);

    // AI reply
    if (updated.mode === 'ai' && !TERMINAL_STATUSES.has(updated.status)) {
      const replyBoard = new Board(updated.current_fen);
      if (replyBoard.turn === updated.ai_color) {
        playAiMove(gameId);
        updated = getGame(gameId);
      }
    }

    return updated;
  });
}

function resolveMove(board, moveInput) {
  if (typeof moveInput !== 'string' || moveInput.length === 0) return null;
  // Try UCI first (e2e4 style), fall back to SAN.
  if (/^[a-h][1-8][a-h][1-8][nbrq]?$/.test(moveInput)) {
    return uciToMove(board, moveInput);
  }
  return sanToMove(board, moveInput);
}

/**
 * Persist a single move and update the parent game row.
 */
function recordMove(game, board, move, engineScore = null) {
  const san = moveToSan(board, move);
  const uci = moveToUci(move);
  applyMove(board, move);

  const status = gameStatus(board);
  const fenAfter = board.toFen();
  const plyRow = queryOne(
    'SELECT COALESCE(MAX(ply), 0) AS maxPly FROM moves WHERE game_id = ?',
    [game.id],
  );
  const ply = (plyRow ? plyRow.maxPly : 0) + 1;

  run(
    `INSERT INTO moves (game_id, ply, san, uci, fen_after, is_capture, is_check, engine_score)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      game.id, ply, san, uci, fenAfter,
      move.isCapture ? 1 : 0,
      isInCheck(board, board.turn) ? 1 : 0,
      engineScore,
    ],
  );

  // Opening detection over the first dozen plies
  let openingName = game.opening_name;
  if (ply <= 12) {
    const uciHistory = queryAll(
      'SELECT uci FROM moves WHERE game_id = ? ORDER BY ply', [game.id],
    ).map((r) => r.uci);
    openingName = identifyOpening(uciHistory);
  }

  const { result, winnerId } = resolveResult(game, board, status);

  run(
    `UPDATE games SET current_fen = ?, status = ?, result = ?, winner_id = ?,
       opening_name = ?, ended_at = ?
     WHERE id = ?`,
    [
      fenAfter, status, result, winnerId, openingName,
      TERMINAL_STATUSES.has(status) ? nowIso() : null,
      game.id,
    ],
  );

  if (TERMINAL_STATUSES.has(status)) {
    settleRatings(getGame(game.id));
  }
}

function resolveResult(game, board, status) {
  if (status === 'checkmate') {
    // Side to move is mated; the other side wins.
    const whiteWins = board.turn === 'b';
    return {
      result: whiteWins ? '1-0' : '0-1',
      winnerId: whiteWins ? game.white_player_id : game.black_player_id,
    };
  }
  if (status.startsWith('draw') || status === 'stalemate') {
    return { result: '1/2-1/2', winnerId: null };
  }
  return { result: '*', winnerId: null };
}

/**
 * Engine plays one move in the given game.
 */
function playAiMove(gameId) {
  const game = getGame(gameId);
  if (TERMINAL_STATUSES.has(game.status)) return;

  const board = new Board(game.current_fen);
  const uciHistory = queryAll(
    'SELECT uci FROM moves WHERE game_id = ? ORDER BY ply', [gameId],
  ).map((r) => r.uci);

  const choice = chooseMove(board, game.ai_difficulty || 'medium', uciHistory);
  if (!choice) return;

  recordMove(game, board, choice.move, choice.score);
}

/**
 * Resign: the resigning player loses immediately.
 */
function resignGame(gameId, userId) {
  return withTransaction(() => {
    const game = getGame(gameId);
    if (TERMINAL_STATUSES.has(game.status)) {
      throw new ApiError(409, `Game is already over (${game.status})`);
    }
    assertPlayerInGame(game, userId);

    const resignerIsWhite = game.white_player_id === userId;
    const result = resignerIsWhite ? '0-1' : '1-0';
    const winnerId = resignerIsWhite ? game.black_player_id : game.white_player_id;

    run(
      `UPDATE games SET status = 'resigned', result = ?, winner_id = ?, ended_at = ?
       WHERE id = ?`,
      [result, winnerId, nowIso(), gameId],
    );

    settleRatings(getGame(gameId));
    return getGame(gameId);
  });
}

/**
 * Agree to a draw (single-step in AI/local modes).
 */
function agreeDraw(gameId, userId) {
  return withTransaction(() => {
    const game = getGame(gameId);
    if (TERMINAL_STATUSES.has(game.status)) {
      throw new ApiError(409, `Game is already over (${game.status})`);
    }
    assertPlayerInGame(game, userId);

    run(
      `UPDATE games SET status = 'draw_agreed', result = '1/2-1/2', winner_id = NULL,
         ended_at = ? WHERE id = ?`,
      [nowIso(), gameId],
    );
    settleRatings(getGame(gameId));
    return getGame(gameId);
  });
}

/**
 * Settle Elo for a finished rated human-vs-human game.
 */
function settleRatings(game) {
  if (!game.rated || game.mode === 'ai' || game.mode === 'local') return;
  if (game.result === '*' || !game.white_player_id || !game.black_player_id) return;
  if (game.white_player_id === game.black_player_id) return;

  const white = queryOne('SELECT * FROM users WHERE id = ?', [game.white_player_id]);
  const black = queryOne('SELECT * FROM users WHERE id = ?', [game.black_player_id]);
  if (!white || !black) return;

  const scoreWhite = game.result === '1-0' ? 1 : game.result === '0-1' ? 0 : 0.5;
  applyGameRatings(game.id, white, black, scoreWhite);
}

/**
 * Legal destination squares for a piece (frontend move hints).
 */
function getLegalMovesForSquare(gameId, square) {
  const game = getGame(gameId);
  const board = new Board(game.current_fen);
  return legalMovesFrom(board, square).map((m) => moveToUci(m));
}

/**
 * List a user's games with pagination and status filter.
 */
function listGames(userId, { status, page = 1, pageSize = 20 }) {
  const offset = (page - 1) * pageSize;
  const filters = ['(g.white_player_id = ? OR g.black_player_id = ?)'];
  const params = [userId, userId];

  if (status === 'active') {
    filters.push("g.status IN ('active', 'check')");
  } else if (status === 'finished') {
    filters.push("g.status NOT IN ('active', 'check')");
  }

  const where = filters.join(' AND ');
  const rows = queryAll(
    `SELECT g.*,
            wu.username AS white_username,
            bu.username AS black_username
     FROM games g
     LEFT JOIN users wu ON wu.id = g.white_player_id
     LEFT JOIN users bu ON bu.id = g.black_player_id
     WHERE ${where}
     ORDER BY g.started_at DESC
     LIMIT ? OFFSET ?`,
    [...params, pageSize, offset],
  );
  const total = queryOne(
    `SELECT COUNT(*) AS n FROM games g WHERE ${where}`,
    params,
  );
  return { games: rows, total: total ? total.n : 0, page, pageSize };
}

/**
 * Export a finished or in-progress game as PGN.
 */
function exportPgn(gameId) {
  const game = getGame(gameId);
  const moves = getGameMoves(gameId);
  const white = game.white_player_id
    ? queryOne('SELECT username FROM users WHERE id = ?', [game.white_player_id])
    : null;
  const black = game.black_player_id
    ? queryOne('SELECT username FROM users WHERE id = ?', [game.black_player_id])
    : null;

  return buildPgn({
    white: white ? white.username : `AI (${game.ai_difficulty})`,
    black: black ? black.username : `AI (${game.ai_difficulty})`,
    result: game.result,
    date: game.started_at ? game.started_at.slice(0, 10).replace(/-/g, '.') : undefined,
    event: game.mode === 'ai' ? 'Versus AI' : 'Online Game',
    sanMoves: moves.map((m) => m.san),
  });
}

module.exports = {
  createGame,
  getGame,
  getGameMoves,
  makeMove,
  playAiMove,
  resignGame,
  agreeDraw,
  getLegalMovesForSquare,
  listGames,
  exportPgn,
  TERMINAL_STATUSES,
};
