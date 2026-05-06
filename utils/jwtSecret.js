/**
 * Centralized JWT Secret — single source of truth
 * In production, JWT_SECRET MUST be set as an environment variable.
 * In development, a random ephemeral key is generated per server restart (safe for dev).
 */
const crypto = require('crypto');

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET && process.env.NODE_ENV === 'production') {
  throw new Error('❌ FATAL: JWT_SECRET environment variable is not set. Refusing to start in production.');
}

if (!JWT_SECRET) {
  console.warn('⚠️  WARNING: JWT_SECRET not set — using random ephemeral key. All sessions will invalidate on restart.');
}

const SECRET = JWT_SECRET || crypto.randomBytes(64).toString('hex');

module.exports = SECRET;
