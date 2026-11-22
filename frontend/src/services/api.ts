import axios from 'axios';

const AUTH_BASE_URL = import.meta.env.VITE_AUTH_API_URL || 'http://localhost:8081';
const TRACKER_BASE_URL = import.meta.env.VITE_TRACKER_API_URL || 'http://localhost:8082';

export const authClient = axios.create({
  baseURL: AUTH_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const trackerClient = axios.create({
  baseURL: TRACKER_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

const attachAuthInterceptor = (client: typeof axios) => {
  client.interceptors.request.use((config) => {
    const token = localStorage.getItem('auth_token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

  client.interceptors.response.use(
    (response) => response,
    (error) => {
      if (error.response && error.response.status === 401) {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('auth_user');
        if (window.location.pathname !== '/login' && window.location.pathname !== '/register') {
          window.location.href = '/login?expired=true';
        }
      }
      return Promise.reject(error);
    }
  );
};

attachAuthInterceptor(authClient as any);
attachAuthInterceptor(trackerClient as any);
