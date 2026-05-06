/**
 * Database initialization — creates all tables on first run
 */
const { getDatabase } = require('./db');
const logger = require('../utils/logger');

function initializeDatabase() {
  const db = getDatabase();

  // Run all table creation in a single transaction
  const createTables = db.transaction(() => {

    // Tenants (Workspaces)
    db.exec(`
      CREATE TABLE IF NOT EXISTS tenants (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        subscription_tier TEXT DEFAULT 'free',
        created_at TEXT DEFAULT (datetime('now'))
      )
    `);

    // Users
    db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tenant_id INTEGER NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT DEFAULT 'admin' CHECK(role IN ('owner', 'admin', 'manager', 'agent')),
        created_at TEXT DEFAULT (datetime('now')),
        FOREIGN KEY (tenant_id) REFERENCES tenants(id)
      )
    `);

    // Instagram Accounts (Tokens)
    db.exec(`
      CREATE TABLE IF NOT EXISTS instagram_accounts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tenant_id INTEGER NOT NULL,
        ig_account_id TEXT NOT NULL,
        page_id TEXT,
        access_token TEXT NOT NULL,
        username TEXT,
        profile_pic TEXT,
        is_active INTEGER DEFAULT 1,
        created_at TEXT DEFAULT (datetime('now')),
        FOREIGN KEY (tenant_id) REFERENCES tenants(id)
      )
    `);

    // Automation Rules
    db.exec(`
      CREATE TABLE IF NOT EXISTS rules (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tenant_id INTEGER NOT NULL,
        ig_account_id TEXT,
        name TEXT NOT NULL,
        keywords TEXT NOT NULL DEFAULT '[]',
        response_text TEXT NOT NULL,
        response_type TEXT DEFAULT 'reply' CHECK(response_type IN ('reply', 'dm', 'both')),
        priority INTEGER DEFAULT 0,
        is_active INTEGER DEFAULT 1,
        is_default INTEGER DEFAULT 0,
        target_media_id TEXT,
        target_media_data TEXT,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now')),
        FOREIGN KEY (tenant_id) REFERENCES tenants(id)
      )
    `);

    // Leads
    db.exec(`
      CREATE TABLE IF NOT EXISTS leads (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tenant_id INTEGER NOT NULL,
        ig_user_id TEXT NOT NULL,
        ig_username TEXT,
        source TEXT CHECK(source IN ('comment', 'dm')),
        interest TEXT,
        first_interaction TEXT DEFAULT (datetime('now')),
        last_interaction TEXT DEFAULT (datetime('now')),
        interaction_count INTEGER DEFAULT 1,
        notes TEXT,
        tags TEXT DEFAULT '[]',
        created_at TEXT DEFAULT (datetime('now')),
        UNIQUE(tenant_id, ig_user_id),
        FOREIGN KEY (tenant_id) REFERENCES tenants(id)
      )
    `);

    // Conversations (state tracking)
    db.exec(`
      CREATE TABLE IF NOT EXISTS conversations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tenant_id INTEGER NOT NULL,
        ig_account_id TEXT NOT NULL,
        ig_user_id TEXT NOT NULL,
        stage TEXT DEFAULT 'new' CHECK(stage IN ('new', 'engaged', 'qualified', 'converted')),
        last_message_text TEXT,
        last_rule_matched INTEGER,
        messages_sent INTEGER DEFAULT 0,
        messages_received INTEGER DEFAULT 0,
        window_expires_at TEXT,
        is_paused INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now')),
        UNIQUE(tenant_id, ig_account_id, ig_user_id),
        FOREIGN KEY (tenant_id) REFERENCES tenants(id)
      )
    `);

    // Interaction Logs
    db.exec(`
      CREATE TABLE IF NOT EXISTS interaction_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tenant_id INTEGER NOT NULL,
        ig_account_id TEXT,
        event_type TEXT NOT NULL,
        ig_user_id TEXT,
        ig_username TEXT,
        content TEXT,
        rule_id INTEGER,
        rule_name TEXT,
        action_taken TEXT,
        response_sent TEXT,
        status TEXT DEFAULT 'success' CHECK(status IN ('success', 'failed', 'rate_limited', 'skipped')),
        error_message TEXT,
        metadata TEXT DEFAULT '{}',
        created_at TEXT DEFAULT (datetime('now')),
        FOREIGN KEY (tenant_id) REFERENCES tenants(id)
      )
    `);

    // Settings (key-value store, now per tenant)
    db.exec(`
      CREATE TABLE IF NOT EXISTS settings (
        tenant_id INTEGER NOT NULL,
        key TEXT NOT NULL,
        value TEXT NOT NULL,
        updated_at TEXT DEFAULT (datetime('now')),
        PRIMARY KEY (tenant_id, key),
        FOREIGN KEY (tenant_id) REFERENCES tenants(id)
      )
    `);

    // Notes (internal team comments on users)
    db.exec(`
      CREATE TABLE IF NOT EXISTS notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tenant_id INTEGER NOT NULL,
        ig_user_id TEXT NOT NULL,
        content TEXT NOT NULL,
        created_by INTEGER,
        created_at TEXT DEFAULT (datetime('now')),
        FOREIGN KEY (tenant_id) REFERENCES tenants(id),
        FOREIGN KEY (created_by) REFERENCES users(id)
      )
    `);

    // Quick Reply Templates
    db.exec(`
      CREATE TABLE IF NOT EXISTS templates (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tenant_id INTEGER NOT NULL,
        name TEXT NOT NULL,
        content TEXT NOT NULL,
        category TEXT DEFAULT 'general',
        usage_count INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now')),
        FOREIGN KEY (tenant_id) REFERENCES tenants(id)
      )
    `);

    // Campaigns
    db.exec(`
      CREATE TABLE IF NOT EXISTS campaigns (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tenant_id INTEGER NOT NULL,
        ig_account_id TEXT,
        name TEXT NOT NULL,
        type TEXT DEFAULT 'comment_to_lead' CHECK(type IN ('comment_to_lead', 'giveaway', 'broadcast')),
        trigger_keyword TEXT NOT NULL,
        target_media_id TEXT,
        target_media_data TEXT,
        reward_type TEXT DEFAULT 'dm' CHECK(reward_type IN ('dm', 'link', 'coupon')),
        reward_content TEXT NOT NULL,
        is_active INTEGER DEFAULT 1,
        entries_count INTEGER DEFAULT 0,
        conversions_count INTEGER DEFAULT 0,
        start_date TEXT,
        end_date TEXT,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now')),
        FOREIGN KEY (tenant_id) REFERENCES tenants(id)
      )
    `);

    // Campaign Entries
    db.exec(`
      CREATE TABLE IF NOT EXISTS campaign_entries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        campaign_id INTEGER NOT NULL,
        tenant_id INTEGER NOT NULL,
        ig_user_id TEXT NOT NULL,
        ig_username TEXT,
        entry_type TEXT DEFAULT 'comment',
        converted INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now')),
        UNIQUE(campaign_id, ig_user_id),
        FOREIGN KEY (campaign_id) REFERENCES campaigns(id),
        FOREIGN KEY (tenant_id) REFERENCES tenants(id)
      )
    `);

    // Dead Letter Queue
    db.exec(`
      CREATE TABLE IF NOT EXISTS dead_letter_queue (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tenant_id INTEGER NOT NULL,
        event_type TEXT NOT NULL,
        payload TEXT NOT NULL,
        error_message TEXT,
        retry_count INTEGER DEFAULT 0,
        max_retries INTEGER DEFAULT 3,
        status TEXT DEFAULT 'failed' CHECK(status IN ('failed', 'retrying', 'resolved', 'abandoned')),
        created_at TEXT DEFAULT (datetime('now')),
        resolved_at TEXT,
        FOREIGN KEY (tenant_id) REFERENCES tenants(id)
      )
    `);

    // Indexes for performance
    db.exec(`CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_ig_accounts_tenant ON instagram_accounts(tenant_id)`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_ig_accounts_id ON instagram_accounts(ig_account_id)`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_rules_active ON rules(tenant_id, is_active, priority DESC)`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_leads_tenant_ig_user ON leads(tenant_id, ig_user_id)`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_conversations_tenant_ig_user ON conversations(tenant_id, ig_user_id)`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_logs_created ON interaction_logs(tenant_id, created_at DESC)`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_notes_tenant_user ON notes(tenant_id, ig_user_id)`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_templates_tenant ON templates(tenant_id)`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_campaigns_tenant ON campaigns(tenant_id, is_active)`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_campaign_entries ON campaign_entries(campaign_id, ig_user_id)`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_dlq_status ON dead_letter_queue(tenant_id, status)`);
  });

  createTables();

  // Seed default tenant, user, and rules if none exist
  const tenantCount = db.prepare('SELECT COUNT(*) as count FROM tenants').get();
  if (tenantCount.count === 0) {
    const seedDefaults = db.transaction(() => {
      // 1. Create Default Tenant
      const tenantResult = db.prepare(`
        INSERT INTO tenants (name, subscription_tier) VALUES (?, ?)
      `).run('Default Workspace', 'pro');
      const tenantId = tenantResult.lastInsertRowid;

      // 2. Create Default User (admin / password) - DO NOT DO THIS IN PROD! 
      // We use bcrypt later, but for MVP local dev seeding we can just put a simple hash or plain text (though we should hash it).
      // Let's just insert a dummy hash for now, authController will handle real registration.
      db.prepare(`
        INSERT INTO users (tenant_id, email, password_hash, role) VALUES (?, ?, ?, ?)
      `).run(tenantId, 'admin@example.com', 'to_be_hashed', 'owner');

      // 3. Create Default Rules for this tenant
      db.prepare(`
        INSERT INTO rules (tenant_id, name, keywords, response_text, response_type, priority, is_default)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        tenantId,
        'Default Greeting',
        '["hello", "hi", "hey", "hola"]',
        'Hey there! 👋 Thanks for reaching out. How can I help you today?',
        'dm',
        0,
        0
      );

      db.prepare(`
        INSERT INTO rules (tenant_id, name, keywords, response_text, response_type, priority, is_default)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        tenantId,
        'Pricing Inquiry',
        '["price", "pricing", "cost", "how much", "rate", "rates"]',
        "Thanks for your interest! 💰 I'll send you our pricing details. Check your DMs!",
        'dm',
        10,
        0
      );

      db.prepare(`
        INSERT INTO rules (tenant_id, name, keywords, response_text, response_type, priority, is_default)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        tenantId,
        'Fallback Response',
        '[]',
        'Thanks for your message! We\'ll get back to you soon. 🙏',
        'reply',
        -1,
        1
      );
    });

    seedDefaults();
    logger.info('Seeded default tenant, user, and automation rules');
  }

  logger.info('Database initialized successfully');
}

module.exports = { initializeDatabase };
