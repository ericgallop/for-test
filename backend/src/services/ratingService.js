/**
 * ratingService.js — Elo rating calculations for games and puzzles.
 */

const config = require('../config');
const { queryOne, queryAll, run } = require('../db/database');

/**
 * Expected score for player A against player B.
 */
function expectedScore(ratingA, ratingB) {
  return 1 / (1 + 10 ** ((ratingB - ratingA) / 400));
}

/**
 * Pick the K-factor for a player based on games played and rating.
 */
function kFactorFor(user) {
  const gamesPlayed = countRatedGames(user.id);
  if (gamesPlayed < config.elo.provisionalGames) return config.elo.kFactorNew;
  if (user.rating >= 2400) return config.elo.kFactorMaster;
  return config.elo.kFactorEstablished;
}

function countRatedGames(userId) {
  const row = queryOne(
    `SELECT COUNT(*) AS n FROM games
     WHERE rated = 1 AND result != '*'
       AND (white_player_id = ? OR black_player_id = ?)`,
    [userId, userId],
  );
  return row ? row.n : 0;
}

/**
 * Apply rating changes for a finished rated game between two humans.
 * scoreWhite: 1 win, 0.5 draw, 0 loss.
 * Returns { whiteDelta, blackDelta }.
 */
function applyGameRatings(gameId, white, black, scoreWhite) {
  const expectedWhite = expectedScore(white.rating, black.rating);
  const expectedBlack = 1 - expectedWhite;
  const scoreBlack = 1 - scoreWhite;

  const kWhite = kFactorFor(white);
  const kBlack = kFactorFor(black);

  const whiteDelta = Math.round(kWhite * (scoreWhite - expectedWhite));
  const blackDelta = Math.round(kBlack * (scoreBlack - expectedBlack));

  const newWhite = Math.max(config.elo.floor, white.rating + whiteDelta);
  const newBlack = Math.max(config.elo.floor, black.rating + blackDelta);

  run('UPDATE users SET rating = ? WHERE id = ?', [newWhite, white.id]);
  run('UPDATE users SET rating = ? WHERE id = ?', [newBlack, black.id]);

  run(
    `INSERT INTO rating_history (user_id, kind, rating, delta, game_id)
     VALUES (?, 'game', ?, ?, ?)`,
    [white.id, newWhite, whiteDelta, gameId],
  );
  run(
    `INSERT INTO rating_history (user_id, kind, rating, delta, game_id)
     VALUES (?, 'game', ?, ?, ?)`,
    [black.id, newBlack, blackDelta, gameId],
  );

  return { whiteDelta, blackDelta };
}

/**
 * Apply puzzle rating change after an attempt. Puzzles are treated as
 * opponents with their difficulty as a rating; K is fixed and small.
 */
function applyPuzzleRating(user, puzzle, solved) {
  const K = 16;
  const expected = expectedScore(user.puzzle_rating, puzzle.difficulty);
  const score = solved ? 1 : 0;
  const delta = Math.round(K * (score - expected));
  const newRating = Math.max(config.elo.floor, user.puzzle_rating + delta);

  run('UPDATE users SET puzzle_rating = ? WHERE id = ?', [newRating, user.id]);
  run(
    `INSERT INTO rating_history (user_id, kind, rating, delta, puzzle_id)
     VALUES (?, 'puzzle', ?, ?, ?)`,
    [user.id, newRating, delta, puzzle.id],
  );

  return { delta, newRating };
}

/**
 * Rating history for charting, most recent first.
 */
function getRatingHistory(userId, kind = 'game', limit = 100) {
  return queryAll(
    `SELECT rating, delta, kind, game_id, puzzle_id, recorded_at
     FROM rating_history
     WHERE user_id = ? AND kind = ?
     ORDER BY id DESC LIMIT ?`,
    [userId, kind, limit],
  );
}

module.exports = {
  expectedScore,
  kFactorFor,
  applyGameRatings,
  applyPuzzleRating,
  getRatingHistory,
  countRatedGames,
};
