const ticketService = require('../services/ticketService');
const { requireFields, parsePositiveInt } = require('../middleware/validateMiddleware');

async function createTicket(req, res, next) {
  try {
    requireFields(req.body, ['subject', 'description']);
    const data = await ticketService.createTicket({
      user: req.user,
      subject: req.body.subject,
      description: req.body.description,
    });
    res.status(201).json(data);
  } catch (err) {
    next(err);
  }
}

async function listTickets(req, res, next) {
  try {
    const tickets = await ticketService.listTickets({
      user: req.user,
      status: req.query.status,
      priority: req.query.priority,
      departmentId: req.query.departmentId,
    });
    res.json({ tickets });
  } catch (err) {
    next(err);
  }
}

async function getTicket(req, res, next) {
  try {
    const ticketId = parsePositiveInt(req.params.id, 'ticketId');
    const data = await ticketService.getTicketDetail(ticketId, req.user);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

async function addComment(req, res, next) {
  try {
    const ticketId = parsePositiveInt(req.params.id, 'ticketId');
    requireFields(req.body, ['body']);
    const data = await ticketService.addComment({
      ticketId,
      user: req.user,
      body: req.body.body,
      isInternal: req.body.isInternal,
    });
    res.status(201).json(data);
  } catch (err) {
    next(err);
  }
}

async function updateTicket(req, res, next) {
  try {
    const ticketId = parsePositiveInt(req.params.id, 'ticketId');
    const data = await ticketService.updateTicket({
      ticketId,
      status: req.body.status,
      assignedTo: req.body.assignedTo,
      priority: req.body.priority,
      resolutionNote: req.body.resolutionNote,
      actor: req.user,
    });
    res.json(data);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createTicket,
  listTickets,
  getTicket,
  addComment,
  updateTicket,
};
