/**
 * Automation Engine — Core keyword matching and rule engine (Tenant Aware)
 */
const { getDatabase } = require('../database/db');
const logger = require('../utils/logger');
const { safeJsonParse } = require('../utils/helpers');

// In-memory cache for rules (keyed by tenantId)
let rulesCache = new Map();
let cacheTimestamp = new Map();
const CACHE_TTL = 30000; // 30 seconds

/**
 * Load active rules for a specific tenant, sorted by priority (highest first)
 */
function loadRules(tenantId) {
  const now = Date.now();
  const ts = cacheTimestamp.get(tenantId) || 0;
  
  if (rulesCache.has(tenantId) && (now - ts) < CACHE_TTL) {
    return rulesCache.get(tenantId);
  }

  const db = getDatabase();
  const rules = db.prepare(`
    SELECT * FROM rules 
    WHERE tenant_id = ? AND is_active = 1 
    ORDER BY priority DESC, id ASC
  `).all(tenantId);

  // Parse keywords JSON for each rule
  const parsedRules = rules.map(rule => ({
    ...rule,
    keywordList: safeJsonParse(rule.keywords) || []
  }));

  rulesCache.set(tenantId, parsedRules);
  cacheTimestamp.set(tenantId, now);
  
  logger.debug('Rules cache refreshed', { tenantId, count: parsedRules.length });
  return parsedRules;
}

/**
 * Invalidate the rules cache for all or a specific tenant
 */
function invalidateCache(tenantId = null) {
  if (tenantId) {
    rulesCache.delete(tenantId);
    cacheTimestamp.delete(tenantId);
    logger.debug('Rules cache invalidated for tenant', { tenantId });
  } else {
    rulesCache.clear();
    cacheTimestamp.clear();
    logger.debug('Rules cache invalidated globally');
  }
}

/**
 * Match incoming text and mediaId against all active rules for a tenant
 */
function matchRule(tenantId, text, mediaId = null) {
  const normalizedText = (text || '').toLowerCase().trim();
  const rules = loadRules(tenantId);

  // Try to match non-default rules first
  for (const rule of rules) {
    if (rule.is_default) continue;
    
    // If rule is bound to a specific media, skip if it doesn't match
    if (rule.target_media_id && rule.target_media_id !== mediaId) {
      continue;
    }

    const hasKeywords = rule.keywordList && rule.keywordList.length > 0;

    // Targeted media with no keywords -> match all comments on this media
    if (rule.target_media_id && !hasKeywords) {
      logger.info('Rule matched (Media Target only)', { ruleId: rule.id, tenantId, mediaId });
      return { rule, matchedKeyword: null };
    }

    if (!hasKeywords) continue;

    for (const keyword of rule.keywordList) {
      const normalizedKeyword = keyword.toLowerCase().trim();
      if (!normalizedKeyword) continue;

      if (normalizedText.includes(normalizedKeyword)) {
        logger.info('Rule matched', {
          ruleId: rule.id,
          ruleName: rule.name,
          tenantId,
          keyword: normalizedKeyword,
          mediaId
        });

        return {
          rule,
          matchedKeyword: keyword
        };
      }
    }
  }

  // Fallback to default rule
  return getDefaultRule(tenantId);
}

/**
 * Get the default fallback rule for a tenant
 */
function getDefaultRule(tenantId) {
  const rules = loadRules(tenantId);
  const defaultRule = rules.find(r => r.is_default === 1);

  if (defaultRule) {
    return {
      rule: defaultRule,
      matchedKeyword: null
    };
  }

  logger.warn('No default rule found in database', { tenantId });
  return {
    rule: {
      id: 0,
      name: 'System Fallback',
      response_text: 'Thanks for reaching out! We\'ll get back to you soon.',
      response_type: 'reply',
      priority: -999,
      is_default: 1
    },
    matchedKeyword: null
  };
}

/**
 * Test keyword matching without triggering any actions
 */
function testMatch(tenantId, text) {
  const result = matchRule(tenantId, text);
  return {
    matched: !!result,
    ruleName: result?.rule?.name || null,
    ruleId: result?.rule?.id || null,
    matchedKeyword: result?.matchedKeyword || null,
    responseText: result?.rule?.response_text || null,
    responseType: result?.rule?.response_type || null
  };
}

module.exports = {
  matchRule,
  invalidateCache,
  loadRules,
  testMatch
};
