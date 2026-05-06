/**
 * Webhook signature verification middleware
 * Validates X-Hub-Signature-256 header using HMAC-SHA256
 */
const crypto = require('crypto');
const config = require('../config');
const logger = require('../utils/logger');

function verifyWebhookSignature(req, res, next) {
  const signature = req.headers['x-hub-signature-256'];

  if (!signature) {
    logger.warn('Webhook request missing signature header');
    return res.status(401).json({ error: 'Missing signature' });
  }

  if (!config.meta.appSecret) {
    logger.error('META_APP_SECRET not configured — cannot verify webhooks');
    return res.status(500).json({ error: 'Server misconfigured' });
  }

  const expectedSignature = 'sha256=' + crypto
    .createHmac('sha256', config.meta.appSecret)
    .update(req.rawBody || '')
    .digest('hex');

  const isValid = crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSignature)
  );

  if (!isValid) {
    logger.warn('Webhook signature verification failed', {
      received: signature.substring(0, 20) + '...'
    });
    return res.status(401).json({ error: 'Invalid signature' });
  }

  logger.debug('Webhook signature verified ✓');
  next();
}

module.exports = { verifyWebhookSignature };
