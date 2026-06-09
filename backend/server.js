/**
 * server.js — Express application entry point.
 */

const express = require('express');
const cors = require('cors');
const config = require('./src/config');
const logger = require('./src/utils/logger');
const { initDatabase, closeDatabase } = require('./src/db/database');
const { apiLimiter } = require('./src/middleware/rateLimiter');
const { errorHandler, notFound } = require('./src/middleware/errorHandler');

const authRoutes = require('./src/routes/auth');
const gameRoutes = require('./src/routes/games');
const userRoutes = require('./src/routes/users');
const puzzleRoutes = require('./src/routes/puzzles');
const leaderboardRoutes = require('./src/routes/leaderboard');
const analysisRoutes = require('./src/routes/analysis');

function createApp() {
  const app = express();

  app.use(cors({ origin: config.cors.origin, credentials: true }));
  app.use(express.json({ limit: '256kb' }));
  app.use(logger.requestLogger);
  app.use('/api', apiLimiter);

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', env: config.env, uptime: process.uptime() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/games', gameRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/puzzles', puzzleRoutes);
  app.use('/api/leaderboard', leaderboardRoutes);
  app.use('/api/analysis', analysisRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

function start() {
  initDatabase();
  const app = createApp();
  const server = app.listen(config.port, config.host, () => {
    logger.info(`Chess API listening on http://${config.host}:${config.port}`);
  });

  const shutdown = (signal) => {
    logger.info(`${signal} received, shutting down`);
    server.close(() => {
      closeDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  return server;
}

if (require.main === module) {
  start();
}

module.exports = { createApp, start };
