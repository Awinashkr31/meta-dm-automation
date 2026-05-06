/**
 * Instagram Graph API wrapper (Tenant Aware)
 * Thin layer over the Graph API for comments, DMs, and user info
 */
const config = require('../config');
const logger = require('../utils/logger');

const BASE_URL = `${config.meta.graphApiBase}/${config.meta.graphApiVersion}`;

/**
 * Make a Graph API request
 */
async function graphRequest(endpoint, accessToken, method = 'GET', body = null) {
  const url = `${BASE_URL}${endpoint}`;
  const options = {
    method,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${accessToken}`
    }
  };

  if (body) {
    options.body = JSON.stringify(body);
  }

  logger.debug('Graph API request', { method, endpoint });

  const response = await fetch(url, options);
  const data = await response.json();

  if (!response.ok) {
    const errorMsg = data.error?.message || 'Unknown Graph API error';
    const errorCode = data.error?.code || response.status;
    logger.error('Graph API error', { endpoint, errorCode, errorMsg });
    throw new Error(`Graph API Error (${errorCode}): ${errorMsg}`);
  }

  logger.debug('Graph API success', { endpoint });
  return data;
}

/**
 * Reply to a comment publicly
 * POST /{comment-id}/replies
 */
async function replyToComment(accessToken, commentId, text) {
  logger.info('Sending public comment reply', { commentId, textLength: text.length });
  return graphRequest(`/${commentId}/replies`, accessToken, 'POST', {
    message: text
  });
}

/**
 * Send a private reply (DM) to a commenter
 * POST /{page-id}/messages with recipient.comment_id
 */
async function sendPrivateReply(accessToken, pageId, commentId, text) {
  logger.info('Sending private reply to commenter', { commentId, pageId });
  return graphRequest(`/${pageId}/messages`, accessToken, 'POST', {
    recipient: { comment_id: commentId },
    message: { text }
  });
}

/**
 * Send a DM to a user by their IG-scoped ID
 * POST /{page-id}/messages with recipient.id
 */
async function sendDirectMessage(accessToken, pageId, recipientId, text) {
  logger.info('Sending DM', { recipientId, pageId, textLength: text.length });
  return graphRequest(`/${pageId}/messages`, accessToken, 'POST', {
    recipient: { id: recipientId },
    message: { text }
  });
}

/**
 * Get user profile info
 * GET /{user-id}?fields=name,username
 */
async function getUserProfile(accessToken, userId) {
  try {
    return await graphRequest(`/${userId}?fields=name,username,profile_pic`, accessToken);
  } catch (error) {
    logger.warn('Could not fetch user profile', { userId, error: error.message });
    return null;
  }
}

/**
 * Get comment details
 * GET /{comment-id}?fields=text,from,timestamp
 */
async function getComment(accessToken, commentId) {
  return graphRequest(`/${commentId}?fields=text,from,timestamp,media`, accessToken);
}

module.exports = {
  graphRequest,
  replyToComment,
  sendPrivateReply,
  sendDirectMessage,
  getUserProfile,
  getComment
};
