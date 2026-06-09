-- schema.sql — SQLite schema for the chess application.

PRAGMA foreign_keys = ON;

-- Registered players.
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  display_name TEXT,
  bio TEXT DEFAULT '',
  country TEXT DEFAULT '',
  avatar_color TEXT DEFAULT '#4f46e5',
  rating INTEGER NOT NULL DEFAULT 1200,
  puzzle_rating INTEGER NOT NULL DEFAULT 1200,
  is_admin INTEGER NOT NULL DEFAULT 0,
  preferences_json TEXT DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_seen_at TEXT
);

-- A single chess game. Either player slot may be NULL for an AI opponent.
CREATE TABLE IF NOT EXISTS games (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  white_player_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  black_player_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  ai_difficulty TEXT CHECK (ai_difficulty IN ('beginner', 'easy', 'medium', 'hard')),
  ai_color TEXT CHECK (ai_color IN ('w', 'b')),
  mode TEXT NOT NULL DEFAULT 'ai' CHECK (mode IN ('ai', 'local', 'correspondence')),
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'check', 'checkmate', 'stalemate',
                      'draw_fifty_move', 'draw_insufficient_material',
                      'draw_agreed', 'resigned', 'aborted', 'timeout')),
  result TEXT CHECK (result IN ('1-0', '0-1', '1/2-1/2', '*')) DEFAULT '*',
  winner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  current_fen TEXT NOT NULL,
  opening_name TEXT DEFAULT '',
  time_control_seconds INTEGER,
  increment_seconds INTEGER DEFAULT 0,
  white_time_remaining_ms INTEGER,
  black_time_remaining_ms INTEGER,
  rated INTEGER NOT NULL DEFAULT 1,
  started_at TEXT NOT NULL DEFAULT (datetime('now')),
  ended_at TEXT
);

-- Every move played in every game, in order.
CREATE TABLE IF NOT EXISTS moves (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  game_id INTEGER NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  ply INTEGER NOT NULL,
  san TEXT NOT NULL,
  uci TEXT NOT NULL,
  fen_after TEXT NOT NULL,
  is_capture INTEGER NOT NULL DEFAULT 0,
  is_check INTEGER NOT NULL DEFAULT 0,
  time_spent_ms INTEGER,
  engine_score INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (game_id, ply)
);

-- Tactics puzzles. FEN is the starting position; solution is a UCI sequence.
CREATE TABLE IF NOT EXISTS puzzles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  fen TEXT NOT NULL,
  solution_uci TEXT NOT NULL,           -- comma-separated UCI moves
  theme TEXT NOT NULL,                  -- fork, pin, mate_in_1, mate_in_2, ...
  difficulty INTEGER NOT NULL DEFAULT 1200,
  description TEXT DEFAULT '',
  source TEXT DEFAULT 'generated',
  times_attempted INTEGER NOT NULL DEFAULT 0,
  times_solved INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- A user's attempt at a puzzle.
CREATE TABLE IF NOT EXISTS puzzle_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  puzzle_id INTEGER NOT NULL REFERENCES puzzles(id) ON DELETE CASCADE,
  solved INTEGER NOT NULL DEFAULT 0,
  moves_played TEXT DEFAULT '',
  time_spent_ms INTEGER,
  rating_change INTEGER NOT NULL DEFAULT 0,
  attempted_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Rating history snapshots for charting.
CREATE TABLE IF NOT EXISTS rating_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'game' CHECK (kind IN ('game', 'puzzle')),
  rating INTEGER NOT NULL,
  delta INTEGER NOT NULL,
  game_id INTEGER REFERENCES games(id) ON DELETE SET NULL,
  puzzle_id INTEGER REFERENCES puzzles(id) ON DELETE SET NULL,
  recorded_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Session tokens (simple opaque token auth).
CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  user_agent TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL
);

-- Saved board positions / bookmarks for study.
CREATE TABLE IF NOT EXISTS saved_positions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  fen TEXT NOT NULL,
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_games_white ON games(white_player_id);
CREATE INDEX IF NOT EXISTS idx_games_black ON games(black_player_id);
CREATE INDEX IF NOT EXISTS idx_games_status ON games(status);
CREATE INDEX IF NOT EXISTS idx_moves_game ON moves(game_id);
CREATE INDEX IF NOT EXISTS idx_puzzles_theme ON puzzles(theme);
CREATE INDEX IF NOT EXISTS idx_puzzles_difficulty ON puzzles(difficulty);
CREATE INDEX IF NOT EXISTS idx_attempts_user ON puzzle_attempts(user_id);
CREATE INDEX IF NOT EXISTS idx_rating_history_user ON rating_history(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token);
