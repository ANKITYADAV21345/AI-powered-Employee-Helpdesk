const { query } = require('../config/db');

async function listCareerRoles() {
  const roles = await query(
    `SELECT cr.*, d.name AS department_name
     FROM career_roles cr
     JOIN departments d ON d.id = cr.department_id
     ORDER BY cr.title ASC`
  );

  const reqs = await query(`SELECT * FROM role_requirements ORDER BY role_id ASC, weight DESC`);
  const reqMap = new Map();
  for (const r of reqs) {
    if (!reqMap.has(r.role_id)) reqMap.set(r.role_id, []);
    reqMap.get(r.role_id).push(r);
  }

  return roles.map((role) => ({
    ...role,
    requirements: reqMap.get(role.id) || [],
  }));
}

async function findCareerRoleById(roleId) {
  const rows = await query(
    `SELECT cr.*, d.name AS department_name
     FROM career_roles cr
     JOIN departments d ON d.id = cr.department_id
     WHERE cr.id = ? LIMIT 1`,
    [roleId]
  );
  if (!rows[0]) return null;
  const reqs = await query(
    `SELECT * FROM role_requirements WHERE role_id = ? ORDER BY weight DESC, id ASC`,
    [roleId]
  );
  return { ...rows[0], requirements: reqs };
}

async function listEmployeeSkills(userId) {
  return query(
    `SELECT id, user_id, skill_name, proficiency_level, years_experience, updated_at
     FROM employee_skills
     WHERE user_id = ?
     ORDER BY proficiency_level DESC, skill_name ASC`,
    [userId]
  );
}

async function replaceEmployeeSkills(userId, skills, conn) {
  await conn.execute(`DELETE FROM employee_skills WHERE user_id = ?`, [userId]);
  for (const s of skills) {
    await conn.execute(
      `INSERT INTO employee_skills (user_id, skill_name, proficiency_level, years_experience)
       VALUES (?, ?, ?, ?)`,
      [userId, s.skillName.trim(), Number(s.proficiencyLevel), Number(s.yearsExperience || 1)]
    );
  }
}

async function saveRoadmap({ userId, targetRoleId, coverageScore, matchedCount, partialCount, missingCount, aiExplanation, aiSource, milestones }, conn) {
  const [res] = await conn.execute(
    `INSERT INTO learning_roadmaps
      (user_id, target_role_id, coverage_score, matched_count, partial_count, missing_count, ai_explanation, ai_source)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [userId, targetRoleId, coverageScore, matchedCount, partialCount, missingCount, aiExplanation, aiSource]
  );

  const roadmapId = res.insertId;
  for (const m of milestones) {
    await conn.execute(
      `INSERT INTO learning_milestones
        (roadmap_id, skill_name, title, description, resource_type, estimated_hours, priority_order, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [roadmapId, m.skillName, m.title, m.description, m.resourceType, m.estimatedHours, m.priorityOrder]
    );
  }
  return roadmapId;
}

async function getLatestRoadmapForUser(userId) {
  const rows = await query(
    `SELECT lr.*, cr.title AS target_role_title, cr.level AS target_role_level, cr.summary AS target_role_summary
     FROM learning_roadmaps lr
     JOIN career_roles cr ON cr.id = lr.target_role_id
     WHERE lr.user_id = ?
     ORDER BY lr.created_at DESC, lr.id DESC
     LIMIT 1`,
    [userId]
  );
  if (!rows[0]) return null;

  const milestones = await query(
    `SELECT * FROM learning_milestones WHERE roadmap_id = ? ORDER BY priority_order ASC, id ASC`,
    [rows[0].id]
  );
  return { ...rows[0], milestones };
}

async function findMilestoneWithOwner(milestoneId) {
  const rows = await query(
    `SELECT lm.*, lr.user_id AS owner_user_id, lr.target_role_id
     FROM learning_milestones lm
     JOIN learning_roadmaps lr ON lr.id = lm.roadmap_id
     WHERE lm.id = ? LIMIT 1`,
    [milestoneId]
  );
  return rows[0] || null;
}

async function updateMilestoneStatus(milestoneId, status) {
  await query(
    `UPDATE learning_milestones
     SET status = ?, completed_at = CASE WHEN ? = 'completed' THEN NOW() ELSE NULL END
     WHERE id = ?`,
    [status, status, milestoneId]
  );
}

module.exports = {
  listCareerRoles,
  findCareerRoleById,
  listEmployeeSkills,
  replaceEmployeeSkills,
  saveRoadmap,
  getLatestRoadmapForUser,
  findMilestoneWithOwner,
  updateMilestoneStatus,
};
