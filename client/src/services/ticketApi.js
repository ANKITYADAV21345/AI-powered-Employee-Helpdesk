import api from './api';

export const ticketApi = {
  list: (params) => api.get('/tickets', { params }).then((r) => r.data.tickets),
  create: (payload) => api.post('/tickets', payload).then((r) => r.data),
  get: (id) => api.get(`/tickets/${id}`).then((r) => r.data),
  addComment: (id, payload) => api.post(`/tickets/${id}/comments`, payload).then((r) => r.data),
  update: (id, payload) => api.patch(`/tickets/${id}`, payload).then((r) => r.data),
};
