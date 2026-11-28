import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Address of the project API.
 *
 * Order: address saved in "Ajustes de la prueba" → EXPO_PUBLIC_API_URL (.env) →
 * the laptop running Expo (Expo Go already knows its LAN address) → emulator alias.
 */

const API_PORT = process.env.EXPO_PUBLIC_API_PORT || '4000';

export function automaticServerUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return normalizeServerUrl(fromEnv);
  // In Expo Go, hostUri is the laptop's address, e.g. "192.168.1.20:8081".
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  if (host) return `http://${host}:${API_PORT}`;
  return Platform.OS === 'android' ? `http://10.0.2.2:${API_PORT}` : `http://localhost:${API_PORT}`;
}

/**
 * Address used by every request. A plain module value (not React state) so the
 * outbox and the timers always read the latest one.
 */
export const serverAddress = { current: automaticServerUrl() };

export function normalizeServerUrl(value: string): string {
  let url = value.trim().replace(/\/+$/, '').replace(/\/api\/v1$/, '');
  if (url && !/^https?:\/\//i.test(url)) url = `http://${url}`;
  return url;
}

export function isValidServerUrl(value: string): boolean {
  return /^https?:\/\/[^\s/]+(:\d{1,5})?$/i.test(normalizeServerUrl(value));
}

export type ServerHealth =
  | { state: 'disponible'; checkedAt: string; latencyMs: number }
  | { state: 'sin_base_de_datos'; checkedAt: string; detail: string }
  | { state: 'sin_conexion'; checkedAt: string; detail: string };

/** Asks the API whether it can take requests. "Available" means our backend, not the internet. */
export async function checkServer(baseUrl: string, timeoutMs = 4000): Promise<ServerHealth> {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const checkedAt = new Date().toISOString();
  try {
    const response = await fetch(`${baseUrl}/api/v1/health`, { signal: controller.signal });
    const body = (await response.json()) as { ready?: boolean; error?: string | null };
    if (body.ready) return { state: 'disponible', checkedAt, latencyMs: Date.now() - started };
    return {
      state: 'sin_base_de_datos',
      checkedAt,
      detail: body.error ?? 'El servidor responde, pero no puede guardar solicitudes.',
    };
  } catch {
    return {
      state: 'sin_conexion',
      checkedAt,
      detail: controller.signal.aborted ? 'El servidor no respondió a tiempo.' : 'No se pudo conectar con el servidor.',
    };
  } finally {
    clearTimeout(timer);
  }
}
