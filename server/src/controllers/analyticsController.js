const analyticsService = require('../services/analyticsService');

async function getPeopleIntelligence(req, res, next) {
  try {
    const data = await analyticsService.getPeopleIntelligence();
    res.json(data);
  } catch (err) {
    next(err);
  }
}

async function getAuditLogs(req, res, next) {
  try {
    const logs = await analyticsService.getAuditLogs({
      limit: req.query.limit,
      action: req.query.action,
      entityType: req.query.entityType,
    });
    res.json({ logs });
  } catch (err) {
    next(err);
  }
}

async function getHealth(req, res, next) {
  try {
    const health = await analyticsService.getSystemHealth();
    res.json(health);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getPeopleIntelligence,
  getAuditLogs,
  getHealth,
};
