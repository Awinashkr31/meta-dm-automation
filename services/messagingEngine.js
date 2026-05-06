/**
 * Messaging Engine — Queue-based message sender with retry and rate limiting (Tenant Aware)
 * Ensures messages are sent safely within Instagram's rate limits
 */
const config = require('../config');
const logger = require('../utils/logger');
const rateLimiter = require('./rateLimiter');
const instagramAPI = require('./instagramAPI');
const { sleep } = require('../utils/helpers');
const { getDatabase } = require('../database/db');
const { EVENT_TYPES, LOG_STATUS } = require('../utils/constants');

// In-memory message queue
const messageQueue = [];
let isProcessing = false;

/**
 * Add a message to the queue
 * @param {object} message - { tenantId, igAccountId, accessToken, type, recipientId, commentId, text, ruleId, ruleName }
 */
function enqueue(message) {
  messageQueue.push({
    ...message,
    attempts: 0,
    maxAttempts: 3,
    enqueuedAt: Date.now()
  });

  logger.info('Message enqueued', {
    tenantId: message.tenantId,
    type: message.type,
    queueLength: messageQueue.length
  });

  // Start processing if not already running
  if (!isProcessing) {
    processQueue();
  }
}

/**
 * Process the message queue sequentially with delays
 */
async function processQueue() {
  if (isProcessing) return;
  isProcessing = true;

  logger.debug('Queue processing started', { length: messageQueue.length });

  while (messageQueue.length > 0) {
    const message = messageQueue.shift();

    try {
      await sendMessage(message);
    } catch (error) {
      logger.error('Message send failed', {
        tenantId: message.tenantId,
        type: message.type,
        error: error.message,
        attempt: message.attempts
      });

      // Retry with exponential backoff
      if (message.attempts < message.maxAttempts) {
        message.attempts++;
        const backoff = Math.pow(2, message.attempts) * 1000;
        logger.info('Retrying message', { tenantId: message.tenantId, attempt: message.attempts, backoffMs: backoff });
        messageQueue.push(message);
        await sleep(backoff);
      } else {
        logInteraction({
          tenantId: message.tenantId,
          igAccountId: message.igAccountId,
          eventType: message.type,
          igUserId: message.recipientId || '',
          content: message.text,
          ruleId: message.ruleId,
          ruleName: message.ruleName,
          actionTaken: `Failed after ${message.maxAttempts} attempts`,
          responseSent: message.text,
          status: LOG_STATUS.FAILED,
          errorMessage: error.message
        });
      }
    }

    // Delay between messages to avoid spam detection
    if (messageQueue.length > 0) {
      await sleep(config.rateLimit.messageDelayMs);
    }
  }

  isProcessing = false;
  logger.debug('Queue processing complete');
}

/**
 * Send a single message, checking rate limits first
 */
async function sendMessage(message) {
  const userId = message.recipientId || message.commentId;
  const { tenantId, igAccountId } = message;

  // Check rate limits (can scope this per-tenant/user if desired)
  const rateCheck = rateLimiter.canSend(userId);
  if (!rateCheck.allowed) {
    logger.warn('Message rate limited', { tenantId, reason: rateCheck.reason });
    logInteraction({
      tenantId,
      igAccountId,
      eventType: message.type,
      igUserId: userId,
      content: message.text,
      ruleId: message.ruleId,
      ruleName: message.ruleName,
      actionTaken: 'Rate limited',
      responseSent: message.text,
      status: LOG_STATUS.RATE_LIMITED,
      errorMessage: rateCheck.reason
    });
    return; // Don't retry rate-limited messages
  }

  // Lookup the latest access_token and page_id for this account
  const db = getDatabase();
  const account = db.prepare('SELECT access_token, page_id FROM instagram_accounts WHERE tenant_id = ? AND ig_account_id = ?').get(tenantId, igAccountId);

  if (!account) {
    logger.error('Cannot send message: Instagram account not found', { tenantId, igAccountId });
    return; // Fast fail if account deleted
  }

  const { access_token: accessToken, page_id: pageId } = account;
  let result;

  switch (message.type) {
    case EVENT_TYPES.COMMENT_REPLY:
      result = await instagramAPI.replyToComment(accessToken, message.commentId, message.text);
      break;

    case EVENT_TYPES.PRIVATE_REPLY:
      result = await instagramAPI.sendPrivateReply(accessToken, pageId, message.commentId, message.text);
      break;

    case EVENT_TYPES.DM_SENT:
      result = await instagramAPI.sendDirectMessage(accessToken, pageId, message.recipientId, message.text);
      break;

    default:
      logger.warn('Unknown message type', { type: message.type, tenantId });
      return;
  }

  // Record the send for rate limiting
  rateLimiter.recordSend(userId);

  // Log success
  logInteraction({
    tenantId,
    igAccountId,
    eventType: message.type,
    igUserId: userId,
    content: message.text,
    ruleId: message.ruleId,
    ruleName: message.ruleName,
    actionTaken: `Sent ${message.type}`,
    responseSent: message.text,
    status: LOG_STATUS.SUCCESS
  });

  logger.info('Message sent successfully', { type: message.type, userId, tenantId });
  return result;
}

/**
 * Log an interaction to the database
 */
function logInteraction({ tenantId, igAccountId, eventType, igUserId, igUsername, content, ruleId, ruleName, actionTaken, responseSent, status, errorMessage }) {
  try {
    const db = getDatabase();
    db.prepare(`
      INSERT INTO interaction_logs (tenant_id, ig_account_id, event_type, ig_user_id, ig_username, content, rule_id, rule_name, action_taken, response_sent, status, error_message)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(tenantId, igAccountId || null, eventType, igUserId || null, igUsername || null, content || null, ruleId || null, ruleName || null, actionTaken || null, responseSent || null, status, errorMessage || null);
  } catch (error) {
    logger.error('Failed to log interaction', { error: error.message, tenantId });
  }
}

/**
 * Get queue status (for admin dashboard)
 */
function getQueueStatus() {
  return {
    queueLength: messageQueue.length,
    isProcessing,
    rateLimiterStatus: rateLimiter.getStatus()
  };
}

module.exports = {
  enqueue,
  getQueueStatus,
  logInteraction
};
