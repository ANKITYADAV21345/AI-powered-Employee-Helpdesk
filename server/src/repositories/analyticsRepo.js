const { query } = require('../config/db');

async function getPeopleIntelligenceMetrics() {
  const [summaryRows] = await Promise.all([
    query(`
      SELECT
        (SELECT COUNT(*) FROM users WHERE is_active = 1) AS total_employees,
        (SELECT COUNT(*) FROM tickets) AS total_tickets,
        (SELECT COUNT(*) FROM tickets WHERE status IN ('open', 'in_progress')) AS open_tickets,
        (SELECT COUNT(*) FROM tickets WHERE status IN ('resolved', 'closed')) AS resolved_tickets,
        (SELECT COUNT(*) FROM tickets WHERE (resolved_at IS NOT NULL AND resolved_at <= sla_due_at) OR (resolved_at IS NULL AND NOW() <= sla_due_at)) AS sla_compliant_tickets,
        (SELECT COUNT(*) FROM workflow_requests) AS total_workflows,
        (SELECT COUNT(*) FROM workflow_requests WHERE approval_mode = 'auto_approved') AS auto_approved_workflows,
        (SELECT COUNT(*) FROM workflow_requests WHERE status = 'pending_admin_approval') AS pending_workflows,
        (SELECT COUNT(*) FROM knowledge_documents WHERE status = 'published') AS published_docs,
        (SELECT COUNT(*) FROM knowledge_chunks c JOIN knowledge_documents d ON d.id = c.document_id WHERE d.status = 'published') AS published_chunks,
        (SELECT COUNT(*) FROM knowledge_gaps WHERE status IN ('open', 'in_progress')) AS open_knowledge_gaps,
        (SELECT COUNT(*) FROM knowledge_gaps WHERE status = 'resolved') AS resolved_knowledge_gaps,
        (SELECT COUNT(*) FROM chat_messages WHERE sender = 'assistant') AS total_copilot_responses,
        (SELECT ROUND(AVG(coverage_score), 1) FROM learning_roadmaps) AS avg_skill_coverage,
        (SELECT COUNT(*) FROM learning_milestones) AS total_milestones,
        (SELECT COUNT(*) FROM learning_milestones WHERE status = 'completed') AS completed_milestones
    `),
  ]);

  const employeeDistribution = await query(`
    SELECT d.name AS department, COUNT(u.id) AS employees
    FROM departments d
    LEFT JOIN users u ON u.department_id = d.id AND u.is_active = 1
    GROUP BY d.id, d.name
    ORDER BY employees DESC, d.name ASC
  `);

  const departmentDemand = await query(`
    SELECT d.name AS department,
           COUNT(t.id) AS total_tickets,
           SUM(CASE WHEN t.status IN ('open', 'in_progress') THEN 1 ELSE 0 END) AS active_tickets,
           SUM(CASE WHEN t.status IN ('resolved', 'closed') THEN 1 ELSE 0 END) AS resolved_tickets
    FROM departments d
    LEFT JOIN tickets t ON t.department_id = d.id
    GROUP BY d.id, d.name
    ORDER BY total_tickets DESC
  `);

  const ticketCategoryBreakdown = await query(`
    SELECT category, COUNT(*) AS count
    FROM tickets
    GROUP BY category
    ORDER BY count DESC
  `);

  const ticketTrends = await query(`
    SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS day,
           COUNT(*) AS created_count,
           SUM(CASE WHEN status IN ('resolved', 'closed') THEN 1 ELSE 0 END) AS resolved_count
    FROM tickets
    GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d')
    ORDER BY day ASC
    LIMIT 14
  `);

  const workflowAutomationBreakdown = await query(`
    SELECT workflow_type,
           COUNT(*) AS total,
           SUM(CASE WHEN approval_mode = 'auto_approved' THEN 1 ELSE 0 END) AS auto_approved,
           SUM(CASE WHEN approval_mode = 'human_review' THEN 1 ELSE 0 END) AS human_review
    FROM workflow_requests
    GROUP BY workflow_type
  `);

  const learningProgressByRole = await query(`
    SELECT cr.title AS role_title,
           COUNT(DISTINCT lr.id) AS active_learners,
           ROUND(AVG(lr.coverage_score), 1) AS avg_coverage,
           COUNT(lm.id) AS total_milestones,
           SUM(CASE WHEN lm.status = 'completed' THEN 1 ELSE 0 END) AS completed_milestones
    FROM career_roles cr
    LEFT JOIN learning_roadmaps lr ON lr.target_role_id = cr.id
    LEFT JOIN learning_milestones lm ON lm.roadmap_id = lr.id
    GROUP BY cr.id, cr.title
    ORDER BY active_learners DESC, cr.title ASC
  `);

  const topSkillGaps = await query(`
    SELECT skill_name,
           COUNT(*) AS learners_needing_skill,
           SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed_count
    FROM learning_milestones
    GROUP BY skill_name
    ORDER BY learners_needing_skill DESC, skill_name ASC
    LIMIT 8
  `);

  const engagementTrends = await query(`
    SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS day,
           COUNT(*) AS copilot_queries,
           SUM(CASE WHEN response_mode = 'gemini' THEN 1 ELSE 0 END) AS gemini_count,
           SUM(CASE WHEN response_mode = 'fallback' THEN 1 ELSE 0 END) AS fallback_count,
           ROUND(AVG(latency_ms), 0) AS avg_latency_ms
    FROM chat_messages
    WHERE sender = 'assistant'
    GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d')
    ORDER BY day ASC
    LIMIT 14
  `);

  const feedbackSummaryRows = await query(`
    SELECT
      SUM(CASE WHEN rating = 'helpful' THEN 1 ELSE 0 END) AS helpful_count,
      SUM(CASE WHEN rating = 'not_helpful' THEN 1 ELSE 0 END) AS not_helpful_count
    FROM ai_feedback
  `);

  const summary = summaryRows[0] || {};
  const totalTickets = Number(summary.total_tickets || 0);
  const slaCompliant = Number(summary.sla_compliant_tickets || 0);
  const totalWorkflows = Number(summary.total_workflows || 0);
  const autoApproved = Number(summary.auto_approved_workflows || 0);
  const totalMilestones = Number(summary.total_milestones || 0);
  const completedMilestones = Number(summary.completed_milestones || 0);

  return {
    kpis: {
      totalEmployees: Number(summary.total_employees || 0),
      totalTickets,
      openTickets: Number(summary.open_tickets || 0),
      resolvedTickets: Number(summary.resolved_tickets || 0),
      slaComplianceRate: totalTickets > 0 ? Number(((slaCompliant / totalTickets) * 100).toFixed(1)) : 100,
      totalWorkflows,
      autoApprovedWorkflows: autoApproved,
      pendingWorkflows: Number(summary.pending_workflows || 0),
      automationRate: totalWorkflows > 0 ? Number(((autoApproved / totalWorkflows) * 100).toFixed(1)) : 0,
      publishedDocs: Number(summary.published_docs || 0),
      publishedChunks: Number(summary.published_chunks || 0),
      openKnowledgeGaps: Number(summary.open_knowledge_gaps || 0),
      resolvedKnowledgeGaps: Number(summary.resolved_knowledge_gaps || 0),
      totalCopilotResponses: Number(summary.total_copilot_responses || 0),
      avgSkillCoverage: Number(summary.avg_skill_coverage || 0),
      totalMilestones,
      completedMilestones,
      milestoneCompletionRate: totalMilestones > 0 ? Number(((completedMilestones / totalMilestones) * 100).toFixed(1)) : 0,
      helpfulFeedback: Number(feedbackSummaryRows[0]?.helpful_count || 0),
      notHelpfulFeedback: Number(feedbackSummaryRows[0]?.not_helpful_count || 0),
    },
    charts: {
      employeeDistribution,
      departmentDemand,
      ticketCategoryBreakdown,
      ticketTrends,
      workflowAutomationBreakdown,
      learningProgressByRole,
      topSkillGaps,
      engagementTrends,
    },
  };
}

module.exports = {
  getPeopleIntelligenceMetrics,
};
