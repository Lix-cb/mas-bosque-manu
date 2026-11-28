import * as Crypto from 'expo-crypto';
import { createContext, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { ApiError, apiRequest, checkServer, type HealthResult } from '@/services/api';
import { automaticServerUrl, normalizeServerUrl, serverAddress } from '@/services/server';
import {
  clearSession,
  loadPendingActions,
  loadServerUrl,
  loadSession,
  saveProfile,
  savePendingActions,
  saveServerUrl,
  saveSession,
} from '@/services/storage';
import type {
  Incident,
  IncidentDetail,
  IncidentStatus,
  PendingAction,
  Resolution,
  StaffAvailability,
  StaffProfile,
} from '@/types/models';

/**
 * State of the rescuer app: the staff session, the incident inbox (refreshed from
 * the server while the app is open) and the changes the server has not confirmed.
 * The list always shows the last state the server confirmed.
 */

const INBOX_INTERVAL_MS = 5_000;
const HEALTH_INTERVAL_MS = 15_000;
/** The inbox shows closed incidents from the last three days. */
const INBOX_PATH = '/incidents?closedWithinHours=72&limit=200';

export type SessionState = 'restaurando' | 'sin_sesion' | 'activa';

export type ActionResult =
  | { ok: true; incident: IncidentDetail; replayed: boolean }
  /** No confirmation from the server: kept on the phone and retried (R08). */
  | { ok: false; reason: 'pendiente'; message: string }
  /** The server answered no (already taken, changed meanwhile, not allowed). */
  | { ok: false; reason: 'rechazada'; message: string; code: string | null; details: unknown };

export type TransitionInput = {
  toStatus: IncidentStatus;
  expectedStatus: IncidentStatus;
  note: string | null;
  resolution: Resolution | null;
};

export type AppStateValue = {
  session: SessionState;
  profile: StaffProfile | null;
  sessionMessage: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Request with the session token. A 401 closes the local session. */
  authedRequest: <T>(path: string, options?: { method?: 'GET' | 'POST' | 'PATCH' | 'PUT'; body?: unknown }) => Promise<T>;

  serverUrl: string;
  serverUrlIsCustom: boolean;
  health: HealthResult | null;
  setServerUrl: (url: string | null) => Promise<void>;
  checkServerNow: () => Promise<HealthResult>;

  incidents: Incident[];
  lastSyncAt: string | null;
  syncError: string | null;
  refreshIncidents: () => Promise<void>;
  findIncident: (folio: string) => Incident | undefined;
  rememberIncident: (incident: Incident) => void;

  pending: PendingAction[];
  accept: (folio: string) => Promise<ActionResult>;
  transition: (folio: string, input: TransitionInput) => Promise<ActionResult>;
  retryPending: () => Promise<{ confirmed: number; rejected: string[]; stillPending: number }>;
  discardPending: (actionId: string) => Promise<void>;

  setAvailability: (availability: StaffAvailability) => Promise<void>;
};

export const AppStateContext = createContext<AppStateValue | null>(null);

function newAction(folio: string, kind: PendingAction['kind'], input?: TransitionInput): PendingAction {
  return {
    actionId: Crypto.randomUUID(),
    folio,
    kind,
    toStatus: input?.toStatus ?? null,
    expectedStatus: input?.expectedStatus ?? null,
    note: input?.note ?? null,
    resolution: input?.resolution ?? null,
    createdAt: new Date().toISOString(),
    attempts: 0,
    lastError: null,
  };
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionState>('restaurando');
  const [token, setToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<StaffProfile | null>(null);
  const [sessionMessage, setSessionMessage] = useState<string | null>(null);
  const [customUrl, setCustomUrl] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthResult | null>(null);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingAction[]>([]);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');

  const tokenRef = useRef<string | null>(null);
  const pendingRef = useRef<PendingAction[]>([]);
  const healthRef = useRef<HealthResult | null>(null);

  const serverUrl = customUrl ?? automaticServerUrl();

  const endSession = useCallback(async (message: string | null) => {
    tokenRef.current = null;
    await clearSession();
    setToken(null);
    setProfile(null);
    setIncidents([]);
    setLastSyncAt(null);
    setSessionMessage(message);
    setSession('sin_sesion');
  }, []);

  const authedRequest = useCallback(
    async <T,>(path: string, options: { method?: 'GET' | 'POST' | 'PATCH' | 'PUT'; body?: unknown } = {}) => {
      try {
        return await apiRequest<T>(path, { ...options, token: tokenRef.current });
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          await endSession(error.message);
        }
        throw error;
      }
    },
    [endSession],
  );

  const persistPending = useCallback(async (next: PendingAction[]) => {
    pendingRef.current = next;
    setPending(next);
    await savePendingActions(next);
  }, []);

  const mergeIncident = useCallback((incident: Incident) => {
    setIncidents((previous) => {
      const exists = previous.some((item) => item.folio === incident.folio);
      return exists ? previous.map((item) => (item.folio === incident.folio ? incident : item)) : [incident, ...previous];
    });
  }, []);

  const refreshIncidents = useCallback(async () => {
    if (!tokenRef.current) return;
    try {
      const result = await authedRequest<{ items: Incident[]; generatedAt: string }>(INBOX_PATH);
      setIncidents(result.items);
      setLastSyncAt(result.generatedAt);
      setSyncError(null);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return;
      setSyncError(error instanceof Error ? error.message : 'No se pudo actualizar la bandeja.');
    }
  }, [authedRequest]);

  /** Sends one action. Network problems keep it pending; a "no" from the server drops it. */
  const sendAction = useCallback(
    async (action: PendingAction): Promise<ActionResult> => {
      const path =
        action.kind === 'accept' ? `/incidents/${action.folio}/accept` : `/incidents/${action.folio}/transition`;
      const body =
        action.kind === 'accept'
          ? { actionId: action.actionId }
          : {
              actionId: action.actionId,
              toStatus: action.toStatus,
              expectedStatus: action.expectedStatus,
              note: action.note,
              resolution: action.resolution,
            };
      try {
        const result = await authedRequest<{ incident: IncidentDetail; replayed: boolean }>(path, { body });
        await persistPending(pendingRef.current.filter((item) => item.actionId !== action.actionId));
        mergeIncident(result.incident);
        return { ok: true, incident: result.incident, replayed: result.replayed };
      } catch (error) {
        const apiError = error instanceof ApiError ? error : new ApiError('unreachable', 'Error desconocido.');
        if (apiError.isConnectionProblem) {
          const updated: PendingAction = { ...action, attempts: action.attempts + 1, lastError: apiError.message };
          const others = pendingRef.current.filter((item) => item.actionId !== action.actionId);
          await persistPending([...others, updated]);
          return { ok: false, reason: 'pendiente', message: apiError.message };
        }
        await persistPending(pendingRef.current.filter((item) => item.actionId !== action.actionId));
        void refreshIncidents();
        return { ok: false, reason: 'rechazada', message: apiError.message, code: apiError.code, details: apiError.details };
      }
    },
    [authedRequest, mergeIncident, persistPending, refreshIncidents],
  );

  const accept = useCallback((folio: string) => sendAction(newAction(folio, 'accept')), [sendAction]);

  const transition = useCallback(
    (folio: string, input: TransitionInput) => sendAction(newAction(folio, 'transition', input)),
    [sendAction],
  );

  const retryPending = useCallback(async () => {
    let confirmed = 0;
    const rejected: string[] = [];
    for (const action of [...pendingRef.current]) {
      const result = await sendAction(action);
      if (result.ok) confirmed += 1;
      else if (result.reason === 'rechazada') rejected.push(`${action.folio}: ${result.message}`);
    }
    return { confirmed, rejected, stillPending: pendingRef.current.length };
  }, [sendAction]);

  const discardPending = useCallback(
    async (actionId: string) => persistPending(pendingRef.current.filter((item) => item.actionId !== actionId)),
    [persistPending],
  );

  const checkServerNow = useCallback(async () => {
    const result = await checkServer();
    const previous = healthRef.current;
    healthRef.current = result;
    setHealth(result);
    if (result.state === 'disponible' && tokenRef.current) {
      // Unconfirmed changes are retried on every successful check while the app is open.
      if (pendingRef.current.length > 0) void retryPending();
      if (previous?.state !== 'disponible') void refreshIncidents();
    }
    return result;
  }, [refreshIncidents, retryPending]);

  const setServerUrl = useCallback(
    async (url: string | null) => {
      const normalized = url ? normalizeServerUrl(url) : null;
      await saveServerUrl(normalized);
      setCustomUrl(normalized);
      serverAddress.current = normalized ?? automaticServerUrl();
      healthRef.current = null;
      await checkServerNow();
    },
    [checkServerNow],
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      const result = await apiRequest<{ token: string; staff: StaffProfile }>('/auth/login', {
        body: { email: email.trim(), password, app: 'rescatista' },
      });
      tokenRef.current = result.token;
      await saveSession(result.token, result.staff);
      setToken(result.token);
      setProfile(result.staff);
      setSessionMessage(null);
      setSession('activa');
    },
    [],
  );

  const signOut = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST', token: tokenRef.current, timeoutMs: 4000 });
    } catch {
      // The token is deleted from the phone anyway; it expires on the server.
    }
    await endSession(null);
  }, [endSession]);

  const setAvailability = useCallback(
    async (availability: StaffAvailability) => {
      const result = await authedRequest<{ staff: StaffProfile }>('/me/availability', {
        method: 'PATCH',
        body: { availability },
      });
      setProfile(result.staff);
      await saveProfile(result.staff);
    },
    [authedRequest],
  );

  const findIncident = useCallback((folio: string) => incidents.find((item) => item.folio === folio), [incidents]);

  // Startup: restore the server address, the pending changes and the session.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [savedUrl, savedPending, saved] = await Promise.all([loadServerUrl(), loadPendingActions(), loadSession()]);
      if (cancelled) return;
      if (savedUrl) {
        setCustomUrl(savedUrl);
        serverAddress.current = savedUrl;
      }
      pendingRef.current = savedPending;
      setPending(savedPending);

      if (!saved) {
        setSession('sin_sesion');
        void checkServerNow();
        return;
      }
      tokenRef.current = saved.token;
      setToken(saved.token);
      setProfile(saved.profile);
      try {
        const me = await apiRequest<{ staff: StaffProfile }>('/auth/me', { token: saved.token });
        setProfile(me.staff);
        await saveProfile(me.staff);
        setSession('activa');
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          await endSession(error.message);
        } else {
          // No server right now: keep the session; requests will work once it is back.
          setSession(saved.profile ? 'activa' : 'sin_sesion');
          setSyncError('Sin conexión con el servidor al abrir la app.');
        }
      }
      void checkServerNow();
    })();
    return () => {
      cancelled = true;
    };
  }, [checkServerNow, endSession]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      const active = state === 'active';
      setAppActive(active);
      if (active) {
        healthRef.current = null;
        void checkServerNow();
      }
    });
    return () => subscription.remove();
  }, [checkServerNow]);

  // Inbox refresh while the app is on screen and signed in.
  useEffect(() => {
    if (session !== 'activa' || !appActive || !token) return;
    const first = setTimeout(() => void refreshIncidents(), 0);
    const timer = setInterval(() => void refreshIncidents(), INBOX_INTERVAL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [appActive, refreshIncidents, session, token]);

  useEffect(() => {
    if (!appActive) return;
    const timer = setInterval(() => void checkServerNow(), HEALTH_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [appActive, checkServerNow]);

  const value = useMemo<AppStateValue>(
    () => ({
      session,
      profile,
      sessionMessage,
      signIn,
      signOut,
      authedRequest,
      serverUrl,
      serverUrlIsCustom: customUrl !== null,
      health,
      setServerUrl,
      checkServerNow,
      incidents,
      lastSyncAt,
      syncError,
      refreshIncidents,
      findIncident,
      rememberIncident: mergeIncident,
      pending,
      accept,
      transition,
      retryPending,
      discardPending,
      setAvailability,
    }),
    [
      session,
      profile,
      sessionMessage,
      signIn,
      signOut,
      authedRequest,
      serverUrl,
      customUrl,
      health,
      setServerUrl,
      checkServerNow,
      incidents,
      lastSyncAt,
      syncError,
      refreshIncidents,
      findIncident,
      mergeIncident,
      pending,
      accept,
      transition,
      retryPending,
      discardPending,
      setAvailability,
    ],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}
