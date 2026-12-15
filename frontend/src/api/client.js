import axios from 'axios';

const TOKEN_KEY = 'token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

// Sent on window when the API rejects our token. AuthContext listens and logs the user out
// (this file is not a React component, so it can't use the context directly).
export const SESSION_ENDED = 'session-ended';

// The one Axios instance every page uses: api.get('/stations'), api.post('/reports', {...}).
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL, timeout: 15000 });

// Before every request: attach the JWT if we have one.
api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// After every response: a 401 means our token is expired or no longer accepted.
// Only when the request carried the token we hold now, because:
//  - a wrong password on /auth/login is also a 401, and the login page must show that message
//  - a slow reply to an old token must not log out someone who has just logged in again
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const token = getToken();
    const sent = error.config?.headers?.Authorization;
    if (error.response?.status === 401 && token && sent === `Bearer ${token}`) {
      clearToken();
      window.dispatchEvent(new Event(SESSION_ENDED));
    }
    return Promise.reject(error);
  },
);

// Turns any request error into a sentence to show the user.
// The API answers { error } and sometimes { details: [...] } with one entry per bad field.
export function errorMessage(error) {
  const data = error.response?.data;
  if (Array.isArray(data?.details)) return data.details.join('. ');
  if (data?.error) return data.error;
  if (!error.isAxiosError) return error.message;
  if (error.response) return 'Something went wrong. Please try again.';
  return navigator.onLine
    ? 'The server is not answering. Please try again in a moment.'
    : 'You are offline. Connect to the internet and try again.';
}

export default api;
