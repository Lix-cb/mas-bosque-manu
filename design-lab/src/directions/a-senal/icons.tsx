import type { PlaceKind, Priority, Status } from '../../shared/data';
import { C } from './tokens';

/**
 * Solid pictograms on a 24 grid, drawn like the ones on safety signs: filled shapes,
 * square ends, no outlines. Cut-outs use the even-odd rule, so each glyph is one path
 * and ports to react-native-svg as is.
 */

function gear(): string {
  const teeth = 8;
  let d = '';
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = (Math.PI * 2 * i) / (teeth * 2) - Math.PI / 2;
    const a1 = (Math.PI * 2 * (i + 1)) / (teeth * 2) - Math.PI / 2;
    const rad = i % 2 === 0 ? 10 : 7.6;
    const p0 = [12 + rad * Math.cos(a0), 12 + rad * Math.sin(a0)];
    const p1 = [12 + rad * Math.cos(a1), 12 + rad * Math.sin(a1)];
    d += `${i === 0 ? 'M' : 'L'}${p0[0].toFixed(2)} ${p0[1].toFixed(2)}L${p1[0].toFixed(2)} ${p1[1].toFixed(2)}`;
  }
  return `${d}ZM12 8.6a3.4 3.4 0 1 0 0 6.8a3.4 3.4 0 0 0 0-6.8z`;
}

export const GLYPH = {
  cross: 'M9.25 3.5h5.5v5.75h5.75v5.5h-5.75v5.75h-5.5v-5.75H3.5v-5.5h5.75z',
  person:
    'M12 2.2a2.35 2.35 0 1 1 0 4.7a2.35 2.35 0 0 1 0-4.7zM4.2 4.6L5.9 3.1L10.2 7.9H13.8L18.1 3.1L19.8 4.6L14.6 10.3V14.3L16.8 21.3L14.3 21.8L12 15.9L9.7 21.8L7.2 21.3L9.4 14.3V10.3Z',
  bang: 'M10.4 5.6h3.2l-.55 9.4h-2.1zM12 16.6a1.65 1.65 0 1 1 0 3.3a1.65 1.65 0 0 1 0-3.3z',
  info: 'M12 3.6a1.8 1.8 0 1 1 0 3.6a1.8 1.8 0 0 1 0-3.6zM9.4 9.3h4.2v8.6h1.8v2.4H8.6v-2.4h1.8v-6.2h-1z',
  post: 'M11 2.5h2v19h-2zM4.5 4.4h11l3 3.25-3 3.25h-11zM19.5 12.6h-11l-3 3.25 3 3.25h11z',
  door: 'M9 3h11v18h-2V5h-7v16H9zM2.5 11H11V8.3l4.4 3.7L11 15.7V13H2.5z',
  binoculars:
    'M7.5 9a4.5 4.5 0 1 1 0 9a4.5 4.5 0 0 1 0-9zM16.5 9a4.5 4.5 0 1 1 0 9a4.5 4.5 0 0 1 0-9zM5 5h4.2v5H5zM14.8 5H19v5h-4.2zM9 10h6v3.2H9z',
  aid: 'M8.5 3a3 3 0 1 1 0 6a3 3 0 0 1 0-6zM2 21v-4a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v4zM17.6 5.5h2.5v2.75h2.75v2.5h-2.75v2.75h-2.5v-2.75h-2.75v-2.5h2.75z',
  pin: 'M12 2.2a7.3 7.3 0 0 1 7.3 7.3c0 5.2-7.3 12.3-7.3 12.3S4.7 14.7 4.7 9.5A7.3 7.3 0 0 1 12 2.2zm0 4.3a3 3 0 1 0 0 6a3 3 0 0 0 0-6z',
  server:
    'M3 4h18v7H3zm3.6 2.3a1.2 1.2 0 1 0 0 2.4a1.2 1.2 0 0 0 0-2.4zM3 13h18v7H3zm3.6 2.3a1.2 1.2 0 1 0 0 2.4a1.2 1.2 0 0 0 0-2.4z',
  home: 'M12 2.8 22 11.3h-3V21h-5.2v-6h-3.6v6H5v-9.7H2z',
  map: 'M2.5 5.4 8 3.4v15.4l-5.5 2zM9.6 3.4l4.8 1.8v15.4l-4.8-1.8zM16 5.2l5.5-2v15.4l-5.5 2z',
  book: 'M2.8 4.6c3-1.1 6.2-1.1 8.4.4V21c-2.2-1.5-5.4-1.5-8.4-.4zM12.8 5c2.2-1.5 5.4-1.5 8.4-.4v16c-3-1.1-6.2-1.1-8.4.4z',
  bell: 'M12 2.5c.9 0 1.6.7 1.6 1.6v.6a6.2 6.2 0 0 1 4.6 6.1v4.4l2.3 3.3h-17l2.3-3.3v-4.4a6.2 6.2 0 0 1 4.6-6.1v-.6c0-.9.7-1.6 1.6-1.6zM9.3 19.8h5.4a2.7 2.7 0 0 1-5.4 0z',
  clipboard: 'M8.5 2.5h7V5H19v16.5H5V5h3.5zM8 10h8v1.8H8zm0 4h8v1.8H8z',
  profile: 'M12 3a4.2 4.2 0 1 1 0 8.4A4.2 4.2 0 0 1 12 3zM3.8 21c.6-4.4 4-7 8.2-7s7.6 2.6 8.2 7z',
  search: 'M10.5 3a7.5 7.5 0 1 1 0 15a7.5 7.5 0 0 1 0-15zm0 2.6a4.9 4.9 0 1 0 0 9.8a4.9 4.9 0 0 0 0-9.8zM15.6 17.4l1.8-1.8 4.6 4.6-1.8 1.8z',
  team: 'M8.5 4a3.4 3.4 0 1 1 0 6.8A3.4 3.4 0 0 1 8.5 4zM2 20c.5-3.6 3.2-5.8 6.5-5.8S14.5 16.4 15 20zM16.5 5.5a2.8 2.8 0 1 1 0 5.6a2.8 2.8 0 0 1 0-5.6zM16 13.3c3.2 0 5.5 2 6 6.7h-5.5c-.3-2.6-1.3-4.7-3-6.1.7-.4 1.6-.6 2.5-.6z',
  chart: 'M3.5 12h4v8.5h-4zM10 5.5h4v15h-4zM16.5 9h4v11.5h-4z',
  doc: 'M5 2.5h9.5L19 7v14.5H5zM8 11h8v1.8H8zm0 4h8v1.8H8z',
  gear: gear(),
  chevron: 'M8.6 5.6 10.4 3.8l8.2 8.2-8.2 8.2-1.8-1.8 6.4-6.4z',
  arrow: 'M3 10.8h13.2l-4.7-4.7L13.2 4.4 20.8 12l-7.6 7.6-1.7-1.7 4.7-4.7H3z',
  check: 'M3.4 12.6l1.9-1.9 4.4 4.4 9-9 1.9 1.9L9.7 18.9z',
  clock: 'M12 2.5a9.5 9.5 0 1 1 0 19a9.5 9.5 0 0 1 0-19zm0 2.5a7 7 0 1 0 0 14a7 7 0 0 0 0-14zM10.9 7h2.2v4.5l3.3 2-1.1 1.9-4.4-2.6z',
  layers: 'M12 3l10 5.5-10 5.5L2 8.5zM4.2 12.2 12 16.5l7.8-4.3 2.2 1.2-10 5.6-10-5.6z',
  menu: 'M3 5.4h18v2.4H3zM3 10.8h18v2.4H3zM3 16.2h18v2.4H3z',
  plus: 'M10.75 4h2.5v6.75H20v2.5h-6.75V20h-2.5v-6.75H4v-2.5h6.75z',
  dot: 'M12 7.6a4.4 4.4 0 1 1 0 8.8a4.4 4.4 0 0 1 0-8.8z',
  flag: 'M5.5 2.5h2.2v19H5.5zM7.7 3.6h11.6l-3 4.3 3 4.3H7.7z',
} as const;

export type GlyphName = keyof typeof GLYPH;

export function Glyph({ name, size = 24, color = C.ink, title }: { name: GlyphName; size?: number; color?: string; title?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} style={{ display: 'block', flexShrink: 0 }}>
      <path d={GLYPH[name]} fill={color} fillRule="evenodd" />
    </svg>
  );
}

// Sign plates. One meaning per plate: the triangle is only for hazards and cautions,
// priority is a red square that loses intensity, and every state has its own pictogram.

type Plate = { shape: 'square' | 'triangle'; fill: string; glyph: GlyphName; ink: string; stroke?: string };

export type SignKind =
  | PlaceKind
  | 'caution'
  | 'sos'
  | 'gps'
  | 'server'
  | 'offline'
  | 'alta'
  | 'media'
  | 'baja'
  | 'unassigned'
  | 'received'
  | 'dispatched'
  | 'onsite'
  | 'closed'
  | 'confirmed'
  | 'pending'
  | 'info';

const PLATES: Record<SignKind, Plate> = {
  kit: { shape: 'square', fill: C.green, glyph: 'cross', ink: C.white },
  auxilio: { shape: 'square', fill: C.green, glyph: 'aid', ink: C.white },
  riesgo: { shape: 'triangle', fill: C.yellow, glyph: 'bang', ink: C.ink },
  caution: { shape: 'triangle', fill: C.yellow, glyph: 'bang', ink: C.ink },
  acceso: { shape: 'square', fill: C.blue, glyph: 'door', ink: C.white },
  mirador: { shape: 'square', fill: C.blue, glyph: 'binoculars', ink: C.white },
  senal: { shape: 'square', fill: C.ink, glyph: 'post', ink: C.white },
  sos: { shape: 'square', fill: C.red, glyph: 'person', ink: C.white },
  gps: { shape: 'square', fill: C.blue, glyph: 'pin', ink: C.white },
  server: { shape: 'square', fill: C.ink, glyph: 'server', ink: C.white },
  offline: { shape: 'square', fill: C.yellow, glyph: 'server', ink: C.ink },
  alta: { shape: 'square', fill: C.red, glyph: 'bang', ink: C.white },
  media: { shape: 'square', fill: C.white, glyph: 'bang', ink: C.red, stroke: C.red },
  baja: { shape: 'square', fill: C.white, glyph: 'dot', ink: C.ink, stroke: C.ink },
  // The SOS plate filled is someone asking for help; outlined, nobody has taken it yet.
  unassigned: { shape: 'square', fill: C.white, glyph: 'person', ink: C.red, stroke: C.red },
  received: { shape: 'square', fill: C.blue, glyph: 'profile', ink: C.white },
  dispatched: { shape: 'square', fill: C.blue, glyph: 'arrow', ink: C.white },
  onsite: { shape: 'square', fill: C.blue, glyph: 'flag', ink: C.white },
  closed: { shape: 'square', fill: C.green, glyph: 'check', ink: C.white },
  confirmed: { shape: 'square', fill: C.green, glyph: 'check', ink: C.white },
  pending: { shape: 'square', fill: C.yellow, glyph: 'clock', ink: C.ink },
  info: { shape: 'square', fill: C.blue, glyph: 'info', ink: C.white },
};

export const PRIORITY_SIGN: Record<Priority, SignKind> = { alta: 'alta', media: 'media', baja: 'baja' };
/** Priority as size on maps, so it reads without colour. */
export const PRIORITY_SIZE: Record<Priority, number> = { alta: 30, media: 25, baja: 20 };

export function statusSign(status: Status, assigned: boolean): SignKind {
  if (!assigned) return 'unassigned';
  if (status === 'nueva' || status === 'recibido') return 'received';
  if (status === 'despachado') return 'dispatched';
  if (status === 'en_sitio') return 'onsite';
  return 'closed';
}

/** A sign plate as an SVG group, for use inside a map overlay. */
export function SignShape({ kind, size, x = 0, y = 0 }: { kind: SignKind; size: number; x?: number; y?: number }) {
  const p = PLATES[kind];
  const s = size / 24;
  const border = size >= 22;
  if (p.shape === 'triangle') {
    return (
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <path d="M12 2.2 22.6 20.8H1.4Z" fill={p.fill} stroke={C.ink} strokeWidth={1.7} strokeLinejoin="round" />
        <g transform="translate(7.2 8.4) scale(0.4)">
          <path d={GLYPH[p.glyph]} fill={p.ink} fillRule="evenodd" />
        </g>
      </g>
    );
  }
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {p.stroke ? (
        <rect x="1" y="1" width="22" height="22" rx="2.5" fill={p.fill} stroke={p.stroke} strokeWidth="2" />
      ) : (
        <rect width="24" height="24" rx="3" fill={p.fill} />
      )}
      {border && !p.stroke ? <rect x="1.7" y="1.7" width="20.6" height="20.6" rx="1.8" fill="none" stroke={C.white} strokeWidth="1" /> : null}
      <g transform="translate(4.3 4.3) scale(0.642)">
        <path d={GLYPH[p.glyph]} fill={p.ink} fillRule="evenodd" />
      </g>
    </g>
  );
}

export function Sign({ kind, size = 32, title }: { kind: SignKind; size?: number; title?: string }) {
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} style={{ display: 'block', flexShrink: 0 }}>
      <SignShape kind={kind} size={size} />
    </svg>
  );
}

const SHEET: { kind: SignKind; label: string }[] = [
  { kind: 'kit', label: 'Kit médico' },
  { kind: 'auxilio', label: 'Auxilio' },
  { kind: 'riesgo', label: 'Zona de riesgo' },
  { kind: 'acceso', label: 'Acceso' },
  { kind: 'mirador', label: 'Mirador' },
  { kind: 'senal', label: 'Señal' },
  { kind: 'sos', label: 'SOS' },
  { kind: 'alta', label: 'Prioridad alta' },
  { kind: 'media', label: 'Media' },
  { kind: 'baja', label: 'Baja' },
  { kind: 'unassigned', label: 'Sin asignar' },
  { kind: 'received', label: 'Recibido' },
  { kind: 'dispatched', label: 'Despachado' },
  { kind: 'onsite', label: 'En sitio' },
  { kind: 'closed', label: 'Cerrado' },
  { kind: 'pending', label: 'Sin confirmar' },
  { kind: 'offline', label: 'Sin servidor' },
];

const UI_GLYPHS: GlyphName[] = ['home', 'map', 'book', 'bell', 'clipboard', 'profile', 'search', 'team', 'chart', 'doc', 'gear', 'clock', 'layers', 'server', 'pin'];

export function IconSheet() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(70px, 1fr))', gap: 10 }}>
        {SHEET.map((s) => (
          <div key={s.kind} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, fontSize: 11, color: '#55575b', textAlign: 'center' }}>
            <Sign kind={s.kind} size={34} />
            {s.label}
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        {UI_GLYPHS.map((g) => (
          <Glyph key={g} name={g} size={22} />
        ))}
      </div>
    </div>
  );
}
