import 'leaflet/dist/leaflet.css';

import type { GeoJSON as GeoJSONLayer, LayerGroup, Map as LeafletInstance, PathOptions } from 'leaflet';
import { useEffect, useRef, useState } from 'react';

import styles from './leaflet-map.module.css';

type Leaflet = typeof import('leaflet');

export type MapPin = {
  id: string;
  lat: number;
  lng: number;
  label: string;
  color?: string;
  size?: number;
  /** Drawn faded (drafts, retired records). */
  muted?: boolean;
};

const DEFAULT_CENTER: [number, number] = [20.66, -103.57];

function pathStyle(feature?: { properties?: { kind?: string; highway?: string } }): PathOptions {
  const props = feature?.properties ?? {};
  if (props.kind === 'limite') {
    return { color: '#146B45', weight: 2, dashArray: '6 6', fillColor: '#146B45', fillOpacity: 0.04 };
  }
  if (props.highway === 'track') return { color: '#8A5A12', weight: 2.5, opacity: 0.85 };
  return { color: '#C2410C', weight: 2.5, opacity: 0.9 };
}

const round = (value: number) => Math.round(value * 1e6) / 1e6;

/**
 * Interactive map with Leaflet and OpenStreetMap (both open source and free). Shows
 * the forest's paths, pins, and optionally lets the user pick a point by clicking.
 * Leaflet is loaded in an effect because it needs `window`.
 *
 * Only the base-map tiles come from the internet. Leaflet ships in the bundle and the
 * paths and pins come from the local API, so without internet they are still drawn
 * and a notice explains the missing background.
 */
export function LeafletMap({
  geo,
  pins = [],
  focus = null,
  picked = null,
  onSelect,
  onPick,
  height = 380,
  label,
}: {
  geo: unknown;
  pins?: MapPin[];
  focus?: { lat: number; lng: number; zoom?: number } | null;
  /** Point chosen in pick mode, shown as a target. */
  picked?: { lat: number; lng: number } | null;
  onSelect?: (id: string) => void;
  onPick?: (lat: number, lng: number) => void;
  height?: number;
  label: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const leaflet = useRef<{ L: Leaflet; map: LeafletInstance; pins: LayerGroup; target: LayerGroup; geo: GeoJSONLayer | null } | null>(
    null,
  );
  const handlers = useRef({ onSelect, onPick });
  const [ready, setReady] = useState(false);
  const [tilesFailed, setTilesFailed] = useState(false);

  useEffect(() => {
    handlers.current = { onSelect, onPick };
  }, [onSelect, onPick]);

  useEffect(() => {
    let cancelled = false;
    let resizeObserver: ResizeObserver | null = null;
    void import('leaflet').then((module) => {
      const L = ((module as unknown as { default?: Leaflet }).default ?? module) as Leaflet;
      if (cancelled || !container.current) return;
      const map = L.map(container.current, { scrollWheelZoom: true }).setView(DEFAULT_CENTER, 12);
      map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
      const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      });
      let loadedTiles = 0;
      let failedTiles = 0;
      tiles.on('tileload', () => {
        loadedTiles += 1;
        setTilesFailed(false);
      });
      tiles.on('tileerror', () => {
        failedTiles += 1;
        if (failedTiles >= 4 && loadedTiles === 0) setTilesFailed(true);
      });
      tiles.addTo(map);
      map.on('click', (event) => handlers.current.onPick?.(round(event.latlng.lat), round(event.latlng.lng)));
      leaflet.current = { L, map, pins: L.layerGroup().addTo(map), target: L.layerGroup().addTo(map), geo: null };
      // Modals and the sidebar change the container size after Leaflet measured it.
      resizeObserver = new ResizeObserver(() => map.invalidateSize());
      resizeObserver.observe(container.current);
      setReady(true);
    });
    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      leaflet.current?.map.remove();
      leaflet.current = null;
    };
  }, []);

  useEffect(() => {
    const current = leaflet.current;
    if (!ready || !current) return;
    if (current.geo) current.map.removeLayer(current.geo);
    current.geo = null;
    if (!geo) return;
    current.geo = current.L.geoJSON(geo as GeoJSON.GeoJsonObject, {
      style: pathStyle,
      onEachFeature: (feature, layer) => {
        const props = (feature.properties ?? {}) as { kind?: string; name?: string };
        if (props.kind === 'camino' && props.name) layer.bindTooltip(props.name, { sticky: true });
      },
    }).addTo(current.map);
    current.geo.bringToBack();
    if (!focus) current.map.fitBounds(current.geo.getBounds(), { padding: [8, 8] });
    // Fitting only when the paths arrive; later focus changes have their own effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo, ready]);

  useEffect(() => {
    const current = leaflet.current;
    if (!ready || !current) return;
    current.pins.clearLayers();
    for (const pin of pins) {
      const marker = current.L.circleMarker([pin.lat, pin.lng], {
        radius: pin.size ?? 8,
        color: '#FFFFFF',
        weight: 2,
        fillColor: pin.color ?? '#6437B5',
        fillOpacity: pin.muted ? 0.45 : 1,
      });
      marker.bindTooltip(pin.label, { direction: 'top' });
      marker.on('click', (event) => {
        current.L.DomEvent.stopPropagation(event);
        handlers.current.onSelect?.(pin.id);
      });
      marker.addTo(current.pins);
    }
  }, [pins, ready]);

  // Primitive dependencies: callers pass new objects on every render, and re-centering
  // on each one would undo the user's panning.
  const focusLat = focus?.lat ?? null;
  const focusLng = focus?.lng ?? null;
  const focusZoom = focus?.zoom ?? 16;
  useEffect(() => {
    const current = leaflet.current;
    if (!ready || !current || focusLat === null || focusLng === null) return;
    current.map.setView([focusLat, focusLng], focusZoom);
  }, [focusLat, focusLng, focusZoom, ready]);

  const pickedLat = picked?.lat ?? null;
  const pickedLng = picked?.lng ?? null;
  useEffect(() => {
    const current = leaflet.current;
    if (!ready || !current) return;
    current.target.clearLayers();
    if (pickedLat === null || pickedLng === null) return;
    current.L.circleMarker([pickedLat, pickedLng], {
      radius: 9,
      color: '#172B24',
      weight: 3,
      fillColor: '#FFFFFF',
      fillOpacity: 1,
    })
      .bindTooltip('Posición elegida')
      .addTo(current.target);
  }, [pickedLat, pickedLng, ready]);

  return (
    <>
      <div
        ref={container}
        className={`${styles.map} ${onPick ? styles.picking : ''}`}
        style={{ height }}
        role="region"
        aria-label={label}
      />
      {tilesFailed ? (
        <p className={styles.notice} role="status">
          Sin internet no se carga el mapa base; se muestran los caminos y puntos guardados en el servidor local.
        </p>
      ) : null}
    </>
  );
}
