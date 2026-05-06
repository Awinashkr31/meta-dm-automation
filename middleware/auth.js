const jwt = require('jsonwebtoken');
const logger = require('../utils/logger');
const SECRET = require('../utils/jwtSecret');

/**
 * JWT Authentication Middleware
 * Validates the Authorization header and attaches user context to the request.
 */
function adminAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Token missing' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, SECRET);
    req.user = decoded; // { userId, tenantId, role }
    req.tenantId = decoded.tenantId; // Shortcut
    next();
  } catch (err) {
    logger.warn('Invalid token', { error: err.message, ip: req.ip });
    return res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
  }
}

module.exports = { adminAuth };

