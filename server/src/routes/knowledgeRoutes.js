const express = require('express');
const multer = require('multer');
const knowledgeController = require('../controllers/knowledgeController');
const { authenticate, requireRole } = require('../middleware/authMiddleware');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

router.use(authenticate);
router.get('/', knowledgeController.listDocuments);
router.get('/:id', knowledgeController.getDocument);
router.post('/upload-pdf', requireRole('hr_admin'), upload.single('pdf'), knowledgeController.uploadPdf);
router.post('/articles', requireRole('hr_admin'), knowledgeController.createArticle);
router.patch('/:id/status', requireRole('hr_admin'), knowledgeController.updateStatus);

module.exports = router;
