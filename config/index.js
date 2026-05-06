/**
 * Configuration loader — validates and exports environment variables
 */
require('dotenv').config();

const requiredVars = [
  'META_APP_SECRET',
  'META_VERIFY_TOKEN',
  'PAGE_ACCESS_TOKEN',
  'INSTAGRAM_ACCOUNT_ID',
  'PAGE_ID'
];

// In production, enforce all required vars. In dev, warn only.
const missing = requiredVars.filter(v => !process.env[v]);
if (missing.length > 0) {
  const msg = `Missing environment variables: ${missing.join(', ')}`;
  if (process.env.NODE_ENV === 'production') {
    throw new Error(msg);
  } else {
    console.warn(`⚠️  ${msg} — some features will be unavailable`);
  }
}

const config = {
  // Meta / Instagram
  meta: {
    appSecret: process.env.META_APP_SECRET || '',
    verifyToken: process.env.META_VERIFY_TOKEN || 'default_verify_token',
    pageAccessToken: process.env.PAGE_ACCESS_TOKEN || '',
    instagramAccountId: process.env.INSTAGRAM_ACCOUNT_ID || '',
    pageId: process.env.PAGE_ID || '',
    graphApiVersion: 'v22.0',
    graphApiBase: 'https://graph.facebook.com'
  },

  // Server
  server: {
    port: parseInt(process.env.PORT, 10) || 3000,
    env: process.env.NODE_ENV || 'development',
    isDev: (process.env.NODE_ENV || 'development') === 'development'
  },

  // Admin auth
  admin: {
    username: process.env.ADMIN_USERNAME || 'admin',
    password: process.env.ADMIN_PASSWORD || 'admin123'
  },

  // Rate limiting
  rateLimit: {
    maxPerHour: parseInt(process.env.MAX_MESSAGES_PER_HOUR, 10) || 200,
    maxPerUserPerHour: parseInt(process.env.MAX_MESSAGES_PER_USER_PER_HOUR, 10) || 3,
    messageDelayMs: parseInt(process.env.MESSAGE_DELAY_MS, 10) || 1000
  },

  // Logging
  logging: {
    level: process.env.LOG_LEVEL || 'debug'
  }
};

module.exports = config;
