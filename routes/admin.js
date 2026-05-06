/**
 * Admin routes — serves the admin SPA
 */
const express = require('express');
const path = require('path');
const router = express.Router();

// Serve all admin panel static files
router.use(express.static(path.join(__dirname, '..', 'public')));

// SPA fallback — serve index.html for any unmatched route
router.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

module.exports = router;
