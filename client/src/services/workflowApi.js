import api from './api';

export const workflowApi = {
  list: (params) => api.get('/workflows', { params }).then((r) => r.data.workflows),
  submit: (payload) => api.post('/workflows', payload).then((r) => r.data),
  decide: (id, payload) => api.patch(`/workflows/${id}/decision`, payload).then((r) => r.data.workflow),
};
