import type { PlaceKind, Priority } from '../../shared/data';
import { C, COND } from './tokens';

/**
 * Two families on one rule: thin line icons for the interface (1.5 px, square caps,
 * mitred corners) and legend symbols for the map, drawn the way a topographic sheet
 * draws its "simbología".
 */

const LINE = {
  home: 'M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5M10 20v-5h4v5',
  map: 'M3.5 6.2 9 4.2l6 2 5.5-2v13.6l-5.5 2-6-2-5.5 2zM9 4.2v13.6M15 6.2v13.6',
  book: 'M3.5 5.5H10a2 2 0 0 1 2 2V20a2 2 0 0 0-2-2H3.5zM20.5 5.5H14a2 2 0 0 0-2 2V20a2 2 0 0 1 2-2h6.5z',
  bell: 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.5h4',
  clipboard: 'M8.5 4h7v2.5h-7zM6.5 5H5v15.5h14V5h-1.5M8.5 11h7M8.5 15h7',
  profile: 'M12 4.5a3.5 3.5 0 1 1 0 7a3.5 3.5 0 0 1 0-7zM5 20.5c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5',
  search: 'M10.5 4.5a6 6 0 1 1 0 12a6 6 0 0 1 0-12zM15 15l5 5',
  team: 'M9 5a3 3 0 1 1 0 6a3 3 0 0 1 0-6zM3.5 19.5c.6-3 2.7-4.7 5.5-4.7s4.9 1.7 5.5 4.7M16 6a2.5 2.5 0 1 1 0 5M17.5 14.6c1.9.4 3.1 2 3.5 4.9',
  chart: 'M4 20.5h16M6.5 17v-4M11 17V8M15.5 17v-6M20 17V5',
  doc: 'M6 3.5h8l4 4v13H6zM14 3.5v4h4M9 12h6M9 16h6',
  gear: 'M12 8.5a3.5 3.5 0 1 1 0 7a3.5 3.5 0 0 1 0-7zM12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8',
  layers: 'M12 4 21 9l-9 5-9-5zM3 13l9 5 9-5',
  north: 'M12 3 17 19l-5-3-5 3z',
  crosshair: 'M12 7a5 5 0 1 1 0 10a5 5 0 0 1 0-10zM12 3v4M12 17v4M3 12h4M17 12h4',
  server: 'M4 5h16v6H4zM4 13h16v6H4zM7.5 8h1M7.5 16h1',
  clock: 'M12 3.5a8.5 8.5 0 1 1 0 17a8.5 8.5 0 0 1 0-17zM12 7.5V12l3 2',
  chevron: 'M9 5l7 7-7 7',
  arrow: 'M4 12h15M13 6l6 6-6 6',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  menu: 'M4 7h16M4 12h16M4 17h16',
  alert: 'M12 4 21 19.5H3zM12 10v4.5M12 16.8v.2',
} as const;

export type LineName = keyof typeof LINE;

export function Line({ name, size = 24, color = C.ink, title, weight = 1.5 }: { name: LineName; size?: number; color?: string; title?: string; weight?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} style={{ display: 'block', flexShrink: 0 }}>
      <path d={LINE[name]} fill="none" stroke={color} strokeWidth={weight} strokeLinecap="square" strokeLinejoin="miter" />
    </svg>
  );
}

/** Legend symbol drawn in a 24 box, positioned anywhere in an SVG. */
export function SymbolShape({ kind, size, x = 0, y = 0 }: { kind: PlaceKind; size: number; x?: number; y?: number }) {
  const s = size / 24;
  let body;
  switch (kind) {
    case 'kit':
      body = (
        <>
          <rect x="3" y="3" width="18" height="18" fill={C.white} stroke={C.ink} strokeWidth="1.6" />
          <path d="M12 6.5v11M6.5 12h11" stroke={C.ink} strokeWidth="3" />
        </>
      );
      break;
    case 'auxilio':
      body = (
        <>
          <circle cx="12" cy="12" r="9" fill={C.white} stroke={C.ink} strokeWidth="1.6" />
          <path d="M12 7.5v9M7.5 12h9" stroke={C.ink} strokeWidth="2.6" />
        </>
      );
      break;
    case 'riesgo':
      body = (
        <>
          <path d="M12 3 21.5 20H2.5z" fill={C.white} stroke={C.red} strokeWidth="1.8" strokeLinejoin="miter" />
          <path d="M12 9v5.2" stroke={C.red} strokeWidth="2.2" />
          <rect x="10.9" y="15.8" width="2.2" height="2.2" fill={C.red} />
        </>
      );
      break;
    case 'acceso':
      body = (
        <>
          <rect x="3" y="3" width="18" height="18" fill={C.white} stroke={C.ink} strokeWidth="1.6" />
          <path d="M7 18V8M17 18V8M7 10.5h10" stroke={C.ink} strokeWidth="2" />
        </>
      );
      break;
    case 'mirador':
      body = (
        <>
          <circle cx="12" cy="15.5" r="2.4" fill={C.ink} />
          <path d="M12 15.5 5 6.5M12 15.5V4.5M12 15.5l7-9" stroke={C.ink} strokeWidth="1.6" />
        </>
      );
      break;
    case 'senal':
      body = (
        <>
          <path d="M7.5 21.5V3" stroke={C.ink} strokeWidth="1.8" />
          <path d="M7.5 4h9.5l2.6 3-2.6 3H7.5z" fill={C.sepia} />
        </>
      );
      break;
  }
  return <g transform={`translate(${x} ${y}) scale(${s})`}>{body}</g>;
}

export function MapSymbol({ kind, size = 22, title }: { kind: PlaceKind; size?: number; title?: string }) {
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} style={{ display: 'block', flexShrink: 0 }}>
      <SymbolShape kind={kind} size={size} />
    </svg>
  );
}

export const PRIORITY_R: Record<Priority, number> = { alta: 14, media: 12.5, baja: 11 };

/** Short folio carried by the mark: "MBM-0253" → "253", the way it is said aloud. */
export const shortFolio = (folio: string) => String(Number(folio.replace(/\D/g, '')));

/** Incident mark: red circle with its short folio, radius by priority, ring when nobody has it. */
export function IncidentMark({ folio, priority, open, x, y }: { folio: string; priority: Priority; open: boolean; x: number; y: number }) {
  const r = PRIORITY_R[priority];
  return (
    <g>
      {open ? <circle cx={x} cy={y} r={r + 4.5} fill="none" stroke={C.red} strokeWidth="1.6" /> : null}
      <circle cx={x} cy={y} r={r} fill={C.red} stroke={C.white} strokeWidth="1.5" />
      <text x={x} y={y + 4} textAnchor="middle" fontFamily={COND} fontWeight={700} fontSize={r > 13 ? 12.5 : 11.5} fill={C.white} style={{ fontVariantNumeric: 'tabular-nums' }}>
        {shortFolio(folio)}
      </text>
    </g>
  );
}

export function FolioBadge({ folio, priority, open }: { folio: string; priority: Priority; open: boolean }) {
  const box = 40;
  return (
    <svg width={box} height={box} viewBox={`0 0 ${box} ${box}`} aria-hidden style={{ display: 'block', flexShrink: 0 }}>
      <IncidentMark folio={folio} priority={priority} open={open} x={box / 2} y={box / 2} />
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

const UI: LineName[] = ['home', 'map', 'book', 'bell', 'clipboard', 'profile', 'search', 'team', 'chart', 'doc', 'gear', 'layers', 'crosshair', 'server', 'clock', 'north'];

export function IconSheet() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(70px, 1fr))', gap: 10 }}>
        {SHEET.map((s) => (
          <div key={s.kind} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, fontSize: 11, color: '#55575b', textAlign: 'center' }}>
            <MapSymbol kind={s.kind} size={30} />
            {s.label}
          </div>
        ))}
        {(['alta', 'media', 'baja'] as Priority[]).map((p, i) => (
          <div key={p} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, fontSize: 11, color: '#55575b', textAlign: 'center' }}>
            <FolioBadge folio={['MBM-0253', 'MBM-0250', 'MBM-0249'][i]} priority={p} open={i === 0} />
            {p === 'alta' ? 'Alta, sin asignar' : p === 'media' ? 'Media' : 'Baja'}
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        {UI.map((g) => (
          <Line key={g} name={g} size={22} />
        ))}
      </div>
    </div>
  );
}
