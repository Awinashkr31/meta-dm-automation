/**
 * SQLite database connection singleton
 * Uses better-sqlite3 for synchronous, high-performance access
 */
const Database = require('better-sqlite3');
const path = require('path');
const logger = require('../utils/logger');

const DB_PATH = path.join(__dirname, '..', 'data', 'automation.db');

let db = null;

function getDatabase() {
  if (!db) {
    db = new Database(DB_PATH);

    // Enable WAL mode for better concurrent read/write performance
    db.pragma('journal_mode = WAL');

    // Enable foreign keys
    db.pragma('foreign_keys = ON');

    // Optimize for performance
    db.pragma('synchronous = NORMAL');
    db.pragma('cache_size = -64000'); // 64MB cache

    logger.info('Database connected', { path: DB_PATH });
  }
  return db;
}

function closeDatabase() {
  if (db) {
    db.close();
    db = null;
    logger.info('Database connection closed');
  }
}

module.exports = { getDatabase, closeDatabase };
