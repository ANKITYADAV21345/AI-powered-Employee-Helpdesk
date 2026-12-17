import api from './api';

export const authApi = {
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data),
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
  departments: () => api.get('/auth/departments').then((r) => r.data.departments),
  employees: () => api.get('/auth/employees').then((r) => r.data.employees),
};
