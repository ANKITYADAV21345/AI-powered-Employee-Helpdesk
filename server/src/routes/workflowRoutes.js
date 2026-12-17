const express = require('express');
const workflowController = require('../controllers/workflowController');
const { authenticate, requireRole } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticate);
router.get('/', workflowController.listWorkflows);
router.post('/', workflowController.submitWorkflow);
router.patch('/:id/decision', requireRole('hr_admin'), workflowController.decideWorkflow);

module.exports = router;
