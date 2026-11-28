import * as Location from 'expo-location';

import type { SosLocation } from '@/services/sos-outbox';

/** Foreground location only: the app never tracks the visitor in the background. */

export type PermissionStatus = 'concedido' | 'denegado' | 'sin_preguntar';

export type LocationStatus = {
  permission: PermissionStatus;
  /** False when Android will not show the dialog again (only the system settings can change it). */
  canAskAgain: boolean;
  /** GPS / location services switched on in the phone. */
  servicesEnabled: boolean;
};

export type FixFailure = 'sin_permiso' | 'gps_apagado' | 'sin_senal' | 'error';

export type FixResult = { ok: true; location: SosLocation } | { ok: false; reason: FixFailure; message: string };

function mapPermission(status: Location.PermissionStatus): PermissionStatus {
  if (status === Location.PermissionStatus.GRANTED) return 'concedido';
  if (status === Location.PermissionStatus.DENIED) return 'denegado';
  return 'sin_preguntar';
}

export async function readLocationStatus(): Promise<LocationStatus> {
  const [permission, servicesEnabled] = await Promise.all([
    Location.getForegroundPermissionsAsync(),
    Location.hasServicesEnabledAsync().catch(() => false),
  ]);
  return {
    permission: mapPermission(permission.status),
    canAskAgain: permission.canAskAgain,
    servicesEnabled,
  };
}

export async function requestLocationPermission(): Promise<LocationStatus> {
  await Location.requestForegroundPermissionsAsync();
  return readLocationStatus();
}

function toSosLocation(position: Location.LocationObject, source: SosLocation['source']): SosLocation {
  const { latitude, longitude, accuracy } = position.coords;
  return {
    latitude: Math.round(latitude * 1e6) / 1e6,
    longitude: Math.round(longitude * 1e6) / 1e6,
    accuracyM: accuracy === null || accuracy === undefined ? null : Math.round(accuracy * 10) / 10,
    capturedAt: new Date(position.timestamp).toISOString(),
    source,
  };
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(null), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/** Position the phone already had (up to 5 minutes old). Instant, may be null. */
export async function getLastKnownFix(): Promise<SosLocation | null> {
  try {
    const last = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000, requiredAccuracy: 1000 });
    return last ? toSosLocation(last, 'ultima_conocida') : null;
  } catch {
    return null;
  }
}

/** A fresh GPS reading. Gives up after `timeoutMs` so an SOS never waits for the GPS. */
export async function getFreshFix(timeoutMs = 15_000): Promise<FixResult> {
  const status = await readLocationStatus();
  if (status.permission !== 'concedido') {
    return { ok: false, reason: 'sin_permiso', message: 'El permiso de ubicación no está concedido.' };
  }
  if (!status.servicesEnabled) {
    return { ok: false, reason: 'gps_apagado', message: 'La ubicación del teléfono está apagada.' };
  }
  try {
    const position = await withTimeout(
      // No "improve accuracy" prompt: on Android, declining it rejects the whole request
      // even though the GPS works, and network location adds nothing without internet.
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High, mayShowUserSettingsDialog: false }),
      timeoutMs,
    );
    if (!position) {
      return { ok: false, reason: 'sin_senal', message: 'El GPS no obtuvo una posición a tiempo.' };
    }
    return { ok: true, location: toSosLocation(position, 'gps') };
  } catch (error) {
    return {
      ok: false,
      reason: 'error',
      message: error instanceof Error ? error.message : 'No se pudo leer la ubicación.',
    };
  }
}
