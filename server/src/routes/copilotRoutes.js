const express = require('express');
const copilotController = require('../controllers/copilotController');
const { authenticate } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticate);
router.get('/conversations', copilotController.listConversations);
router.get('/conversations/:id', copilotController.getConversation);
router.post('/ask', copilotController.ask);
router.post('/messages/:messageId/feedback', copilotController.feedback);

module.exports = router;
