import axios from 'axios';

export const TOKEN_KEY = 'rationwala_token';

const api = axios.create({
  baseURL: '/api',
});

// Automatically attach the saved JWT token to every outgoing backend request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/**
 * Extracts a clean, user-friendly error message from an Axios error object.
 */
export function getErrorMessage(error, fallback = 'Something went wrong') {
  return error?.response?.data?.message || error?.message || fallback;
}

export default api;
