import type { PointKind } from '../types/models';

/**
 * Pin colors on the Leaflet maps, also used by the visitor app. The map draws each pin
 * as a dot with a white edge, so only its fill can change: lava is kept for incidents,
 * help points are thermal, risk zones sulfur and wayfinding obsidian and greys.
 */
export const KIND_COLOR: Record<PointKind, string> = {
  kit: '#0B6B5F',
  auxilio: '#0B6B5F',
  riesgo: '#E8B908',
  acceso: '#131416',
  mirador: '#46484C',
  referencia: '#5A5C60',
  otro: '#8A877F',
  senal: '#131416',
};

export const TRAIL_COLOR = '#131416';
export const INCIDENT_COLOR = '#CF3519';
