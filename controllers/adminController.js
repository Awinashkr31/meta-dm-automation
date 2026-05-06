/**
 * Admin Controller — CRUD operations for rules, leads, logs, and settings (Tenant Aware)
 */
const { getDatabase } = require('../database/db');
const logger = require('../utils/logger');
const { invalidateCache, testMatch } = require('../services/automationEngine');
const leadService = require('../services/leadService');
const { getQueueStatus } = require('../services/messagingEngine');

// ========== RULES ==========

function getRules(tenantId) {
  const db = getDatabase();
  return db.prepare('SELECT * FROM rules WHERE tenant_id = ? ORDER BY priority DESC, id ASC').all(tenantId);
}

function getRule(tenantId, id) {
  const db = getDatabase();
  return db.prepare('SELECT * FROM rules WHERE id = ? AND tenant_id = ?').get(id, tenantId);
}

function createRule(tenantId, { name, keywords, response_text, response_type, priority, is_default, target_media_id, target_media_data, ig_account_id }) {
  const db = getDatabase();
  const result = db.prepare(`
    INSERT INTO rules (tenant_id, ig_account_id, name, keywords, response_text, response_type, priority, is_default, target_media_id, target_media_data)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    tenantId,
    ig_account_id || null,
    name,
    JSON.stringify(keywords || []),
    response_text,
    response_type || 'reply',
    priority || 0,
    is_default ? 1 : 0,
    target_media_id || null,
    target_media_data || null
  );
  invalidateCache();
  logger.info('Rule created', { id: result.lastInsertRowid, name, tenantId });
  return { id: result.lastInsertRowid };
}

function updateRule(tenantId, id, updates) {
  const db = getDatabase();
  const existing = db.prepare('SELECT * FROM rules WHERE id = ? AND tenant_id = ?').get(id, tenantId);
  if (!existing) return null;

  const fields = {
    name: updates.name ?? existing.name,
    keywords: updates.keywords ? JSON.stringify(updates.keywords) : existing.keywords,
    response_text: updates.response_text ?? existing.response_text,
    response_type: updates.response_type ?? existing.response_type,
    priority: updates.priority ?? existing.priority,
    is_active: updates.is_active !== undefined ? (updates.is_active ? 1 : 0) : existing.is_active,
    is_default: updates.is_default !== undefined ? (updates.is_default ? 1 : 0) : existing.is_default,
    target_media_id: updates.target_media_id !== undefined ? updates.target_media_id : existing.target_media_id,
    target_media_data: updates.target_media_data !== undefined ? updates.target_media_data : existing.target_media_data
  };

  db.prepare(`
    UPDATE rules SET name=?, keywords=?, response_text=?, response_type=?, priority=?, is_active=?, is_default=?, target_media_id=?, target_media_data=?, updated_at=datetime('now')
    WHERE id = ? AND tenant_id = ?
  `).run(fields.name, fields.keywords, fields.response_text, fields.response_type, fields.priority, fields.is_active, fields.is_default, fields.target_media_id, fields.target_media_data, id, tenantId);

  invalidateCache();
  logger.info('Rule updated', { id, name: fields.name, tenantId });
  return getRule(tenantId, id);
}

function deleteRule(tenantId, id) {
  const db = getDatabase();
  const rule = db.prepare('SELECT * FROM rules WHERE id = ? AND tenant_id = ?').get(id, tenantId);
  if (!rule) return false;

  db.prepare('DELETE FROM rules WHERE id = ? AND tenant_id = ?').run(id, tenantId);
  invalidateCache();
  logger.info('Rule deleted', { id, name: rule.name, tenantId });
  return true;
}

function toggleRule(tenantId, id) {
  const db = getDatabase();
  const rule = db.prepare('SELECT * FROM rules WHERE id = ? AND tenant_id = ?').get(id, tenantId);
  if (!rule) return null;

  const newState = rule.is_active ? 0 : 1;
  db.prepare('UPDATE rules SET is_active = ?, updated_at = datetime(\'now\') WHERE id = ? AND tenant_id = ?').run(newState, id, tenantId);
  invalidateCache();
  return { ...rule, is_active: newState };
}

// ========== LOGS ==========

function getLogs(tenantId, { page = 1, limit = 50, eventType, status, search } = {}) {
  const db = getDatabase();
  const offset = (page - 1) * limit;
  const conditions = ['tenant_id = ?'];
  const params = [tenantId];

  if (eventType) {
    conditions.push('event_type = ?');
    params.push(eventType);
  }
  if (status) {
    conditions.push('status = ?');
    params.push(status);
  }
  if (search) {
    conditions.push('(content LIKE ? OR ig_user_id LIKE ? OR ig_username LIKE ? OR rule_name LIKE ?)');
    params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;
  const total = db.prepare(`SELECT COUNT(*) as count FROM interaction_logs ${whereClause}`).get(...params).count;

  const logs = db.prepare(`
    SELECT * FROM interaction_logs ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?
  `).all(...params, limit, offset);

  return { logs, total, page, limit, totalPages: Math.ceil(total / limit) };
}

// ========== CONVERSATIONS ==========

function getConversations(tenantId, { page = 1, limit = 50, stage, search } = {}) {
  const db = getDatabase();
  const offset = (page - 1) * limit;
  const conditions = ['tenant_id = ?'];
  const params = [tenantId];

  if (stage) {
    conditions.push('stage = ?');
    params.push(stage);
  }
  if (search) {
    conditions.push('(ig_user_id LIKE ? OR last_message_text LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;
  const total = db.prepare(`SELECT COUNT(*) as count FROM conversations ${whereClause}`).get(...params).count;

  const conversations = db.prepare(`
    SELECT * FROM conversations ${whereClause} ORDER BY updated_at DESC LIMIT ? OFFSET ?
  `).all(...params, limit, offset);

  return { conversations, total, page, limit, totalPages: Math.ceil(total / limit) };
}

function getConversationHistory(tenantId, igUserId) {
  const db = getDatabase();
  const conversation = db.prepare('SELECT * FROM conversations WHERE ig_user_id = ? AND tenant_id = ?').get(igUserId, tenantId);
  const logs = db.prepare(`
    SELECT * FROM interaction_logs WHERE ig_user_id = ? AND tenant_id = ? ORDER BY created_at DESC LIMIT 100
  `).all(igUserId, tenantId);
  return { conversation, logs };
}

// ========== DASHBOARD STATS ==========

function getDashboardStats(tenantId) {
  const db = getDatabase();

  const totalMessages = db.prepare('SELECT COUNT(*) as count FROM interaction_logs WHERE tenant_id = ?').get(tenantId).count;
  const todayMessages = db.prepare("SELECT COUNT(*) as count FROM interaction_logs WHERE tenant_id = ? AND date(created_at) = date('now')").get(tenantId).count;
  const activeRules = db.prepare('SELECT COUNT(*) as count FROM rules WHERE tenant_id = ? AND is_active = 1').get(tenantId).count;
  const totalRules = db.prepare('SELECT COUNT(*) as count FROM rules WHERE tenant_id = ?').get(tenantId).count;

  // We should pass tenantId to leadService.getStats too, assuming it's refactored
  const leadStats = leadService.getStats(tenantId); 
  const queueStatus = getQueueStatus(); // Currently global queue

  // Recent activity
  const recentActivity = db.prepare(`
    SELECT * FROM interaction_logs WHERE tenant_id = ? ORDER BY created_at DESC LIMIT 20
  `).all(tenantId);

  // Messages by type
  const messagesByType = db.prepare(`
    SELECT event_type, COUNT(*) as count FROM interaction_logs WHERE tenant_id = ? GROUP BY event_type
  `).all(tenantId);

  // Messages by status
  const messagesByStatus = db.prepare(`
    SELECT status, COUNT(*) as count FROM interaction_logs WHERE tenant_id = ? GROUP BY status
  `).all(tenantId);

  // Messages per day (last 7 days)
  const messagesPerDay = db.prepare(`
    SELECT date(created_at) as date, COUNT(*) as count 
    FROM interaction_logs 
    WHERE tenant_id = ? AND created_at >= datetime('now', '-7 days')
    GROUP BY date(created_at) 
    ORDER BY date ASC
  `).all(tenantId);

  // Top triggered rules
  const topRules = db.prepare(`
    SELECT rule_name, COUNT(*) as trigger_count 
    FROM interaction_logs 
    WHERE tenant_id = ? AND rule_name IS NOT NULL 
    GROUP BY rule_name 
    ORDER BY trigger_count DESC 
    LIMIT 10
  `).all(tenantId);

  return {
    totalMessages,
    todayMessages,
    activeRules,
    totalRules,
    leads: leadStats,
    queue: queueStatus,
    recentActivity,
    messagesByType,
    messagesByStatus,
    messagesPerDay,
    topRules
  };
}

// ========== SETTINGS ==========

function getSettings(tenantId) {
  const db = getDatabase();
  const rows = db.prepare('SELECT * FROM settings WHERE tenant_id = ?').all(tenantId);
  const settings = {};
  for (const row of rows) {
    settings[row.key] = row.value;
  }
  return settings;
}

function updateSetting(tenantId, key, value) {
  const db = getDatabase();
  db.prepare(`
    INSERT INTO settings (tenant_id, key, value, updated_at) VALUES (?, ?, ?, datetime('now'))
    ON CONFLICT(tenant_id, key) DO UPDATE SET value = ?, updated_at = datetime('now')
  `).run(tenantId, key, value, value);
}

// ========== INSTAGRAM ACCOUNTS (NEW) ==========

function getInstagramAccounts(tenantId) {
  const db = getDatabase();
  return db.prepare('SELECT id, ig_account_id, page_id, username, profile_pic, is_active, created_at FROM instagram_accounts WHERE tenant_id = ?').all(tenantId);
}

function addInstagramAccount(tenantId, { ig_account_id, page_id, access_token, username }) {
  const db = getDatabase();
  const result = db.prepare(`
    INSERT INTO instagram_accounts (tenant_id, ig_account_id, page_id, access_token, username)
    VALUES (?, ?, ?, ?, ?)
  `).run(tenantId, ig_account_id, page_id, access_token, username);
  return { id: result.lastInsertRowid };
}

function deleteInstagramAccount(tenantId, id) {
  const db = getDatabase();
  db.prepare('DELETE FROM instagram_accounts WHERE id = ? AND tenant_id = ?').run(id, tenantId);
  return true;
}

// ========== NOTES ==========

function getNotes(tenantId, igUserId) {
  const db = getDatabase();
  return db.prepare(`
    SELECT n.*, u.email as author_email 
    FROM notes n 
    LEFT JOIN users u ON n.created_by = u.id 
    WHERE n.tenant_id = ? AND n.ig_user_id = ? 
    ORDER BY n.created_at DESC
  `).all(tenantId, igUserId);
}

function createNote(tenantId, igUserId, content, createdBy) {
  const db = getDatabase();
  const result = db.prepare(
    'INSERT INTO notes (tenant_id, ig_user_id, content, created_by) VALUES (?, ?, ?, ?)'
  ).run(tenantId, igUserId, content, createdBy);
  return { id: result.lastInsertRowid };
}

function deleteNote(tenantId, noteId) {
  const db = getDatabase();
  const note = db.prepare('SELECT * FROM notes WHERE id = ? AND tenant_id = ?').get(noteId, tenantId);
  if (!note) return false;
  db.prepare('DELETE FROM notes WHERE id = ? AND tenant_id = ?').run(noteId, tenantId);
  return true;
}

// ========== QUICK REPLY TEMPLATES ==========

function getTemplates(tenantId) {
  const db = getDatabase();
  return db.prepare('SELECT * FROM templates WHERE tenant_id = ? ORDER BY usage_count DESC, name ASC').all(tenantId);
}

function createTemplate(tenantId, { name, content, category }) {
  const db = getDatabase();
  const result = db.prepare(
    'INSERT INTO templates (tenant_id, name, content, category) VALUES (?, ?, ?, ?)'
  ).run(tenantId, name, content, category || 'general');
  return { id: result.lastInsertRowid };
}

function updateTemplate(tenantId, id, updates) {
  const db = getDatabase();
  const existing = db.prepare('SELECT * FROM templates WHERE id = ? AND tenant_id = ?').get(id, tenantId);
  if (!existing) return null;
  db.prepare(`
    UPDATE templates SET name = ?, content = ?, category = ?, updated_at = datetime('now')
    WHERE id = ? AND tenant_id = ?
  `).run(updates.name ?? existing.name, updates.content ?? existing.content, updates.category ?? existing.category, id, tenantId);
  return db.prepare('SELECT * FROM templates WHERE id = ? AND tenant_id = ?').get(id, tenantId);
}

function deleteTemplate(tenantId, id) {
  const db = getDatabase();
  const tmpl = db.prepare('SELECT * FROM templates WHERE id = ? AND tenant_id = ?').get(id, tenantId);
  if (!tmpl) return false;
  db.prepare('DELETE FROM templates WHERE id = ? AND tenant_id = ?').run(id, tenantId);
  return true;
}

function incrementTemplateUsage(tenantId, id) {
  const db = getDatabase();
  db.prepare('UPDATE templates SET usage_count = usage_count + 1 WHERE id = ? AND tenant_id = ?').run(id, tenantId);
}

// ========== CAMPAIGNS ==========

function getCampaigns(tenantId) {
  const db = getDatabase();
  return db.prepare('SELECT * FROM campaigns WHERE tenant_id = ? ORDER BY created_at DESC').all(tenantId);
}

function getCampaign(tenantId, id) {
  const db = getDatabase();
  return db.prepare('SELECT * FROM campaigns WHERE id = ? AND tenant_id = ?').get(id, tenantId);
}

function createCampaign(tenantId, data) {
  const db = getDatabase();
  const result = db.prepare(`
    INSERT INTO campaigns (tenant_id, ig_account_id, name, type, trigger_keyword, target_media_id, target_media_data, reward_type, reward_content, start_date, end_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    tenantId, data.ig_account_id || null, data.name, data.type || 'comment_to_lead',
    data.trigger_keyword, data.target_media_id || null, data.target_media_data || null,
    data.reward_type || 'dm', data.reward_content, data.start_date || null, data.end_date || null
  );
  logger.info('Campaign created', { id: result.lastInsertRowid, name: data.name, tenantId });
  return { id: result.lastInsertRowid };
}

function updateCampaign(tenantId, id, updates) {
  const db = getDatabase();
  const existing = db.prepare('SELECT * FROM campaigns WHERE id = ? AND tenant_id = ?').get(id, tenantId);
  if (!existing) return null;
  const fields = {
    name: updates.name ?? existing.name,
    type: updates.type ?? existing.type,
    trigger_keyword: updates.trigger_keyword ?? existing.trigger_keyword,
    target_media_id: updates.target_media_id !== undefined ? updates.target_media_id : existing.target_media_id,
    target_media_data: updates.target_media_data !== undefined ? updates.target_media_data : existing.target_media_data,
    reward_type: updates.reward_type ?? existing.reward_type,
    reward_content: updates.reward_content ?? existing.reward_content,
    is_active: updates.is_active !== undefined ? (updates.is_active ? 1 : 0) : existing.is_active,
    start_date: updates.start_date !== undefined ? updates.start_date : existing.start_date,
    end_date: updates.end_date !== undefined ? updates.end_date : existing.end_date
  };
  db.prepare(`
    UPDATE campaigns SET name=?, type=?, trigger_keyword=?, target_media_id=?, target_media_data=?,
    reward_type=?, reward_content=?, is_active=?, start_date=?, end_date=?, updated_at=datetime('now')
    WHERE id = ? AND tenant_id = ?
  `).run(fields.name, fields.type, fields.trigger_keyword, fields.target_media_id, fields.target_media_data,
    fields.reward_type, fields.reward_content, fields.is_active, fields.start_date, fields.end_date, id, tenantId);
  return getCampaign(tenantId, id);
}

function deleteCampaign(tenantId, id) {
  const db = getDatabase();
  const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ? AND tenant_id = ?').get(id, tenantId);
  if (!campaign) return false;
  db.prepare('DELETE FROM campaign_entries WHERE campaign_id = ? AND tenant_id = ?').run(id, tenantId);
  db.prepare('DELETE FROM campaigns WHERE id = ? AND tenant_id = ?').run(id, tenantId);
  logger.info('Campaign deleted', { id, tenantId });
  return true;
}

function toggleCampaign(tenantId, id) {
  const db = getDatabase();
  const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ? AND tenant_id = ?').get(id, tenantId);
  if (!campaign) return null;
  const newState = campaign.is_active ? 0 : 1;
  db.prepare("UPDATE campaigns SET is_active = ?, updated_at = datetime('now') WHERE id = ? AND tenant_id = ?").run(newState, id, tenantId);
  return { ...campaign, is_active: newState };
}

function getCampaignEntries(tenantId, campaignId, { page = 1, limit = 50 } = {}) {
  const db = getDatabase();
  const offset = (page - 1) * limit;
  const total = db.prepare('SELECT COUNT(*) as count FROM campaign_entries WHERE campaign_id = ? AND tenant_id = ?').get(campaignId, tenantId).count;
  const entries = db.prepare('SELECT * FROM campaign_entries WHERE campaign_id = ? AND tenant_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?')
    .all(campaignId, tenantId, limit, offset);
  return { entries, total, page, limit, totalPages: Math.ceil(total / limit) };
}

// ========== CUSTOMER PROFILE ==========

function getCustomerProfile(tenantId, igUserId) {
  const db = getDatabase();
  const lead = db.prepare('SELECT * FROM leads WHERE tenant_id = ? AND ig_user_id = ?').get(tenantId, igUserId);
  const conversations = db.prepare('SELECT * FROM conversations WHERE tenant_id = ? AND ig_user_id = ? ORDER BY updated_at DESC').all(tenantId, igUserId);
  const recentLogs = db.prepare('SELECT * FROM interaction_logs WHERE tenant_id = ? AND ig_user_id = ? ORDER BY created_at DESC LIMIT 50').all(tenantId, igUserId);
  const notes = getNotes(tenantId, igUserId);

  // Compute lead score
  const score = computeLeadScore(tenantId, igUserId);

  return { lead, conversations, recentLogs, notes, score };
}

// ========== LEAD SCORING ==========

function computeLeadScore(tenantId, igUserId) {
  const db = getDatabase();

  // Interaction count
  const interactionCount = db.prepare('SELECT COUNT(*) as count FROM interaction_logs WHERE tenant_id = ? AND ig_user_id = ?').get(tenantId, igUserId).count;

  // High-intent keywords found in past messages
  const highIntentKeywords = ['price', 'pricing', 'buy', 'order', 'purchase', 'cost', 'pay', 'book', 'reserve', 'interested'];
  const contentLogs = db.prepare('SELECT content FROM interaction_logs WHERE tenant_id = ? AND ig_user_id = ? AND content IS NOT NULL').all(tenantId, igUserId);

  let keywordHits = 0;
  for (const log of contentLogs) {
    const lower = (log.content || '').toLowerCase();
    for (const kw of highIntentKeywords) {
      if (lower.includes(kw)) { keywordHits++; break; }
    }
  }

  // Recency bonus
  const lastInteraction = db.prepare('SELECT created_at FROM interaction_logs WHERE tenant_id = ? AND ig_user_id = ? ORDER BY created_at DESC LIMIT 1').get(tenantId, igUserId);
  let recencyScore = 0;
  if (lastInteraction) {
    const daysSince = (Date.now() - new Date(lastInteraction.created_at).getTime()) / (1000 * 60 * 60 * 24);
    if (daysSince < 1) recencyScore = 20;
    else if (daysSince < 3) recencyScore = 15;
    else if (daysSince < 7) recencyScore = 10;
    else if (daysSince < 30) recencyScore = 5;
  }

  // Conversation stage bonus
  const conversation = db.prepare('SELECT stage FROM conversations WHERE tenant_id = ? AND ig_user_id = ? ORDER BY updated_at DESC LIMIT 1').get(tenantId, igUserId);
  const stageScores = { new: 0, engaged: 10, qualified: 25, converted: 40 };
  const stageScore = stageScores[(conversation?.stage)] || 0;

  // Final score (0-100)
  const raw = Math.min(interactionCount * 3, 30) + Math.min(keywordHits * 10, 30) + recencyScore + stageScore;
  return Math.min(raw, 100);
}

// ========== DEAD LETTER QUEUE ==========

function getDeadLetters(tenantId, { page = 1, limit = 50, status } = {}) {
  const db = getDatabase();
  const offset = (page - 1) * limit;
  const conditions = ['tenant_id = ?'];
  const params = [tenantId];
  if (status) { conditions.push('status = ?'); params.push(status); }
  const where = `WHERE ${conditions.join(' AND ')}`;
  const total = db.prepare(`SELECT COUNT(*) as count FROM dead_letter_queue ${where}`).get(...params).count;
  const items = db.prepare(`SELECT * FROM dead_letter_queue ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`).all(...params, limit, offset);
  return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
}

function resolveDeadLetter(tenantId, id) {
  const db = getDatabase();
  db.prepare("UPDATE dead_letter_queue SET status = 'resolved', resolved_at = datetime('now') WHERE id = ? AND tenant_id = ?").run(id, tenantId);
  return true;
}

module.exports = {
  getRules, getRule, createRule, updateRule, deleteRule, toggleRule,
  getLogs,
  getConversations, getConversationHistory,
  getDashboardStats,
  getSettings, updateSetting,
  getInstagramAccounts, addInstagramAccount, deleteInstagramAccount,
  testMatch,
  // Phase 1
  getNotes, createNote, deleteNote,
  getTemplates, createTemplate, updateTemplate, deleteTemplate, incrementTemplateUsage,
  getCampaigns, getCampaign, createCampaign, updateCampaign, deleteCampaign, toggleCampaign, getCampaignEntries,
  getCustomerProfile, computeLeadScore,
  getDeadLetters, resolveDeadLetter
};

