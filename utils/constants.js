/**
 * Constants — enums, event types, and shared values
 */

const EVENT_TYPES = {
  COMMENT: 'comment',
  DM_RECEIVED: 'dm_received',
  DM_SENT: 'dm_sent',
  COMMENT_REPLY: 'comment_reply',
  PRIVATE_REPLY: 'private_reply'
};

const RESPONSE_TYPES = {
  REPLY: 'reply',       // Public comment reply
  DM: 'dm',             // Private DM
  BOTH: 'both'          // Reply + DM
};

const LOG_STATUS = {
  SUCCESS: 'success',
  FAILED: 'failed',
  RATE_LIMITED: 'rate_limited',
  SKIPPED: 'skipped'
};

const CONVERSATION_STAGES = {
  NEW: 'new',
  ENGAGED: 'engaged',
  QUALIFIED: 'qualified',
  CONVERTED: 'converted'
};

const LEAD_SOURCES = {
  COMMENT: 'comment',
  DM: 'dm'
};

// Instagram Graph API endpoints
const API_ENDPOINTS = {
  COMMENT_REPLY: (commentId) => `/${commentId}/replies`,
  SEND_MESSAGE: (pageId) => `/${pageId}/messages`,
  USER_PROFILE: (userId) => `/${userId}`,
  MEDIA: (mediaId) => `/${mediaId}`
};

module.exports = {
  EVENT_TYPES,
  RESPONSE_TYPES,
  LOG_STATUS,
  CONVERSATION_STAGES,
  LEAD_SOURCES,
  API_ENDPOINTS
};
