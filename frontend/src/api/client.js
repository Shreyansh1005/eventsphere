/**
 * Thin fetch wrapper for the EventSphere API.
 * In development Vite proxies /api → http://localhost:5000 (see vite.config.js).
 * Set VITE_API_URL to point at a deployed backend, e.g. https://api.example.com/api
 */
export const API_BASE = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');

export const TOKEN_KEY = 'eventsphere_token';
export const USER_KEY = 'eventsphere_user';

const safe = (fn, fallback = null) => {
  try {
    return fn();
  } catch {
    return fallback;
  }
};

export const getStoredToken = () => safe(() => localStorage.getItem(TOKEN_KEY));
export const getStoredUser = () => safe(() => JSON.parse(localStorage.getItem(USER_KEY) || 'null'));
export function persistSession(token, user) {
  safe(() => {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  });
}
export function clearSession() {
  safe(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  });
}

let onUnauthorized = null;
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

export async function request(path, { method = 'GET', body, headers, raw } = {}) {
  const token = getStoredToken();
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(headers || {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    const err = new Error('Cannot reach the EventSphere server. Is the backend running?');
    err.status = 0;
    err.offline = true;
    throw err;
  }
  if (raw) {
    if (!res.ok) throw new Error(`Request failed (${res.status})`);
    return res;
  }
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }
  if (!res.ok) {
    if (res.status === 401 && token && onUnauthorized) onUnauthorized();
    const err = new Error(payload?.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.payload = payload;
    throw err;
  }
  return payload;
}

export const api = {
  get: (p) => request(p).then((r) => r.data),
  post: (p, body = {}) => request(p, { method: 'POST', body }),
  put: (p, body = {}) => request(p, { method: 'PUT', body }),
  patch: (p, body = {}) => request(p, { method: 'PATCH', body }),
  del: (p) => request(p, { method: 'DELETE' }),
};

/** Download a protected file (e.g. CSV export) */
export async function download(path, filename) {
  const res = await request(path, { raw: true });
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
