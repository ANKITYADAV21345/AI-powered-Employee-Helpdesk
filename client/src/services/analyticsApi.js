import api from './api';

export const analyticsApi = {
  getPeopleIntelligence: () => api.get('/analytics/people-intelligence').then((r) => r.data),
  getAuditLogs: (params) => api.get('/analytics/audit-logs', { params }).then((r) => r.data.logs),
  getHealth: () => api.get('/health').then((r) => r.data),
};
