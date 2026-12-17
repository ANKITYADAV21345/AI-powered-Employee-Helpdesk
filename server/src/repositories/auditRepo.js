const { query } = require('../config/db');

async function logAudit({ actorId = null, actorRole = 'system', action, entityType, entityId = null, details = {} }, conn = null) {
  const sql = `
    INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, details_json)
    VALUES (?, ?, ?, ?, ?, ?)
  `;
  const params = [
    actorId,
    actorRole,
    action,
    entityType,
    entityId !== null ? String(entityId) : null,
    JSON.stringify(details || {}),
  ];
  if (conn) {
    await conn.execute(sql, params);
  } else {
    await query(sql, params);
  }
}

async function listAuditLogs({ limit = 100, action = null, entityType = null } = {}) {
  const conditions = [];
  const params = [];
  if (action) {
    conditions.push('a.action = ?');
    params.push(action);
  }
  if (entityType) {
    conditions.push('a.entity_type = ?');
    params.push(entityType);
  }
  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const safeLimit = Math.min(250, Math.max(1, Number(limit) || 100));

  return query(
    `SELECT a.id, a.actor_id, u.full_name AS actor_name, u.email AS actor_email,
            a.actor_role, a.action, a.entity_type, a.entity_id, a.details_json, a.created_at
     FROM audit_logs a
     LEFT JOIN users u ON u.id = a.actor_id
     ${where}
     ORDER BY a.created_at DESC, a.id DESC
     LIMIT ${safeLimit}`,
    params
  );
}

module.exports = {
  logAudit,
  listAuditLogs,
};
