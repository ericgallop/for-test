/**
 * logger.js — Minimal leveled logger with timestamps.
 */

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };

let currentLevel = LEVELS[process.env.LOG_LEVEL || 'info'] || LEVELS.info;

function setLevel(level) {
  if (LEVELS[level]) currentLevel = LEVELS[level];
}

function format(level, args) {
  const ts = new Date().toISOString();
  return [`[${ts}] [${level.toUpperCase()}]`, ...args];
}

function debug(...args) {
  if (currentLevel <= LEVELS.debug) console.debug(...format('debug', args));
}

function info(...args) {
  if (currentLevel <= LEVELS.info) console.log(...format('info', args));
}

function warn(...args) {
  if (currentLevel <= LEVELS.warn) console.warn(...format('warn', args));
}

function error(...args) {
  if (currentLevel <= LEVELS.error) console.error(...format('error', args));
}

/**
 * Express middleware: log each request with method, path, status, duration.
 */
function requestLogger(req, res, next) {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    const line = `${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`;
    if (res.statusCode >= 500) error(line);
    else if (res.statusCode >= 400) warn(line);
    else info(line);
  });
  next();
}

module.exports = { debug, info, warn, error, setLevel, requestLogger };
