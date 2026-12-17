import api from './api';

export const growthApi = {
  getOverview: () => api.get('/growth').then((r) => r.data),
  generateRoadmap: (payload) => api.post('/growth/roadmap', payload).then((r) => r.data),
  updateMilestone: (id, status) =>
    api.patch(`/growth/milestones/${id}`, { status }).then((r) => r.data),
};
