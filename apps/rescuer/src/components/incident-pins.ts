import type { MapPin } from '@/components/map/leaflet-map';
import type { Incident } from '@/types/models';

/**
 * Pins for an incident on the real map: the visitor's GPS fix (red) and the validated
 * position of the reference they picked (orange). Either can be missing.
 */
export function incidentPins(incident: Incident, selected = true): MapPin[] {
  const pins: MapPin[] = [];
  if (incident.location) {
    pins.push({
      id: `${incident.folio}:gps`,
      lat: incident.location.latitude,
      lng: incident.location.longitude,
      label: `${incident.folio} · GPS del visitante`,
      color: '#D93636',
      size: selected ? 10 : 7,
    });
  }
  const ref = incident.reference;
  if (ref && ref.latitude !== null && ref.longitude !== null) {
    pins.push({
      id: `${incident.folio}:ref`,
      lat: ref.latitude,
      lng: ref.longitude,
      label: `${incident.folio} · Referencia: ${ref.name}`,
      color: '#C2410C',
      size: selected ? 9 : 6,
    });
  }
  return pins;
}

/** Where to center the map for an incident: GPS first, then the reference. */
export function incidentFocus(incident: Incident): { lat: number; lng: number; zoom: number } | null {
  if (incident.location) return { lat: incident.location.latitude, lng: incident.location.longitude, zoom: 16 };
  const ref = incident.reference;
  if (ref && ref.latitude !== null && ref.longitude !== null) return { lat: ref.latitude, lng: ref.longitude, zoom: 15 };
  return null;
}
