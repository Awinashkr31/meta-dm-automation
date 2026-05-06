/**
 * Helper utilities
 */

/**
 * Safely parse JSON, returns null on failure
 */
function safeJsonParse(str) {
  try {
    return JSON.parse(str);
  } catch {
    return null;
  }
}

/**
 * Sleep for specified milliseconds
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Truncate text to maxLength, adding ellipsis
 */
function truncate(text, maxLength = 100) {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength - 3) + '...';
}

/**
 * Generate ISO timestamp string
 */
function nowISO() {
  return new Date().toISOString();
}

/**
 * Check if a timestamp is within the last N hours
 */
function isWithinHours(isoTimestamp, hours) {
  if (!isoTimestamp) return false;
  const then = new Date(isoTimestamp).getTime();
  const now = Date.now();
  return (now - then) < (hours * 60 * 60 * 1000);
}

/**
 * Escape HTML special characters (for safe rendering in admin panel)
 */
function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generate a simple unique ID
 */
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 8);
}

module.exports = {
  safeJsonParse,
  sleep,
  truncate,
  nowISO,
  isWithinHours,
  escapeHtml,
  generateId
};
