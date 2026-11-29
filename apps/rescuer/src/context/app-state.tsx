import * as Crypto from 'expo-crypto';
import { createContext, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { ApiError, apiRequest, checkServer, type HealthResult } from '@/services/api';
import { forReferences, isContentPack, type StoredReferences } from '@/services/content-pack';
import { diffPacks, mergeUpdates, type PackUpdate } from '@/services/pack-changes';
import { automaticServerUrl, normalizeServerUrl, serverAddress } from '@/services/server';
import {
  clearSession,
  loadMapUpdate,
  loadPendingActions,
  loadReferences,
  loadServerUrl,
  loadSession,
  saveMapUpdate,
  saveProfile,
  savePendingActions,
  saveReferences,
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
 * the server while the app is open), the changes the server has not confirmed, and
 * the park references for the maps (kept on the phone, updated when the admin
 * publishes). The list always shows the last state the server confirmed.
 */

const INBOX_INTERVAL_MS = 5_000;
const HEALTH_INTERVAL_MS = 15_000;
/** Minimum time between two checks of the published map version. */
const REFERENCES_INTERVAL_MS = 15_000;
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

  /** Park references for the maps, saved on the phone (null until the first download). */
  references: StoredReferences | null;
  /** What the last map updates changed, until the rescuer dismisses the notice. */
  mapUpdate: PackUpdate | null;
  dismissMapUpdate: () => Promise<void>;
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
  const [references, setReferences] = useState<StoredReferences | null>(null);
  const [mapUpdate, setMapUpdate] = useState<PackUpdate | null>(null);

  const tokenRef = useRef<string | null>(null);
  const pendingRef = useRef<PendingAction[]>([]);
  const healthRef = useRef<HealthResult | null>(null);
  const referencesRef = useRef<StoredReferences | null>(null);
  const mapUpdateRef = useRef<PackUpdate | null>(null);
  const syncingReferences = useRef(false);
  const lastReferencesCheck = useRef(0);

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

  /**
   * Downloads the park references when the admin published a new version, keeps them
   * on the phone and records what changed for the "Mapa actualizado" notice. The first
   * download has nothing to compare with, so it shows no notice. Without a server the
   * saved copy stays.
   */
  const syncReferences = useCallback(async () => {
    if (syncingReferences.current) return;
    syncingReferences.current = true;
    lastReferencesCheck.current = Date.now();
    try {
      const remote = await apiRequest<{ version?: unknown }>('/public/content-pack/version', { timeoutMs: 5000 });
      const current = referencesRef.current;
      if (typeof remote.version !== 'string' || remote.version === current?.pack.version) return;
      const body = await apiRequest<unknown>('/public/content-pack', { timeoutMs: 20_000 });
      // An incomplete or unexpected answer is never stored.
      if (!isContentPack(body)) return;
      const next: StoredReferences = { pack: forReferences(body), savedAt: new Date().toISOString() };
      await saveReferences(next);
      referencesRef.current = next;
      setReferences(next);
      if (!current) return;
      // Tips are for visitors; the rescuer notice lists trails, places and signs.
      const { changes } = diffPacks(current.pack, next.pack);
      if (changes.length === 0) return;
      const merged = mergeUpdates(mapUpdateRef.current, {
        version: next.pack.version,
        publishedAt: next.pack.publishedAt ?? null,
        receivedAt: next.savedAt,
        changes,
        tips: [],
      });
      // Added and removed again before the rescuer looked: nothing left to tell.
      const update = merged.changes.length > 0 ? merged : null;
      mapUpdateRef.current = update;
      setMapUpdate(update);
      await saveMapUpdate(update).catch(() => undefined);
    } catch {
      // No server or an interrupted answer: keep the saved copy; the next check retries.
    } finally {
      syncingReferences.current = false;
    }
  }, []);

  const dismissMapUpdate = useCallback(async () => {
    mapUpdateRef.current = null;
    setMapUpdate(null);
    await saveMapUpdate(null);
  }, []);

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
    // Map references are public: they update even before signing in.
    if (
      result.state === 'disponible' &&
      (previous?.state !== 'disponible' || Date.now() - lastReferencesCheck.current > REFERENCES_INTERVAL_MS)
    ) {
      void syncReferences();
    }
    return result;
  }, [refreshIncidents, retryPending, syncReferences]);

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
      const [savedUrl, savedPending, saved, savedReferences, savedUpdate] = await Promise.all([
        loadServerUrl(),
        loadPendingActions(),
        loadSession(),
        loadReferences(),
        loadMapUpdate(),
      ]);
      if (cancelled) return;
      if (savedUrl) {
        setCustomUrl(savedUrl);
        serverAddress.current = savedUrl;
      }
      pendingRef.current = savedPending;
      setPending(savedPending);
      // Set before the first server check, so a quick update compares with the saved copy.
      referencesRef.current = savedReferences;
      setReferences(savedReferences);
      mapUpdateRef.current = savedReferences ? savedUpdate : null;
      setMapUpdate(savedReferences ? savedUpdate : null);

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
      references,
      mapUpdate,
      dismissMapUpdate,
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
      references,
      mapUpdate,
      dismissMapUpdate,
    ],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}
