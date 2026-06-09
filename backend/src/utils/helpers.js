/**
 * helpers.js — Small shared utilities.
 */

const crypto = require('crypto');

/**
 * Cryptographically random opaque token for sessions.
 */
function generateToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

/**
 * Parse pagination query params with bounds.
 */
function parsePagination(query, defaults = { pageSize: 20, maxPageSize: 100 }) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  let pageSize = parseInt(query.pageSize, 10) || defaults.pageSize;
  pageSize = Math.min(Math.max(1, pageSize), defaults.maxPageSize);
  return { page, pageSize, offset: (page - 1) * pageSize };
}

/**
 * ISO timestamp helpers.
 */
function nowIso() {
  return new Date().toISOString();
}

function hoursFromNowIso(hours) {
  return new Date(Date.now() + hours * 3600 * 1000).toISOString();
}

/**
 * Pick a whitelist of keys from an object.
 */
function pick(obj, keys) {
  const out = {};
  for (const key of keys) {
    if (obj[key] !== undefined) out[key] = obj[key];
  }
  return out;
}

/**
 * Strip sensitive fields from a user row before sending to clients.
 */
function sanitizeUser(user) {
  if (!user) return null;
  const { password_hash, ...safe } = user;
  return safe;
}

/**
 * Format milliseconds as mm:ss for clocks.
 */
function formatClock(ms) {
  if (ms === null || ms === undefined) return '--:--';
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Validate email shape (intentionally permissive).
 */
function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * Validate username: 3-24 chars, alphanumeric plus underscore/hyphen.
 */
function isValidUsername(username) {
  return typeof username === 'string' && /^[a-zA-Z0-9_-]{3,24}$/.test(username);
}

module.exports = {
  generateToken,
  parsePagination,
  nowIso,
  hoursFromNowIso,
  pick,
  sanitizeUser,
  formatClock,
  isValidEmail,
  isValidUsername,
};
