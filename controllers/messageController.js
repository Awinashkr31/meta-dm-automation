/**
 * Message Controller — handles incoming DM events (Tenant Aware)
 * Manages conversation state, matches rules, and queues replies
 */
const logger = require('../utils/logger');
const { matchRule } = require('../services/automationEngine');
const { enqueue, logInteraction } = require('../services/messagingEngine');
const leadService = require('../services/leadService');
const { getDatabase } = require('../database/db');
const { EVENT_TYPES, LOG_STATUS, LEAD_SOURCES, CONVERSATION_STAGES } = require('../utils/constants');

/**
 * Handle an incoming DM event
 */
async function handleMessageEvent(tenantId, igAccountId, accessToken, event) {
  const { senderId, text, timestamp } = event;

  logger.info('Processing DM', {
    senderId,
    tenantId,
    text: text.substring(0, 80)
  });

  // Get or create conversation state
  const conversation = getOrCreateConversation(tenantId, igAccountId, senderId);
  const isFirstMessage = conversation.messages_received === 0;

  // Update conversation stats
  updateConversation(tenantId, igAccountId, senderId, {
    lastMessageText: text,
    messagesReceived: conversation.messages_received + 1,
    // Set 24-hour window expiry
    windowExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
  });

  // Match the message text against rules
  const match = matchRule(tenantId, text);

  if (!match || !match.rule) {
    logger.debug('No rule matched for DM', { senderId, tenantId });
    logInteraction({
      tenantId,
      igAccountId,
      eventType: EVENT_TYPES.DM_RECEIVED,
      igUserId: senderId,
      content: text,
      actionTaken: 'No matching rule',
      status: LOG_STATUS.SKIPPED
    });
    return;
  }

  const { rule, matchedKeyword } = match;

  logger.info('DM matched rule', {
    senderId,
    tenantId,
    ruleName: rule.name,
    keyword: matchedKeyword,
    isFirstMessage
  });

  // Log the incoming DM
  logInteraction({
    tenantId,
    igAccountId,
    eventType: EVENT_TYPES.DM_RECEIVED,
    igUserId: senderId,
    content: text,
    ruleId: rule.id,
    ruleName: rule.name,
    actionTaken: `Matched rule: ${rule.name}`,
    status: LOG_STATUS.SUCCESS
  });

  // Capture/update lead
  try {
    await leadService.captureOrUpdate(tenantId, {
      igUserId: senderId,
      source: LEAD_SOURCES.DM,
      interest: matchedKeyword || rule.name
    });
  } catch (error) {
    logger.error('Lead capture failed', { error: error.message, tenantId });
  }

  // Update conversation stage
  if (isFirstMessage) {
    updateConversationStage(tenantId, igAccountId, senderId, CONVERSATION_STAGES.ENGAGED);
  }

  // Update last matched rule
  updateConversation(tenantId, igAccountId, senderId, {
    lastRuleMatched: rule.id,
    messagesSent: conversation.messages_sent + 1
  });

  // Queue the reply
  enqueue({
    tenantId,
    igAccountId,
    type: EVENT_TYPES.DM_SENT,
    recipientId: senderId,
    text: rule.response_text,
    ruleId: rule.id,
    ruleName: rule.name
  });
}

/**
 * Get or create a conversation record for a user
 */
function getOrCreateConversation(tenantId, igAccountId, igUserId) {
  const db = getDatabase();

  let conversation = db.prepare(
    'SELECT * FROM conversations WHERE ig_user_id = ? AND tenant_id = ?'
  ).get(igUserId, tenantId);

  if (!conversation) {
    db.prepare(`
      INSERT INTO conversations (tenant_id, ig_account_id, ig_user_id, stage, messages_received, messages_sent)
      VALUES (?, ?, ?, ?, 0, 0)
    `).run(tenantId, igAccountId || null, igUserId, CONVERSATION_STAGES.NEW);

    conversation = db.prepare(
      'SELECT * FROM conversations WHERE ig_user_id = ? AND tenant_id = ?'
    ).get(igUserId, tenantId);

    logger.info('New conversation created', { igUserId, tenantId });
  }

  return conversation;
}

/**
 * Update conversation fields
 */
function updateConversation(tenantId, igAccountId, igUserId, updates) {
  const db = getDatabase();
  const sets = [];
  const values = [];

  if (updates.lastMessageText !== undefined) {
    sets.push('last_message_text = ?');
    values.push(updates.lastMessageText);
  }
  if (updates.lastRuleMatched !== undefined) {
    sets.push('last_rule_matched = ?');
    values.push(updates.lastRuleMatched);
  }
  if (updates.messagesReceived !== undefined) {
    sets.push('messages_received = ?');
    values.push(updates.messagesReceived);
  }
  if (updates.messagesSent !== undefined) {
    sets.push('messages_sent = ?');
    values.push(updates.messagesSent);
  }
  if (updates.windowExpiresAt !== undefined) {
    sets.push('window_expires_at = ?');
    values.push(updates.windowExpiresAt);
  }

  sets.push("updated_at = datetime('now')");
  values.push(igUserId, tenantId);

  if (sets.length > 1) {
    db.prepare(`UPDATE conversations SET ${sets.join(', ')} WHERE ig_user_id = ? AND tenant_id = ?`).run(...values);
  }
}

/**
 * Update conversation stage
 */
function updateConversationStage(tenantId, igAccountId, igUserId, stage) {
  const db = getDatabase();
  db.prepare(`
    UPDATE conversations SET stage = ?, updated_at = datetime('now') WHERE ig_user_id = ? AND tenant_id = ?
  `).run(stage, igUserId, tenantId);

  logger.info('Conversation stage updated', { igUserId, stage, tenantId });
}

module.exports = { handleMessageEvent };
