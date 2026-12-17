const express = require('express');
const authRoutes = require('./authRoutes');
const copilotRoutes = require('./copilotRoutes');
const knowledgeRoutes = require('./knowledgeRoutes');
const knowledgeGapRoutes = require('./knowledgeGapRoutes');
const ticketRoutes = require('./ticketRoutes');
const workflowRoutes = require('./workflowRoutes');
const growthRoutes = require('./growthRoutes');
const analyticsRoutes = require('./analyticsRoutes');
const analyticsController = require('../controllers/analyticsController');

const router = express.Router();

router.get('/health', analyticsController.getHealth);
router.use('/auth', authRoutes);
router.use('/copilot', copilotRoutes);
router.use('/knowledge', knowledgeRoutes);
router.use('/knowledge-gaps', knowledgeGapRoutes);
router.use('/tickets', ticketRoutes);
router.use('/workflows', workflowRoutes);
router.use('/growth', growthRoutes);
router.use('/analytics', analyticsRoutes);

module.exports = router;
