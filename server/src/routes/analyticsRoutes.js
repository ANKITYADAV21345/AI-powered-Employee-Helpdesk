const express = require('express');
const analyticsController = require('../controllers/analyticsController');
const { authenticate, requireRole } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/people-intelligence', authenticate, requireRole('hr_admin'), analyticsController.getPeopleIntelligence);
router.get('/audit-logs', authenticate, requireRole('hr_admin'), analyticsController.getAuditLogs);

module.exports = router;
