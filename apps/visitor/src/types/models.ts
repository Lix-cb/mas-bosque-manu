import type { FixFailure } from '@/services/location';
import type { SosLocation } from '@/services/sos-outbox';

/**
 * Shared types of the visitor app. Records that come from the server live next to
 * the code that fetches them (services/sos-outbox.ts and services/content-pack.ts).
 */

export type ReferenceCategory = 'rutas' | 'lugares' | 'senales';

/** SOS request being filled in (V06/V07) before it is saved on the phone. */
export type SosDraft = {
  description: string;
  /** Catalog key, e.g. "trail:ruta-la-mesa" or "point:senal-m03". */
  referenceKey: string | null;
  /** True when the reference was picked by hand because GPS was not available (V06-a). */
  referenceIsManual: boolean;
};

export type FixState =
  | { status: 'inactivo' }
  | { status: 'buscando'; previous: SosLocation | null }
  | { status: 'listo'; location: SosLocation }
  | { status: 'fallo'; reason: FixFailure; message: string; previous: SosLocation | null };

/** What the visitor can rely on for location right now. */
export type GpsAvailability = 'disponible' | 'apagado' | 'denegado' | 'sin_permiso';
