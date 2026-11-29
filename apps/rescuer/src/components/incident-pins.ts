import type { MapPin } from '@/components/map/leaflet-map';
import type { Incident } from '@/types/models';

/**
 * Pins for an incident on the real map: the visitor's GPS fix (lava) and the validated
 * position of the reference they picked (dark lava). Either can be missing.
 */
export function incidentPins(incident: Incident, selected = true): MapPin[] {
  const pins: MapPin[] = [];
  if (incident.location) {
    pins.push({
      id: `${incident.folio}:gps`,
      lat: incident.location.latitude,
      lng: incident.location.longitude,
      label: `${incident.folio}: GPS del visitante`,
      color: '#CF3519',
      size: selected ? 10 : 7,
    });
  }
  const ref = incident.reference;
  if (ref && ref.latitude !== null && ref.longitude !== null) {
    pins.push({
      id: `${incident.folio}:ref`,
      lat: ref.latitude,
      lng: ref.longitude,
      label: `${incident.folio}: referencia ${ref.name}`,
      color: '#A92911',
      size: selected ? 9 : 6,
    });
  }
  return pins;
}

/**
 * Park reference pins come labelled "Kit médico · Kit La Mesa"; the map shows them as
 * "Kit médico: Kit La Mesa".
 */
export function withPlainLabels(pins: MapPin[]): MapPin[] {
  return pins.map((pin) => ({ ...pin, label: pin.label.split(' · ').join(': ') }));
}

/** Where to center the map for an incident: GPS first, then the reference. */
export function incidentFocus(incident: Incident): { lat: number; lng: number; zoom: number } | null {
  if (incident.location) return { lat: incident.location.latitude, lng: incident.location.longitude, zoom: 16 };
  const ref = incident.reference;
  if (ref && ref.latitude !== null && ref.longitude !== null) return { lat: ref.latitude, lng: ref.longitude, zoom: 15 };
  return null;
}
