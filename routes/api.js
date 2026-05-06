/**
 * REST API routes for the admin panel (Tenant Aware)
 * All routes prefixed with /api
 */
const express = require('express');
const router = express.Router();
const admin = require('../controllers/adminController');
const leadService = require('../services/leadService');
const instagramService = require('../services/instagramService');
const logger = require('../utils/logger');

// ========== DASHBOARD ==========

router.get('/dashboard', (req, res) => {
  try {
    const stats = admin.getDashboardStats(req.tenantId);
    res.json(stats);
  } catch (error) {
    logger.error('Dashboard stats error', { error: error.message });
    res.status(500).json({ error: 'Failed to load dashboard stats' });
  }
});

// ========== INSTAGRAM MEDIA ==========

router.get('/media', async (req, res) => {
  try {
    const forceRefresh = req.query.refresh === 'true';
    const media = await instagramService.getRecentMedia(forceRefresh);
    res.json({ success: true, data: media });
  } catch (error) {
    logger.error('API Error fetching media', { error: error.message });
    res.status(500).json({ success: false, error: error.message });
  }
});

// ========== INSTAGRAM ACCOUNTS (NEW) ==========

router.get('/accounts', (req, res) => {
  try {
    const accounts = admin.getInstagramAccounts(req.tenantId);
    res.json({ accounts });
  } catch (error) {
    logger.error('Get accounts error', { error: error.message });
    res.status(500).json({ error: 'Failed to load accounts' });
  }
});

router.post('/accounts', (req, res) => {
  try {
    const { ig_account_id, page_id, access_token, username } = req.body;
    if (!ig_account_id || !page_id || !access_token) {
      return res.status(400).json({ error: 'Missing required account fields' });
    }
    const result = admin.addInstagramAccount(req.tenantId, { ig_account_id, page_id, access_token, username });
    res.status(201).json(result);
  } catch (error) {
    logger.error('Add account error', { error: error.message });
    res.status(500).json({ error: 'Failed to add account' });
  }
});

router.delete('/accounts/:id', (req, res) => {
  try {
    admin.deleteInstagramAccount(req.tenantId, parseInt(req.params.id));
    res.json({ success: true });
  } catch (error) {
    logger.error('Delete account error', { error: error.message });
    res.status(500).json({ error: 'Failed to delete account' });
  }
});


// ========== RULES ==========

router.get('/rules', (req, res) => {
  try {
    const rules = admin.getRules(req.tenantId);
    res.json({ rules });
  } catch (error) {
    logger.error('Get rules error', { error: error.message });
    res.status(500).json({ error: 'Failed to load rules' });
  }
});

router.get('/rules/:id', (req, res) => {
  try {
    const rule = admin.getRule(req.tenantId, parseInt(req.params.id));
    if (!rule) return res.status(404).json({ error: 'Rule not found' });
    res.json(rule);
  } catch (error) {
    res.status(500).json({ error: 'Failed to load rule' });
  }
});

router.post('/rules', (req, res) => {
  try {
    const { name, keywords, response_text, response_type, priority, is_default, target_media_id, target_media_data, ig_account_id } = req.body;
    if (!name || !response_text) {
      return res.status(400).json({ error: 'Name and response_text are required' });
    }
    const result = admin.createRule(req.tenantId, { name, keywords, response_text, response_type, priority, is_default, target_media_id, target_media_data, ig_account_id });
    res.status(201).json(result);
  } catch (error) {
    logger.error('Create rule error', { error: error.message });
    res.status(500).json({ error: 'Failed to create rule' });
  }
});

router.put('/rules/:id', (req, res) => {
  try {
    const result = admin.updateRule(req.tenantId, parseInt(req.params.id), req.body);
    if (!result) return res.status(404).json({ error: 'Rule not found' });
    res.json(result);
  } catch (error) {
    logger.error('Update rule error', { error: error.message });
    res.status(500).json({ error: 'Failed to update rule' });
  }
});

router.delete('/rules/:id', (req, res) => {
  try {
    const success = admin.deleteRule(req.tenantId, parseInt(req.params.id));
    if (!success) return res.status(404).json({ error: 'Rule not found' });
    res.json({ success: true });
  } catch (error) {
    logger.error('Delete rule error', { error: error.message });
    res.status(500).json({ error: 'Failed to delete rule' });
  }
});

router.patch('/rules/:id/toggle', (req, res) => {
  try {
    const result = admin.toggleRule(req.tenantId, parseInt(req.params.id));
    if (!result) return res.status(404).json({ error: 'Rule not found' });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: 'Failed to toggle rule' });
  }
});

// Test keyword matching
router.post('/rules/test', (req, res) => {
  try {
    const { text } = req.body;
    if (!text) return res.status(400).json({ error: 'Text is required' });
    const result = admin.testMatch(req.tenantId, text); // Wait, testMatch will need tenantId too! We will fix testMatch later.
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: 'Failed to test rule' });
  }
});

// ========== LEADS ==========

router.get('/leads', (req, res) => {
  try {
    const { page, limit, search, source, sortBy, sortOrder } = req.query;
    const result = leadService.getLeads(req.tenantId, {
      page: parseInt(page) || 1,
      limit: parseInt(limit) || 50,
      search, source, sortBy, sortOrder
    });
    res.json(result);
  } catch (error) {
    logger.error('Get leads error', { error: error.message });
    res.status(500).json({ error: 'Failed to load leads' });
  }
});

router.get('/leads/export', (req, res) => {
  try {
    const csv = leadService.exportCSV(req.tenantId);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="leads_export.csv"');
    res.send(csv);
  } catch (error) {
    res.status(500).json({ error: 'Failed to export leads' });
  }
});

router.get('/leads/:id', (req, res) => {
  try {
    const lead = leadService.getLead(req.tenantId, parseInt(req.params.id));
    if (!lead) return res.status(404).json({ error: 'Lead not found' });
    res.json(lead);
  } catch (error) {
    res.status(500).json({ error: 'Failed to load lead' });
  }
});

router.put('/leads/:id/tags', (req, res) => {
  try {
    const { tags } = req.body;
    leadService.updateLeadTags(req.tenantId, parseInt(req.params.id), tags);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update tags' });
  }
});

router.put('/leads/:id/notes', (req, res) => {
  try {
    const { notes } = req.body;
    leadService.updateLeadNotes(req.tenantId, parseInt(req.params.id), notes);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update notes' });
  }
});

router.delete('/leads/:id', (req, res) => {
  try {
    leadService.deleteLead(req.tenantId, parseInt(req.params.id));
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete lead' });
  }
});

// ========== LOGS ==========

router.get('/logs', (req, res) => {
  try {
    const { page, limit, eventType, status, search } = req.query;
    const result = admin.getLogs(req.tenantId, {
      page: parseInt(page) || 1,
      limit: parseInt(limit) || 50,
      eventType, status, search
    });
    res.json(result);
  } catch (error) {
    logger.error('Get logs error', { error: error.message });
    res.status(500).json({ error: 'Failed to load logs' });
  }
});

// ========== CONVERSATIONS ==========

router.get('/conversations', (req, res) => {
  try {
    const { page, limit, stage, search } = req.query;
    const result = admin.getConversations(req.tenantId, {
      page: parseInt(page) || 1,
      limit: parseInt(limit) || 50,
      stage, search
    });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: 'Failed to load conversations' });
  }
});

router.get('/conversations/:igUserId/history', (req, res) => {
  try {
    const result = admin.getConversationHistory(req.tenantId, req.params.igUserId);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: 'Failed to load conversation history' });
  }
});

// ========== SETTINGS ==========

router.get('/settings', (req, res) => {
  try {
    const settings = admin.getSettings(req.tenantId);
    res.json(settings);
  } catch (error) {
    res.status(500).json({ error: 'Failed to load settings' });
  }
});

router.put('/settings', (req, res) => {
  try {
    const updates = req.body;
    for (const [key, value] of Object.entries(updates)) {
      admin.updateSetting(req.tenantId, key, String(value));
    }
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update settings' });
  }
});

// ========== NOTES ==========

router.get('/customers/:igUserId/notes', (req, res) => {
  try {
    const notes = admin.getNotes(req.tenantId, req.params.igUserId);
    res.json({ notes });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load notes' });
  }
});

router.post('/customers/:igUserId/notes', (req, res) => {
  try {
    const { content } = req.body;
    if (!content) return res.status(400).json({ error: 'Content is required' });
    const result = admin.createNote(req.tenantId, req.params.igUserId, content, req.user.userId);
    res.status(201).json(result);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create note' });
  }
});

router.delete('/notes/:id', (req, res) => {
  try {
    const success = admin.deleteNote(req.tenantId, parseInt(req.params.id));
    if (!success) return res.status(404).json({ error: 'Note not found' });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete note' });
  }
});

// ========== CUSTOMER PROFILE ==========

router.get('/customers/:igUserId', (req, res) => {
  try {
    const profile = admin.getCustomerProfile(req.tenantId, req.params.igUserId);
    res.json(profile);
  } catch (error) {
    res.status(500).json({ error: 'Failed to load customer profile' });
  }
});

// ========== TEMPLATES ==========

router.get('/templates', (req, res) => {
  try {
    const templates = admin.getTemplates(req.tenantId);
    res.json({ templates });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load templates' });
  }
});

router.post('/templates', (req, res) => {
  try {
    const { name, content, category } = req.body;
    if (!name || !content) return res.status(400).json({ error: 'Name and content are required' });
    const result = admin.createTemplate(req.tenantId, { name, content, category });
    res.status(201).json(result);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create template' });
  }
});

router.put('/templates/:id', (req, res) => {
  try {
    const result = admin.updateTemplate(req.tenantId, parseInt(req.params.id), req.body);
    if (!result) return res.status(404).json({ error: 'Template not found' });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update template' });
  }
});

router.delete('/templates/:id', (req, res) => {
  try {
    const success = admin.deleteTemplate(req.tenantId, parseInt(req.params.id));
    if (!success) return res.status(404).json({ error: 'Template not found' });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete template' });
  }
});

// ========== CAMPAIGNS ==========

router.get('/campaigns', (req, res) => {
  try {
    const campaigns = admin.getCampaigns(req.tenantId);
    res.json({ campaigns });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load campaigns' });
  }
});

router.get('/campaigns/:id', (req, res) => {
  try {
    const campaign = admin.getCampaign(req.tenantId, parseInt(req.params.id));
    if (!campaign) return res.status(404).json({ error: 'Campaign not found' });
    res.json(campaign);
  } catch (error) {
    res.status(500).json({ error: 'Failed to load campaign' });
  }
});

router.post('/campaigns', (req, res) => {
  try {
    const { name, trigger_keyword, reward_content } = req.body;
    if (!name || !trigger_keyword || !reward_content) {
      return res.status(400).json({ error: 'Name, trigger keyword, and reward content are required' });
    }
    const result = admin.createCampaign(req.tenantId, req.body);
    res.status(201).json(result);
  } catch (error) {
    logger.error('Create campaign error', { error: error.message });
    res.status(500).json({ error: 'Failed to create campaign' });
  }
});

router.put('/campaigns/:id', (req, res) => {
  try {
    const result = admin.updateCampaign(req.tenantId, parseInt(req.params.id), req.body);
    if (!result) return res.status(404).json({ error: 'Campaign not found' });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update campaign' });
  }
});

router.delete('/campaigns/:id', (req, res) => {
  try {
    const success = admin.deleteCampaign(req.tenantId, parseInt(req.params.id));
    if (!success) return res.status(404).json({ error: 'Campaign not found' });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete campaign' });
  }
});

router.patch('/campaigns/:id/toggle', (req, res) => {
  try {
    const result = admin.toggleCampaign(req.tenantId, parseInt(req.params.id));
    if (!result) return res.status(404).json({ error: 'Campaign not found' });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: 'Failed to toggle campaign' });
  }
});

router.get('/campaigns/:id/entries', (req, res) => {
  try {
    const { page, limit } = req.query;
    const result = admin.getCampaignEntries(req.tenantId, parseInt(req.params.id), {
      page: parseInt(page) || 1, limit: parseInt(limit) || 50
    });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: 'Failed to load campaign entries' });
  }
});

// ========== DEAD LETTER QUEUE ==========

router.get('/dead-letters', (req, res) => {
  try {
    const { page, limit, status } = req.query;
    const result = admin.getDeadLetters(req.tenantId, {
      page: parseInt(page) || 1, limit: parseInt(limit) || 50, status
    });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: 'Failed to load dead letters' });
  }
});

router.patch('/dead-letters/:id/resolve', (req, res) => {
  try {
    admin.resolveDeadLetter(req.tenantId, parseInt(req.params.id));
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to resolve dead letter' });
  }
});

// ========== HEALTH ==========

router.get('/health', (req, res) => {
  try {
    const { getDatabase } = require('../database/db');
    const db = getDatabase();

    const totalLogs = db.prepare('SELECT COUNT(*) as count FROM interaction_logs WHERE tenant_id = ?').get(req.tenantId).count;
    const errorLogs = db.prepare("SELECT COUNT(*) as count FROM interaction_logs WHERE tenant_id = ? AND status = 'failed'").get(req.tenantId).count;
    const deadLetters = db.prepare("SELECT COUNT(*) as count FROM dead_letter_queue WHERE tenant_id = ? AND status = 'failed'").get(req.tenantId).count;

    let queueBacklog = 0;
    try {
      const engine = require('../services/messagingEngine');
      if (engine && typeof engine.getQueueStatus === 'function') {
        queueBacklog = engine.getQueueStatus().pending || 0;
      }
    } catch (e) { /* messagingEngine may not export queue status */ }

    res.json({
      status: 'healthy',
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      metrics: {
        totalInteractions: totalLogs,
        failedInteractions: errorLogs,
        errorRate: totalLogs > 0 ? ((errorLogs / totalLogs) * 100).toFixed(2) + '%' : '0%',
        deadLetters,
        queueBacklog
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get health status' });
  }
});

module.exports = router;
