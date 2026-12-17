const growthService = require('../services/growthService');
const { requireFields, parsePositiveInt } = require('../middleware/validateMiddleware');

async function getOverview(req, res, next) {
  try {
    const data = await growthService.getGrowthOverview(req.user.id);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

async function generateRoadmap(req, res, next) {
  try {
    requireFields(req.body, ['targetRoleId']);
    const targetRoleId = parsePositiveInt(req.body.targetRoleId, 'targetRoleId');
    const data = await growthService.saveSkillsAndGenerateRoadmap({
      user: req.user,
      skills: req.body.skills || [],
      targetRoleId,
    });
    res.status(201).json(data);
  } catch (err) {
    next(err);
  }
}

async function updateMilestone(req, res, next) {
  try {
    const milestoneId = parsePositiveInt(req.params.id, 'milestoneId');
    requireFields(req.body, ['status']);
    const data = await growthService.updateMilestone({
      milestoneId,
      status: req.body.status,
      user: req.user,
    });
    res.json(data);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getOverview,
  generateRoadmap,
  updateMilestone,
};
