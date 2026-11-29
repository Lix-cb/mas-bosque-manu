import type { CatalogEntry } from '@/services/content-pack';
import { distanceMeters, formatDistance } from '@/services/geo-utils';

export type Position = { lat: number; lng: number; accuracy: number | null };

export type Nearby = { entry: CatalogEntry; meters: number; direction: string };

const DIRECTIONS = ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'];

/** Initial bearing from a to b in degrees (0 = north, clockwise). */
function bearing(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const y = Math.sin(toRad(b.lng - a.lng)) * Math.cos(toRad(b.lat));
  const x =
    Math.cos(toRad(a.lat)) * Math.sin(toRad(b.lat)) -
    Math.sin(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.cos(toRad(b.lng - a.lng));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** "noreste", "sur"… the eight compass words for a bearing. */
export function directionWord(degrees: number): string {
  return DIRECTIONS[Math.round(degrees / 45) % 8];
}

/** Nearest catalog entry of a kind that has a validated position, or null. */
export function nearest(catalog: CatalogEntry[], kinds: string[], from: Position | null): Nearby | null {
  if (!from) return null;
  let best: Nearby | null = null;
  for (const entry of catalog) {
    if (!kinds.includes(entry.kind) || entry.lat === null || entry.lng === null) continue;
    const target = { lat: entry.lat, lng: entry.lng };
    const meters = distanceMeters(from, target);
    if (!best || meters < best.meters) best = { entry, meters, direction: directionWord(bearing(from, target)) };
  }
  return best;
}

/** "650 m" as its number and its unit, to set the number large. */
export function splitDistance(meters: number): { value: string; unit: string } {
  const [value, unit] = formatDistance(meters).split(' ');
  return { value, unit };
}
