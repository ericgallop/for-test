/**
 * errorHandler.js — Central error handling for the API.
 */

const logger = require('../utils/logger');

/**
 * Custom error class carrying an HTTP status.
 */
class ApiError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

function notFound(req, res) {
  res.status(404).json({ error: `Not found: ${req.method} ${req.originalUrl}` });
}

/**
 * Express error middleware (must be registered last).
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof ApiError) {
    const body = { error: err.message };
    if (err.details) body.details = err.details;
    return res.status(err.status).json(body);
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }

  logger.error('Unhandled error:', err.stack || err.message);
  return res.status(500).json({ error: 'Internal server error' });
}

module.exports = { ApiError, errorHandler, notFound };
