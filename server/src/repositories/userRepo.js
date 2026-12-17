const { query } = require('../config/db');

async function findByEmail(email) {
  const rows = await query(
    `SELECT u.*, d.name AS department_name, d.code AS department_code
     FROM users u
     JOIN departments d ON d.id = u.department_id
     WHERE u.email = ? LIMIT 1`,
    [email]
  );
  return rows[0] || null;
}

async function findById(id) {
  const rows = await query(
    `SELECT u.id, u.employee_code, u.full_name, u.email, u.role, u.department_id,
            d.name AS department_name, d.code AS department_code,
            u.job_title, u.location, u.manager_name, u.joined_date, u.is_active, u.created_at
     FROM users u
     JOIN departments d ON d.id = u.department_id
     WHERE u.id = ? LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function listDepartments() {
  return query('SELECT * FROM departments ORDER BY name ASC');
}

async function findBestAssigneeForDepartment(departmentId) {
  // Prefer active users in the target department or hr_admins, ordered by lowest open ticket load
  const rows = await query(
    `SELECT u.id, u.full_name, u.email, u.job_title, u.department_id, u.role,
            COUNT(t.id) AS open_tickets
     FROM users u
     LEFT JOIN tickets t ON t.assigned_to = u.id AND t.status IN ('open', 'in_progress')
     WHERE u.is_active = 1 AND (u.department_id = ? OR u.role = 'hr_admin')
     GROUP BY u.id
     ORDER BY (u.department_id = ?) DESC, (u.role = 'hr_admin') DESC, open_tickets ASC, u.id ASC
     LIMIT 1`,
    [departmentId, departmentId]
  );
  return rows[0] || null;
}

async function listAllEmployees() {
  return query(
    `SELECT u.id, u.employee_code, u.full_name, u.email, u.role, u.job_title, u.location,
            d.name AS department_name, u.joined_date, u.is_active
     FROM users u
     JOIN departments d ON d.id = u.department_id
     ORDER BY u.role DESC, u.full_name ASC`
  );
}

async function getLeaveBalance(userId, year = new Date().getFullYear(), conn = null) {
  const sql = `SELECT * FROM employee_leave_balances WHERE user_id = ? AND leave_year = ? LIMIT 1`;
  if (conn) {
    const [rows] = await conn.execute(sql, [userId, year]);
    return rows[0] || null;
  }
  const rows = await query(sql, [userId, year]);
  return rows[0] || null;
}

module.exports = {
  findByEmail,
  findById,
  listDepartments,
  findBestAssigneeForDepartment,
  listAllEmployees,
  getLeaveBalance,
};
