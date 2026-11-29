import type { PlaceKind, Priority } from '../../shared/data';
import { C } from './tokens';

/**
 * Faceted icons: straight segments only, 2 px, mitred joins, like knapped obsidian.
 * No curves anywhere, so heads are hexagons and lenses octagons.
 */
const FACET = {
  home: 'M3.5 11.5 12 4l8.5 7.5M5.5 10v10.5h13V10M10 20.5v-6h4v6',
  map: 'M3.5 6.5 9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5-5.5 2.5zM9 4v13.5M15 6.5V20',
  book: 'M3 5.5h7l2 1.5 2-1.5h7V19h-7l-2 1.5-2-1.5H3zM12 7v13.5',
  bell: 'M5.5 17h13L17 14.5V10l-5-4.5L7 10v4.5zM10 20h4M12 5.5V3.5',
  clipboard: 'M8 4.5h8l1 2H7zM6.5 6.5H5v14h14v-14h-1.5M8.5 11h7M8.5 15h4.5',
  profile: 'M12 3.5l3 1.75v3.5L12 10.5 9 8.75v-3.5zM4.5 20.5 7 14.5h10l2.5 6',
  search: 'M8 4h5l3 3v5l-3 3H8l-3-3V7zM15.5 15.5 20 20',
  team: 'M9 4l2.6 1.5v3L9 10 6.4 8.5v-3zM3 20l2-5h8l2 5M16.5 6l2 1.2v2.6l-2 1.2M17 14l2.5.5 1.5 5',
  chart: 'M4 20.5h16M7 17v-5M11 17V7.5M15 17v-7M19 17V5',
  doc: 'M6 3.5h8l4 4v13H6zM14 3.5v4h4M9 12h6M9 16h4',
  gear: 'M10 3h4l1 2.5 2.5 1L20 5.5 21 9l-2 1.8v2.4L21 15l-1 3.5-2.5-1-2.5 1L14 21h-4l-1-2.5-2.5-1L4 18.5 3 15l2-1.8v-2.4L3 9l1-3.5 2.5 1L9 5.5zM12 9.5l2.5 2.5-2.5 2.5L9.5 12z',
  clock: 'M8.5 3.5h7l5 5v7l-5 5h-7l-5-5v-7zM12 7.5V12l3 2',
  pin: 'M12 21 6.5 10 9 4h6l2.5 6zM12 7.5l2 2-2 2-2-2z',
  crosshair: 'M12 6l6 6-6 6-6-6zM12 2.5V6M12 18v3.5M2.5 12H6M18 12h3.5',
  server: 'M4 5h16v6H4zM4 13h16v6H4zM7 8h2M7 16h2',
  layers: 'M12 4 21 9l-9 5-9-5zM3 13.5l9 5 9-5',
  arrow: 'M4 12h15M13.5 6.5 19 12l-5.5 5.5',
  chevron: 'M9 5.5l6.5 6.5L9 18.5',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  menu: 'M4 7h16M4 12h16M4 17h10',
  alert: 'M12 3.5 21 19.5H3zM12 9.5v5M12 16.5v1.5',
  kit: 'M7 3.5h10l3.5 3.5v10L17 20.5H7L3.5 17V7zM12 8v8M8 12h8',
  // A signpost: one pole, two arrow boards pointing opposite ways.
  senal: 'M12 21V3M12 5h6l2.5 2.5L18 10h-6M12 12.5H6l-2.5 2.5L6 17.5h6',
  acceso: 'M5 20V7l7-3.5L19 7v13M9 20v-7h6v7',
  mirador: 'M2.5 12 12 6l9.5 6-9.5 6zM12 9.5l2.5 2.5-2.5 2.5L9.5 12z',
  auxilio: 'M9 3.5l2.5 1.5v3L9 9.5 6.5 8V5zM3.5 20.5 5.5 15h7l2 5.5M18 9v6M15 12h6',
} as const;

export type FacetName = keyof typeof FACET;

export function Facet({ name, size = 24, color = C.ink, title, weight = 2 }: { name: FacetName; size?: number; color?: string; title?: string; weight?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} style={{ display: 'block', flexShrink: 0 }}>
      <path d={FACET[name]} fill="none" stroke={color} strokeWidth={weight} strokeLinecap="square" strokeLinejoin="miter" strokeMiterlimit={8} />
    </svg>
  );
}

const PLACE_GLYPH: Record<PlaceKind, FacetName> = {
  kit: 'kit',
  auxilio: 'auxilio',
  riesgo: 'alert',
  acceso: 'acceso',
  mirador: 'mirador',
  senal: 'senal',
};

export const placeFacet = (kind: PlaceKind): FacetName => PLACE_GLYPH[kind];

/**
 * Map marker: a small cut tile. Help points (kit, aid) are light tiles with an obsidian
 * edge, wayfinding (sign, access, viewpoint) is solid obsidian, risk zones are sulfur,
 * so the three families read apart even at 16 px.
 */
export function PlaceTile({ kind, size, x = 0, y = 0 }: { kind: PlaceKind; size: number; x?: number; y?: number }) {
  const k = size * 0.26;
  const help = kind === 'kit' || kind === 'auxilio';
  const risk = kind === 'riesgo';
  const points = `0,0 ${size - k},0 ${size},${k} ${size},${size} ${k},${size} 0,${size - k}`;
  const fill = risk ? C.sulfur : help ? C.jalLight : C.obsidian;
  const ink = risk || help ? C.obsidian : C.jalLight;
  return (
    <g transform={`translate(${x} ${y})`}>
      <polygon points={points} fill={fill} stroke={help ? C.obsidian : undefined} strokeWidth={help ? 1.6 : 0} strokeLinejoin="miter" />
      <g transform={`translate(${size * 0.16} ${size * 0.16}) scale(${(size * 0.68) / 24})`}>
        <path d={FACET[PLACE_GLYPH[kind]]} fill="none" stroke={ink} strokeWidth={help ? 2.8 : 2.4} strokeLinecap="square" strokeLinejoin="miter" />
      </g>
    </g>
  );
}

export const PRIORITY_D: Record<Priority, number> = { alta: 15, media: 12, baja: 10 };

/** Incident: lava diamond sized by priority; a sulfur outline while nobody has it. */
export function IncidentDiamond({ x, y, priority, open }: { x: number; y: number; priority: Priority; open: boolean }) {
  const r = PRIORITY_D[priority];
  return (
    <g>
      {open ? <polygon points={`${x},${y - r - 6} ${x + r + 6},${y} ${x},${y + r + 6} ${x - r - 6},${y}`} fill="none" stroke={C.sulfurText} strokeWidth={2} /> : null}
      <polygon points={`${x},${y - r} ${x + r},${y} ${x},${y + r} ${x - r},${y}`} fill={C.lava} stroke={C.jalLight} strokeWidth={1.5} />
    </g>
  );
}

export function PlaceIcon({ kind, size = 28 }: { kind: PlaceKind; size?: number }) {
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden style={{ display: 'block', flexShrink: 0 }}>
      <PlaceTile kind={kind} size={size} />
    </svg>
  );
}

const SHEET: { kind: PlaceKind; label: string }[] = [
  { kind: 'kit', label: 'Kit médico' },
  { kind: 'auxilio', label: 'Auxilio' },
  { kind: 'riesgo', label: 'Zona de riesgo' },
  { kind: 'acceso', label: 'Acceso' },
  { kind: 'mirador', label: 'Mirador' },
  { kind: 'senal', label: 'Señal' },
];

const UI: FacetName[] = ['home', 'map', 'book', 'bell', 'clipboard', 'profile', 'search', 'team', 'chart', 'doc', 'gear', 'clock', 'pin', 'crosshair', 'server', 'layers'];

export function IconSheet() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(70px, 1fr))', gap: 10 }}>
        {SHEET.map((s) => (
          <div key={s.kind} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, fontSize: 11, color: '#55575b', textAlign: 'center' }}>
            <PlaceIcon kind={s.kind} size={30} />
            {s.label}
          </div>
        ))}
        {(['alta', 'media', 'baja'] as Priority[]).map((p, i) => (
          <div key={p} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, fontSize: 11, color: '#55575b', textAlign: 'center' }}>
            <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden>
              <IncidentDiamond x={20} y={20} priority={p} open={i === 0} />
            </svg>
            {p === 'alta' ? 'Alta, sin asignar' : p === 'media' ? 'Media' : 'Baja'}
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        {UI.map((g) => (
          <Facet key={g} name={g} size={22} />
        ))}
      </div>
    </div>
  );
}
