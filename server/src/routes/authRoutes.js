const express = require('express');
const authController = require('../controllers/authController');
const { authenticate, requireRole } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/login', authController.login);
router.post('/register', authController.register);
router.get('/departments', authController.listDepartments);
router.get('/me', authenticate, authController.me);
router.get('/employees', authenticate, requireRole('hr_admin'), authController.listEmployees);

module.exports = router;
