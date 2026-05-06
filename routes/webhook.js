/**
 * Webhook routes — handles Instagram webhook verification and events
 */
const express = require('express');
const router = express.Router();
const config = require('../config');
const { verifyWebhookSignature } = require('../middleware/webhookVerify');
const { handleWebhookEvent } = require('../controllers/webhookController');
const logger = require('../utils/logger');

/**
 * GET /webhook — Verification endpoint
 * Meta sends a GET request to verify webhook ownership
 */
router.get('/', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  logger.info('Webhook verification request', { mode, tokenMatch: token === config.meta.verifyToken });

  if (mode === 'subscribe' && token === config.meta.verifyToken) {
    logger.info('Webhook verified successfully ✓');
    return res.status(200).send(challenge);
  }

  logger.warn('Webhook verification failed — token mismatch');
  return res.status(403).json({ error: 'Verification failed' });
});

/**
 * POST /webhook — Receives real-time events from Instagram
 * Must respond 200 immediately, then process async
 */
router.post('/', verifyWebhookSignature, (req, res) => {
  // Always respond 200 immediately to acknowledge receipt
  res.status(200).json({ status: 'received' });

  // Process event asynchronously
  try {
    handleWebhookEvent(req.body);
  } catch (error) {
    logger.error('Error dispatching webhook event', { error: error.message });
  }
});

module.exports = router;
