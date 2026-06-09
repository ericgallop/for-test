/**
 * database.js — SQLite connection management and query helpers.
 * Uses Node's built-in node:sqlite module (Node 22.5+): synchronous,
 * transaction-friendly, zero native dependencies.
 */

const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');
const path = require('path');
const config = require('../config');
const logger = require('../utils/logger');

let db = null;

/**
 * Open (or create) the database and apply the schema.
 */
function initDatabase(dbPath = config.dbPath) {
  if (db) return db;

  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  db = new DatabaseSync(dbPath);
  try {
    db.exec('PRAGMA journal_mode = WAL');
  } catch {
    // WAL is unavailable on some filesystems (e.g. network mounts);
    // fall back to the default journal mode.
    logger.warn('WAL journal mode unavailable, using default');
  }
  db.exec('PRAGMA foreign_keys = ON');

  const schemaPath = path.join(__dirname, 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf-8');
  db.exec(schema);

  logger.info(`Database initialized at ${dbPath}`);
  return db;
}

function getDb() {
  if (!db) {
    initDatabase();
  }
  return db;
}

/**
 * Run a function inside a transaction. Rolls back on throw.
 * Supports one level of nesting via savepoints.
 */
let txDepth = 0;

function withTransaction(fn) {
  const database = getDb();
  const savepoint = `sp_${txDepth}`;

  if (txDepth === 0) {
    database.exec('BEGIN');
  } else {
    database.exec(`SAVEPOINT ${savepoint}`);
  }

  txDepth += 1;
  try {
    const result = fn();
    txDepth -= 1;
    if (txDepth === 0) {
      database.exec('COMMIT');
    } else {
      database.exec(`RELEASE ${savepoint}`);
    }
    return result;
  } catch (err) {
    txDepth -= 1;
    if (txDepth === 0) {
      database.exec('ROLLBACK');
    } else {
      database.exec(`ROLLBACK TO ${savepoint}`);
    }
    throw err;
  }
}

/**
 * Convenience: fetch one row.
 */
function queryOne(sql, params = []) {
  return getDb().prepare(sql).get(...params);
}

/**
 * Convenience: fetch all rows.
 */
function queryAll(sql, params = []) {
  return getDb().prepare(sql).all(...params);
}

/**
 * Convenience: run a statement, returning { changes, lastInsertRowid }.
 */
function run(sql, params = []) {
  return getDb().prepare(sql).run(...params);
}

/**
 * Close the connection (used by tests and graceful shutdown).
 */
function closeDatabase() {
  if (db) {
    db.close();
    db = null;
    txDepth = 0;
    logger.info('Database connection closed');
  }
}

module.exports = {
  initDatabase,
  getDb,
  withTransaction,
  queryOne,
  queryAll,
  run,
  closeDatabase,
};
