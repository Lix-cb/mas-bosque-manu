import AsyncStorage from '@react-native-async-storage/async-storage';

import type { KeyValueStore } from '@/services/sos-outbox';

/**
 * Local storage on the phone (AsyncStorage). Data survives closing the app and
 * restarting the phone; it is only lost if the app data is cleared.
 */
export const deviceStore: KeyValueStore = {
  getItem: (key) => AsyncStorage.getItem(key),
  setItem: (key, value) => AsyncStorage.setItem(key, value),
};

export async function readJson<T>(key: string, isValid: (value: unknown) => value is T): Promise<T | null> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isValid(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function writeJson(key: string, value: unknown): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

export async function removeItem(key: string): Promise<void> {
  await AsyncStorage.removeItem(key);
}

export const STORAGE_KEYS = {
  serverUrl: 'mbm.visitante.servidor.v1',
  contentPack: 'mbm.visitante.paquete.v1',
  /** Changes of the last map update, kept until the visitor dismisses the notice. */
  packUpdate: 'mbm.visitante.novedades.v1',
  onboarding: 'mbm.visitante.preparacion.v1',
} as const;
