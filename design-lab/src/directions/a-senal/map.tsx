import type { Incident, Place } from '../../shared/data';
import { ringOffsets, type MapTheme, type Projection } from '../../shared/park-map';
import { PRIORITY_SIGN, PRIORITY_SIZE, SignShape } from './icons';
import { C, FONT } from './tokens';

/** Base map in A: quiet aluminium ground so the signs carry all the colour. */
export const MAP: MapTheme = {
  ground: '#EFEFEC',
  urban: '#E1E1DC',
  water: '#BDD3E6',
  river: '#6E9DC6',
  riverWidth: 1.5,
  road: '#C2C3BE',
  roadWidth: 1.3,
  highway: '#8F918C',
  highwayWidth: 2.4,
  path: C.ink,
  pathWidth: 1.1,
  track: '#7A7D80',
  trackWidth: 1.3,
  trackDash: '5 3',
  locality: { color: '#6A6D72', fontFamily: FONT, size: 11, weight: 700, caps: true, spacing: 0.6 },
  riverLabel: { color: '#3D6E99', fontFamily: FONT, size: 11 },
};

const inView = (p: Projection, pt: { x: number; y: number }, m = 0) =>
  pt.x > p.x0 - m && pt.x < p.x1 + m && pt.y > p.y0 - m && pt.y < p.y1 + m;

type Box = { x0: number; y0: number; x1: number; y1: number };
const overlaps = (a: Box, b: Box) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const dotBox = (pt: { x: number; y: number }, r: number): Box => ({ x0: pt.x - r, y0: pt.y - r, x1: pt.x + r, y1: pt.y + r });

const PRIORITY_RANK: Record<Incident['priority'], number> = { alta: 0, media: 1, baja: 2 };
/** The incident nobody attends, then the highest priority: it keeps its true position. */
const urgency = (incident: Incident) => (incident.assignee ? 10 : 0) + PRIORITY_RANK[incident.priority];

const tagLabel = (incident: Incident) => incident.folio.replace('MBM-', '');
const tagWidth = (incident: Incident) => tagLabel(incident).length * 7.6 + 10;

/** The sign with its selection outline and the folio tag to its right. */
function signBox(incident: Incident, x: number, y: number): Box {
  const s = PRIORITY_SIZE[incident.priority];
  return { x0: x - s / 2 - 6, y0: y - s / 2 - 6, x1: x + s / 2 + 4 + tagWidth(incident) + 4, y1: y + s / 2 + 6 };
}

type PlacedSign = { incident: Incident; at: { x: number; y: number }; x: number; y: number; box: Box };

/** Where each incident sign lands once crowded signs move apart, most urgent first. */
function layoutSigns(p: Projection, incidents: Incident[]): PlacedSign[] {
  const placed: Box[] = [];
  return incidents
    .filter((incident) => inView(p, incident.pos, 40))
    .sort((a, b) => urgency(a) - urgency(b))
    .map((incident) => {
      const at = p.toPx(incident.pos);
      let spot = at;
      for (const [dx, dy] of ringOffsets(PRIORITY_SIZE[incident.priority] + 12)) {
        const c = { x: at.x + dx, y: at.y + dy };
        const b = signBox(incident, c.x, c.y);
        const inside = b.x0 > 2 && b.x1 < p.width - 2 && b.y0 > 2 && b.y1 < p.height - 2;
        if (inside && !placed.some((q) => overlaps(q, b))) {
          spot = c;
          break;
        }
      }
      const box = signBox(incident, spot.x, spot.y);
      placed.push(box);
      // A moved sign also keeps its true position clear: the dot and the leader's middle.
      if (spot !== at) placed.push(dotBox(at, 5), dotBox({ x: (at.x + spot.x) / 2, y: (at.y + spot.y) / 2 }, 4));
      return { incident, at, x: spot.x, y: spot.y, box };
    });
}

/**
 * Place signs. Incidents win any collision: a sign that would sit on an incident, its
 * folio tag or its leader moves to the nearest free spot, with a leader to where it is.
 */
export function PlaceSigns({ p, places, size = 20, avoid = [] }: { p: Projection; places: Place[]; size?: number; avoid?: Incident[] }) {
  const taken: Box[] = layoutSigns(p, avoid).flatMap(({ at, x, y, box }) =>
    x === at.x && y === at.y ? [box] : [box, dotBox(at, 5), dotBox({ x: (at.x + x) / 2, y: (at.y + y) / 2 }, 4)],
  );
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
            const inside = c.x > size / 2 && c.x < p.width - size / 2 && c.y > size / 2 && c.y < p.height - size / 2;
            if (inside && !taken.some((t) => overlaps(t, own(c.x, c.y)))) {
              x = c.x;
              y = c.y;
              break;
            }
          }
          taken.push(own(x, y));
          return (
            <g key={place.id}>
              {x !== at.x || y !== at.y ? <line x1={at.x} y1={at.y} x2={x} y2={y} stroke={C.ink} strokeWidth={1} /> : null}
              <SignShape kind={place.kind} size={size} x={x - size / 2} y={y - size / 2} />
            </g>
          );
        })}
    </>
  );
}

export function YouAreHere({ p, pos, accuracyM }: { p: Projection; pos: { x: number; y: number }; accuracyM: number }) {
  const at = p.toPx(pos);
  return (
    <g>
      <circle cx={at.x} cy={at.y} r={Math.max(accuracyM * p.scale, 12)} fill={C.blue} opacity={0.14} />
      <circle cx={at.x} cy={at.y} r={8} fill={C.white} />
      <circle cx={at.x} cy={at.y} r={5.5} fill={C.blue} />
    </g>
  );
}

/**
 * Incidents: each priority sign at its priority size with the folio number beside it.
 * Crowded signs move apart and keep a leader to their true position; the most urgent
 * stays in place and is drawn last, on top.
 */
export function IncidentSigns({ p, incidents, selected }: { p: Projection; incidents: Incident[]; selected?: string }) {
  return (
    <>
      {layoutSigns(p, incidents)
        .reverse()
        .map(({ incident, at, x, y }) => {
          const size = PRIORITY_SIZE[incident.priority];
          const on = incident.folio === selected;
          const label = tagLabel(incident);
          const moved = x !== at.x || y !== at.y;
          return (
            <g key={incident.folio}>
              {moved ? (
                <>
                  <line x1={at.x} y1={at.y} x2={x} y2={y} stroke={C.ink} strokeWidth={1.2} />
                  <circle cx={at.x} cy={at.y} r={3} fill={C.ink} />
                </>
              ) : null}
              {on ? <rect x={x - size / 2 - 4} y={y - size / 2 - 4} width={size + 8} height={size + 8} rx={5} fill="none" stroke={C.ink} strokeWidth={2} /> : null}
              <SignShape kind={PRIORITY_SIGN[incident.priority]} size={size} x={x - size / 2} y={y - size / 2} />
              <g transform={`translate(${x + size / 2 + 4} ${y - 9})`}>
                <rect width={tagWidth(incident)} height={18} rx={3} fill={on ? C.ink : C.white} stroke={C.ink} strokeWidth={1} />
                <text x={5} y={13} fontFamily={FONT} fontSize={12} fontWeight={800} fill={on ? C.white : C.ink} style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {label}
                </text>
              </g>
            </g>
          );
        })}
    </>
  );
}

export function Attribution({ dark = false }: { dark?: boolean }) {
  return (
    <span
      style={{
        position: 'absolute',
        right: 4,
        bottom: 4,
        padding: '1px 5px',
        borderRadius: 3,
        background: dark ? 'rgba(20,21,23,0.75)' : 'rgba(255,255,255,0.85)',
        color: dark ? '#E8E8E8' : C.ink2,
        fontFamily: FONT,
        fontSize: 11,
        lineHeight: '14px',
      }}
    >
      © OpenStreetMap contributors · Protomaps
    </span>
  );
}
