import { useId } from 'react';

import type { Incident, Place } from '../../shared/data';
import { GEO_PLANE } from '../../shared/park-geo';
import { ringOffsets, type MapTheme, type Projection } from '../../shared/park-map';
import { IncidentMark, PRIORITY_R, SymbolShape } from './icons';
import { C, COND } from './tokens';

/** Base map in B: a topographic sheet. Paper, ink trails, cased highways, cyan water. */
export const MAP: MapTheme = {
  ground: C.sheet,
  urban: '#E5DCD2',
  water: '#BCDDEE',
  river: '#2B8AC2',
  riverWidth: 1.5,
  road: '#9A978D',
  roadWidth: 1,
  highway: C.sheet,
  highwayWidth: 1.8,
  highwayCasing: { color: C.ink, width: 4 },
  path: C.ink,
  pathWidth: 1.1,
  pathDash: '4 2.5',
  track: C.ink,
  trackWidth: 1.4,
  locality: { color: C.ink2, fontFamily: COND, size: 11, weight: 700, caps: true, spacing: 1.4 },
  riverLabel: { color: '#1F6E9C', fontFamily: COND, size: 12, italic: true },
};

const lonAt = (x: number) => GEO_PLANE.lonMin + x / GEO_PLANE.mPerDegLon;
const latAt = (y: number) => GEO_PLANE.latMax - y / GEO_PLANE.mPerDegLat;
const xAt = (lon: number) => (lon - GEO_PLANE.lonMin) * GEO_PLANE.mPerDegLon;
const yAt = (lat: number) => (GEO_PLANE.latMax - lat) * GEO_PLANE.mPerDegLat;

function minuteLabel(deg: number, withDegrees: boolean): string {
  const abs = Math.abs(deg);
  const d = Math.floor(abs + 1e-9);
  const m = Math.round((abs - d) * 60 * 2) / 2;
  const minutes = Number.isInteger(m) ? `${m}′` : `${Math.floor(m)}′30″`;
  return withDegrees ? `${d}°${minutes}` : minutes;
}

/**
 * The sheet's margin, drawn inside the map: neatline, graticule ticks with minutes of
 * arc, a scale bar and the north arrow.
 */
export function Marginalia({ p, inset = 7, ticks = true }: { p: Projection; inset?: number; ticks?: boolean }) {
  const spanM = p.x1 - p.x0;
  const stepMin = spanM < 2200 ? 0.5 : spanM < 7000 ? 1 : 2;
  const step = stepMin / 60;
  const lon0 = lonAt(p.x0);
  const lon1 = lonAt(p.x1);
  const lat0 = latAt(p.y1);
  const lat1 = latAt(p.y0);
  const lons: number[] = [];
  for (let v = Math.ceil(lon0 / step) * step; v < lon1; v += step) lons.push(v);
  const lats: number[] = [];
  for (let v = Math.ceil(lat0 / step) * step; v < lat1; v += step) lats.push(v);

  const W = p.width;
  const H = p.height;
  const nice = [50, 100, 200, 250, 500, 1000, 2000, 2500, 5000];
  const metres = [...nice].reverse().find((m) => m * p.scale <= Math.min(120, W * 0.32)) ?? 50;
  const barW = metres * p.scale;
  const segments = 4;

  return (
    <g fontFamily={COND} style={{ fontVariantNumeric: 'tabular-nums' }}>
      <rect x={inset} y={inset} width={W - inset * 2} height={H - inset * 2} fill="none" stroke={C.ink} strokeWidth={1} />
      {ticks
        ? lons.map((lon, i) => {
            const x = p.toPx({ x: xAt(lon), y: 0 }).x;
            if (x < inset + 18 || x > W - inset - 18) return null;
            return (
              <g key={`lon${lon}`}>
                <line x1={x} y1={inset} x2={x} y2={inset + 7} stroke={C.ink} strokeWidth={1} />
                <line x1={x} y1={H - inset} x2={x} y2={H - inset - 7} stroke={C.ink} strokeWidth={1} />
                <text x={x + 3} y={inset + 16} fontSize={11} fontWeight={600} fill={C.ink2} stroke={C.sheet} strokeWidth={3} paintOrder="stroke">
                  {minuteLabel(lon, i === 0)}
                </text>
              </g>
            );
          })
        : null}
      {ticks
        ? lats.map((lat, i) => {
            const y = p.toPx({ x: 0, y: yAt(lat) }).y;
            if (y < inset + 26 || y > H - inset - 30) return null;
            return (
              <g key={`lat${lat}`}>
                <line x1={inset} y1={y} x2={inset + 7} y2={y} stroke={C.ink} strokeWidth={1} />
                <line x1={W - inset} y1={y} x2={W - inset - 7} y2={y} stroke={C.ink} strokeWidth={1} />
                <text x={inset + 10} y={y - 3} fontSize={11} fontWeight={600} fill={C.ink2} stroke={C.sheet} strokeWidth={3} paintOrder="stroke">
                  {minuteLabel(lat, i === lats.length - 1)}
                </text>
              </g>
            );
          })
        : null}
      <g transform={`translate(${inset + 12} ${H - inset - 22})`}>
        <rect x={-6} y={-6} width={barW + 12} height={28} fill={C.sheet} opacity={0.9} />
        {Array.from({ length: segments }, (_, i) => (
          <rect key={i} x={(barW / segments) * i} y={0} width={barW / segments} height={5} fill={i % 2 === 0 ? C.ink : C.white} stroke={C.ink} strokeWidth={0.8} />
        ))}
        <text x={0} y={16} fontSize={11} fontWeight={600} fill={C.ink}>
          0
        </text>
        <text x={barW} y={16} fontSize={11} fontWeight={600} fill={C.ink} textAnchor="end">
          {metres >= 1000 ? `${metres / 1000} km` : `${metres} m`}
        </text>
      </g>
      <g transform={`translate(${W - inset - 22} ${inset + 12})`}>
        <path d="M7 0 12 16 7 13 2 16z" fill={C.ink} />
        <text x={7} y={28} fontSize={11} fontWeight={700} textAnchor="middle" fill={C.ink}>
          N
        </text>
      </g>
    </g>
  );
}

const inView = (p: Projection, pt: { x: number; y: number }, m = 0) =>
  pt.x > p.x0 - m && pt.x < p.x1 + m && pt.y > p.y0 - m && pt.y < p.y1 + m;

export type Rect = { x: number; y: number; w: number; h: number };
const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** Corners the margin uses (north arrow, scale bar, attribution), kept free of labels. */
function reserved(p: Projection): Rect[] {
  return [
    { x: p.width - 48, y: 0, w: 48, h: 56 },
    { x: 0, y: p.height - 44, w: 150, h: 44 },
    { x: p.width - 240, y: p.height - 26, w: 240, h: 26 },
  ];
}

const PRIORITY_RANK: Record<Incident['priority'], number> = { alta: 0, media: 1, baja: 2 };
/** The incident nobody attends, then the highest priority: it keeps its true position. */
const urgency = (incident: Incident) => (incident.assignee ? 10 : 0) + PRIORITY_RANK[incident.priority];

/** Where each incident mark lands once crowded marks have moved apart, most urgent first. */
function layoutMarks(p: Projection, incidents: Incident[], around: { x: number; y: number }[] = []) {
  // Positions to keep clear, such as the person's own location.
  const placed: { x: number; y: number; r: number }[] = around.map((pos) => ({ ...p.toPx(pos), r: 14 }));
  return [...incidents]
    .filter((incident) => inView(p, incident.pos, 50))
    .sort((a, b) => urgency(a) - urgency(b))
    .map((incident) => {
      const at = p.toPx(incident.pos);
      const r = PRIORITY_R[incident.priority] + (incident.assignee ? 1 : 5);
      let x = at.x;
      let y = at.y;
      for (let step = 0; step < 6; step++) {
        const hit = placed.find((m) => Math.hypot(m.x - x, m.y - y) < m.r + r + 2);
        if (!hit) break;
        const dx = x - hit.x || 1;
        const dy = y - hit.y || -1;
        const len = Math.hypot(dx, dy);
        const push = hit.r + r + 3 - len;
        x += (dx / len) * push;
        y += (dy / len) * push;
      }
      placed.push({ x, y, r });
      return { incident, at, x, y, r };
    });
}

/** Space taken by incident marks where they are drawn, so labels and callouts keep clear of them. */
export function incidentRects(p: Projection, incidents: Incident[], around: { x: number; y: number }[] = []): Rect[] {
  return layoutMarks(p, incidents, around).map(({ x, y, r }) => ({ x: x - r - 3, y: y - r - 3, w: (r + 3) * 2, h: (r + 3) * 2 }));
}

/**
 * The callout box of one incident, placed in the first free direction (right, left,
 * below, above) so it never covers another mark, a label zone or the margin.
 */
export function calloutBox(p: Projection, incident: Incident, avoid: Rect[], w = 216, h = 48): Rect & { ax: number; ay: number } {
  const at = p.toPx(incident.pos);
  const candidates = [
    { x: at.x + 30, y: at.y - h - 24 },
    { x: at.x - w - 30, y: at.y - h - 24 },
    { x: at.x + 30, y: at.y + 24 },
    { x: at.x - w - 30, y: at.y + 24 },
  ];
  const taken = [...reserved(p), ...avoid];
  const fits = (c: { x: number; y: number }) => c.x > 14 && c.y > 50 && c.x + w < p.width - 14 && c.y + h < p.height - 50;
  const pick = candidates.find((c) => fits(c) && !taken.some((t) => overlaps(t, { ...c, w, h }))) ?? candidates.find(fits) ?? candidates[0];
  return { ...pick, w, h, ax: at.x, ay: at.y };
}

const riskRadius = (p: Projection) => Math.max(120 * p.scale, 10);
const labelText = (place: Place) => place.label + (place.isNew ? ' · nueva' : '');
const labelWidth = (text: string) => text.length * 6.6 + 4;

/** Risk zones and the label beside each, for callouts that must keep clear of them. */
export function riskRects(p: Projection, places: Place[]): Rect[] {
  const r = riskRadius(p);
  return places
    .filter((place) => place.kind === 'riesgo' && inView(p, place.pos, 200))
    .flatMap((place) => {
      const at = p.toPx(place.pos);
      return [
        { x: at.x - r, y: at.y - r, w: r * 2, h: r * 2 },
        { x: at.x + r + 2, y: at.y - 9, w: labelWidth(labelText(place)), h: 16 },
      ];
    });
}

// Which point symbol keeps its true position when two coincide.
const KEEP_ORDER: Record<Place['kind'], number> = { kit: 0, auxilio: 1, acceso: 2, senal: 3, mirador: 4, riesgo: 5 };

/**
 * Risk zones as hatched areas of their real radius, the rest as legend symbols. A
 * symbol that would sit on an incident, a callout or another symbol moves to the
 * nearest free spot and keeps a leader to its true position.
 */
export function PlaceSymbols({
  p,
  places,
  size = 18,
  labels = false,
  avoid = [],
}: {
  p: Projection;
  places: Place[];
  size?: number;
  labels?: boolean;
  /** Rectangles symbols and labels must not cover (incident marks, a callout). */
  avoid?: Rect[];
}) {
  const id = useId().replace(/:/g, '');
  const r = riskRadius(p);
  const taken: Rect[] = [...reserved(p), ...avoid];
  const symbolBox = (pt: { x: number; y: number }): Rect => ({ x: pt.x - size / 2 - 2, y: pt.y - size / 2 - 2, w: size + 4, h: size + 4 });

  const candidates = ringOffsets(size + 4);

  const visible = places.filter((place) => inView(p, place.pos, 200));
  const spot = new Map<string, { x: number; y: number }>();
  for (const place of [...visible].sort((a, b) => KEEP_ORDER[a.kind] - KEEP_ORDER[b.kind])) {
    if (place.kind === 'riesgo') continue;
    const at = p.toPx(place.pos);
    let best = at;
    for (const [dx, dy] of candidates) {
      const c = { x: at.x + dx, y: at.y + dy };
      const inside = c.x > size && c.x < p.width - size && c.y > size && c.y < p.height - size;
      if (inside && !taken.some((t) => overlaps(t, symbolBox(c)))) {
        best = c;
        break;
      }
    }
    spot.set(place.id, best);
    taken.push(symbolBox(best));
  }

  // Labels last, so a label never sits on a symbol, another label or the margin. Each
  // label tries the right of its symbol, then the left, above and below.
  type LabelSpot = { x: number; y: number; anchor: 'start' | 'end' | 'middle' };
  const labelAt = new Map<string, LabelSpot>();
  if (labels) {
    for (const place of visible) {
      const at = spot.get(place.id) ?? p.toPx(place.pos);
      const half = place.kind === 'riesgo' ? r : size / 2;
      const w = labelWidth(place.kind === 'riesgo' ? labelText(place) : place.label);
      const options: { box: Rect; text: LabelSpot }[] = [
        { box: { x: at.x + half + 2, y: at.y - 9, w, h: 16 }, text: { x: at.x + half + 4, y: at.y + 4, anchor: 'start' } },
        { box: { x: at.x - half - 2 - w, y: at.y - 9, w, h: 16 }, text: { x: at.x - half - 4, y: at.y + 4, anchor: 'end' } },
        { box: { x: at.x - w / 2, y: at.y - half - 18, w, h: 16 }, text: { x: at.x, y: at.y - half - 6, anchor: 'middle' } },
        { box: { x: at.x - w / 2, y: at.y + half + 2, w, h: 16 }, text: { x: at.x, y: at.y + half + 14, anchor: 'middle' } },
      ];
      for (const option of options) {
        const { box } = option;
        const inside = box.x > 10 && box.x + box.w < p.width - 10 && box.y > 10 && box.y + box.h < p.height - 10;
        if (inside && !taken.some((t) => overlaps(t, box))) {
          labelAt.set(place.id, option.text);
          taken.push(box);
          break;
        }
      }
    }
  }

  return (
    <g>
      <defs>
        <pattern id={`hatch${id}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="6" stroke={C.red} strokeWidth="1.6" />
        </pattern>
      </defs>
      {visible
        .filter((place) => place.kind === 'riesgo')
        .map((place) => {
          const at = p.toPx(place.pos);
          return (
            <g key={place.id}>
              <circle cx={at.x} cy={at.y} r={r} fill={`url(#hatch${id})`} opacity={0.75} />
              <circle cx={at.x} cy={at.y} r={r} fill="none" stroke={C.red} strokeWidth={1.4} strokeDasharray="5 3" />
              {labelAt.has(place.id) ? (
                <text
                  x={labelAt.get(place.id)!.x}
                  y={labelAt.get(place.id)!.y}
                  textAnchor={labelAt.get(place.id)!.anchor}
                  fontFamily={COND}
                  fontSize={12}
                  fontWeight={700}
                  fill={C.red}
                  stroke={C.sheet}
                  strokeWidth={3}
                  paintOrder="stroke"
                >
                  {labelText(place)}
                </text>
              ) : null}
            </g>
          );
        })}
      {visible
        .filter((place) => place.kind !== 'riesgo')
        .map((place) => {
          const at = p.toPx(place.pos);
          const s = spot.get(place.id) ?? at;
          const moved = Math.hypot(s.x - at.x, s.y - at.y) > 1;
          return (
            <g key={place.id}>
              {moved ? (
                <>
                  <line x1={at.x} y1={at.y} x2={s.x} y2={s.y} stroke={C.ink} strokeWidth={1} />
                  <circle cx={at.x} cy={at.y} r={2} fill={C.ink} />
                </>
              ) : null}
              <SymbolShape kind={place.kind} size={size} x={s.x - size / 2} y={s.y - size / 2} />
              {labelAt.has(place.id) ? (
                <text
                  x={labelAt.get(place.id)!.x}
                  y={labelAt.get(place.id)!.y}
                  textAnchor={labelAt.get(place.id)!.anchor}
                  fontFamily={COND}
                  fontSize={12}
                  fontWeight={700}
                  fill={C.ink}
                  stroke={C.sheet}
                  strokeWidth={3}
                  paintOrder="stroke"
                >
                  {place.label}
                </text>
              ) : null}
            </g>
          );
        })}
    </g>
  );
}

/** The person's position and its label, for symbols and labels that must keep clear of them. */
export function positionRects(p: Projection, pos: { x: number; y: number }, label?: string): Rect[] {
  const at = p.toPx(pos);
  const rects: Rect[] = [{ x: at.x - 12, y: at.y - 12, w: 24, h: 24 }];
  if (label) rects.push({ x: at.x + 8, y: at.y - 22, w: label.length * 7 + 6, h: 16 });
  return rects;
}

export function Position({ p, pos, accuracyM, label }: { p: Projection; pos: { x: number; y: number }; accuracyM: number; label?: string }) {
  const at = p.toPx(pos);
  const r = Math.max(accuracyM * p.scale, 10);
  return (
    <g>
      <circle cx={at.x} cy={at.y} r={r} fill={C.cyan} opacity={0.14} stroke={C.cyan} strokeWidth={0.8} strokeOpacity={0.6} />
      <circle cx={at.x} cy={at.y} r={6.5} fill={C.white} stroke={C.cyan} strokeWidth={2} />
      <circle cx={at.x} cy={at.y} r={3} fill={C.cyan} />
      {label ? (
        <text x={at.x + 10} y={at.y - 9} fontFamily={COND} fontSize={12} fontWeight={700} fill={C.cyan} stroke={C.sheet} strokeWidth={3} paintOrder="stroke">
          {label}
        </text>
      ) : null}
    </g>
  );
}

/**
 * Incident marks. When two marks would overlap, the less urgent one moves away along the
 * line between them and keeps a dot and a leader at its true position, as maps do with
 * crowded symbols. The most urgent mark is drawn last, on top.
 */
export function IncidentMarks({ p, incidents, around = [] }: { p: Projection; incidents: Incident[]; around?: { x: number; y: number }[] }) {
  const marks = layoutMarks(p, incidents, around);
  return (
    <g>
      {marks.reverse().map(({ incident, at, x, y }) => {
        const moved = Math.hypot(x - at.x, y - at.y) > 1;
        return (
          <g key={incident.folio}>
            {moved ? (
              <>
                <line x1={at.x} y1={at.y} x2={x} y2={y} stroke={C.red} strokeWidth={1.2} />
                <circle cx={at.x} cy={at.y} r={2.5} fill={C.red} />
              </>
            ) : null}
            <IncidentMark folio={incident.folio} priority={incident.priority} open={!incident.assignee} x={x} y={y} />
          </g>
        );
      })}
    </g>
  );
}

export function Attribution({ inset = 7 }: { inset?: number }) {
  return (
    <span
      style={{
        position: 'absolute',
        right: inset + 6,
        bottom: inset + 4,
        fontFamily: COND,
        fontSize: 11,
        lineHeight: '13px',
        fontWeight: 600,
        color: C.ink2,
        background: 'rgba(244,243,238,0.85)',
        padding: '0 3px',
      }}
    >
      © OpenStreetMap contributors · Protomaps
    </span>
  );
}
