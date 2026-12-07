import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../lib/api';

const AuthContext = createContext(null);

// The session lives in an httpOnly cookie set by the API, so the token is never
// readable from JavaScript. On load we ask the API who is signed in.
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // Only a 401 means "not signed in". A network blip or server restart is
    // retried a few times, so the user is not wrongly shown as signed out.
    const check = async (attempt = 0) => {
      try {
        const { data } = await api.get('/auth/me');
        if (!cancelled) setUser(data.user);
      } catch (err) {
        const status = err?.response?.status;
        if (status !== 401 && attempt < 3 && !cancelled) {
          await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
          return check(attempt + 1);
        }
        if (!cancelled) setUser(null);
      }
      if (!cancelled) setReady(true);
      return undefined;
    };
    check();
    return () => {
      cancelled = true;
    };
  }, []);

  // any request that comes back 401 means the session ended
  useEffect(() => {
    const id = api.interceptors.response.use(
      (res) => res,
      (err) => {
        const url = err?.config?.url || '';
        if (err?.response?.status === 401 && !url.startsWith('/auth/')) setUser(null);
        return Promise.reject(err);
      }
    );
    return () => api.interceptors.response.eject(id);
  }, []);

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (form) => {
    const { data } = await api.post('/auth/register', form);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({ user, ready, isAdmin: user?.role === 'admin', login, register, logout, setUser }),
    [user, ready, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
