/**
 * puzzleService.js — Tactics puzzle selection, attempt grading, and stats.
 */

const { Board } = require('../chess/board');
const { uciToMove } = require('../chess/notation');
const { applyMove } = require('../chess/rules');
const { queryOne, queryAll, run, withTransaction } = require('../db/database');
const { applyPuzzleRating } = require('./ratingService');
const { ApiError } = require('../middleware/errorHandler');

const THEMES = [
  'mate_in_1', 'mate_in_2', 'fork', 'pin', 'skewer',
  'discovered_attack', 'back_rank', 'hanging_piece', 'promotion', 'endgame',
];

/**
 * Pick the next puzzle for a user: near their puzzle rating, not recently
 * attempted, optionally filtered by theme.
 */
function nextPuzzle(userId, { theme = null, spread = 200 } = {}) {
  const user = queryOne('SELECT * FROM users WHERE id = ?', [userId]);
  if (!user) throw new ApiError(404, 'User not found');

  const params = [
    user.puzzle_rating - spread,
    user.puzzle_rating + spread,
    userId,
  ];
  let themeFilter = '';
  if (theme) {
    if (!THEMES.includes(theme)) {
      throw new ApiError(400, `Unknown theme: ${theme}. Valid: ${THEMES.join(', ')}`);
    }
    themeFilter = 'AND p.theme = ?';
    params.push(theme);
  }

  let puzzle = queryOne(
    `SELECT p.* FROM puzzles p
     WHERE p.difficulty BETWEEN ? AND ?
       AND p.id NOT IN (
         SELECT puzzle_id FROM puzzle_attempts
         WHERE user_id = ? AND attempted_at > datetime('now', '-7 days')
       )
       ${themeFilter}
     ORDER BY RANDOM() LIMIT 1`,
    params,
  );

  // Fallback: any puzzle if the band is exhausted.
  if (!puzzle) {
    puzzle = queryOne(
      `SELECT * FROM puzzles ${theme ? 'WHERE theme = ?' : ''} ORDER BY RANDOM() LIMIT 1`,
      theme ? [theme] : [],
    );
  }
  if (!puzzle) throw new ApiError(404, 'No puzzles available');

  // Never leak the solution to the client when serving a puzzle.
  const { solution_uci, ...publicPuzzle } = puzzle;
  return {
    ...publicPuzzle,
    solutionLength: solution_uci.split(',').length,
  };
}

function getPuzzle(puzzleId, includeSolution = false) {
  const puzzle = queryOne('SELECT * FROM puzzles WHERE id = ?', [puzzleId]);
  if (!puzzle) throw new ApiError(404, `Puzzle ${puzzleId} not found`);
  if (!includeSolution) {
    const { solution_uci, ...publicPuzzle } = puzzle;
    return { ...publicPuzzle, solutionLength: solution_uci.split(',').length };
  }
  return puzzle;
}

/**
 * Grade an attempt. The user submits the UCI moves they played; we verify
 * them against the stored solution. Opponent replies (odd indices in the
 * solution) are auto-played, so the user only supplies their own moves.
 */
function submitAttempt(userId, puzzleId, { movesUci, timeSpentMs }) {
  return withTransaction(() => {
    const user = queryOne('SELECT * FROM users WHERE id = ?', [userId]);
    if (!user) throw new ApiError(404, 'User not found');
    const puzzle = queryOne('SELECT * FROM puzzles WHERE id = ?', [puzzleId]);
    if (!puzzle) throw new ApiError(404, `Puzzle ${puzzleId} not found`);

    if (!Array.isArray(movesUci) || movesUci.length === 0) {
      throw new ApiError(400, 'movesUci must be a non-empty array');
    }

    const solution = puzzle.solution_uci.split(',');
    // The solver plays moves at even indices (0, 2, 4...).
    const expectedUserMoves = solution.filter((_, i) => i % 2 === 0);

    const solved = gradeMoves(puzzle.fen, solution, movesUci, expectedUserMoves);

    run(
      `INSERT INTO puzzle_attempts (user_id, puzzle_id, solved, moves_played, time_spent_ms, rating_change)
       VALUES (?, ?, ?, ?, ?, 0)`,
      [userId, puzzleId, solved ? 1 : 0, movesUci.join(','), timeSpentMs || null],
    );
    const attemptId = queryOne('SELECT last_insert_rowid() AS id').id;

    run(
      `UPDATE puzzles SET times_attempted = times_attempted + 1,
        times_solved = times_solved + ? WHERE id = ?`,
      [solved ? 1 : 0, puzzleId],
    );

    const { delta, newRating } = applyPuzzleRating(user, puzzle, solved);
    run('UPDATE puzzle_attempts SET rating_change = ? WHERE id = ?', [delta, attemptId]);

    return {
      solved,
      ratingChange: delta,
      newPuzzleRating: newRating,
      solution: solution, // revealed after the attempt
    };
  });
}

/**
 * Replay the user's moves against the solution line, validating legality.
 */
function gradeMoves(fen, solution, movesUci, expectedUserMoves) {
  if (movesUci.length !== expectedUserMoves.length) return false;

  const board = new Board(fen);
  let userMoveIdx = 0;

  for (let i = 0; i < solution.length; i += 1) {
    const isUserMove = i % 2 === 0;
    const expectedUci = solution[i];

    if (isUserMove) {
      const submitted = movesUci[userMoveIdx];
      userMoveIdx += 1;
      if (submitted !== expectedUci) return false;
    }

    const move = uciToMove(board, expectedUci);
    if (!move) return false; // corrupt puzzle data
    applyMove(board, move);
  }

  return true;
}

/**
 * Daily puzzle: deterministic pick based on the date so everyone gets
 * the same puzzle each day.
 */
function dailyPuzzle() {
  const count = queryOne('SELECT COUNT(*) AS n FROM puzzles').n;
  if (count === 0) throw new ApiError(404, 'No puzzles available');

  const today = new Date().toISOString().slice(0, 10);
  let hash = 0;
  for (const ch of today) {
    hash = (hash * 31 + ch.charCodeAt(0)) % 1000000007;
  }
  const offset = hash % count;
  const puzzle = queryOne('SELECT * FROM puzzles ORDER BY id LIMIT 1 OFFSET ?', [offset]);
  const { solution_uci, ...publicPuzzle } = puzzle;
  return {
    ...publicPuzzle,
    date: today,
    solutionLength: solution_uci.split(',').length,
  };
}

/**
 * Aggregate stats for a user's puzzle history, grouped by theme.
 */
function userPuzzleStats(userId) {
  const byTheme = queryAll(
    `SELECT p.theme,
            COUNT(*) AS attempted,
            SUM(CASE WHEN a.solved = 1 THEN 1 ELSE 0 END) AS solved,
            AVG(a.time_spent_ms) AS avg_time_ms
     FROM puzzle_attempts a JOIN puzzles p ON p.id = a.puzzle_id
     WHERE a.user_id = ?
     GROUP BY p.theme ORDER BY attempted DESC`,
    [userId],
  );
  const streak = computeStreak(userId);
  return { byTheme, streak };
}

/**
 * Current daily solve streak: consecutive days (ending today or yesterday)
 * with at least one solved puzzle.
 */
function computeStreak(userId) {
  const days = queryAll(
    `SELECT DISTINCT date(attempted_at) AS day
     FROM puzzle_attempts WHERE user_id = ? AND solved = 1
     ORDER BY day DESC LIMIT 365`,
    [userId],
  ).map((r) => r.day);

  if (days.length === 0) return 0;

  let streak = 0;
  const cursor = new Date();
  // Allow the streak to count if the latest solve was yesterday.
  if (days[0] !== cursor.toISOString().slice(0, 10)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  for (const day of days) {
    if (day === cursor.toISOString().slice(0, 10)) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

module.exports = {
  THEMES,
  nextPuzzle,
  getPuzzle,
  submitAttempt,
  dailyPuzzle,
  userPuzzleStats,
  gradeMoves,
};
