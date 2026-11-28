import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { useAppState } from '@/hooks/use-app-state';
import { ApiError } from '@/services/api';
import type { IncidentDetail } from '@/types/models';

const REFRESH_MS = 5_000;

/**
 * Loads one incident (with its history and the actions this account may take) and
 * refreshes it every few seconds while the screen is focused. If the server cannot
 * be reached, the last confirmed copy stays on screen.
 */
export function useIncidentDetail(folio: string | undefined) {
  const { authedRequest, rememberIncident } = useAppState();
  const [detail, setDetail] = useState<IncidentDetail | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(async () => {
    if (!folio) return;
    try {
      const result = await authedRequest<{ incident: IncidentDetail }>(`/incidents/${encodeURIComponent(folio)}`);
      setDetail(result.incident);
      rememberIncident(result.incident);
      setError(null);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught : new ApiError('unreachable', 'No se pudo cargar el incidente.'));
    } finally {
      setLoaded(true);
    }
  }, [authedRequest, folio, rememberIncident]);

  useFocusEffect(
    useCallback(() => {
      void reload();
      const timer = setInterval(() => void reload(), REFRESH_MS);
      return () => clearInterval(timer);
    }, [reload]),
  );

  return { detail, error, loaded, reload, setDetail };
}
