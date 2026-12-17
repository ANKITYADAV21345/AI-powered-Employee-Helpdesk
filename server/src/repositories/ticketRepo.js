const { query } = require('../config/db');

async function createTicket(t, conn) {
  const [res] = await conn.execute(
    `INSERT INTO tickets
      (ticket_number, user_id, subject, description, category, priority, sentiment,
       department_id, assigned_to, ai_summary, ai_suggested_resolution, ai_source,
       ai_confidence, status, sla_due_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      t.ticketNumber,
      t.userId,
      t.subject,
      t.description,
      t.category,
      t.priority,
      t.sentiment,
      t.departmentId,
      t.assignedTo,
      t.aiSummary,
      t.aiSuggestedResolution,
      t.aiSource,
      t.aiConfidence,
      'open',
      t.slaDueAt,
    ]
  );
  return res.insertId;
}

async function listTickets({ userId = null, status = null, priority = null, departmentId = null } = {}) {
  const conditions = [];
  const params = [];

  if (userId) {
    conditions.push('t.user_id = ?');
    params.push(userId);
  }
  if (status) {
    conditions.push('t.status = ?');
    params.push(status);
  }
  if (priority) {
    conditions.push('t.priority = ?');
    params.push(priority);
  }
  if (departmentId) {
    conditions.push('t.department_id = ?');
    params.push(departmentId);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return query(
    `SELECT t.*, u.full_name AS requester_name, u.email AS requester_email,
            d.name AS department_name, a.full_name AS assignee_name
     FROM tickets t
     JOIN users u ON u.id = t.user_id
     JOIN departments d ON d.id = t.department_id
     LEFT JOIN users a ON a.id = t.assigned_to
     ${where}
     ORDER BY FIELD(t.status, 'open', 'in_progress', 'resolved', 'closed'),
              FIELD(t.priority, 'urgent', 'high', 'medium', 'low'),
              t.created_at DESC`,
    params
  );
}

async function findTicketById(id) {
  const rows = await query(
    `SELECT t.*, u.full_name AS requester_name, u.email AS requester_email,
            d.name AS department_name, a.full_name AS assignee_name
     FROM tickets t
     JOIN users u ON u.id = t.user_id
     JOIN departments d ON d.id = t.department_id
     LEFT JOIN users a ON a.id = t.assigned_to
     WHERE t.id = ? LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function listComments(ticketId, includeInternal = false) {
  const filter = includeInternal ? '' : 'AND tc.is_internal = 0';
  return query(
    `SELECT tc.*, u.full_name AS author_name, u.role AS author_role
     FROM ticket_comments tc
     JOIN users u ON u.id = tc.author_id
     WHERE tc.ticket_id = ? ${filter}
     ORDER BY tc.created_at ASC`,
    [ticketId]
  );
}

async function addComment({ ticketId, authorId, body, isInternal = false }, conn = null) {
  const sql = `INSERT INTO ticket_comments (ticket_id, author_id, body, is_internal) VALUES (?, ?, ?, ?)`;
  const params = [ticketId, authorId, body, isInternal ? 1 : 0];
  if (conn) {
    const [res] = await conn.execute(sql, params);
    return res.insertId;
  }
  const res = await query(sql, params);
  return res.insertId;
}

async function updateTicket(id, { status, assignedTo, priority }, conn) {
  const fields = [];
  const params = [];

  if (status) {
    fields.push('status = ?');
    params.push(status);
    if (status === 'resolved' || status === 'closed') {
      fields.push('resolved_at = COALESCE(resolved_at, NOW())');
    }
  }
  if (assignedTo !== undefined) {
    fields.push('assigned_to = ?');
    params.push(assignedTo);
  }
  if (priority) {
    fields.push('priority = ?');
    params.push(priority);
  }

  if (fields.length === 0) return;
  params.push(id);
  await conn.execute(`UPDATE tickets SET ${fields.join(', ')} WHERE id = ?`, params);
}

module.exports = {
  createTicket,
  listTickets,
  findTicketById,
  listComments,
  addComment,
  updateTicket,
};
