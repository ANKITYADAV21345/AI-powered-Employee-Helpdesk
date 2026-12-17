const express = require('express');
const growthController = require('../controllers/growthController');
const { authenticate } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticate);
router.get('/', growthController.getOverview);
router.post('/roadmap', growthController.generateRoadmap);
router.patch('/milestones/:id', growthController.updateMilestone);

module.exports = router;
