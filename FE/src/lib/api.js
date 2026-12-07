import axios from 'axios';

// Same domain in production (Express serves the app), or VITE_API_URL when the API is hosted elsewhere.
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  timeout: 20000,
});

// readable message from any request error
export const errorMessage = (err, fallback = 'Something went wrong. Please try again') => {
  if (err?.response?.data?.message) return err.response.data.message;
  if (err?.code === 'ECONNABORTED') return 'The server is taking too long. Please try again';
  if (err?.request && !err.response) return 'Cannot reach the server. Check your internet connection';
  return fallback;
};

export const fieldErrors = (err) => err?.response?.data?.details || {};

export default api;
