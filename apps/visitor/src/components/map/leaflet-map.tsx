import Constants, { ExecutionEnvironment } from 'expo-constants';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Linking, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { Txt } from '@/components/typography';
import { color, radius, space } from '@/constants/theme';

import { buildMapHtml } from './map-html';

export type MapPin = {
  id: string;
  lat: number;
  lng: number;
  label: string;
  color?: string;
  size?: number;
};

export type MapUser = { lat: number; lng: number; accuracy: number | null };

/** Which base map the page managed to show (see map-html.ts). */
export type BaseMapState = 'bundled' | 'online' | 'none';

/**
 * True in Android builds made with `expo prebuild` (the APK), which carry the offline
 * base map. Expo Go has no such asset and uses the online tiles instead.
 */
export const BUNDLED_BASEMAP = Platform.OS === 'android' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

// A file:// page may read the base map from the APK's assets with
// allowFileAccessFromFileURLs. allowFileAccess stays off, so the phone's files are not
// readable; only the assets that are already public inside the APK.
const PAGE_BASE_URL = 'file:///android_asset/';

/**
 * Interactive map: Leaflet inside a WebView. The base map ships with the app and works
 * without any network; the paths of the forest, the pins and the visitor's position are
 * drawn from data stored on the phone. Expo Go falls back to the online tiles.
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
  /** Shown instead of the map when there is neither a base map nor paths to draw. */
  fallback?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  // The library types default the generic to undefined, which TypeScript 6 turns into
  // never; object keeps the regular props.
  const webView = useRef<WebView<object>>(null);
  const [ready, setReady] = useState(false);
  const [base, setBase] = useState<BaseMapState | null>(null);
  const html = useMemo(() => buildMapHtml({ interactive }), [interactive]);

  const run = useCallback((code: string) => {
    webView.current?.injectJavaScript(`${code}; true;`);
  }, []);

  useEffect(() => {
    if (ready) run(`window.mbm.setGeo(${JSON.stringify(geo ?? null)})`);
  }, [geo, ready, run]);

  // Serialized and primitive dependencies: refreshed data brings new objects with the
  // same content, and re-centering on each one would undo the user's panning.
  const pinsJson = JSON.stringify(pins);
  const userJson = JSON.stringify(user);
  const focusLat = focus?.lat ?? null;
  const focusLng = focus?.lng ?? null;
  const focusZoom = focus?.zoom ?? 16;

  useEffect(() => {
    if (ready) run(`window.mbm.setMarkers(${pinsJson})`);
  }, [pinsJson, ready, run]);

  useEffect(() => {
    if (ready) run(`window.mbm.setUser(${userJson})`);
  }, [userJson, ready, run]);

  useEffect(() => {
    if (ready && focusLat !== null && focusLng !== null) run(`window.mbm.focus(${focusLat}, ${focusLng}, ${focusZoom})`);
  }, [focusLat, focusLng, focusZoom, ready, run]);

  const onMessage = (event: WebViewMessageEvent) => {
    try {
      const message = JSON.parse(event.nativeEvent.data) as { type: string; id?: string; state?: BaseMapState };
      if (message.type === 'ready') setReady(true);
      if (message.type === 'base' && message.state) setBase(message.state);
      if (message.type === 'select' && message.id) onSelect?.(message.id);
    } catch {
      // Ignore anything that is not one of our messages.
    }
  };

  if (fallback && base === 'none' && !geo) return <>{fallback}</>;

  return (
    <View style={style}>
      <View style={[styles.frame, { height }]}>
        <WebView<object>
          ref={webView}
          source={{ html, baseUrl: PAGE_BASE_URL }}
          originWhitelist={['*']}
          allowFileAccessFromFileURLs
          onMessage={onMessage}
          // OpenStreetMap's tile policy asks apps to identify themselves (online fallback).
          applicationNameForUserAgent="MasBosqueManuVisitante/1.0"
          // Links in the attribution open in the browser, not inside the map.
          onShouldStartLoadWithRequest={(request) => {
            if (request.url.startsWith('http')) {
              void Linking.openURL(request.url);
              return false;
            }
            return true;
          }}
          setSupportMultipleWindows={false}
          scrollEnabled={false}
          style={styles.webView}
          accessibilityLabel="Mapa del Bosque La Primavera con datos de OpenStreetMap"
        />
      </View>
      {base === 'none' ? (
        <Txt variant="caption" tone="warningText" style={styles.note}>
          Sin internet no se carga el mapa base; se muestran los caminos y puntos guardados en el teléfono.
        </Txt>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: radius.md, overflow: 'hidden', backgroundColor: color.mapFill },
  webView: { flex: 1, backgroundColor: 'transparent' },
  note: { marginTop: space.xs },
});
