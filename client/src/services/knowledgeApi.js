import api from './api';

export const knowledgeApi = {
  listDocuments: (publishedOnly = false) =>
    api.get('/knowledge', { params: { publishedOnly } }).then((r) => r.data.documents),
  getDocument: (id) => api.get(`/knowledge/${id}`).then((r) => r.data),
  uploadPdf: (formData) =>
    api.post('/knowledge/upload-pdf', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then((r) => r.data),
  createArticle: (payload) => api.post('/knowledge/articles', payload).then((r) => r.data),
  updateStatus: (id, status) => api.patch(`/knowledge/${id}/status`, { status }).then((r) => r.data),
  listGaps: () => api.get('/knowledge-gaps').then((r) => r.data.gaps),
  draftGapArticle: (gapId, category) =>
    api.post(`/knowledge-gaps/${gapId}/draft`, { category }).then((r) => r.data),
  resolveGap: (gapId, payload) =>
    api.post(`/knowledge-gaps/${gapId}/resolve`, payload).then((r) => r.data),
};
