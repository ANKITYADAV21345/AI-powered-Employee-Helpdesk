const { withTransaction } = require('../config/db');
const { triageTicket } = require('../ai/ticketTriageAi');
const ticketRepo = require('../repositories/ticketRepo');
const userRepo = require('../repositories/userRepo');
const auditRepo = require('../repositories/auditRepo');
const { AppError } = require('../middleware/errorMiddleware');

function computeSlaDueDate(baseHours, priority) {
  const multiplier =
    priority === 'urgent' ? 0.25 :
    priority === 'high' ? 0.5 :
    priority === 'low' ? 2.0 : 1.0;
  const hours = Math.max(2, Math.round((baseHours || 24) * multiplier));
  return new Date(Date.now() + hours * 3600 * 1000);
}

async function createTicket({ user, subject, description }) {
  const departments = await userRepo.listDepartments();
  const triage = await triageTicket({ subject, description, departments });

  const targetDept = departments.find((d) => d.name === triage.departmentName) || departments[0];
  const recommendedAssignee = await userRepo.findBestAssigneeForDepartment(targetDept.id);
  const slaDueAt = computeSlaDueDate(targetDept.sla_target_hours, triage.priority);
  const ticketNumber = `TKT-${Date.now().toString().slice(-6)}-${Math.floor(10 + Math.random() * 89)}`;

  const ticketId = await withTransaction(async (conn) => {
    const id = await ticketRepo.createTicket(
      {
        ticketNumber,
        userId: user.id,
        subject: subject.trim(),
        description: description.trim(),
        category: triage.category,
        priority: triage.priority,
        sentiment: triage.sentiment,
        departmentId: targetDept.id,
        assignedTo: recommendedAssignee?.id || null,
        aiSummary: triage.summary,
        aiSuggestedResolution: triage.suggestedResolution,
        aiSource: triage.aiSource,
        aiConfidence: triage.confidence,
        slaDueAt,
      },
      conn
    );

    await auditRepo.logAudit(
      {
        actorId: user.id,
        actorRole: user.role,
        action: 'TICKET_CREATED_WITH_AI_TRIAGE',
        entityType: 'ticket',
        entityId: id,
        details: {
          ticketNumber,
          category: triage.category,
          priority: triage.priority,
          sentiment: triage.sentiment,
          department: targetDept.name,
          assignedTo: recommendedAssignee?.full_name || null,
          aiSource: triage.aiSource,
        },
      },
      conn
    );

    return id;
  });

  return getTicketDetail(ticketId, user);
}

async function listTickets({ user, status, priority, departmentId }) {
  const scopedUserId = user.role === 'hr_admin' ? null : user.id;
  return ticketRepo.listTickets({
    userId: scopedUserId,
    status: status || null,
    priority: priority || null,
    departmentId: departmentId ? Number(departmentId) : null,
  });
}

async function getTicketDetail(ticketId, user) {
  const ticket = await ticketRepo.findTicketById(ticketId);
  if (!ticket) throw new AppError('Ticket not found.', 404);
  if (user.role !== 'hr_admin' && ticket.user_id !== user.id) {
    throw new AppError('You do not have access to this ticket.', 403);
  }
  const comments = await ticketRepo.listComments(ticketId, user.role === 'hr_admin');
  return { ticket, comments };
}

async function addComment({ ticketId, user, body, isInternal = false }) {
  const ticket = await ticketRepo.findTicketById(ticketId);
  if (!ticket) throw new AppError('Ticket not found.', 404);
  if (user.role !== 'hr_admin' && ticket.user_id !== user.id) {
    throw new AppError('You do not have access to this ticket.', 403);
  }

  const internalFlag = user.role === 'hr_admin' ? Boolean(isInternal) : false;
  await ticketRepo.addComment({
    ticketId,
    authorId: user.id,
    body: body.trim(),
    isInternal: internalFlag,
  });

  await auditRepo.logAudit({
    actorId: user.id,
    actorRole: user.role,
    action: 'TICKET_COMMENT_ADDED',
    entityType: 'ticket',
    entityId: ticketId,
    details: { isInternal: internalFlag },
  });

  return getTicketDetail(ticketId, user);
}

async function updateTicket({ ticketId, status, assignedTo, priority, resolutionNote, actor }) {
  const ticket = await ticketRepo.findTicketById(ticketId);
  if (!ticket) throw new AppError('Ticket not found.', 404);

  if (status && !['open', 'in_progress', 'resolved', 'closed'].includes(status)) {
    throw new AppError('Invalid ticket status.', 400);
  }
  if (priority && !['low', 'medium', 'high', 'urgent'].includes(priority)) {
    throw new AppError('Invalid priority.', 400);
  }

  await withTransaction(async (conn) => {
    await ticketRepo.updateTicket(ticketId, { status, assignedTo, priority }, conn);

    if (resolutionNote && resolutionNote.trim()) {
      await ticketRepo.addComment(
        {
          ticketId,
          authorId: actor.id,
          body: resolutionNote.trim(),
          isInternal: false,
        },
        conn
      );
    }

    await auditRepo.logAudit(
      {
        actorId: actor.id,
        actorRole: actor.role,
        action: 'TICKET_UPDATED',
        entityType: 'ticket',
        entityId: ticketId,
        details: {
          previousStatus: ticket.status,
          newStatus: status || ticket.status,
          assignedTo: assignedTo !== undefined ? assignedTo : ticket.assigned_to,
          priority: priority || ticket.priority,
        },
      },
      conn
    );
  });

  return getTicketDetail(ticketId, actor);
}

module.exports = {
  createTicket,
  listTickets,
  getTicketDetail,
  addComment,
  updateTicket,
};
