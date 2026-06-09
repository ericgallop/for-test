/**
 * config.js — Centralized configuration, sourced from environment variables
 * with sensible development defaults.
 */

const path = require('path');

const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3001', 10),
  host: process.env.HOST || '0.0.0.0',

  dbPath: process.env.DB_PATH || path.join(__dirname, '..', 'data', 'chess.db'),

  // Session tokens
  sessionTtlHours: parseInt(process.env.SESSION_TTL_HOURS || '720', 10), // 30 days
  bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS || '10', 10),

  // Rate limiting
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10),
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX || '120', 10),
    authWindowMs: parseInt(process.env.AUTH_RATE_LIMIT_WINDOW_MS || '300000', 10),
    authMaxRequests: parseInt(process.env.AUTH_RATE_LIMIT_MAX || '10', 10),
  },

  // Elo rating parameters
  elo: {
    kFactorNew: 40, // players with < 30 rated games
    kFactorEstablished: 20,
    kFactorMaster: 10, // rating >= 2400
    provisionalGames: 30,
    floor: 100,
  },

  // Engine limits
  engine: {
    maxAnalysisDepth: 4,
    defaultAnalysisDepth: 3,
    moveTimeBudgetMs: 5000,
  },

  // Pagination defaults
  pagination: {
    defaultPageSize: 20,
    maxPageSize: 100,
  },

  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  },

  logLevel: process.env.LOG_LEVEL || 'info',
};

module.exports = config;
