/**
 * Winston logger — structured logging with console + file transports
 */
const { createLogger, format, transports } = require('winston');
const path = require('path');
const config = require('../config');

const { combine, timestamp, printf, colorize, errors, json } = format;

// Human-readable format for development
const devFormat = printf(({ level, message, timestamp, stack, ...meta }) => {
  const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
  return `${timestamp} [${level}]: ${stack || message}${metaStr}`;
});

const logger = createLogger({
  level: config.logging.level,
  format: combine(
    errors({ stack: true }),
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss' })
  ),
  defaultMeta: { service: 'insta-automation' },
  transports: [
    // Console — colorized in dev, JSON in prod
    new transports.Console({
      format: config.server.isDev
        ? combine(colorize(), devFormat)
        : combine(json())
    }),

    // File — errors only
    new transports.File({
      filename: path.join(__dirname, '..', 'logs', 'error.log'),
      level: 'error',
      format: combine(json()),
      maxsize: 5 * 1024 * 1024, // 5MB
      maxFiles: 5
    }),

    // File — all logs
    new transports.File({
      filename: path.join(__dirname, '..', 'logs', 'combined.log'),
      format: combine(json()),
      maxsize: 10 * 1024 * 1024, // 10MB
      maxFiles: 3
    })
  ]
});

module.exports = logger;
