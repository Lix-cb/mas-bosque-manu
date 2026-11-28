import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Address of the project API.
 *
 * Order: address saved on this phone → EXPO_PUBLIC_API_URL (.env) → the laptop
 * running Expo (Expo Go already knows its LAN address) → emulator alias.
 */

const API_PORT = process.env.EXPO_PUBLIC_API_PORT || '4000';

export function automaticServerUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return normalizeServerUrl(fromEnv);
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  if (host) return `http://${host}:${API_PORT}`;
  return Platform.OS === 'android' ? `http://10.0.2.2:${API_PORT}` : `http://localhost:${API_PORT}`;
}

/** Address used by every request; a module value so timers always read the latest one. */
export const serverAddress = { current: automaticServerUrl() };

export function normalizeServerUrl(value: string): string {
  let url = value.trim().replace(/\/+$/, '').replace(/\/api\/v1$/, '');
  if (url && !/^https?:\/\//i.test(url)) url = `http://${url}`;
  return url;
}

export function isValidServerUrl(value: string): boolean {
  return /^https?:\/\/[^\s/]+(:\d{1,5})?$/i.test(normalizeServerUrl(value));
}
