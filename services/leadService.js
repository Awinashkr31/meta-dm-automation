/**
 * Lead Service — captures, manages, and exports leads (Tenant Aware)
 */
const { getDatabase } = require('../database/db');
const logger = require('../utils/logger');

/**
 * Capture a new lead or update existing lead
 */
function captureOrUpdate(tenantId, { igUserId, igUsername, source, interest }) {
  const db = getDatabase();

  const existing = db.prepare('SELECT * FROM leads WHERE ig_user_id = ? AND tenant_id = ?').get(igUserId, tenantId);

  if (existing) {
    db.prepare(`
      UPDATE leads SET 
        ig_username = COALESCE(?, ig_username),
        interest = COALESCE(?, interest),
        last_interaction = datetime('now'),
        interaction_count = interaction_count + 1,
        updated_at = datetime('now')
      WHERE ig_user_id = ? AND tenant_id = ?
    `).run(igUsername || null, interest || null, igUserId, tenantId);

    logger.debug('Lead updated', { igUserId, tenantId, interactionCount: existing.interaction_count + 1 });
  } else {
    db.prepare(`
      INSERT INTO leads (tenant_id, ig_user_id, ig_username, source, interest)
      VALUES (?, ?, ?, ?, ?)
    `).run(tenantId, igUserId, igUsername || null, source, interest || null);

    logger.info('New lead captured', { igUserId, tenantId, source, interest });
  }
}

/**
 * Get leads with optional filtering and pagination
 */
function getLeads(tenantId, { page = 1, limit = 50, search, source, sortBy = 'last_interaction', sortOrder = 'DESC' } = {}) {
  const db = getDatabase();
  const offset = (page - 1) * limit;
  const conditions = ['tenant_id = ?'];
  const params = [tenantId];

  if (search) {
    conditions.push('(ig_username LIKE ? OR ig_user_id LIKE ? OR interest LIKE ?)');
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  if (source) {
    conditions.push('source = ?');
    params.push(source);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  // Validate sort columns to prevent SQL injection
  const validSortColumns = ['last_interaction', 'first_interaction', 'interaction_count', 'ig_username', 'created_at'];
  const safeSortBy = validSortColumns.includes(sortBy) ? sortBy : 'last_interaction';
  const safeSortOrder = sortOrder === 'ASC' ? 'ASC' : 'DESC';

  const total = db.prepare(`SELECT COUNT(*) as count FROM leads ${whereClause}`).get(...params).count;

  const leads = db.prepare(`
    SELECT * FROM leads ${whereClause} 
    ORDER BY ${safeSortBy} ${safeSortOrder}
    LIMIT ? OFFSET ?
  `).all(...params, limit, offset);

  return {
    leads,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit)
  };
}

/**
 * Get a single lead by ID
 */
function getLead(tenantId, id) {
  const db = getDatabase();
  return db.prepare('SELECT * FROM leads WHERE id = ? AND tenant_id = ?').get(id, tenantId);
}

/**
 * Update lead tags
 */
function updateLeadTags(tenantId, id, tags) {
  const db = getDatabase();
  db.prepare('UPDATE leads SET tags = ? WHERE id = ? AND tenant_id = ?').run(JSON.stringify(tags), id, tenantId);
}

/**
 * Update lead notes
 */
function updateLeadNotes(tenantId, id, notes) {
  const db = getDatabase();
  db.prepare('UPDATE leads SET notes = ? WHERE id = ? AND tenant_id = ?').run(notes, id, tenantId);
}

/**
 * Delete a lead
 */
function deleteLead(tenantId, id) {
  const db = getDatabase();
  db.prepare('DELETE FROM leads WHERE id = ? AND tenant_id = ?').run(id, tenantId);
}

/**
 * Export leads as CSV string
 */
function exportCSV(tenantId) {
  const db = getDatabase();
  const leads = db.prepare('SELECT * FROM leads WHERE tenant_id = ? ORDER BY last_interaction DESC').all(tenantId);

  const headers = ['ID', 'IG User ID', 'Username', 'Source', 'Interest', 'First Interaction', 'Last Interaction', 'Interaction Count', 'Tags', 'Notes'];
  const rows = leads.map(l => [
    l.id,
    l.ig_user_id,
    l.ig_username || '',
    l.source || '',
    l.interest || '',
    l.first_interaction || '',
    l.last_interaction || '',
    l.interaction_count,
    l.tags || '[]',
    (l.notes || '').replace(/"/g, '""')
  ]);

  const csvLines = [
    headers.join(','),
    ...rows.map(r => r.map(v => `"${v}"`).join(','))
  ];

  return csvLines.join('\n');
}

/**
 * Get lead statistics for dashboard
 */
function getStats(tenantId) {
  const db = getDatabase();

  const total = db.prepare('SELECT COUNT(*) as count FROM leads WHERE tenant_id = ?').get(tenantId).count;
  const today = db.prepare("SELECT COUNT(*) as count FROM leads WHERE tenant_id = ? AND date(first_interaction) = date('now')").get(tenantId).count;
  const fromComments = db.prepare("SELECT COUNT(*) as count FROM leads WHERE tenant_id = ? AND source = 'comment'").get(tenantId).count;
  const fromDMs = db.prepare("SELECT COUNT(*) as count FROM leads WHERE tenant_id = ? AND source = 'dm'").get(tenantId).count;

  return { total, today, fromComments, fromDMs };
}

module.exports = {
  captureOrUpdate,
  getLeads,
  getLead,
  updateLeadTags,
  updateLeadNotes,
  deleteLead,
  exportCSV,
  getStats
};
