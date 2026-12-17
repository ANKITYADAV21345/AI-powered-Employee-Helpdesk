const { withTransaction } = require('../config/db');
const growthRepo = require('../repositories/growthRepo');
const auditRepo = require('../repositories/auditRepo');
const { generateGrowthGuidance } = require('../ai/growthAi');
const { AppError } = require('../middleware/errorMiddleware');

function evaluateSkillGap(employeeSkills, targetRole) {
  const skillMap = new Map();
  for (const s of employeeSkills) {
    skillMap.set(String(s.skill_name || s.skillName).trim().toLowerCase(), Number(s.proficiency_level || s.proficiencyLevel));
  }

  let totalWeight = 0;
  let earnedWeight = 0;
  const matched = [];
  const partial = [];
  const missing = [];

  for (const req of targetRole.requirements) {
    const weight = Number(req.weight || 1);
    const reqLevel = Number(req.required_level || 3);
    const curLevel = skillMap.get(req.skill_name.trim().toLowerCase()) || 0;
    totalWeight += weight;

    if (curLevel >= reqLevel) {
      earnedWeight += weight;
      matched.push({
        skillName: req.skill_name,
        category: req.category,
        currentLevel: curLevel,
        requiredLevel: reqLevel,
        weight,
        recommendedResource: req.recommended_resource,
      });
    } else if (curLevel > 0) {
      const ratio = curLevel / reqLevel;
      earnedWeight += weight * ratio;
      partial.push({
        skillName: req.skill_name,
        category: req.category,
        currentLevel: curLevel,
        requiredLevel: reqLevel,
        weight,
        recommendedResource: req.recommended_resource,
      });
    } else {
      missing.push({
        skillName: req.skill_name,
        category: req.category,
        currentLevel: 0,
        requiredLevel: reqLevel,
        weight,
        recommendedResource: req.recommended_resource,
      });
    }
  }

  const coverageScore = totalWeight > 0 ? Number(((earnedWeight / totalWeight) * 100).toFixed(2)) : 0;
  return { coverageScore, matched, partial, missing };
}

function buildPersonalizedMilestones(partial, missing, targetRoleTitle) {
  const milestones = [];
  let order = 1;

  for (const item of missing) {
    milestones.push({
      skillName: item.skillName,
      title: `Master Core ${item.skillName} for ${targetRoleTitle}`,
      description: `Close foundational gap (Target Level ${item.requiredLevel}/5). Complete: ${item.recommendedResource}.`,
      resourceType: item.weight >= 1.4 ? 'project' : 'course',
      estimatedHours: item.requiredLevel * 4,
      priorityOrder: order++,
    });
  }

  for (const item of partial) {
    milestones.push({
      skillName: item.skillName,
      title: `Level Up ${item.skillName} (${item.currentLevel} -> ${item.requiredLevel})`,
      description: `Advance applied proficiency from Level ${item.currentLevel} to Level ${item.requiredLevel}. Recommended: ${item.recommendedResource}.`,
      resourceType: item.requiredLevel >= 4 ? 'mentorship' : 'course',
      estimatedHours: Math.max(4, (item.requiredLevel - item.currentLevel) * 4),
      priorityOrder: order++,
    });
  }

  if (milestones.length === 0) {
    milestones.push({
      skillName: 'Leadership & Mentoring',
      title: `Stretch Readiness Capstone for ${targetRoleTitle}`,
      description: `You meet 100% of required competencies! Lead an internal knowledge-sharing session or mentor a peer.`,
      resourceType: 'mentorship',
      estimatedHours: 4,
      priorityOrder: 1,
    });
  }

  return milestones;
}

async function getGrowthOverview(userId) {
  const [roles, skills, latestRoadmap] = await Promise.all([
    growthRepo.listCareerRoles(),
    growthRepo.listEmployeeSkills(userId),
    growthRepo.getLatestRoadmapForUser(userId),
  ]);

  let evaluation = null;
  if (latestRoadmap) {
    const role = roles.find((r) => r.id === latestRoadmap.target_role_id);
    if (role) {
      evaluation = evaluateSkillGap(skills, role);
    }
  }

  return { roles, skills, latestRoadmap, evaluation };
}

async function saveSkillsAndGenerateRoadmap({ user, skills, targetRoleId }) {
  const targetRole = await growthRepo.findCareerRoleById(targetRoleId);
  if (!targetRole) throw new AppError('Target career role not found.', 404);

  const sanitizedSkills = (Array.isArray(skills) ? skills : [])
    .filter((s) => s && String(s.skillName || '').trim())
    .map((s) => ({
      skillName: String(s.skillName).trim(),
      proficiencyLevel: Math.max(1, Math.min(5, Number(s.proficiencyLevel) || 1)),
      yearsExperience: Math.max(0, Math.min(30, Number(s.yearsExperience) || 1)),
    }));

  const normalizedForEval = sanitizedSkills.map((s) => ({
    skill_name: s.skillName,
    proficiency_level: s.proficiencyLevel,
  }));

  const evaluation = evaluateSkillGap(normalizedForEval, targetRole);
  const milestones = buildPersonalizedMilestones(evaluation.partial, evaluation.missing, targetRole.title);

  const guidance = await generateGrowthGuidance({
    employeeName: user.full_name,
    currentJobTitle: user.job_title,
    targetRole,
    coverageScore: evaluation.coverageScore,
    matched: evaluation.matched,
    partial: evaluation.partial,
    missing: evaluation.missing,
  });

  await withTransaction(async (conn) => {
    await growthRepo.replaceEmployeeSkills(user.id, sanitizedSkills, conn);

    const roadmapId = await growthRepo.saveRoadmap(
      {
        userId: user.id,
        targetRoleId: targetRole.id,
        coverageScore: evaluation.coverageScore,
        matchedCount: evaluation.matched.length,
        partialCount: evaluation.partial.length,
        missingCount: evaluation.missing.length,
        aiExplanation: guidance.explanation,
        aiSource: guidance.aiSource,
        milestones,
      },
      conn
    );

    await auditRepo.logAudit(
      {
        actorId: user.id,
        actorRole: user.role,
        action: 'GROWTH_ROADMAP_GENERATED',
        entityType: 'learning_roadmap',
        entityId: roadmapId,
        details: {
          targetRole: targetRole.title,
          coverageScore: evaluation.coverageScore,
          aiSource: guidance.aiSource,
        },
      },
      conn
    );
  });

  return getGrowthOverview(user.id);
}

async function updateMilestone({ milestoneId, status, user }) {
  if (!['pending', 'in_progress', 'completed'].includes(status)) {
    throw new AppError('Invalid milestone status.', 400);
  }
  const milestone = await growthRepo.findMilestoneWithOwner(milestoneId);
  if (!milestone) throw new AppError('Milestone not found.', 404);
  if (milestone.owner_user_id !== user.id && user.role !== 'hr_admin') {
    throw new AppError('You cannot modify another employee milestone.', 403);
  }

  await growthRepo.updateMilestoneStatus(milestoneId, status);
  await auditRepo.logAudit({
    actorId: user.id,
    actorRole: user.role,
    action: 'LEARNING_MILESTONE_UPDATED',
    entityType: 'learning_milestone',
    entityId: milestoneId,
    details: { skillName: milestone.skill_name, status },
  });

  return getGrowthOverview(milestone.owner_user_id);
}

module.exports = {
  getGrowthOverview,
  saveSkillsAndGenerateRoadmap,
  updateMilestone,
};
