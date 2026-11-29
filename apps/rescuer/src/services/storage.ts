import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

import { isStoredReferences, type StoredReferences } from '@/services/content-pack';
import { isPackUpdate, type PackUpdate } from '@/services/pack-changes';
import type { PendingAction, StaffProfile } from '@/types/models';

/**
 * What the rescuer app keeps on the phone. The session token goes to the secure
 * keystore (expo-secure-store); the rest uses AsyncStorage.
 */

const TOKEN_KEY = 'mbm.rescatista.token';
const KEYS = {
  profile: 'mbm.rescatista.perfil.v1',
  serverUrl: 'mbm.rescatista.servidor.v1',
  lastEmail: 'mbm.rescatista.correo.v1',
  pending: 'mbm.rescatista.pendientes.v1',
  /** Park references (trails, places, kits, risk zones, signs) for offline maps. */
  references: 'mbm.rescatista.referencias.v1',
  /** Changes of the last map updates, kept until the rescuer dismisses the notice. */
  mapUpdate: 'mbm.rescatista.novedades.v1',
} as const;

async function readJson<T>(key: string, isValid: (value: unknown) => value is T): Promise<T | null> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isValid(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function loadReferences(): Promise<StoredReferences | null> {
  return readJson(KEYS.references, isStoredReferences);
}

export async function saveReferences(references: StoredReferences): Promise<void> {
  await AsyncStorage.setItem(KEYS.references, JSON.stringify(references));
}

export function loadMapUpdate(): Promise<PackUpdate | null> {
  return readJson(KEYS.mapUpdate, isPackUpdate);
}

export async function saveMapUpdate(update: PackUpdate | null): Promise<void> {
  if (update) await AsyncStorage.setItem(KEYS.mapUpdate, JSON.stringify(update));
  else await AsyncStorage.removeItem(KEYS.mapUpdate);
}

export async function saveSession(token: string, profile: StaffProfile): Promise<void> {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
  await AsyncStorage.setItem(KEYS.profile, JSON.stringify(profile));
  await AsyncStorage.setItem(KEYS.lastEmail, profile.email);
}

export async function loadSession(): Promise<{ token: string; profile: StaffProfile | null } | null> {
  const token = await SecureStore.getItemAsync(TOKEN_KEY);
  if (!token) return null;
  const raw = await AsyncStorage.getItem(KEYS.profile);
  try {
    return { token, profile: raw ? (JSON.parse(raw) as StaffProfile) : null };
  } catch {
    return { token, profile: null };
  }
}

export async function clearSession(): Promise<void> {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
  await AsyncStorage.removeItem(KEYS.profile);
}

export async function saveProfile(profile: StaffProfile): Promise<void> {
  await AsyncStorage.setItem(KEYS.profile, JSON.stringify(profile));
}

export async function loadLastEmail(): Promise<string> {
  return (await AsyncStorage.getItem(KEYS.lastEmail)) ?? '';
}

export async function loadServerUrl(): Promise<string | null> {
  return AsyncStorage.getItem(KEYS.serverUrl);
}

export async function saveServerUrl(url: string | null): Promise<void> {
  if (url) await AsyncStorage.setItem(KEYS.serverUrl, url);
  else await AsyncStorage.removeItem(KEYS.serverUrl);
}

export async function loadPendingActions(): Promise<PendingAction[]> {
  const raw = await AsyncStorage.getItem(KEYS.pending);
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as PendingAction[]) : [];
  } catch {
    return [];
  }
}

export async function savePendingActions(actions: PendingAction[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.pending, JSON.stringify(actions));
}
