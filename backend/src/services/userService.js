/**
 * userService.js — Registration, login, sessions, profiles, preferences.
 */

const bcrypt = require('bcryptjs');
const config = require('../config');
const { queryOne, queryAll, run } = require('../db/database');
const { ApiError } = require('../middleware/errorHandler');
const {
  generateToken,
  hoursFromNowIso,
  sanitizeUser,
  isValidEmail,
  isValidUsername,
} = require('../utils/helpers');

/**
 * Register a new user and open a session.
 */
function register({ username, email, password, displayName }) {
  if (!isValidUsername(username)) {
    throw new ApiError(400, 'Username must be 3-24 characters (letters, digits, _ or -)');
  }
  if (!isValidEmail(email)) {
    throw new ApiError(400, 'Invalid email address');
  }
  if (typeof password !== 'string' || password.length < 8) {
    throw new ApiError(400, 'Password must be at least 8 characters');
  }

  const existingUsername = queryOne('SELECT id FROM users WHERE username = ?', [username]);
  if (existingUsername) throw new ApiError(409, 'Username already taken');
  const existingEmail = queryOne('SELECT id FROM users WHERE email = ?', [email]);
  if (existingEmail) throw new ApiError(409, 'Email already registered');

  const passwordHash = bcrypt.hashSync(password, config.bcryptRounds);
  const result = run(
    `INSERT INTO users (username, email, password_hash, display_name)
     VALUES (?, ?, ?, ?)`,
    [username, email, passwordHash, displayName || username],
  );

  const user = queryOne('SELECT * FROM users WHERE id = ?', [result.lastInsertRowid]);
  const token = openSession(user.id);
  return { user: sanitizeUser(user), token };
}

/**
 * Login with username (or email) + password.
 */
function login({ username, password, userAgent }) {
  const user = queryOne(
    'SELECT * FROM users WHERE username = ? OR email = ?',
    [username, username],
  );
  if (!user || !bcrypt.compareSync(password || '', user.password_hash)) {
    throw new ApiError(401, 'Invalid username or password');
  }
  const token = openSession(user.id, userAgent);
  return { user: sanitizeUser(user), token };
}

function openSession(userId, userAgent = '') {
  const token = generateToken();
  run(
    `INSERT INTO sessions (user_id, token, user_agent, expires_at)
     VALUES (?, ?, ?, ?)`,
    [userId, token, userAgent, hoursFromNowIso(config.sessionTtlHours)],
  );
  return token;
}

/**
 * Logout: destroy the presented session token.
 */
function logout(token) {
  if (!token) return;
  run('DELETE FROM sessions WHERE token = ?', [token]);
}

/**
 * Public profile: user info plus aggregate stats.
 */
function getProfile(username) {
  const user = queryOne('SELECT * FROM users WHERE username = ?', [username]);
  if (!user) throw new ApiError(404, `User ${username} not found`);

  const stats = queryOne(
    `SELECT
       COUNT(*) AS total_games,
       SUM(CASE WHEN winner_id = ? THEN 1 ELSE 0 END) AS wins,
       SUM(CASE WHEN result = '1/2-1/2' THEN 1 ELSE 0 END) AS draws,
       SUM(CASE WHEN winner_id IS NOT NULL AND winner_id != ? THEN 1 ELSE 0 END) AS losses
     FROM games
     WHERE (white_player_id = ? OR black_player_id = ?) AND result != '*'`,
    [user.id, user.id, user.id, user.id],
  );

  const puzzleStats = queryOne(
    `SELECT COUNT(*) AS attempted,
            SUM(CASE WHEN solved = 1 THEN 1 ELSE 0 END) AS solved
     FROM puzzle_attempts WHERE user_id = ?`,
    [user.id],
  );

  return {
    user: sanitizeUser(user),
    stats: {
      totalGames: stats.total_games || 0,
      wins: stats.wins || 0,
      draws: stats.draws || 0,
      losses: stats.losses || 0,
      puzzlesAttempted: puzzleStats.attempted || 0,
      puzzlesSolved: puzzleStats.solved || 0,
    },
  };
}

/**
 * Update profile fields for the authenticated user.
 */
function updateProfile(userId, { displayName, bio, country, avatarColor }) {
  const updates = [];
  const params = [];

  if (displayName !== undefined) {
    if (typeof displayName !== 'string' || displayName.length > 50) {
      throw new ApiError(400, 'Display name must be a string of up to 50 characters');
    }
    updates.push('display_name = ?');
    params.push(displayName);
  }
  if (bio !== undefined) {
    if (typeof bio !== 'string' || bio.length > 500) {
      throw new ApiError(400, 'Bio must be a string of up to 500 characters');
    }
    updates.push('bio = ?');
    params.push(bio);
  }
  if (country !== undefined) {
    updates.push('country = ?');
    params.push(String(country).slice(0, 60));
  }
  if (avatarColor !== undefined) {
    if (!/^#[0-9a-fA-F]{6}$/.test(avatarColor)) {
      throw new ApiError(400, 'Avatar color must be a hex color like #4f46e5');
    }
    updates.push('avatar_color = ?');
    params.push(avatarColor);
  }

  if (updates.length === 0) {
    throw new ApiError(400, 'No valid fields to update');
  }

  params.push(userId);
  run(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, params);
  return sanitizeUser(queryOne('SELECT * FROM users WHERE id = ?', [userId]));
}

/**
 * Get / set board and UI preferences (stored as JSON blob).
 */
function getPreferences(userId) {
  const user = queryOne('SELECT preferences_json FROM users WHERE id = ?', [userId]);
  try {
    return JSON.parse(user.preferences_json || '{}');
  } catch {
    return {};
  }
}

const ALLOWED_PREF_KEYS = new Set([
  'boardTheme', 'pieceSet', 'showLegalMoves', 'autoQueen',
  'soundEnabled', 'confirmResign', 'animationSpeed',
]);

function updatePreferences(userId, prefs) {
  if (typeof prefs !== 'object' || prefs === null || Array.isArray(prefs)) {
    throw new ApiError(400, 'Preferences must be an object');
  }
  const current = getPreferences(userId);
  for (const [key, value] of Object.entries(prefs)) {
    if (!ALLOWED_PREF_KEYS.has(key)) {
      throw new ApiError(400, `Unknown preference: ${key}`);
    }
    current[key] = value;
  }
  run('UPDATE users SET preferences_json = ? WHERE id = ?', [
    JSON.stringify(current), userId,
  ]);
  return current;
}

/**
 * Search users by username prefix (for choosing correspondence opponents).
 */
function searchUsers(prefix, limit = 10) {
  if (typeof prefix !== 'string' || prefix.length < 2) {
    throw new ApiError(400, 'Search needs at least 2 characters');
  }
  return queryAll(
    `SELECT id, username, display_name, rating, country, avatar_color
     FROM users WHERE username LIKE ? ORDER BY rating DESC LIMIT ?`,
    [`${prefix}%`, limit],
  );
}

module.exports = {
  register,
  login,
  logout,
  getProfile,
  updateProfile,
  getPreferences,
  updatePreferences,
  searchUsers,
};
