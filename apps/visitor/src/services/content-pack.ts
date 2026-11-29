import type { ReferenceCategory } from '@/types/models';

/**
 * Offline copy of the published content (trails, places, signs, kits and tips).
 * It is downloaded from the API and stored on the phone; nothing is bundled.
 */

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
  /** Validated WGS84 position set from the admin map; null until someone places it. */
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

/**
 * Kinds of points the admin can publish. A kind added later on the server still shows
 * (as "Lugar") in an app that does not know it yet.
 */
export type PointKind = 'kit' | 'auxilio' | 'riesgo' | 'acceso' | 'mirador' | 'referencia' | 'otro' | 'senal';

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
  icon: 'signpost' | 'water' | 'battery' | 'weather' | 'shield' | 'map' | 'alert' | 'folder';
  placement: 'lista' | 'destacado';
  title: string;
  summary: string;
  body: string;
  revision: number;
};

export type ContentPack = {
  version: string;
  generatedAt: string;
  /** When the park published this version. Absent in copies saved before it existed. */
  publishedAt?: string | null;
  plan: { kind: 'esquematico'; label: string; source: string };
  /** OpenStreetMap paths and boundary (GeoJSON, ODbL). Absent in copies saved before maps existed. */
  geo?: GeoLayer | null;
  trails: PackTrail[];
  points: PackPoint[];
  tips: PackTip[];
};

export type GeoLayer = {
  type: 'FeatureCollection';
  metadata?: { attribution?: string; license?: string; osmBaseTimestamp?: string | null; note?: string };
  features: unknown[];
};

export type StoredPack = {
  pack: ContentPack;
  /** When this phone saved the copy. */
  downloadedAt: string;
  serverUrl: string;
};

export function isContentPack(value: unknown): value is ContentPack {
  if (typeof value !== 'object' || value === null) return false;
  const pack = value as Partial<ContentPack>;
  return (
    typeof pack.version === 'string' &&
    Array.isArray(pack.trails) &&
    Array.isArray(pack.points) &&
    Array.isArray(pack.tips) &&
    typeof pack.plan === 'object'
  );
}

export function isStoredPack(value: unknown): value is StoredPack {
  if (typeof value !== 'object' || value === null) return false;
  const stored = value as Partial<StoredPack>;
  return typeof stored.downloadedAt === 'string' && isContentPack(stored.pack);
}

async function getJson(url: string, signal: AbortSignal | undefined, timeoutMs: number): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const abort = () => controller.abort();
  signal?.addEventListener('abort', abort);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`El servidor respondió con el código ${response.status}.`);
    return await response.json();
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}

export async function fetchContentPack(baseUrl: string, signal?: AbortSignal): Promise<ContentPack> {
  const body = await getJson(`${baseUrl}/api/v1/public/content-pack`, signal, 15_000);
  // An incomplete or unexpected answer is never stored.
  if (!isContentPack(body)) throw new Error('El servidor envió un paquete incompleto.');
  return body;
}

export type PackVersion = { version: string; publishedAt: string | null };

/** Version published on the server, or null if it cannot be reached. */
export async function fetchPackVersion(baseUrl: string): Promise<PackVersion | null> {
  try {
    const body = (await getJson(`${baseUrl}/api/v1/public/content-pack/version`, undefined, 5_000)) as {
      version?: unknown;
      publishedAt?: unknown;
    };
    if (typeof body.version !== 'string') return null;
    return { version: body.version, publishedAt: typeof body.publishedAt === 'string' ? body.publishedAt : null };
  } catch {
    return null;
  }
}

/** When the information was last updated: the park's publication date, or the download date. */
export function lastUpdated(stored: StoredPack): { at: string; isPublication: boolean } {
  return stored.pack.publishedAt
    ? { at: stored.pack.publishedAt, isPublication: true }
    : { at: stored.downloadedAt, isPublication: false };
}

/** One searchable entry of the local catalog (V07, V11). */
export type CatalogEntry = {
  key: string;
  id: string;
  type: 'trail' | 'point';
  category: ReferenceCategory;
  kind: 'ruta' | PackPoint['kind'];
  name: string;
  detail: string;
  description: string;
  badge: string;
  mapX: number | null;
  mapY: number | null;
  lat: number | null;
  lng: number | null;
  kit: PackKit | null;
};

const KIND_LABEL: Record<CatalogEntry['kind'], string> = {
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

/** Label of a kind; unknown kinds (published after this version of the app) read "Lugar". */
export function kindLabel(kind: string): string {
  return KIND_LABEL[kind as CatalogEntry['kind']] ?? 'Lugar';
}

export function buildCatalog(pack: ContentPack | null | undefined): CatalogEntry[] {
  if (!pack) return [];
  const trails: CatalogEntry[] = pack.trails.map((trail) => ({
    key: `trail:${trail.id}`,
    id: trail.id,
    type: 'trail',
    category: 'rutas',
    kind: 'ruta',
    name: trail.name,
    detail: trail.summary,
    description: trail.description,
    badge: `${KIND_LABEL.ruta} · Referencia local`,
    mapX: trail.mapX,
    mapY: trail.mapY,
    lat: trail.latitude ?? null,
    lng: trail.longitude ?? null,
    kit: null,
  }));
  const points: CatalogEntry[] = pack.points.map((point) => ({
    key: `point:${point.id}`,
    id: point.id,
    type: 'point',
    category: point.category === 'senal' ? 'senales' : 'lugares',
    kind: point.kind,
    name: point.name,
    detail: point.summary,
    description: point.description,
    badge: `${kindLabel(point.kind)} · Referencia local`,
    mapX: point.mapX,
    mapY: point.mapY,
    lat: point.latitude ?? null,
    lng: point.longitude ?? null,
    kit: point.kit,
  }));
  return [...trails, ...points];
}

export const STOCK_LABEL: Record<PackKit['stockStatus'], string> = {
  sin_confirmar: 'Stock no confirmado',
  verificado: 'Stock verificado',
  incompleto: 'Stock incompleto',
};
