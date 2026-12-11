import axios from 'axios';

const rawBaseUrl =
  import.meta.env.VITE_API_URL ||
  process.env.REACT_APP_API_URL ||
  'http://localhost:3000';

export const baseURL = rawBaseUrl.replace(/\/+$/, '');

const api = axios.create({
  baseURL,
});

// Interceptor para injetar o token de autenticação no cabeçalho das requisições
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token'); // Nome da chave onde salvou o token no Login
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

export default api;
