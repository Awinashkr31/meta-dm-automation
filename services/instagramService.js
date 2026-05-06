const config = require('../config');
const logger = require('../utils/logger');

// Cache to prevent hitting rate limits
let mediaCache = {
  data: null,
  timestamp: null,
  expiresIn: 5 * 60 * 1000 // 5 minutes
};

/**
 * Fetch recent media (Posts and Reels) from Instagram Graph API
 * @param {boolean} forceRefresh - If true, bypasses cache
 * @returns {Promise<Array>} Array of media objects
 */
async function getRecentMedia(forceRefresh = false) {
  // Return cached data if valid
  if (!forceRefresh && mediaCache.data && mediaCache.timestamp && (Date.now() - mediaCache.timestamp < mediaCache.expiresIn)) {
    logger.debug('Returning cached Instagram media');
    return mediaCache.data;
  }

  const { instagramAccountId, pageAccessToken } = config.meta;
  
  if (!instagramAccountId || !pageAccessToken) {
    throw new Error('Instagram Account ID or Page Access Token is not configured.');
  }

  // The fields we want for analysis and display
  const fields = 'id,caption,media_type,media_url,thumbnail_url,permalink,like_count,comments_count,timestamp';
  const url = `https://graph.facebook.com/v19.0/${instagramAccountId}/media?fields=${fields}&limit=50&access_token=${pageAccessToken}`;

  try {
    const response = await fetch(url);
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      logger.error('Meta API Error fetching media', { status: response.status, error: errorData });
      throw new Error(errorData.error?.message || 'Failed to fetch media from Instagram');
    }

    const result = await response.json();
    const media = result.data || [];

    // Cache the result
    mediaCache.data = media;
    mediaCache.timestamp = Date.now();

    logger.info('Fetched and cached Instagram media', { count: media.length });
    return media;
  } catch (error) {
    logger.error('Error in getRecentMedia', { error: error.message });
    throw error;
  }
}

module.exports = {
  getRecentMedia
};
