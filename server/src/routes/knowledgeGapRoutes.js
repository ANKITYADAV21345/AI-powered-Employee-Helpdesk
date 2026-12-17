const express = require('express');
const knowledgeGapController = require('../controllers/knowledgeGapController');
const { authenticate, requireRole } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticate, requireRole('hr_admin'));
router.get('/', knowledgeGapController.listGaps);
router.post('/:id/draft', knowledgeGapController.draftArticle);
router.post('/:id/resolve', knowledgeGapController.resolveGap);

module.exports = router;
