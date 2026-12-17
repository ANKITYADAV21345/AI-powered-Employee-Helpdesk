import api from './api';

export const copilotApi = {
  listConversations: () => api.get('/copilot/conversations').then((r) => r.data.conversations),
  getConversation: (id) => api.get(`/copilot/conversations/${id}`).then((r) => r.data),
  ask: (payload) => api.post('/copilot/ask', payload).then((r) => r.data),
  feedback: (messageId, payload) =>
    api.post(`/copilot/messages/${messageId}/feedback`, payload).then((r) => r.data),
};
