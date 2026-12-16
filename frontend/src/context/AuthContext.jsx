import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { jwtDecode } from 'jwt-decode';
import api, { SESSION_ENDED, clearToken, getToken, setToken } from '../api/client.js';

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

// The first page after login, and where "/" leads.
export const homePath = (user) => (user.role === 'admin' ? '/admin/stats' : '/stations');

// Browsers run a timer at once if its delay is longer than this (about 24.8 days).
const MAX_TIMER_MS = 2 ** 31 - 1;

// The user stored in the saved token, or null if there is no token or it has expired.
// The payload is only decoded here, not verified: the API checks the signature on every request.
function readUser() {
  try {
    const { sub, role, exp } = jwtDecode(getToken());
    return exp * 1000 > Date.now() ? { id: Number(sub), role, exp } : null;
  } catch {
    return null; // no token, or not a real JWT
  }
}

// Deletes the API answers the service worker saved, so the next person who logs in on this
// phone can't see them offline. The PWA caching rules must name those caches "api-...".
async function clearSavedData() {
  if (!('caches' in window)) return;
  const names = await caches.keys();
  await Promise.all(names.filter((name) => name.startsWith('api-')).map((name) => caches.delete(name)));
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readUser);
  const [notice, setNotice] = useState(''); // why the login page is showing, if not by choice

  const logout = useCallback((reason) => {
    clearToken();
    setUser(null);
    setNotice(typeof reason === 'string' ? reason : '');
    clearSavedData().catch(() => {}); // the user is logged out even if this fails
  }, []);

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    setToken(data.token);
    const loggedIn = readUser();
    if (!loggedIn) {
      clearToken();
      throw new Error("Could not start your session. Check your device's date and time.");
    }
    setNotice('');
    setUser(loggedIn);
    return loggedIn;
  }, []);

  // Log out when the API rejects the token, or when another tab logs in or out.
  useEffect(() => {
    const onSessionEnded = () => logout('Your session has ended. Please sign in again.');
    const onStorage = () => setUser(readUser());
    window.addEventListener(SESSION_ENDED, onSessionEnded);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(SESSION_ENDED, onSessionEnded);
      window.removeEventListener('storage', onStorage);
    };
  }, [logout]);

  // Log out when the token expires. Timers stop while a phone sleeps, so check again
  // when the app comes back to the screen.
  useEffect(() => {
    if (!user) return undefined;
    let timer;
    const check = () => {
      clearTimeout(timer);
      const current = readUser();
      if (!current) {
        logout('Your session has ended. Please sign in again.');
        return;
      }
      // For a very long login the timer ends early, and this sets the next one.
      timer = setTimeout(check, Math.min(current.exp * 1000 - Date.now(), MAX_TIMER_MS));
    };
    check();
    document.addEventListener('visibilitychange', check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [user, logout]);

  const value = useMemo(() => ({ user, notice, login, logout }), [user, notice, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
