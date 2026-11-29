import type { Incident, Place } from '../../shared/data';
import { ringOffsets, type MapTheme, type Projection } from '../../shared/park-map';
import { IncidentDiamond, PlaceTile, PRIORITY_D } from './icons';
import { C, FONT } from './tokens';

/** Base map in C: jal ground, obsidian trails, hot-spring turquoise water. */
export const MAP: MapTheme = {
  ground: '#E1DED7',
  urban: '#D3CFC5',
  water: '#A5CFC7',
  river: '#3E9C90',
  riverWidth: 1.7,
  road: '#B6B1A6',
  roadWidth: 1.2,
  highway: '#8C877C',
  highwayWidth: 2.4,
  path: C.obsidian,
  pathWidth: 1.4,
  track: '#5F5B54',
  trackWidth: 1.6,
  trackDash: '9 4',
  locality: { color: '#66635B', fontFamily: FONT, size: 11, weight: 600, caps: true, spacing: 1 },
  riverLabel: { color: '#2C786E', fontFamily: FONT, size: 11.5 },
};

/** Same base map on obsidian, for the map that lives inside the slab. */
export const SLAB_MAP: MapTheme = {
  ground: C.obsidian2,
  urban: '#2B2E33',
  water: '#1F4A45',
  river: '#2E8C80',
  riverWidth: 1.5,
  road: '#4A4D52',
  roadWidth: 1.1,
  highway: '#6B6E73',
  highwayWidth: 2,
  path: '#CFCDC6',
  pathWidth: 1.2,
  track: '#8E8F8B',
  trackWidth: 1.4,
  trackDash: '9 4',
  locality: null,
  riverLabel: null,
};

const inView = (p: Projection, pt: { x: number; y: number }, m = 0) =>
  pt.x > p.x0 - m && pt.x < p.x1 + m && pt.y > p.y0 - m && pt.y < p.y1 + m;

const LABEL_W = 34;
/** A folio label goes left of its diamond when the right side would leave the map. */
const labelLeft = (p: Projection, at: { x: number }) => at.x + 20 + LABEL_W > p.width - 4;

type Box = { x0: number; y0: number; x1: number; y1: number };
const overlaps = (a: Box, b: Box) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const dotBox = (pt: { x: number; y: number }, r: number): Box => ({ x0: pt.x - r, y0: pt.y - r, x1: pt.x + r, y1: pt.y + r });

const PRIORITY_RANK: Record<Incident['priority'], number> = { alta: 0, media: 1, baja: 2 };
/** The incident nobody has taken, then the highest priority: it keeps its true position. */
const urgency = (incident: Incident) => (incident.assignee ? 10 : 0) + PRIORITY_RANK[incident.priority];

/** Space a diamond takes at a spot: the diamond with its ring and, when drawn, its folio label. */
function diamondBoxes(p: Projection, incident: Incident, x: number, y: number, labels: boolean): { boxes: Box[]; left: boolean } {
  const r = PRIORITY_D[incident.priority] + (incident.assignee ? 3 : 9);
  const left = labelLeft(p, { x });
  const boxes: Box[] = [{ x0: x - r, y0: y - r, x1: x + r, y1: y + r }];
  if (labels) {
    boxes.push(left ? { x0: x - 24 - LABEL_W, y0: y - 12, x1: x - 14, y1: y + 12 } : { x0: x + 14, y0: y - 12, x1: x + 24 + LABEL_W, y1: y + 12 });
  }
  return { boxes, left };
}

type PlacedDiamond = { incident: Incident; at: { x: number; y: number }; x: number; y: number; left: boolean; taken: Box[] };

/** Where each diamond lands once crowded diamonds and labels move apart, most urgent first. */
function layoutDiamonds(p: Projection, incidents: Incident[], labels: boolean): PlacedDiamond[] {
  const placed: Box[] = [];
  return incidents
    .filter((incident) => inView(p, incident.pos, 40))
    .sort((a, b) => urgency(a) - urgency(b))
    .map((incident) => {
      const at = p.toPx(incident.pos);
      let spot = at;
      let fit = diamondBoxes(p, incident, at.x, at.y, labels);
      for (const [dx, dy] of ringOffsets(PRIORITY_D[incident.priority] * 2 + 10)) {
        const c = { x: at.x + dx, y: at.y + dy };
        const candidate = diamondBoxes(p, incident, c.x, c.y, labels);
        const inside = candidate.boxes.every((b) => b.x0 > 2 && b.x1 < p.width - 2 && b.y0 > 2 && b.y1 < p.height - 2);
        if (inside && !candidate.boxes.some((b) => placed.some((q) => overlaps(q, b)))) {
          spot = c;
          fit = candidate;
          break;
        }
      }
      // A moved diamond also keeps its true position clear: the dot and the leader's middle.
      const taken = spot === at ? fit.boxes : [...fit.boxes, dotBox(at, 4), dotBox({ x: (at.x + spot.x) / 2, y: (at.y + spot.y) / 2 }, 4)];
      placed.push(...taken);
      return { incident, at, x: spot.x, y: spot.y, left: fit.left, taken };
    });
}

/**
 * Place tiles. Incidents and their folio labels win any collision: a tile that would sit
 * on them, on another tile or on a kept-clear position moves to the nearest free spot in
 * rings around its true position, with a leader back to it.
 */
export function PlaceTiles({
  p,
  places,
  size = 18,
  avoid = [],
  labels = false,
  keepClear = [],
}: {
  p: Projection;
  places: Place[];
  size?: number;
  avoid?: Incident[];
  /** Whether the incidents to avoid are drawn with their folio labels. */
  labels?: boolean;
  /** Positions to leave visible, such as the person's own. */
  keepClear?: { x: number; y: number }[];
}) {
  const taken: Box[] = [...layoutDiamonds(p, avoid, labels).flatMap((d) => d.taken), ...keepClear.map((pos) => dotBox(p.toPx(pos), 13))];
  const own = (x: number, y: number): Box => dotBox({ x, y }, size / 2 + 2);
  return (
    <>
      {places
        .filter((place) => inView(p, place.pos))
        .map((place) => {
          const at = p.toPx(place.pos);
          let x = at.x;
          let y = at.y;
          for (const [dx, dy] of ringOffsets(size + 6)) {
            const c = { x: at.x + dx, y: at.y + dy };
            const inside = c.x > size / 2 + 2 && c.x < p.width - size / 2 - 2 && c.y > size / 2 + 2 && c.y < p.height - size / 2 - 2;
            if (inside && !taken.some((t) => overlaps(t, own(c.x, c.y)))) {
              x = c.x;
              y = c.y;
              break;
            }
          }
          taken.push(own(x, y));
          return (
            <g key={place.id}>
              {x !== at.x || y !== at.y ? <line x1={at.x} y1={at.y} x2={x} y2={y} stroke={C.obsidian} strokeWidth={1} /> : null}
              <PlaceTile kind={place.kind} size={size} x={x - size / 2} y={y - size / 2} />
            </g>
          );
        })}
    </>
  );
}

/** Position: a turquoise facet with the accuracy as a soft area. */
export function Position({ p, pos, accuracyM, onDark = false }: { p: Projection; pos: { x: number; y: number }; accuracyM: number; onDark?: boolean }) {
  const at = p.toPx(pos);
  const r = Math.max(accuracyM * p.scale, 11);
  const s = 7;
  return (
    <g>
      <circle cx={at.x} cy={at.y} r={r} fill={C.thermalBright} opacity={onDark ? 0.22 : 0.2} />
      <polygon points={`${at.x},${at.y - s - 2} ${at.x + s + 2},${at.y} ${at.x},${at.y + s + 2} ${at.x - s - 2},${at.y}`} fill={onDark ? C.obsidian2 : C.jalLight} />
      <polygon points={`${at.x},${at.y - s} ${at.x + s},${at.y} ${at.x},${at.y + s} ${at.x - s},${at.y}`} fill={onDark ? C.thermalBright : C.thermal} />
    </g>
  );
}

/**
 * Incident diamonds. Crowded diamonds move apart and keep a leader to their true
 * position; the most urgent stays in place and is drawn last, on top.
 */
export function Incidents({ p, incidents, labels = false }: { p: Projection; incidents: Incident[]; labels?: boolean }) {
  return (
    <>
      {layoutDiamonds(p, incidents, labels)
        .reverse()
        .map(({ incident, at, x, y, left }) => {
          const moved = x !== at.x || y !== at.y;
          return (
            <g key={incident.folio}>
              {moved ? (
                <>
                  <line x1={at.x} y1={at.y} x2={x} y2={y} stroke={C.obsidian} strokeWidth={1.2} />
                  <circle cx={at.x} cy={at.y} r={2.5} fill={C.lava} />
                </>
              ) : null}
              <IncidentDiamond x={x} y={y} priority={incident.priority} open={!incident.assignee} />
              {labels ? (
                <text
                  x={left ? x - 20 : x + 20}
                  y={y + 4}
                  textAnchor={left ? 'end' : 'start'}
                  fontFamily={FONT}
                  fontSize={12}
                  fontWeight={600}
                  fill={C.ink}
                  stroke={C.jalLight}
                  strokeWidth={3}
                  paintOrder="stroke"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {incident.folio.replace('MBM-', '')}
                </text>
              ) : null}
            </g>
          );
        })}
    </>
  );
}

export function Attribution({ onDark = false }: { onDark?: boolean }) {
  return (
    <span
      style={{
        position: 'absolute',
        right: 6,
        bottom: 5,
        fontFamily: FONT,
        fontSize: 11,
        lineHeight: '13px',
        color: onDark ? C.onObsidian2 : C.ink2,
        background: onDark ? 'rgba(19,20,22,0.7)' : 'rgba(241,240,236,0.85)',
        padding: '1px 4px',
      }}
    >
      © OpenStreetMap contributors · Protomaps
    </span>
  );
}
