/**
 * seed.js — Populate the database with demo users, puzzles, and a few
 * completed games. Run with: npm run seed
 */

const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');
const { initDatabase, run, queryOne, withTransaction } = require('./database');
const logger = require('../utils/logger');

const DEMO_USERS = [
  { username: 'magnus_fan', email: 'magnus_fan@example.com', displayName: 'Magnus Fan', rating: 1850, puzzleRating: 1920, country: 'Norway' },
  { username: 'rook_roller', email: 'rook_roller@example.com', displayName: 'Rook Roller', rating: 1430, puzzleRating: 1380, country: 'USA' },
  { username: 'caissa_dream', email: 'caissa@example.com', displayName: 'Caissa', rating: 1620, puzzleRating: 1700, country: 'Spain' },
  { username: 'pawn_storm', email: 'pawnstorm@example.com', displayName: 'Pawn Storm', rating: 1210, puzzleRating: 1150, country: 'Brazil' },
  { username: 'endgame_eddy', email: 'eddy@example.com', displayName: 'Endgame Eddy', rating: 1545, puzzleRating: 1600, country: 'Germany' },
  { username: 'blunder_bus', email: 'blunderbus@example.com', displayName: 'Blunder Bus', rating: 980, puzzleRating: 1020, country: 'UK' },
  { username: 'demo', email: 'demo@example.com', displayName: 'Demo Player', rating: 1200, puzzleRating: 1200, country: '' },
];

// A short demo game (Scholar's mate refuted) stored as SAN + FEN pairs.
const DEMO_GAME_MOVES = [
  { san: 'e4', uci: 'e2e4', fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1' },
  { san: 'e5', uci: 'e7e5', fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2' },
  { san: 'Qh5', uci: 'd1h5', fen: 'rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2' },
  { san: 'Nc6', uci: 'b8c6', fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR w KQkq - 2 3' },
  { san: 'Bc4', uci: 'f1c4', fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3' },
  { san: 'g6', uci: 'g7g6', fen: 'r1bqkbnr/pppp1p1p/2n3p1/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 4' },
  { san: 'Qf3', uci: 'h5f3', fen: 'r1bqkbnr/pppp1p1p/2n3p1/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR b KQkq - 1 4' },
  { san: 'Nf6', uci: 'g8f6', fen: 'r1bqkb1r/pppp1p1p/2n2np1/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 2 5' },
];

function seedUsers() {
  const passwordHash = bcrypt.hashSync('password123', 10);
  let created = 0;
  for (const user of DEMO_USERS) {
    const exists = queryOne('SELECT id FROM users WHERE username = ?', [user.username]);
    if (exists) continue;
    run(
      `INSERT INTO users (username, email, password_hash, display_name, rating, puzzle_rating, country)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [user.username, user.email, passwordHash, user.displayName,
        user.rating, user.puzzleRating, user.country],
    );
    created += 1;
  }
  logger.info(`Seeded ${created} users`);
}

function seedPuzzles() {
  const puzzlePath = path.join(__dirname, '..', '..', '..', 'data', 'puzzles.json');
  if (!fs.existsSync(puzzlePath)) {
    logger.warn(`Puzzle file missing at ${puzzlePath}, skipping puzzle seed`);
    return;
  }
  const puzzles = JSON.parse(fs.readFileSync(puzzlePath, 'utf-8'));
  const existing = queryOne('SELECT COUNT(*) AS n FROM puzzles').n;
  if (existing > 0) {
    logger.info(`Puzzles already seeded (${existing}), skipping`);
    return;
  }
  for (const puzzle of puzzles) {
    run(
      `INSERT INTO puzzles (fen, solution_uci, theme, difficulty, description, source)
       VALUES (?, ?, ?, ?, ?, 'seed')`,
      [puzzle.fen, puzzle.solution_uci, puzzle.theme,
        puzzle.difficulty, puzzle.description],
    );
  }
  logger.info(`Seeded ${puzzles.length} puzzles`);
}

function seedDemoGame() {
  const existing = queryOne('SELECT COUNT(*) AS n FROM games').n;
  if (existing > 0) {
    logger.info(`Games already seeded (${existing}), skipping`);
    return;
  }

  const white = queryOne('SELECT id FROM users WHERE username = ?', ['magnus_fan']);
  const black = queryOne('SELECT id FROM users WHERE username = ?', ['caissa_dream']);
  if (!white || !black) return;

  const lastFen = DEMO_GAME_MOVES[DEMO_GAME_MOVES.length - 1].fen;
  const result = run(
    `INSERT INTO games (white_player_id, black_player_id, mode, status, result,
       current_fen, opening_name, rated, ended_at)
     VALUES (?, ?, 'correspondence', 'resigned', '0-1', ?, ?, 1, datetime('now'))`,
    [white.id, black.id, lastFen, "King's Pawn Game"],
  );
  const gameId = result.lastInsertRowid;
  run('UPDATE games SET winner_id = ? WHERE id = ?', [black.id, gameId]);

  DEMO_GAME_MOVES.forEach((move, i) => {
    run(
      `INSERT INTO moves (game_id, ply, san, uci, fen_after, is_capture, is_check)
       VALUES (?, ?, ?, ?, ?, 0, 0)`,
      [gameId, i + 1, move.san, move.uci, move.fen],
    );
  });

  logger.info('Seeded 1 demo game');
}

function main() {
  initDatabase();
  withTransaction(() => {
    seedUsers();
    seedPuzzles();
    seedDemoGame();
  });
  logger.info('Seeding complete');
}

if (require.main === module) {
  main();
}

module.exports = { main, seedUsers, seedPuzzles, seedDemoGame };
