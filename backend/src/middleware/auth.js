/**
 * auth.js — Bearer-token authentication middleware.
 * Tokens are opaque session tokens stored in the sessions table.
 */

const { queryOne, run } = require('../db/database');
const { nowIso } = require('../utils/helpers');

/**
 * Resolve the session token from the Authorization header.
 */
function extractToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return null;
}

/**
 * Look up the user for a token. Returns null if missing/expired.
 */
function resolveUser(token) {
  if (!token) return null;
  const session = queryOne(
    'SELECT * FROM sessions WHERE token = ? AND expires_at > ?',
    [token, nowIso()],
  );
  if (!session) return null;
  const user = queryOne('SELECT * FROM users WHERE id = ?', [session.user_id]);
  if (user) {
    run('UPDATE users SET last_seen_at = ? WHERE id = ?', [nowIso(), user.id]);
  }
  return user || null;
}

/**
 * Require a valid session. Attaches req.user.
 */
function requireAuth(req, res, next) {
  const user = resolveUser(extractToken(req));
  if (!user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  req.user = user;
  return next();
}

/**
 * Attach req.user when a valid token is present, but allow anonymous access.
 */
function optionalAuth(req, res, next) {
  req.user = resolveUser(extractToken(req));
  return next();
}

/**
 * Require admin flag on the authenticated user.
 */
function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  if (!req.user.is_admin) {
    return res.status(403).json({ error: 'Admin access required' });
  }
  return next();
}

module.exports = { requireAuth, optionalAuth, requireAdmin, extractToken };
