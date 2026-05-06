/**
 * Instagram Automation Server — Entry Point
 * Express server with webhook handling, REST API, and admin dashboard
 */
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const path = require('path');

// Load config first (loads .env)
const config = require('./config');
const logger = require('./utils/logger');
const { initializeDatabase } = require('./database/init');
const { closeDatabase } = require('./database/db');

// Initialize Express
const app = express();

// ========== MIDDLEWARE ==========

// Security headers (relaxed CSP for admin SPA)
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"]
    }
  }
}));

// CORS
app.use(cors());

// Body parsing — preserve raw body for webhook signature verification
app.use(express.json({
  verify: (req, res, buf) => {
    req.rawBody = buf.toString();
  }
}));
app.use(express.urlencoded({ extended: true }));

// Request logging
app.use((req, res, next) => {
  if (req.path !== '/favicon.ico') {
    logger.debug(`${req.method} ${req.path}`, {
      ip: req.ip,
      userAgent: req.get('user-agent')?.substring(0, 60)
    });
  }
  next();
});

// ========== ROUTES ==========

// Webhook endpoints (no auth)
const webhookRoutes = require('./routes/webhook');
app.use('/webhook', webhookRoutes);

// Auth API (public)
const authRoutes = require('./routes/auth');
app.use('/api/auth', authRoutes);

// REST API (with JWT auth)
const { adminAuth } = require('./middleware/auth');
const apiRoutes = require('./routes/api');
app.use('/api', adminAuth, apiRoutes);

// Admin dashboard (static SPA)
const adminRoutes = require('./routes/admin');
app.use('/', adminRoutes);

// ========== ERROR HANDLING ==========

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Global error handler
app.use((err, req, res, next) => {
  logger.error('Unhandled error', { error: err.message, stack: err.stack });
  res.status(500).json({ error: 'Internal server error' });
});

// ========== STARTUP ==========

async function start() {
  try {
    // Initialize database
    initializeDatabase();
    logger.info('Database initialized');

    // Start server
    const PORT = config.server.port;
    app.listen(PORT, () => {
      logger.info(`🚀 Instagram Automation Server running on port ${PORT}`);
      logger.info(`📊 Admin Dashboard: http://localhost:${PORT}`);
      logger.info(`🔗 Webhook URL: http://localhost:${PORT}/webhook`);
      logger.info(`🔧 Environment: ${config.server.env}`);

      if (config.server.isDev) {
        logger.info('💡 Tip: Use ngrok to expose your webhook: ngrok http ' + PORT);
      }
    });
  } catch (error) {
    logger.error('Failed to start server', { error: error.message });
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGINT', () => {
  logger.info('Shutting down...');
  closeDatabase();
  process.exit(0);
});

process.on('SIGTERM', () => {
  logger.info('Shutting down...');
  closeDatabase();
  process.exit(0);
});

start();

module.exports = app;
