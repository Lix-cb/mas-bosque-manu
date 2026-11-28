import { useCallback, useEffect, useRef, useState } from 'react';

import { ApiError } from '../services/api';
import { useSession } from './use-session';

/**
 * Loads `path` from the API and, if `refreshMs` is set, reloads it periodically while
 * the page is open, so changes made from the apps show up without reloading.
 * A null path skips the request.
 */
export function useApi<T>(path: string | null, refreshMs?: number) {
  const { request } = useSession();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(path !== null);
  const [loadedAt, setLoadedAt] = useState<string | null>(null);
  const latestPath = useRef(path);

  const reload = useCallback(async () => {
    if (!path) return;
    latestPath.current = path;
    try {
      const result = await request<T>(path);
      if (latestPath.current !== path) return;
      setData(result);
      setError(null);
      setLoadedAt(new Date().toISOString());
    } catch (caught) {
      if (latestPath.current !== path) return;
      setError(caught instanceof ApiError ? caught : new ApiError('No se pudo cargar la información.'));
    } finally {
      if (latestPath.current === path) setLoading(false);
    }
  }, [path, request]);

  useEffect(() => {
    if (!path) return;
    const first = window.setTimeout(() => void reload(), 0);
    const timer = refreshMs ? window.setInterval(() => void reload(), refreshMs) : undefined;
    return () => {
      window.clearTimeout(first);
      if (timer) window.clearInterval(timer);
    };
  }, [path, refreshMs, reload]);

  return { data, error, loading, loadedAt, reload };
}
