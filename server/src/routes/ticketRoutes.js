const express = require('express');
const ticketController = require('../controllers/ticketController');
const { authenticate, requireRole } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticate);
router.get('/', ticketController.listTickets);
router.post('/', ticketController.createTicket);
router.get('/:id', ticketController.getTicket);
router.post('/:id/comments', ticketController.addComment);
router.patch('/:id', requireRole('hr_admin'), ticketController.updateTicket);

module.exports = router;
