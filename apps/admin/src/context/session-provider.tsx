import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { ApiError, apiRequest, type RequestOptions } from '../services/api';
import type { StaffProfile } from '../types/models';
import { SessionContext, type SessionState, type SessionValue } from './session-context';

const TOKEN_KEY = 'mbm.admin.token';

function readToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

/**
 * Keeps the admin session. The token is stored in this browser so a reload restores
 * the session; the server checks it on every request and rejects it once it expires
 * or the account is disabled.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(readToken);
  const [state, setState] = useState<SessionState>(() => (readToken() ? 'restaurando' : 'sin_sesion'));
  const [profile, setProfile] = useState<StaffProfile | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(token);

  const endSession = useCallback((reason: string | null) => {
    window.localStorage.removeItem(TOKEN_KEY);
    tokenRef.current = null;
    setToken(null);
    setProfile(null);
    setMessage(reason);
    setState('sin_sesion');
  }, []);

  const request = useCallback(
    async <T,>(path: string, options: Omit<RequestOptions, 'token'> = {}) => {
      try {
        return await apiRequest<T>(path, { ...options, token: tokenRef.current });
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) endSession(error.message);
        throw error;
      }
    },
    [endSession],
  );

  // Restore the session saved in this browser.
  useEffect(() => {
    const saved = tokenRef.current;
    if (!saved) return;
    let active = true;
    apiRequest<{ staff: StaffProfile }>('/auth/me', { token: saved })
      .then((result) => {
        if (!active) return;
        if (result.staff.role !== 'administrador') {
          endSession('Esta cuenta no tiene acceso al panel de administración.');
          return;
        }
        setProfile(result.staff);
        setState('activa');
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) {
          endSession(error.message);
        } else {
          endSession(error instanceof Error ? error.message : 'No se pudo restaurar la sesión.');
        }
      });
    return () => {
      active = false;
    };
  }, [endSession]);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await apiRequest<{ token: string; staff: StaffProfile }>('/auth/login', {
      body: { email: email.trim(), password, app: 'admin' },
    });
    window.localStorage.setItem(TOKEN_KEY, result.token);
    tokenRef.current = result.token;
    setToken(result.token);
    setProfile(result.staff);
    setMessage(null);
    setState('activa');
  }, []);

  const signOut = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST', token: tokenRef.current, timeoutMs: 4000 });
    } catch {
      // The token is removed from this browser anyway; it also expires on the server.
    }
    endSession(null);
  }, [endSession]);

  const notify = useCallback((value: string) => setToast(value), []);
  const clearToast = useCallback(() => setToast(null), []);

  const value = useMemo<SessionValue>(
    () => ({ state, profile, message, signIn, signOut, request, token, toast, notify, clearToast }),
    [state, profile, message, signIn, signOut, request, token, toast, notify, clearToast],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
