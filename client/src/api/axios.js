import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('pg_auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => Promise.reject(error));

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('pg_auth_token');
      localStorage.removeItem('pg_user_data');
      if (window.location.pathname !== '/login' && window.location.pathname !== '/register') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;

// Lists used for local filtering and exports must include every page.
api.getAll = async (url, config = {}) => {
  const pageAt = page => api.get(url, { ...config, params: { ...config.params, limit: 100, page } });
  const result = await pageAt(1);
  const { pagination, data } = result.data;
  if (!pagination) return result;
  for (let page = 2; page <= pagination.pages; page++) {
    const next = await pageAt(page);
    data.push(...next.data.data);
  }
  if (data.length !== pagination.total || new Set(data.map(row => row._id)).size !== data.length)
    throw new Error('List changed while loading. Refresh to retry.');
  return result;
};
