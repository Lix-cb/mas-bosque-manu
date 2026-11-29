import { createContext, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import {
  buildCatalog,
  fetchContentPack,
  fetchPackVersion,
  isStoredPack,
  type CatalogEntry,
  type ContentPack,
  type PackVersion,
  type StoredPack,
} from '@/services/content-pack';
import { newRequestIds } from '@/services/ids';
import { diffPacks, isPackUpdate, mergeUpdates, type PackUpdate } from '@/services/pack-changes';
import {
  getFreshFix,
  getLastKnownFix,
  readLocationStatus,
  requestLocationPermission,
  type LocationStatus,
} from '@/services/location';
import { outbox } from '@/services/outbox';
import { automaticServerUrl, checkServer, normalizeServerUrl, serverAddress, type ServerHealth } from '@/services/server';
import { isOpen, needsDelivery, type OutboxRecord, type SosLocation, type SosReference } from '@/services/sos-outbox';
import { STORAGE_KEYS, readJson, removeItem, writeJson } from '@/services/storage';
import type { FixState, GpsAvailability, SosDraft } from '@/types/models';

/**
 * State of the visitor app: server reachability, the SOS outbox, the offline
 * content pack and location. Everything that must survive a restart is stored on
 * the phone (AsyncStorage). Nothing here runs while the app is in the background.
 */

const HEALTH_INTERVAL_MS = 10_000;
const REPORT_INTERVAL_MS = 6_000;

export type PackStatus = 'cargando' | 'sin_copia' | 'guardado';

export type DownloadState =
  | { status: 'inactivo' }
  | { status: 'descargando'; step: 1 | 2 | 3 }
  | { status: 'fallo'; message: string };

export type AppStateValue = {
  ready: boolean;

  serverUrl: string;
  serverUrlIsCustom: boolean;
  health: ServerHealth | null;
  setServerUrl: (url: string | null) => Promise<void>;
  checkServerNow: () => Promise<ServerHealth>;

  packStatus: PackStatus;
  stored: StoredPack | null;
  catalog: CatalogEntry[];
  download: DownloadState;
  downloadPack: () => Promise<boolean>;
  /** Downloads published changes if the saved copy is out of date (no-op offline). */
  checkForContentUpdate: () => Promise<void>;
  /** The server publishes a version the phone has not saved yet (an update is available). */
  availableUpdate: PackVersion | null;
  /** What the last updates changed, until the visitor dismisses the notice. */
  packUpdate: PackUpdate | null;
  dismissPackUpdate: () => Promise<void>;
  cancelDownload: () => void;
  deletePack: () => Promise<void>;

  locationStatus: LocationStatus | null;
  gps: GpsAvailability;
  fix: FixState;
  /** Best position available now: a fresh fix, or the last known one. */
  bestLocation: SosLocation | null;
  requestLocation: () => Promise<LocationStatus>;
  refreshLocationStatus: () => Promise<LocationStatus>;
  startFix: () => void;

  records: OutboxRecord[];
  /** The most recent request on this phone. */
  activeRecord: OutboxRecord | null;
  submitSos: () => Promise<OutboxRecord>;
  retryDelivery: (clientRequestId?: string) => Promise<OutboxRecord | undefined>;
  refreshReport: (clientRequestId?: string) => Promise<void>;
  clearFinished: () => Promise<void>;

  draft: SosDraft;
  patchDraft: (patch: Partial<SosDraft>) => void;
  resetDraft: () => void;

  onboarded: boolean;
  completeOnboarding: () => Promise<void>;
  resetLocalData: () => Promise<void>;
};

export const AppStateContext = createContext<AppStateValue | null>(null);

const emptyDraft: SosDraft = { description: '', referenceKey: null, referenceIsManual: false };

function gpsFrom(status: LocationStatus | null): GpsAvailability {
  if (!status || status.permission === 'sin_preguntar') return 'sin_permiso';
  if (status.permission === 'denegado') return 'denegado';
  return status.servicesEnabled ? 'disponible' : 'apagado';
}

function bestFrom(fix: FixState): SosLocation | null {
  if (fix.status === 'listo') return fix.location;
  if (fix.status === 'buscando' || fix.status === 'fallo') return fix.previous;
  return null;
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [customUrl, setCustomUrl] = useState<string | null>(null);
  const [health, setHealth] = useState<ServerHealth | null>(null);
  const [packStatus, setPackStatus] = useState<PackStatus>('cargando');
  const [stored, setStored] = useState<StoredPack | null>(null);
  const [remote, setRemote] = useState<PackVersion | null>(null);
  const [packUpdate, setPackUpdate] = useState<PackUpdate | null>(null);
  const [download, setDownload] = useState<DownloadState>({ status: 'inactivo' });
  const [locationStatus, setLocationStatus] = useState<LocationStatus | null>(null);
  const [fix, setFix] = useState<FixState>({ status: 'inactivo' });
  const [records, setRecords] = useState<OutboxRecord[]>([]);
  const [draft, setDraft] = useState<SosDraft>(emptyDraft);
  const [onboarded, setOnboarded] = useState(false);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');

  const serverUrl = customUrl ?? automaticServerUrl();

  const healthRef = useRef<ServerHealth | null>(null);
  const storedRef = useRef<StoredPack | null>(null);
  useEffect(() => {
    storedRef.current = stored;
  }, [stored]);
  const downloadAbort = useRef<AbortController | null>(null);
  const lastVersionCheck = useRef(0);
  const updating = useRef(false);
  const packUpdateRef = useRef<PackUpdate | null>(null);
  const fixRunning = useRef(false);

  useEffect(() => outbox.subscribe(setRecords), []);

  const saveStoredPack = useCallback(async (next: StoredPack, onWritten?: () => void) => {
    await writeJson(STORAGE_KEYS.contentPack, next);
    onWritten?.();
    // Read the copy back: the UI only says "saved" once it is really on the phone.
    const check = await readJson(STORAGE_KEYS.contentPack, isStoredPack);
    if (!check || check.pack.version !== next.pack.version) {
      throw new Error('No se pudo verificar la copia guardada en el teléfono.');
    }
    setStored(check);
    setPackStatus('guardado');
  }, []);

  const rememberRemote = useCallback((next: PackVersion) => {
    setRemote((previous) =>
      previous && previous.version === next.version && previous.publishedAt === next.publishedAt ? previous : next,
    );
  }, []);

  /**
   * Saves a copy from the server and, when it replaces an older one, records what
   * changed so the app can show the "Mapa actualizado" notice. The first download has
   * nothing to compare with, so it shows no notice.
   */
  const storePack = useCallback(
    async (pack: ContentPack, onWritten?: () => void) => {
      const previous = storedRef.current?.pack ?? null;
      const receivedAt = new Date().toISOString();
      await saveStoredPack({ pack, downloadedAt: receivedAt, serverUrl: serverAddress.current }, onWritten);
      rememberRemote({ version: pack.version, publishedAt: pack.publishedAt ?? null });
      if (!previous || previous.version === pack.version) return;
      const diff = diffPacks(previous, pack);
      if (diff.changes.length === 0 && diff.tips.length === 0) return;
      const next = mergeUpdates(packUpdateRef.current, {
        version: pack.version,
        publishedAt: pack.publishedAt ?? null,
        receivedAt,
        ...diff,
      });
      // Something added and removed again before the visitor looked: nothing left to tell.
      const empty = next.changes.length === 0 && next.tips.length === 0;
      packUpdateRef.current = empty ? null : next;
      setPackUpdate(empty ? null : next);
      // The copy is already saved; losing the notice is not worth an error.
      await (empty ? removeItem(STORAGE_KEYS.packUpdate) : writeJson(STORAGE_KEYS.packUpdate, next)).catch(() => undefined);
    },
    [rememberRemote, saveStoredPack],
  );

  const dismissPackUpdate = useCallback(async () => {
    packUpdateRef.current = null;
    setPackUpdate(null);
    await removeItem(STORAGE_KEYS.packUpdate);
  }, []);

  const downloadPack = useCallback(async () => {
    downloadAbort.current?.abort();
    const controller = new AbortController();
    downloadAbort.current = controller;
    setDownload({ status: 'descargando', step: 1 });
    try {
      const pack = await fetchContentPack(serverAddress.current, controller.signal);
      setDownload({ status: 'descargando', step: 2 });
      await storePack(pack, () => setDownload({ status: 'descargando', step: 3 }));
      setDownload({ status: 'inactivo' });
      return true;
    } catch (error) {
      if (controller.signal.aborted && downloadAbort.current !== controller) return false;
      if (controller.signal.aborted) {
        setDownload({ status: 'inactivo' });
        return false;
      }
      // A failed download never replaces the copy that was already saved.
      setDownload({
        status: 'fallo',
        message: error instanceof Error ? error.message : 'No se pudo descargar el contenido.',
      });
      return false;
    } finally {
      if (downloadAbort.current === controller) downloadAbort.current = null;
    }
  }, [storePack]);

  const cancelDownload = useCallback(() => {
    downloadAbort.current?.abort();
    downloadAbort.current = null;
    setDownload({ status: 'inactivo' });
  }, []);

  /**
   * Downloads published changes in the background when a copy already exists. While
   * the server is in reach this runs every ~20 s, so an update published in the panel
   * reaches an open app within seconds.
   */
  const updatePackIfChanged = useCallback(async () => {
    const current = storedRef.current;
    if (!current || downloadAbort.current || updating.current) return;
    updating.current = true;
    try {
      lastVersionCheck.current = Date.now();
      const version = await fetchPackVersion(serverAddress.current);
      if (!version) return;
      rememberRemote(version);
      if (version.version === current.pack.version) return;
      try {
        await storePack(await fetchContentPack(serverAddress.current));
      } catch {
        // Keep the previous copy; the notice offers to download, and the next check retries.
      }
    } finally {
      updating.current = false;
    }
  }, [rememberRemote, storePack]);

  const deletePack = useCallback(async () => {
    await Promise.all([removeItem(STORAGE_KEYS.contentPack), removeItem(STORAGE_KEYS.packUpdate)]);
    packUpdateRef.current = null;
    setPackUpdate(null);
    setStored(null);
    setPackStatus('sin_copia');
  }, []);

  const checkServerNow = useCallback(async () => {
    const result = await checkServer(serverAddress.current);
    const previous = healthRef.current;
    healthRef.current = result;
    setHealth(result);
    if (result.state === 'disponible') {
      // Anything still pending is retried on every successful check while the app is open.
      if (outbox.list().some(needsDelivery)) void outbox.flush();
      // Coming back into reach: refresh request statuses.
      if (previous?.state !== 'disponible') void outbox.refreshOpen();
      // Published changes reach the saved copy within a few seconds.
      if (previous?.state !== 'disponible' || Date.now() - lastVersionCheck.current > 15_000) {
        void updatePackIfChanged();
      }
    }
    return result;
  }, [updatePackIfChanged]);

  const setServerUrl = useCallback(
    async (url: string | null) => {
      const normalized = url ? normalizeServerUrl(url) : null;
      if (normalized) await writeJson(STORAGE_KEYS.serverUrl, normalized);
      else await removeItem(STORAGE_KEYS.serverUrl);
      setCustomUrl(normalized);
      serverAddress.current = normalized ?? automaticServerUrl();
      healthRef.current = null;
      await checkServerNow();
    },
    [checkServerNow],
  );

  const refreshLocationStatus = useCallback(async () => {
    const status = await readLocationStatus();
    setLocationStatus(status);
    return status;
  }, []);

  const requestLocation = useCallback(async () => {
    const status = await requestLocationPermission();
    setLocationStatus(status);
    return status;
  }, []);

  const startFix = useCallback(() => {
    if (fixRunning.current) return;
    fixRunning.current = true;
    void (async () => {
      const status = await refreshLocationStatus();
      if (status.permission !== 'concedido') {
        setFix({ status: 'fallo', reason: 'sin_permiso', message: 'Permiso de ubicación no concedido.', previous: null });
        return;
      }
      if (!status.servicesEnabled) {
        setFix({ status: 'fallo', reason: 'gps_apagado', message: 'La ubicación del teléfono está apagada.', previous: null });
        return;
      }
      const last = await getLastKnownFix();
      setFix({ status: 'buscando', previous: last });
      const result = await getFreshFix();
      if (result.ok) {
        setFix({ status: 'listo', location: result.location });
        // A request saved before the fix arrived can still carry it, if not sent yet.
        const pending = outbox.list().find((record) => needsDelivery(record) && !record.location);
        if (pending) await outbox.attachLocation(pending.clientRequestId, result.location);
      } else {
        setFix({ status: 'fallo', reason: result.reason, message: result.message, previous: last });
      }
    })().finally(() => {
      fixRunning.current = false;
    });
  }, [refreshLocationStatus]);

  const catalog = useMemo(() => buildCatalog(stored?.pack), [stored]);

  const patchDraft = useCallback((patch: Partial<SosDraft>) => setDraft((prev) => ({ ...prev, ...patch })), []);
  const resetDraft = useCallback(() => setDraft(emptyDraft), []);

  const bestLocation = bestFrom(fix);

  const submitSos = useCallback(async () => {
    const entry = draft.referenceKey ? catalog.find((item) => item.key === draft.referenceKey) : undefined;
    const reference: SosReference | null = entry
      ? { type: entry.type, id: entry.id, name: entry.name, isManual: draft.referenceIsManual }
      : null;
    // Saved on the phone first; delivery starts right after and never waits for the GPS.
    const record = await outbox.add(
      { description: draft.description, reference, location: bestFrom(fix) },
      newRequestIds(),
    );
    setDraft(emptyDraft);
    void outbox.deliver(record.clientRequestId);
    return record;
  }, [catalog, draft, fix]);

  const retryDelivery = useCallback(
    async (clientRequestId?: string) => {
      const id = clientRequestId ?? outbox.list().find(needsDelivery)?.clientRequestId;
      if (!id) return undefined;
      const result = await outbox.deliver(id);
      void checkServerNow();
      return result;
    },
    [checkServerNow],
  );

  const refreshReport = useCallback(
    async (clientRequestId?: string) => {
      if (clientRequestId) await outbox.refresh(clientRequestId);
      else await outbox.refreshOpen();
    },
    [],
  );

  const clearFinished = useCallback(() => outbox.clearFinished(), []);

  const completeOnboarding = useCallback(async () => {
    await writeJson(STORAGE_KEYS.onboarding, true);
    setOnboarded(true);
  }, []);

  const resetLocalData = useCallback(async () => {
    await Promise.all([
      removeItem(STORAGE_KEYS.contentPack),
      removeItem(STORAGE_KEYS.packUpdate),
      removeItem(STORAGE_KEYS.onboarding),
      outbox.clearFinished(),
    ]);
    packUpdateRef.current = null;
    setPackUpdate(null);
    setStored(null);
    setPackStatus('sin_copia');
    setOnboarded(false);
    setDraft(emptyDraft);
  }, []);

  // Startup: read everything saved on the phone, then try to reach the server.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [savedUrl, savedPack, savedUpdate, savedOnboarding] = await Promise.all([
        readJson(STORAGE_KEYS.serverUrl, (value): value is string => typeof value === 'string'),
        readJson(STORAGE_KEYS.contentPack, isStoredPack),
        readJson(STORAGE_KEYS.packUpdate, isPackUpdate),
        readJson(STORAGE_KEYS.onboarding, (value): value is boolean => typeof value === 'boolean'),
        outbox.load(),
      ]);
      if (cancelled) return;
      if (savedUrl) {
        setCustomUrl(savedUrl);
        serverAddress.current = savedUrl;
      }
      // Set before the first server check, so a quick update merges with the saved notice.
      storedRef.current = savedPack;
      packUpdateRef.current = savedPack ? savedUpdate : null;
      setPackUpdate(savedPack ? savedUpdate : null);
      setStored(savedPack);
      setPackStatus(savedPack ? 'guardado' : 'sin_copia');
      setOnboarded(Boolean(savedOnboarding));
      setReady(true);
      await refreshLocationStatus().catch(() => undefined);
      await checkServerNow();
      // Pending requests are retried as soon as the app opens.
      await outbox.flush();
    })();
    return () => {
      cancelled = true;
    };
  }, [checkServerNow, refreshLocationStatus]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      const active = state === 'active';
      setAppActive(active);
      if (active) {
        void refreshLocationStatus().catch(() => undefined);
        healthRef.current = null;
        void checkServerNow();
      }
    });
    return () => subscription.remove();
  }, [checkServerNow, refreshLocationStatus]);

  // Reachability check, only while the app is on screen.
  useEffect(() => {
    if (!ready || !appActive) return;
    const timer = setInterval(() => void checkServerNow(), HEALTH_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [appActive, checkServerNow, ready]);

  const availableUpdate = remote && stored && remote.version !== stored.pack.version ? remote : null;

  const hasOpenDelivered = records.some((record) => record.delivery === 'recibida' && isOpen(record));
  useEffect(() => {
    if (!appActive || !hasOpenDelivered) return;
    const timer = setInterval(() => void outbox.refreshOpen(), REPORT_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [appActive, hasOpenDelivered]);

  const value = useMemo<AppStateValue>(
    () => ({
      ready,
      serverUrl,
      serverUrlIsCustom: customUrl !== null,
      health,
      setServerUrl,
      checkServerNow,
      packStatus,
      stored,
      catalog,
      download,
      downloadPack,
      checkForContentUpdate: updatePackIfChanged,
      availableUpdate,
      packUpdate,
      dismissPackUpdate,
      cancelDownload,
      deletePack,
      locationStatus,
      gps: gpsFrom(locationStatus),
      fix,
      bestLocation,
      requestLocation,
      refreshLocationStatus,
      startFix,
      records,
      activeRecord: records[0] ?? null,
      submitSos,
      retryDelivery,
      refreshReport,
      clearFinished,
      draft,
      patchDraft,
      resetDraft,
      onboarded,
      completeOnboarding,
      resetLocalData,
    }),
    [
      ready,
      serverUrl,
      customUrl,
      health,
      setServerUrl,
      checkServerNow,
      packStatus,
      stored,
      catalog,
      download,
      downloadPack,
      updatePackIfChanged,
      availableUpdate,
      packUpdate,
      dismissPackUpdate,
      cancelDownload,
      deletePack,
      locationStatus,
      fix,
      bestLocation,
      requestLocation,
      refreshLocationStatus,
      startFix,
      records,
      submitSos,
      retryDelivery,
      refreshReport,
      clearFinished,
      draft,
      patchDraft,
      resetDraft,
      onboarded,
      completeOnboarding,
      resetLocalData,
    ],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}
