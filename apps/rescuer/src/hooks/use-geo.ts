import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

import { apiRequest } from '@/services/api';

const KEY = 'mbm.rescatista.geo.v1';
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

type Stored = { savedAt: string; geo: unknown };

/**
 * Paths and boundary of the forest (OpenStreetMap, ODbL) for the rescuer maps. Read
 * from the phone first, so the map works offline; refreshed from the API once a day.
 */
export function useGeo(): unknown {
  const [geo, setGeo] = useState<unknown>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      let stored: Stored | null = null;
      try {
        const raw = await AsyncStorage.getItem(KEY);
        stored = raw ? (JSON.parse(raw) as Stored) : null;
      } catch {
        stored = null;
      }
      if (stored && active) setGeo(stored.geo);
      if (stored && Date.now() - new Date(stored.savedAt).getTime() < MAX_AGE_MS) return;
      try {
        const fresh = await apiRequest<unknown>('/public/geo', { timeoutMs: 15_000 });
        await AsyncStorage.setItem(KEY, JSON.stringify({ savedAt: new Date().toISOString(), geo: fresh }));
        if (active) setGeo(fresh);
      } catch {
        // Without a server the saved copy (if any) stays on screen.
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return geo;
}
