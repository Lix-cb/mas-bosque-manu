import { memo, useMemo, useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Path, Polygon, Rect } from 'react-native-svg';

import { PlaceTileShape } from '@/components/icon';
import { color, fonts } from '@/constants/theme';
import type { GeoLayer } from '@/services/content-pack';

export type PreviewPlace = { key: string; kind: string; lat: number; lng: number };
export type PreviewPosition = { lat: number; lng: number; accuracy: number | null };
type LatLng = { lat: number; lng: number };

type Line = { coords: number[][]; track: boolean; box: [number, number, number, number] };

const TILE = 17;
/** Draw order when tiles collide: help first, then risk, then wayfinding. */
const PRIORITY: Record<string, number> = { kit: 0, auxilio: 1, riesgo: 2, senal: 3, acceso: 4, mirador: 5 };

function linesFrom(geo: GeoLayer | null): Line[] {
  if (!geo) return [];
  const lines: Line[] = [];
  for (const feature of geo.features as { geometry?: { type?: string; coordinates?: unknown }; properties?: { highway?: string } }[]) {
    if (feature.geometry?.type !== 'LineString' || !Array.isArray(feature.geometry.coordinates)) continue;
    const coords = feature.geometry.coordinates as number[][];
    if (coords.length < 2) continue;
    let minLng = Infinity;
    let minLat = Infinity;
    let maxLng = -Infinity;
    let maxLat = -Infinity;
    for (const [lng, lat] of coords) {
      minLng = Math.min(minLng, lng);
      maxLng = Math.max(maxLng, lng);
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
    }
    lines.push({ coords, track: feature.properties?.highway === 'track', box: [minLng, minLat, maxLng, maxLat] });
  }
  return lines;
}

/**
 * Small plan of the saved copy: the OpenStreetMap paths the phone downloaded with the
 * park's points, the published places as tiles and the visitor's position. It is a
 * preview drawn with SVG; the interactive map lives in the Mapa tab.
 */
export const MapPreview = memo(function MapPreview({
  geo,
  places,
  frame,
  position,
  height,
  accessibilityLabel,
}: {
  geo: GeoLayer | null;
  places: PreviewPlace[];
  /** Points that must be in view; the preview fits them with a margin. */
  frame: LatLng[];
  position: PreviewPosition | null;
  height: number;
  accessibilityLabel: string;
}) {
  const [width, setWidth] = useState(0);
  const lines = useMemo(() => linesFrom(geo), [geo]);

  const drawing = useMemo(() => {
    if (width === 0) return null;
    const targets = frame.length > 0 ? frame : places;
    if (targets.length === 0) return null;
    const lat0 = targets.reduce((sum, p) => sum + p.lat, 0) / targets.length;
    const kx = Math.cos((lat0 * Math.PI) / 180) * 111_320;
    const ky = 110_540;
    const xs = targets.map((p) => p.lng * kx);
    const ys = targets.map((p) => -p.lat * ky);
    const margin = 30;
    const spanX = Math.max(...xs) - Math.min(...xs);
    const spanY = Math.max(...ys) - Math.min(...ys);
    // Never closer than 900 m across, so a single point still shows its surroundings.
    const metresPerPx = Math.max(spanX / (width - margin * 2), spanY / (height - margin * 2), 900 / width);
    const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
    const cy = (Math.max(...ys) + Math.min(...ys)) / 2;
    const toPx = (p: LatLng) => ({
      x: (p.lng * kx - cx) / metresPerPx + width / 2,
      y: (-p.lat * ky - cy) / metresPerPx + height / 2,
    });
    const west = (cx - (width / 2 + 40) * metresPerPx) / kx;
    const east = (cx + (width / 2 + 40) * metresPerPx) / kx;
    const north = -(cy - (height / 2 + 40) * metresPerPx) / ky;
    const south = -(cy + (height / 2 + 40) * metresPerPx) / ky;

    let tracks = '';
    let paths = '';
    for (const line of lines) {
      const [minLng, minLat, maxLng, maxLat] = line.box;
      if (maxLng < west || minLng > east || maxLat < south || minLat > north) continue;
      let d = '';
      line.coords.forEach(([lng, lat], index) => {
        const p = toPx({ lat, lng });
        d += `${index === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
      });
      if (line.track) tracks += d;
      else paths += d;
    }

    // Tiles never cover each other or the position: the more useful kind wins the spot.
    const taken: { x: number; y: number; r: number }[] = [];
    const me = position ? toPx(position) : null;
    if (me) taken.push({ x: me.x, y: me.y, r: 13 });
    const tiles = [...places]
      .sort((a, b) => (PRIORITY[a.kind] ?? 9) - (PRIORITY[b.kind] ?? 9))
      .flatMap((place) => {
        const p = toPx(place);
        const inside = p.x > TILE && p.x < width - TILE && p.y > TILE && p.y < height - TILE;
        const free = taken.every((t) => Math.hypot(t.x - p.x, t.y - p.y) > t.r + TILE * 0.7);
        if (!inside || !free) return [];
        taken.push({ x: p.x, y: p.y, r: TILE * 0.7 });
        return [{ key: place.key, kind: place.kind, x: p.x - TILE / 2, y: p.y - TILE / 2 }];
      });

    const accuracy = me && position?.accuracy ? Math.max(position.accuracy / metresPerPx, 11) : 11;
    return { tracks, paths, tiles, me, accuracy };
  }, [frame, height, lines, places, position, width]);

  const onLayout = (event: LayoutChangeEvent) => setWidth(Math.round(event.nativeEvent.layout.width));

  return (
    <View
      onLayout={onLayout}
      style={[styles.frame, { height }]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    >
      {drawing ? (
        <Svg width={width} height={height}>
          <Rect x={0} y={0} width={width} height={height} fill={MAP_GROUND} />
          {drawing.tracks ? (
            <Path d={drawing.tracks} fill="none" stroke="#5F5B54" strokeWidth={1.6} strokeDasharray="9 4" strokeLinejoin="round" />
          ) : null}
          {drawing.paths ? (
            <Path d={drawing.paths} fill="none" stroke={color.slab} strokeWidth={1.4} strokeLinejoin="round" strokeLinecap="round" />
          ) : null}
          {drawing.tiles.map((tile) => (
            <PlaceTileShape key={tile.key} kind={tile.kind} size={TILE} x={tile.x} y={tile.y} />
          ))}
          {drawing.me ? (
            <>
              <Circle cx={drawing.me.x} cy={drawing.me.y} r={drawing.accuracy} fill={color.thermalBright} opacity={0.22} />
              <Polygon points={diamond(drawing.me.x, drawing.me.y, 9)} fill={color.surface} />
              <Polygon points={diamond(drawing.me.x, drawing.me.y, 7)} fill={color.thermal} />
            </>
          ) : null}
        </Svg>
      ) : null}
      {geo ? (
        <Text style={styles.attribution} accessible={false}>
          © OpenStreetMap contributors
        </Text>
      ) : null}
    </View>
  );
});

const MAP_GROUND = '#E1DED7';

function diamond(x: number, y: number, s: number): string {
  return `${x},${y - s} ${x + s},${y} ${x},${y + s} ${x - s},${y}`;
}

const styles = StyleSheet.create({
  frame: { backgroundColor: MAP_GROUND, overflow: 'hidden' },
  attribution: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    paddingHorizontal: 5,
    paddingVertical: 1,
    fontFamily: fonts.medium,
    fontSize: 11,
    lineHeight: 14,
    color: color.textSecondary,
    backgroundColor: 'rgba(241,240,236,0.88)',
  },
});
