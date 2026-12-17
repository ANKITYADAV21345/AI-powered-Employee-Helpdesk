const { query } = require('../config/db');

async function createWorkflow(wf, conn) {
  const [res] = await conn.execute(
    `INSERT INTO workflow_requests
      (request_number, user_id, workflow_type, title, details_json, eligibility_passed,
       exception_reason, ai_recommendation, ai_source, approval_mode, status, reviewed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      wf.requestNumber,
      wf.userId,
      wf.workflowType,
      wf.title,
      JSON.stringify(wf.details || {}),
      wf.eligibilityPassed ? 1 : 0,
      wf.exceptionReason || null,
      wf.aiRecommendation || null,
      wf.aiSource || 'fallback',
      wf.approvalMode,
      wf.status,
      wf.status === 'auto_approved' ? new Date() : null,
    ]
  );
  return res.insertId;
}

async function listWorkflows({ userId = null, workflowType = null, status = null } = {}) {
  const conditions = [];
  const params = [];

  if (userId) {
    conditions.push('w.user_id = ?');
    params.push(userId);
  }
  if (workflowType) {
    conditions.push('w.workflow_type = ?');
    params.push(workflowType);
  }
  if (status) {
    conditions.push('w.status = ?');
    params.push(status);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return query(
    `SELECT w.*, u.full_name AS employee_name, u.email AS employee_email,
            d.name AS department_name, r.full_name AS reviewer_name
     FROM workflow_requests w
     JOIN users u ON u.id = w.user_id
     JOIN departments d ON d.id = u.department_id
     LEFT JOIN users r ON r.id = w.reviewed_by
     ${where}
     ORDER BY FIELD(w.status, 'pending_admin_approval', 'auto_approved', 'approved', 'rejected'),
              w.created_at DESC`,
    params
  );
}

async function findWorkflowById(id, conn = null) {
  const sql = `
    SELECT w.*, u.full_name AS employee_name, u.email AS employee_email
    FROM workflow_requests w
    JOIN users u ON u.id = w.user_id
    WHERE w.id = ? LIMIT 1
  `;
  if (conn) {
    const [rows] = await conn.execute(sql, [id]);
    return rows[0] || null;
  }
  const rows = await query(sql, [id]);
  return rows[0] || null;
}

async function updateWorkflowDecision(id, { status, reviewedBy, reviewNotes }, conn) {
  await conn.execute(
    `UPDATE workflow_requests
     SET status = ?, reviewed_by = ?, review_notes = ?, reviewed_at = NOW()
     WHERE id = ?`,
    [status, reviewedBy, reviewNotes || null, id]
  );
}

async function deductLeaveBalance({ userId, year, leaveType, days }, conn) {
  const columnMap = {
    annual: 'annual_used',
    sick: 'sick_used',
    casual: 'casual_used',
    parental: 'parental_used',
  };
  const col = columnMap[leaveType];
  if (!col) return;

  await conn.execute(
    `UPDATE employee_leave_balances
     SET ${col} = ${col} + ?
     WHERE user_id = ? AND leave_year = ?`,
    [days, userId, year]
  );
}

module.exports = {
  createWorkflow,
  listWorkflows,
  findWorkflowById,
  updateWorkflowDecision,
  deductLeaveBalance,
};
