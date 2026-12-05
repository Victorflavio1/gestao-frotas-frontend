import api from './api';

export const getAvarias = async () => {
  const res = await api.get('/api/avarias');
  return Array.isArray(res.data) ? res.data : res.data?.avarias || [];
};

export const createAvaria = async (dados) => {
  const res = await api.post('/api/avarias', dados);
  return res.data;
};

export const updateAvaria = async (id, dados) => {
  const res = await api.put(`/api/avarias/${id}`, dados);
  return res.data;
};

export const deleteAvaria = async (id) => {
  const res = await api.delete(`/api/avarias/${id}`);
  return res.data;
};
