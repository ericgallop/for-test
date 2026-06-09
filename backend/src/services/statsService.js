/**
 * statsService.js — Leaderboards and aggregate platform statistics.
 */

const { queryOne, queryAll } = require('../db/database');

/**
 * Top players by game rating, with win/loss records.
 */
function leaderboard({ limit = 25, by = 'rating' }) {
  const column = by === 'puzzle' ? 'puzzle_rating' : 'rating';
  return queryAll(
    `SELECT u.id, u.username, u.display_name, u.country, u.avatar_color,
            u.rating, u.puzzle_rating,
            COUNT(g.id) AS games_played,
            SUM(CASE WHEN g.winner_id = u.id THEN 1 ELSE 0 END) AS wins
     FROM users u
     LEFT JOIN games g
       ON (g.white_player_id = u.id OR g.black_player_id = u.id)
      AND g.result != '*'
     GROUP BY u.id
     ORDER BY u.${column} DESC
     LIMIT ?`,
    [limit],
  );
}

/**
 * A user's rank position by rating.
 */
function userRank(userId, by = 'rating') {
  const column = by === 'puzzle' ? 'puzzle_rating' : 'rating';
  const row = queryOne(
    `SELECT COUNT(*) + 1 AS rank FROM users
     WHERE ${column} > (SELECT ${column} FROM users WHERE id = ?)`,
    [userId],
  );
  return row ? row.rank : null;
}

/**
 * Win/loss/draw breakdown split by color for a user.
 */
function colorBreakdown(userId) {
  const asWhite = queryOne(
    `SELECT COUNT(*) AS games,
            SUM(CASE WHEN winner_id = ? THEN 1 ELSE 0 END) AS wins,
            SUM(CASE WHEN result = '1/2-1/2' THEN 1 ELSE 0 END) AS draws
     FROM games WHERE white_player_id = ? AND result != '*'`,
    [userId, userId],
  );
  const asBlack = queryOne(
    `SELECT COUNT(*) AS games,
            SUM(CASE WHEN winner_id = ? THEN 1 ELSE 0 END) AS wins,
            SUM(CASE WHEN result = '1/2-1/2' THEN 1 ELSE 0 END) AS draws
     FROM games WHERE black_player_id = ? AND result != '*'`,
    [userId, userId],
  );
  return { asWhite, asBlack };
}

/**
 * Most common openings across a user's games.
 */
function favoriteOpenings(userId, limit = 5) {
  return queryAll(
    `SELECT opening_name, COUNT(*) AS games,
            SUM(CASE WHEN winner_id = ? THEN 1 ELSE 0 END) AS wins
     FROM games
     WHERE (white_player_id = ? OR black_player_id = ?)
       AND opening_name != '' AND result != '*'
     GROUP BY opening_name ORDER BY games DESC LIMIT ?`,
    [userId, userId, userId, limit],
  );
}

/**
 * Platform-wide stats for the home page.
 */
function platformStats() {
  const users = queryOne('SELECT COUNT(*) AS n FROM users').n;
  const games = queryOne('SELECT COUNT(*) AS n FROM games').n;
  const activeGames = queryOne(
    "SELECT COUNT(*) AS n FROM games WHERE status IN ('active', 'check')",
  ).n;
  const moves = queryOne('SELECT COUNT(*) AS n FROM moves').n;
  const puzzles = queryOne('SELECT COUNT(*) AS n FROM puzzles').n;
  const puzzleAttempts = queryOne('SELECT COUNT(*) AS n FROM puzzle_attempts').n;

  return { users, games, activeGames, moves, puzzles, puzzleAttempts };
}

module.exports = {
  leaderboard,
  userRank,
  colorBreakdown,
  favoriteOpenings,
  platformStats,
};
