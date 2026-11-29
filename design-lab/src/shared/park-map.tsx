import type { CSSProperties, ReactNode } from 'react';

import { LOCALITIES, PATHS, RIVERS, ROADS, URBAN_D, WATER_D, type Box } from './park-geo';
import { useMeasure } from './viewport';

/**
 * Map of the forest drawn from the project's own data (OpenStreetMap paths and the
 * Protomaps base map packed in the APKs). In the apps this is the Leaflet map; here it
 * is plain SVG so each proposal can show how it would theme the base map, the paths
 * and the markers. Geometry is projected to pixels on every size change, so strokes and
 * dashes keep their screen size at any zoom.
 */

export type MapTheme = {
  ground: string;
  urban: string | null;
  water: string;
  river: string;
  riverWidth: number;
  road: string;
  roadWidth: number;
  highway: string;
  highwayWidth: number;
  /** Optional casing drawn under highways (topographic double line). */
  highwayCasing?: { color: string; width: number };
  pathDash?: string;
  path: string;
  pathWidth: number;
  track: string;
  trackWidth: number;
  trackDash?: string;
  locality: { color: string; fontFamily: string; size: number; weight: number; caps?: boolean; spacing?: number } | null;
  riverLabel?: { color: string; fontFamily: string; size: number; italic?: boolean } | null;
};

export type Projection = {
  toPx: (p: { x: number; y: number }) => { x: number; y: number };
  /** Pixels per metre. */
  scale: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  width: number;
  height: number;
};

type Line = { pts: number[]; box: Box };

const parseRing = (part: string): number[] =>
  part
    .replace(/Z$/, '')
    .split('L')
    .flatMap((pair) => pair.split(' ').map(Number));

const toLine = (d: string, box: Box): Line => ({ pts: parseRing(d.slice(1)), box });

const polygons = (d: string): Line[] =>
  d
    .split('M')
    .filter(Boolean)
    .map((part) => {
      const pts = parseRing(part);
      const xs = pts.filter((_, i) => i % 2 === 0);
      const ys = pts.filter((_, i) => i % 2 === 1);
      return { pts, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as const };
    });

const GEO = {
  paths: PATHS.filter((p) => !p.track).map((p) => toLine(p.d, p.box)),
  tracks: PATHS.filter((p) => p.track).map((p) => toLine(p.d, p.box)),
  roads: ROADS.filter((r) => !r.highway).map((r) => toLine(r.d, r.box)),
  highways: ROADS.filter((r) => r.highway).map((r) => toLine(r.d, r.box)),
  rivers: RIVERS.map((r) => ({ ...toLine(r.d, r.box), name: r.name })),
  urban: polygons(URBAN_D),
  water: polygons(WATER_D),
};

function project(lines: Line[], p: Projection, close = false): string {
  const out: string[] = [];
  const m = 40 / p.scale;
  for (const line of lines) {
    const [bx0, by0, bx1, by1] = line.box;
    if (bx1 < p.x0 - m || bx0 > p.x1 + m || by1 < p.y0 - m || by0 > p.y1 + m) continue;
    let d = '';
    for (let i = 0; i < line.pts.length; i += 2) {
      const x = ((line.pts[i] - p.x0) * p.scale).toFixed(1);
      const y = ((line.pts[i + 1] - p.y0) * p.scale).toFixed(1);
      d += `${i === 0 ? 'M' : 'L'}${x} ${y}`;
    }
    out.push(close ? `${d}Z` : d);
  }
  return out.join('');
}

export function makeProjection(center: { x: number; y: number }, span: number, width: number, height: number): Projection {
  const scale = width / span;
  const x0 = center.x - span / 2;
  const y0 = center.y - height / scale / 2;
  return {
    scale,
    x0,
    y0,
    x1: x0 + span,
    y1: y0 + height / scale,
    width,
    height,
    toPx: (pt) => ({ x: (pt.x - x0) * scale, y: (pt.y - y0) * scale }),
  };
}

/**
 * Offsets for placing a crowded marker: its own spot first, then rings around it. Left,
 * up and down come before the right, where labels and folio tags usually sit.
 */
export function ringOffsets(step: number, rings = 3): [number, number][] {
  const offsets: [number, number][] = [[0, 0]];
  for (let ring = 1; ring <= rings; ring++) {
    for (const deg of [180, 270, 90, 225, 135, 315, 45, 0]) {
      const rad = (deg * Math.PI) / 180;
      offsets.push([Math.round(Math.cos(rad) * step * ring), Math.round(Math.sin(rad) * step * ring)]);
    }
  }
  return offsets;
}

/**
 * Centre and span that show every point with a margin, like Leaflet's fitBounds. A larger
 * bottom margin keeps the points above whatever the map draws there, such as a scale bar.
 */
export function fitView(points: { x: number; y: number }[], width: number, height: number, marginPx: number, minSpan = 500, marginBottom = marginPx) {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  const innerW = Math.max(width - marginPx * 2, 40);
  const innerH = Math.max(height - marginPx - marginBottom, 40);
  const metresPerPx = Math.max((x1 - x0) / innerW, (y1 - y0) / innerH, minSpan / width);
  // Shift the view down by half the extra bottom margin so the points sit above it.
  const shift = ((marginBottom - marginPx) / 2) * metresPerPx;
  return { center: { x: (x0 + x1) / 2, y: (y0 + y1) / 2 + shift }, span: metresPerPx * width };
}

export function ParkMap({
  theme,
  center,
  span,
  fit,
  height,
  label,
  style,
  svgOverlay,
  overlay,
}: {
  theme: MapTheme;
  center?: { x: number; y: number };
  /** Metres shown across the map's width. */
  span?: number;
  /** Frame these points instead of a fixed centre and span. */
  fit?: { points: { x: number; y: number }[]; margin: number; minSpan?: number; marginBottom?: number };
  /** Fixed height in px; omit to fill the parent. */
  height?: number;
  label: string;
  style?: CSSProperties;
  /** SVG drawn above the geometry, in pixel space. */
  svgOverlay?: (p: Projection) => ReactNode;
  /** HTML drawn above the map, absolutely positioned in pixel space. */
  overlay?: (p: Projection) => ReactNode;
}) {
  const [ref, size] = useMeasure<HTMLDivElement>();
  const width = size.width;
  const h = height ?? size.height;
  const ready = width > 0 && h > 0;
  const view = ready && fit ? fitView(fit.points, width, h, fit.margin, fit.minSpan, fit.marginBottom) : { center: center ?? { x: 0, y: 0 }, span: span ?? 1000 };
  const p = ready ? makeProjection(view.center, view.span, width, h) : null;

  return (
    <div
      ref={ref}
      role="img"
      aria-label={label}
      style={{
        position: 'relative',
        overflow: 'hidden',
        width: '100%',
        height: height ?? '100%',
        background: theme.ground,
        flexShrink: 0,
        ...style,
      }}
    >
      {p ? (
        <svg width={width} height={h} style={{ display: 'block', position: 'absolute', inset: 0 }} aria-hidden>
          {theme.urban ? <path d={project(GEO.urban, p, true)} fill={theme.urban} /> : null}
          <path d={project(GEO.water, p, true)} fill={theme.water} />
          <path d={project(GEO.rivers, p)} fill="none" stroke={theme.river} strokeWidth={theme.riverWidth} strokeLinejoin="round" strokeLinecap="round" />
          <path d={project(GEO.roads, p)} fill="none" stroke={theme.road} strokeWidth={theme.roadWidth} strokeLinejoin="round" strokeLinecap="round" />
          {theme.highwayCasing ? (
            <path
              d={project(GEO.highways, p)}
              fill="none"
              stroke={theme.highwayCasing.color}
              strokeWidth={theme.highwayCasing.width}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ) : null}
          <path d={project(GEO.highways, p)} fill="none" stroke={theme.highway} strokeWidth={theme.highwayWidth} strokeLinejoin="round" strokeLinecap="round" />
          <path
            d={project(GEO.tracks, p)}
            fill="none"
            stroke={theme.track}
            strokeWidth={theme.trackWidth}
            strokeDasharray={theme.trackDash}
            strokeLinejoin="round"
            strokeLinecap={theme.trackDash ? 'butt' : 'round'}
          />
          <path
            d={project(GEO.paths, p)}
            fill="none"
            stroke={theme.path}
            strokeWidth={theme.pathWidth}
            strokeDasharray={theme.pathDash}
            strokeLinejoin="round"
            strokeLinecap={theme.pathDash ? 'butt' : 'round'}
          />
          {theme.riverLabel ? <RiverLabel p={p} theme={theme.riverLabel} /> : null}
          {theme.locality
            ? LOCALITIES.filter((l) => l.x > p.x0 && l.x < p.x1 && l.y > p.y0 && l.y < p.y1).map((l) => {
                const at = p.toPx(l);
                const t = theme.locality!;
                return (
                  <text
                    key={l.name}
                    x={at.x}
                    y={at.y}
                    fill={t.color}
                    fontFamily={t.fontFamily}
                    fontSize={t.size}
                    fontWeight={t.weight}
                    letterSpacing={t.spacing}
                    textAnchor="middle"
                    style={{ textTransform: t.caps ? 'uppercase' : undefined }}
                  >
                    {l.name}
                  </text>
                );
              })
            : null}
          {svgOverlay?.(p)}
        </svg>
      ) : null}
      {p && overlay ? overlay(p) : null}
    </div>
  );
}

/** "Río Caliente" along its longest visible piece. */
function RiverLabel({ p, theme }: { p: Projection; theme: NonNullable<MapTheme['riverLabel']> }) {
  let best: { x: number; y: number; angle: number; n: number } | null = null;
  for (const river of GEO.rivers) {
    if (river.name !== 'Río Caliente') continue;
    const inside: number[] = [];
    for (let i = 0; i < river.pts.length; i += 2) {
      const x = river.pts[i];
      const y = river.pts[i + 1];
      if (x > p.x0 && x < p.x1 && y > p.y0 && y < p.y1) inside.push(i);
    }
    if (inside.length < 4 || (best && best.n >= inside.length)) continue;
    const mid = inside[Math.floor(inside.length / 2)];
    const next = inside[Math.min(Math.floor(inside.length / 2) + 2, inside.length - 1)];
    const a = p.toPx({ x: river.pts[mid], y: river.pts[mid + 1] });
    const b = p.toPx({ x: river.pts[next], y: river.pts[next + 1] });
    let angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    if (angle > 90) angle -= 180;
    if (angle < -90) angle += 180;
    best = { x: a.x, y: a.y - 5, angle, n: inside.length };
  }
  if (!best) return null;
  return (
    <text
      x={best.x}
      y={best.y}
      transform={`rotate(${best.angle.toFixed(1)} ${best.x} ${best.y})`}
      fill={theme.color}
      fontFamily={theme.fontFamily}
      fontSize={theme.size}
      fontStyle={theme.italic ? 'italic' : undefined}
      textAnchor="middle"
    >
      Río Caliente
    </text>
  );
}
