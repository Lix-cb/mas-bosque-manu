import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import { API_ROOT } from '../config.ts';

/**
 * Paths and boundary of Bosque La Primavera from OpenStreetMap (db/geo). The file is
 * read once and reloaded if it changes (after `npm run geo:import`).
 */

export type GeoCollection = {
  type: 'FeatureCollection';
  metadata: {
    name: string;
    source: string;
    attribution: string;
    license: string;
    licenseUrl: string;
    copyrightUrl: string;
    osmBaseTimestamp: string | null;
    generatedAt: string;
    note: string;
  };
  features: {
    type: 'Feature';
    properties: { id: string; kind: 'limite' | 'camino'; name: string | null; [key: string]: unknown };
    geometry: { type: 'Polygon' | 'LineString'; coordinates: unknown };
  }[];
};

const GEO_FILE = path.join(API_ROOT, 'db', 'geo', 'la-primavera.geojson');

let cached: { mtimeMs: number; data: GeoCollection; bounds: Bounds } | null = null;

export type Bounds = { south: number; west: number; north: number; east: number };

function boundsOf(data: GeoCollection): Bounds {
  const bounds = { south: 90, west: 180, north: -90, east: -180 };
  const visit = (value: unknown): void => {
    if (Array.isArray(value) && typeof value[0] === 'number') {
      const [lon, lat] = value as number[];
      bounds.south = Math.min(bounds.south, lat);
      bounds.north = Math.max(bounds.north, lat);
      bounds.west = Math.min(bounds.west, lon);
      bounds.east = Math.max(bounds.east, lon);
    } else if (Array.isArray(value)) {
      value.forEach(visit);
    }
  };
  data.features.forEach((feature) => visit(feature.geometry.coordinates));
  return bounds;
}

/** Returns the collection, or null if the file is missing (the maps then show no paths). */
export function loadGeo(): { data: GeoCollection; bounds: Bounds } | null {
  try {
    const { mtimeMs } = statSync(GEO_FILE);
    if (!cached || cached.mtimeMs !== mtimeMs) {
      const data = JSON.parse(readFileSync(GEO_FILE, 'utf8')) as GeoCollection;
      cached = { mtimeMs, data, bounds: boundsOf(data) };
    }
    return { data: cached.data, bounds: cached.bounds };
  } catch {
    return null;
  }
}

/** Degrees around the paths' bounding box where coordinates are accepted (about 5 km). */
export const FOREST_MARGIN_DEG = 0.05;

/**
 * Coordinates set from the admin panel must fall near the forest. About 5 km of margin
 * around the boundary catches typos (swapped signs, wrong digits) without being strict.
 */
export function isNearForest(latitude: number, longitude: number): boolean {
  const geo = loadGeo();
  if (!geo) return true;
  const margin = FOREST_MARGIN_DEG;
  const { south, west, north, east } = geo.bounds;
  return latitude >= south - margin && latitude <= north + margin && longitude >= west - margin && longitude <= east + margin;
}
