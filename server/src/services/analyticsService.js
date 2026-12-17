const analyticsRepo = require('../repositories/analyticsRepo');
const auditRepo = require('../repositories/auditRepo');
const geminiClient = require('../ai/geminiClient');
const { testConnection } = require('../config/db');
const env = require('../config/env');

async function getPeopleIntelligence() {
  return analyticsRepo.getPeopleIntelligenceMetrics();
}

async function getAuditLogs(filters) {
  return auditRepo.listAuditLogs(filters);
}

async function getSystemHealth() {
  let dbStatus = 'disconnected';
  let mysqlVersion = null;
  try {
    const res = await testConnection();
    dbStatus = res?.ok === 1 ? 'connected' : 'error';
    mysqlVersion = res?.mysql_version || null;
  } catch (err) {
    dbStatus = `error: ${err.message}`;
  }

  return {
    status: dbStatus === 'connected' ? 'healthy' : 'degraded',
    database: { status: dbStatus, version: mysqlVersion },
    ai: {
      geminiConfigured: geminiClient.isConfigured(),
      model: env.gemini.model,
      embeddingModel: env.gemini.embeddingModel,
      mode: geminiClient.isConfigured() ? 'gemini_with_fallback' : 'deterministic_fallback',
    },
    timestamp: new Date().toISOString(),
  };
}

module.exports = {
  getPeopleIntelligence,
  getAuditLogs,
  getSystemHealth,
};
