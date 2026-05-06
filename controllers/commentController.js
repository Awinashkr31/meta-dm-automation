/**
 * Comment Controller — handles incoming comment events (Tenant Aware)
 * Matches rules and queues appropriate responses
 */
const logger = require('../utils/logger');
const { matchRule } = require('../services/automationEngine');
const { enqueue, logInteraction } = require('../services/messagingEngine');
const leadService = require('../services/leadService');
const { EVENT_TYPES, RESPONSE_TYPES, LOG_STATUS, LEAD_SOURCES } = require('../utils/constants');

/**
 * Handle an incoming comment event
 */
async function handleCommentEvent(tenantId, igAccountId, accessToken, event) {
  const { commentId, text, from, parentId } = event;

  logger.info('Processing comment', {
    commentId,
    tenantId,
    from: from.username || from.id,
    text: text.substring(0, 80)
  });

  // Skip replies to other comments (only respond to top-level comments)
  if (parentId) {
    logger.debug('Skipping reply-to-reply comment', { commentId, parentId, tenantId });
    return;
  }

  // Match the comment text against rules for this tenant
  const match = matchRule(tenantId, text, event.mediaId);

  if (!match || !match.rule) {
    logger.debug('No rule matched for comment', { commentId, tenantId });
    logInteraction({
      tenantId,
      igAccountId,
      eventType: EVENT_TYPES.COMMENT,
      igUserId: from.id,
      igUsername: from.username,
      content: text,
      actionTaken: 'No matching rule',
      status: LOG_STATUS.SKIPPED
    });
    return;
  }

  const { rule, matchedKeyword } = match;

  logger.info('Comment matched rule', {
    commentId,
    tenantId,
    ruleName: rule.name,
    keyword: matchedKeyword,
    responseType: rule.response_type
  });

  // Log the incoming comment
  logInteraction({
    tenantId,
    igAccountId,
    eventType: EVENT_TYPES.COMMENT,
    igUserId: from.id,
    igUsername: from.username,
    content: text,
    ruleId: rule.id,
    ruleName: rule.name,
    actionTaken: `Matched rule: ${rule.name}`,
    status: LOG_STATUS.SUCCESS
  });

  // Capture/update lead
  try {
    await leadService.captureOrUpdate(tenantId, {
      igUserId: from.id,
      igUsername: from.username,
      source: LEAD_SOURCES.COMMENT,
      interest: matchedKeyword || rule.name
    });
  } catch (error) {
    logger.error('Lead capture failed', { error: error.message, tenantId });
  }

  // Queue the response based on rule type
  switch (rule.response_type) {
    case RESPONSE_TYPES.REPLY:
      // Public comment reply only
      enqueue({
        tenantId,
        igAccountId,
        type: EVENT_TYPES.COMMENT_REPLY,
        commentId,
        text: rule.response_text,
        ruleId: rule.id,
        ruleName: rule.name
      });
      break;

    case RESPONSE_TYPES.DM:
      // Private DM reply only
      enqueue({
        tenantId,
        igAccountId,
        type: EVENT_TYPES.PRIVATE_REPLY,
        commentId,
        recipientId: from.id,
        text: rule.response_text,
        ruleId: rule.id,
        ruleName: rule.name
      });
      break;

    case RESPONSE_TYPES.BOTH:
      // Public reply + DM
      enqueue({
        tenantId,
        igAccountId,
        type: EVENT_TYPES.COMMENT_REPLY,
        commentId,
        text: `Thanks for your comment! 💬 Check your DMs for more info.`,
        ruleId: rule.id,
        ruleName: rule.name
      });
      enqueue({
        tenantId,
        igAccountId,
        type: EVENT_TYPES.PRIVATE_REPLY,
        commentId,
        recipientId: from.id,
        text: rule.response_text,
        ruleId: rule.id,
        ruleName: rule.name
      });
      break;

    default:
      logger.warn('Unknown response type', { responseType: rule.response_type, tenantId });
  }
}

module.exports = { handleCommentEvent };
