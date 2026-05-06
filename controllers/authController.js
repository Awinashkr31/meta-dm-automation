const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { getDatabase } = require('../database/db');
const logger = require('../utils/logger');
const SECRET = require('../utils/jwtSecret');

const JWT_EXPIRES_IN = '7d';

/**
 * Register a new Tenant and User
 */
async function register(req, res) {
  const { email, password, companyName, tenantName } = req.body;
  const workspaceName = companyName || tenantName;
  if (!email || !password || !workspaceName) {
    return res.status(400).json({ error: 'Email, password, and workspace name are required' });
  }

  const db = getDatabase();

  // Check if user already exists
  const existingUser = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existingUser) {
    return res.status(409).json({ error: 'Email already registered' });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 10);

    const transaction = db.transaction(() => {
      // 1. Create Tenant
      const tenantResult = db.prepare('INSERT INTO tenants (name) VALUES (?)').run(workspaceName);
      const tenantId = tenantResult.lastInsertRowid;

      // 2. Create User
      const userResult = db.prepare('INSERT INTO users (tenant_id, email, password_hash, role) VALUES (?, ?, ?, ?)').run(
        tenantId, email, passwordHash, 'owner'
      );
      
      // 3. Optional: Seed default rules for new tenant
      db.prepare(`
        INSERT INTO rules (tenant_id, name, keywords, response_text, response_type, priority, is_default)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(tenantId, 'Fallback Response', '[]', 'Thanks for your message! We will get back to you soon.', 'reply', -1, 1);

      return { userId: userResult.lastInsertRowid, tenantId };
    });

    const { userId, tenantId } = transaction();

    logger.info('New tenant registered', { tenantId, email });

    // Generate token
    const token = jwt.sign({ userId, tenantId, role: 'owner' }, SECRET, { expiresIn: JWT_EXPIRES_IN });

    res.status(201).json({
      message: 'Registration successful',
      token,
      user: { id: userId, email, role: 'owner', tenantId, companyName: workspaceName }
    });
  } catch (error) {
    logger.error('Registration error', { error: error.message });
    res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * Login User
 */
async function login(req, res) {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password required' });
  }

  const db = getDatabase();
  try {
    const user = db.prepare(`
      SELECT u.*, t.name as company_name 
      FROM users u 
      JOIN tenants t ON u.tenant_id = t.id 
      WHERE u.email = ?
    `).get(email);

    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Generate token
    const token = jwt.sign({ userId: user.id, tenantId: user.tenant_id, role: user.role }, SECRET, { expiresIn: JWT_EXPIRES_IN });

    logger.info('User logged in', { userId: user.id, tenantId: user.tenant_id });

    res.json({
      message: 'Login successful',
      token,
      user: { id: user.id, email: user.email, role: user.role, tenantId: user.tenant_id, companyName: user.company_name }
    });
  } catch (error) {
    logger.error('Login error', { error: error.message });
    res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * Get current user profile
 */
function getMe(req, res) {
  const db = getDatabase();
  const user = db.prepare(`
    SELECT u.id, u.email, u.role, u.tenant_id, t.name as company_name 
    FROM users u 
    JOIN tenants t ON u.tenant_id = t.id 
    WHERE u.id = ?
  `).get(req.user.userId);

  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  res.json({ user });
}

module.exports = {
  register,
  login,
  getMe
};
