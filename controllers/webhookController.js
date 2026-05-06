/**
 * Webhook controller — parses and dispatches incoming Instagram events (Tenant Aware)
 */
const { getDatabase } = require('../database/db');
const logger = require('../utils/logger');
const { handleCommentEvent } = require('./commentController');
const { handleMessageEvent } = require('./messageController');

/**
 * Main webhook event handler
 */
async function handleWebhookEvent(payload) {
  if (!payload || !payload.entry) {
    logger.warn('Invalid webhook payload — missing entry');
    return;
  }

  const object = payload.object;
  logger.info('Webhook event received', { object, entries: payload.entry.length });

  if (object !== 'instagram' && object !== 'page') {
    logger.debug('Ignoring non-instagram webhook object', { object });
    return;
  }

  const db = getDatabase();

  for (const entry of payload.entry) {
    const entryId = entry.id; // This is the page_id or ig_account_id
    const time = entry.time;

    // Look up the tenant and access_token for this account
    // For Facebook Page Webhooks, entryId is the page_id. 
    // For Instagram Graph Webhooks, entryId might be ig_account_id.
    const account = db.prepare('SELECT tenant_id, access_token, ig_account_id FROM instagram_accounts WHERE page_id = ? OR ig_account_id = ?').get(entryId, entryId);

    if (!account) {
      logger.warn('Webhook received for unknown account', { entryId });
      continue;
    }

    const { tenant_id: tenantId, access_token: accessToken, ig_account_id: igAccountId } = account;

    // Handle field changes (comments, mentions, etc.)
    if (entry.changes && Array.isArray(entry.changes)) {
      for (const change of entry.changes) {
        const field = change.field;
        const value = change.value;

        logger.info('Processing change event', { field, entryId, tenantId });

        switch (field) {
          case 'comments':
            await processCommentChange(tenantId, igAccountId, accessToken, value, entryId);
            break;
          case 'live_comments':
          case 'mentions':
            logger.debug('Skipping unsupported change field', { field });
            break;
          default:
            logger.debug('Unknown change field', { field });
        }
      }
    }

    // Handle messaging events (DMs)
    if (entry.messaging && Array.isArray(entry.messaging)) {
      for (const messagingEvent of entry.messaging) {
        logger.info('Processing messaging event', { entryId, tenantId });
        await processMessagingEvent(tenantId, igAccountId, accessToken, messagingEvent, entryId);
      }
    }
  }
}

/**
 * Process a comment change event
 */
async function processCommentChange(tenantId, igAccountId, accessToken, value, entryId) {
  try {
    // Filter out own comments to prevent infinite loops
    if (value.from && value.from.id === igAccountId) {
      logger.debug('Skipping own comment', { commentId: value.id, tenantId });
      return;
    }

    await handleCommentEvent(tenantId, igAccountId, accessToken, {
      commentId: value.id,
      mediaId: value.media?.id || value.media_id,
      text: value.text || '',
      from: {
        id: value.from?.id || '',
        username: value.from?.username || ''
      },
      parentId: value.parent_id || null,
      timestamp: value.created_time || new Date().toISOString()
    });
  } catch (error) {
    logger.error('Error processing comment event', { error: error.message, value, tenantId });
  }
}

/**
 * Process a messaging (DM) event
 */
async function processMessagingEvent(tenantId, igAccountId, accessToken, event, entryId) {
  try {
    const sender = event.sender;
    const recipient = event.recipient;
    const message = event.message;

    // Filter out echo messages (messages sent by us)
    if (message?.is_echo) {
      logger.debug('Skipping echo message', { tenantId });
      return;
    }

    // Filter out messages from ourselves
    if (sender?.id === entryId || sender?.id === igAccountId) {
      logger.debug('Skipping own message', { tenantId });
      return;
    }

    if (!message || !message.text) {
      logger.debug('Skipping non-text message', { tenantId });
      return;
    }

    await handleMessageEvent(tenantId, igAccountId, accessToken, {
      senderId: sender?.id || '',
      recipientId: recipient?.id || '',
      messageId: message.mid || '',
      text: message.text || '',
      timestamp: event.timestamp || Date.now(),
      attachments: message.attachments || []
    });
  } catch (error) {
    logger.error('Error processing messaging event', { error: error.message, event, tenantId });
  }
}

module.exports = { handleWebhookEvent };
