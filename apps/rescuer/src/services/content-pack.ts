import type { MapPin } from '@/components/map/leaflet-map';

/**
 * The park's published references (trails, places, kits, aid points, risk zones and
 * signs) for the rescuer maps. They come from the same content pack the visitor app
 * downloads (GET /public/content-pack), are kept on the phone and work offline. Pure
 * code without React Native imports, so the API tests run it against the real server.
 */

/** A kind added later on the server still shows (as "Lugar") in an app that does not know it. */
export type PointKind = 'kit' | 'auxilio' | 'riesgo' | 'acceso' | 'mirador' | 'referencia' | 'otro' | 'senal';

export type PackTrail = {
  id: string;
  name: string;
  summary: string;
  description: string;
  difficulty: 'baja' | 'media' | 'alta' | null;
  distanceLabel: string | null;
  durationLabel: string | null;
  mapX: number | null;
  mapY: number | null;
  latitude?: number | null;
  longitude?: number | null;
};

export type PackKit = {
  contents: string;
  positionLabel: string;
  nearbyLabel: string;
  stockStatus: 'sin_confirmar' | 'verificado' | 'incompleto';
  lastCheckedAt: string | null;
};

export type PackPoint = {
  id: string;
  trailId: string | null;
  category: 'lugar' | 'senal';
  kind: PointKind;
  name: string;
  summary: string;
  description: string;
  mapX: number | null;
  mapY: number | null;
  latitude?: number | null;
  longitude?: number | null;
  kit: PackKit | null;
};

export type PackTip = {
  id: string;
  icon: string;
  placement: 'lista' | 'destacado';
  title: string;
  summary: string;
  body: string;
  revision: number;
};

export type ContentPack = {
  version: string;
  generatedAt: string;
  /** When the park published this version (null before migration 003 on the server). */
  publishedAt?: string | null;
  plan: { kind: string; label: string; source: string };
  geo?: unknown;
  trails: PackTrail[];
  points: PackPoint[];
  tips: PackTip[];
};

/** What the phone keeps, and when it was downloaded. */
export type StoredReferences = { pack: ContentPack; savedAt: string };

export function isContentPack(value: unknown): value is ContentPack {
  if (typeof value !== 'object' || value === null) return false;
  const pack = value as Partial<ContentPack>;
  return typeof pack.version === 'string' && Array.isArray(pack.trails) && Array.isArray(pack.points) && Array.isArray(pack.tips);
}

export function isStoredReferences(value: unknown): value is StoredReferences {
  if (typeof value !== 'object' || value === null) return false;
  const stored = value as Partial<StoredReferences>;
  return typeof stored.savedAt === 'string' && isContentPack(stored.pack);
}

/** The rescuer keeps neither the paths layer (use-geo stores it) nor the visitor tips. */
export function forReferences(pack: ContentPack): ContentPack {
  return { ...pack, geo: null, tips: [] };
}

const KIND_LABEL: Record<PointKind | 'ruta', string> = {
  ruta: 'Ruta',
  kit: 'Kit médico',
  auxilio: 'Punto de auxilio',
  riesgo: 'Zona de riesgo',
  acceso: 'Acceso',
  mirador: 'Mirador',
  referencia: 'Referencia geográfica',
  senal: 'Señal',
  otro: 'Lugar',
};

export function kindLabel(kind: string): string {
  return KIND_LABEL[kind as PointKind | 'ruta'] ?? 'Lugar';
}

/** Same colors as the admin panel and the visitor app. */
export const KIND_COLOR: Record<PointKind | 'ruta', string> = {
  ruta: '#146B45',
  kit: '#D93636',
  auxilio: '#BE185D',
  riesgo: '#D97706',
  acceso: '#146B45',
  mirador: '#146B45',
  referencia: '#475569',
  senal: '#2563EB',
  otro: '#146B45',
};

export function kindColor(kind: string): string {
  return KIND_COLOR[kind as PointKind | 'ruta'] ?? KIND_COLOR.otro;
}

export const STOCK_LABEL: Record<PackKit['stockStatus'], string> = {
  sin_confirmar: 'Stock no confirmado',
  verificado: 'Stock verificado',
  incompleto: 'Stock incompleto',
};

export type ParkReference = {
  /** Same key the visitor app and the update notice use, e.g. "point:kit-la-mesa". */
  key: string;
  kind: string;
  name: string;
  summary: string;
  description: string;
  lat: number | null;
  lng: number | null;
  kit: PackKit | null;
};

export function parkReferences(pack: ContentPack | null | undefined): ParkReference[] {
  if (!pack) return [];
  return [
    ...pack.trails.map((trail) => ({
      key: `trail:${trail.id}`,
      kind: 'ruta',
      name: trail.name,
      summary: trail.summary,
      description: trail.description,
      lat: trail.latitude ?? null,
      lng: trail.longitude ?? null,
      kit: null,
    })),
    ...pack.points.map((point) => ({
      key: `point:${point.id}`,
      kind: point.kind,
      name: point.name,
      summary: point.summary,
      description: point.description,
      lat: point.latitude ?? null,
      lng: point.longitude ?? null,
      kit: point.kit,
    })),
  ];
}

export const REFERENCE_PIN_PREFIX = 'ref:';

/**
 * Pins for the references with a validated position. They are smaller than the
 * incident pins and go first, so incidents are drawn on top. Their ids start with
 * "ref:" so a tap can tell them from incidents.
 */
export function referencePins(references: ParkReference[]): MapPin[] {
  return references.flatMap((reference) =>
    reference.lat !== null && reference.lng !== null
      ? [
          {
            id: `${REFERENCE_PIN_PREFIX}${reference.key}`,
            lat: reference.lat,
            lng: reference.lng,
            label: `${kindLabel(reference.kind)} · ${reference.name}`,
            color: kindColor(reference.kind),
            size: reference.kind === 'riesgo' ? 7 : 6,
          },
        ]
      : [],
  );
}

/** When the information was last updated: the park's publication date, or the download date. */
export function lastUpdated(stored: StoredReferences): { at: string; isPublication: boolean } {
  return stored.pack.publishedAt
    ? { at: stored.pack.publishedAt, isPublication: true }
    : { at: stored.savedAt, isPublication: false };
}
