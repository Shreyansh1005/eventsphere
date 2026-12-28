import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, clearSession, getStoredToken, getStoredUser, persistSession, setUnauthorizedHandler } from '../api/client';

const AuthContext = createContext(null);

/** Which portal a role lands in after sign-in */
export const homeFor = (role) => (role === 'admin' ? '/admin' : role === 'organizer' || role === 'user' ? '/organizer' : '/me');

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [token, setToken] = useState(() => getStoredToken());
  const [loading, setLoading] = useState(!!getStoredToken());
  const [authError, setAuthError] = useState(null);
  const [authBusy, setAuthBusy] = useState(false);

  const logout = useCallback(() => {
    clearSession();
    setUser(null);
    setToken(null);
    setAuthError(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
  }, [logout]);

  // Validate stored token on boot
  useEffect(() => {
    let cancelled = false;
    const stored = getStoredToken();
    if (!stored) return undefined;
    api
      .get('/auth/me')
      .then((me) => {
        if (cancelled) return;
        setUser(me);
        persistSession(stored, me);
      })
      .catch((err) => {
        if (cancelled) return;
        // keep the cached session if the server is merely offline
        if (!err.offline) logout();
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [logout]);

  const applySession = (data) => {
    persistSession(data.token, data.user);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const run = useCallback(async (fn) => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      return await fn();
    } catch (err) {
      setAuthError(err.message || 'Something went wrong');
      throw err;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const login = useCallback((payload) => run(async () => applySession((await api.post('/auth/login', payload)).data)), [run]);
  const register = useCallback((payload) => run(async () => applySession((await api.post('/auth/register', payload)).data)), [run]);
  const upgradeToOrganizer = useCallback(async (company) => applySession((await api.post('/auth/upgrade', { company })).data), []);

  const updateUser = useCallback((patch) => {
    setUser((u) => {
      const next = { ...u, ...patch };
      persistSession(null, next);
      return next;
    });
  }, []);

  const role = user?.role === 'user' ? 'organizer' : user?.role;
  const value = useMemo(
    () => ({
      user: user ? { ...user, role } : null,
      token,
      loading,
      isAuthenticated: !!user && !!token,
      role,
      isAdmin: role === 'admin',
      isOrganizer: role === 'organizer' || role === 'admin',
      authError,
      setAuthError,
      authBusy,
      login,
      register,
      logout,
      updateUser,
      upgradeToOrganizer,
    }),
    [user, role, token, loading, authError, authBusy, login, register, logout, updateUser, upgradeToOrganizer]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
