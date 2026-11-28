import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Txt } from '@/components/typography';
import { color, radius, space } from '@/constants/theme';

import type { BaseMapState, MapPin, MapUser } from './leaflet-map';
import { buildMapHtml } from './map-html';

export type { BaseMapState, MapPin, MapUser } from './leaflet-map';

/** The web build has no bundled base map: the page uses the online OpenStreetMap tiles. */
export const BUNDLED_BASEMAP = false;

type MapApi = {
  setGeo: (geo: unknown) => void;
  setMarkers: (pins: unknown) => void;
  setUser: (user: unknown) => void;
  focus: (lat: number, lng: number, zoom: number) => void;
};

type MapWindow = Window & { mbm?: MapApi; JSON: JSON };

const frameStyle: CSSProperties = { border: 0, width: '100%', height: '100%', display: 'block' };

function mapWindow(frame: HTMLIFrameElement | null): MapWindow | null {
  return (frame?.contentWindow as MapWindow | null | undefined) ?? null;
}

/** JSON is parsed inside the frame so Leaflet receives objects from its own realm. */
function callMap(frame: HTMLIFrameElement | null, method: 'setGeo' | 'setMarkers' | 'setUser', json: string) {
  const win = mapWindow(frame);
  win?.mbm?.[method](win.JSON.parse(json));
}

/**
 * Web build of the map: the same Leaflet page as the phone, in an iframe instead of
 * a WebView (react-native-webview has no web support). srcDoc keeps the page on the
 * app's origin, so its `window.mbm` API is called directly.
 */
export function LeafletMap({
  geo,
  pins = [],
  user = null,
  focus = null,
  height = 260,
  interactive = true,
  onSelect,
  fallback,
  style,
}: {
  geo: unknown;
  pins?: MapPin[];
  user?: MapUser | null;
  focus?: { lat: number; lng: number; zoom?: number } | null;
  height?: number;
  interactive?: boolean;
  onSelect?: (id: string) => void;
  fallback?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const onSelectRef = useRef(onSelect);
  const [ready, setReady] = useState(false);
  const [base, setBase] = useState<BaseMapState | null>(null);
  // Attribution links open in a new tab instead of replacing the map.
  const html = useMemo(() => buildMapHtml({ interactive }).replace('<head>', '<head><base target="_blank" />'), [interactive]);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || typeof event.data !== 'string') return;
      try {
        const message = JSON.parse(event.data) as { type: string; id?: string; state?: BaseMapState };
        if (message.type === 'ready') setReady(true);
        if (message.type === 'base' && message.state) setBase(message.state);
        if (message.type === 'select' && message.id) onSelectRef.current?.(message.id);
      } catch {
        // Ignore anything that is not one of our messages.
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const geoJson = useMemo(() => JSON.stringify(geo ?? null), [geo]);
  const pinsJson = JSON.stringify(pins);
  const userJson = JSON.stringify(user);
  const focusLat = focus?.lat ?? null;
  const focusLng = focus?.lng ?? null;
  const focusZoom = focus?.zoom ?? 16;

  useEffect(() => {
    if (ready) callMap(frame.current, 'setGeo', geoJson);
  }, [geoJson, ready]);

  useEffect(() => {
    if (ready) callMap(frame.current, 'setMarkers', pinsJson);
  }, [pinsJson, ready]);

  useEffect(() => {
    if (ready) callMap(frame.current, 'setUser', userJson);
  }, [userJson, ready]);

  useEffect(() => {
    if (!ready || focusLat === null || focusLng === null) return;
    mapWindow(frame.current)?.mbm?.focus(focusLat, focusLng, focusZoom);
  }, [focusLat, focusLng, focusZoom, ready]);

  if (fallback && base === 'none' && !geo) return <>{fallback}</>;

  return (
    <View style={style}>
      <View style={[styles.frame, { height }]}>
        <iframe
          ref={frame}
          srcDoc={html}
          title="Mapa de OpenStreetMap con los caminos del bosque"
          style={frameStyle}
          // The page's scripts have run by the load event, so window.mbm exists even
          // if its "ready" message arrived before the listener was attached.
          onLoad={() => setReady(true)}
        />
      </View>
      {base === 'none' ? (
        <Txt variant="caption" tone="warningText" style={styles.note}>
          Sin internet no se carga el mapa base; se muestran los caminos y puntos guardados.
        </Txt>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: radius.md, overflow: 'hidden', backgroundColor: color.mapFill },
  note: { marginTop: space.xs },
});
