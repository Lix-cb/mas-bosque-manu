import type { CSSProperties } from 'react';

/**
 * Faceted icons: straight segments only, 2 px strokes, mitred joins, like knapped
 * obsidian. The same drawings as in the phone apps. Each icon is exported under the
 * name the pages already use, with the same props (size, color, strokeWidth).
 */
const PATHS = {
  home: 'M3.5 11.5 12 4l8.5 7.5M5.5 10v10.5h13V10M10 20.5v-6h4v6',
  map: 'M3.5 6.5 9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5-5.5 2.5zM9 4v13.5M15 6.5V20',
  book: 'M3 5.5h7l2 1.5 2-1.5h7V19h-7l-2 1.5-2-1.5H3zM12 7v13.5',
  bell: 'M5.5 17h13L17 14.5V10l-5-4.5L7 10v4.5zM10 20h4M12 5.5V3.5',
  team: 'M9 4l2.6 1.5v3L9 10 6.4 8.5v-3zM3 20l2-5h8l2 5M16.5 6l2 1.2v2.6l-2 1.2M17 14l2.5.5 1.5 5',
  chart: 'M4 20.5h16M7 17v-5M11 17V7.5M15 17v-7M19 17V5',
  doc: 'M6 3.5h8l4 4v13H6zM14 3.5v4h4M9 12h6M9 16h4',
  gear: 'M10 3h4l1 2.5 2.5 1L20 5.5 21 9l-2 1.8v2.4L21 15l-1 3.5-2.5-1-2.5 1L14 21h-4l-1-2.5-2.5-1L4 18.5 3 15l2-1.8v-2.4L3 9l1-3.5 2.5 1L9 5.5zM12 9.5l2.5 2.5-2.5 2.5L9.5 12z',
  clock: 'M8.5 3.5h7l5 5v7l-5 5h-7l-5-5v-7zM12 7.5V12l3 2',
  pin: 'M12 21 6.5 10 9 4h6l2.5 6zM12 7.5l2 2-2 2-2-2z',
  crosshair: 'M12 6l6 6-6 6-6-6zM12 2.5V6M12 18v3.5M2.5 12H6M18 12h3.5',
  server: 'M4 5h16v6H4zM4 13h16v6H4zM7 8h2M7 16h2',
  search: 'M8 4h5l3 3v5l-3 3H8l-3-3V7zM15.5 15.5 20 20',
  arrow: 'M4 12h15M13.5 6.5 19 12l-5.5 5.5',
  back: 'M20 12H5M10.5 6.5 5 12l5.5 5.5',
  chevron: 'M9 5.5l6.5 6.5L9 18.5',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  close: 'M6 6l12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  menu: 'M4 7h16M4 12h16M4 17h10',
  alert: 'M12 3.5 21 19.5H3zM12 9.5v5M12 16.5v1.5',
  info: 'M8.5 3.5h7l5 5v7l-5 5h-7l-5-5v-7zM12 11v5.5M12 7.5V9',
  confirmed: 'M8.5 3.5h7l5 5v7l-5 5h-7l-5-5v-7zM8 12.5l3 3 5.5-6',
  error: 'M8.5 3.5h7l5 5v7l-5 5h-7l-5-5v-7zM12 7.5v5.5M12 15.5V17',
  kit: 'M7 3.5h10l3.5 3.5v10L17 20.5H7L3.5 17V7zM12 8v8M8 12h8',
  senal: 'M12 21V3M12 5h6l2.5 2.5L18 10h-6M12 12.5H6l-2.5 2.5L6 17.5h6',
  acceso: 'M5 20V7l7-3.5L19 7v13M9 20v-7h6v7',
  mirador: 'M2.5 12 12 6l9.5 6-9.5 6zM12 9.5l2.5 2.5-2.5 2.5L9.5 12z',
  auxilio: 'M9 3.5l2.5 1.5v3L9 9.5 6.5 8V5zM3.5 20.5 5.5 15h7l2 5.5M18 9v6M15 12h6',
  referencia: 'M4 20.5h16M7.5 20.5 12 8l4.5 12.5M12 8V3.5',
  ruta: 'M5 20.5 9 14h6l4-6.5M3 20.5h4M19 7.5V3.5',
  diamond: 'M12 4l8 8-8 8-8-8z',
  download: 'M12 3.5v11M7 10l5 5 5-5M4.5 20h15',
  refresh: 'M20 4.5V10h-5.5M19.5 10 16 5H8l-4 7 4 7h8l3.5-5',
  compass: 'M8.5 3.5h7l5 5v7l-5 5h-7l-5-5v-7zM15 9l-1.8 4.2L9 15l1.8-4.2z',
  water: 'M12 3l6 8.5v4L15 20H9l-3-4.5v-4z',
  battery: 'M3 7.5h15.5v9H3zM18.5 10.5H21v3h-2.5M6 10.5v3M9 10.5v3',
  weather: 'M6.5 18.5h11.5l3-3V13l-2.5-2.5H17l-2.5-3.5h-4L8 10H6l-3 3v2.5z',
  folder: 'M3.5 5.5h6l2 2.5h9v11.5h-17z',
  shield: 'M12 3l7.5 3v6.5L16 18l-4 3-4-3-3.5-5.5V6z',
  lock: 'M5.5 10.5h13v10h-13zM8 10.5V7l2-3h4l2 3v3.5M12 14v3',
  key: 'M8 7.5l3.5 3.5L8 14.5 4.5 11zM11.5 11H21M17 11v3.5M19.5 11v2.5',
  trash: 'M4.5 6.5h15M9 6.5V4h6v2.5M6.5 6.5l1 14h9l1-14M10 10v7M14 10v7',
  edit: 'M4 20l1-5L15.5 4.5l4 4L9 19zM13 7l4 4',
  send: 'M3.5 11.5 20.5 4 13 20.5l-2.5-6.5zM10.5 14 20.5 4',
  inbox: 'M3.5 13.5 6.5 5h11l3 8.5v6h-17zM3.5 13.5h5l1.5 2.5h4l1.5-2.5h5',
  wifi: 'M3 9l9-5 9 5M6 12.5l6-3.5 6 3.5M9.5 16l2.5-1.5 2.5 1.5M12 19.5v.5',
  userCheck: 'M10 3.5l3 1.75v3.5L10 10.5 7 8.75v-3.5zM3 20.5 5.5 14.5h9l1 2.5M15.5 18l2 2 4-4.5',
  userX: 'M10 3.5l3 1.75v3.5L10 10.5 7 8.75v-3.5zM3 20.5 5.5 14.5h9l1 2.5M16 15.5l4.5 4.5M20.5 15.5 16 20',
  logout: 'M14 4.5H5v15h9M10 12h11M17 8l4 4-4 4',
  layers: 'M12 4 21 9l-9 5-9-5zM3 13.5l9 5 9-5',
} as const;

export type IconName = keyof typeof PATHS;

type IconProps = {
  size?: number;
  color?: string;
  strokeWidth?: number;
  className?: string;
  style?: CSSProperties;
  /** Only for icons that carry meaning on their own; decorative ones stay hidden. */
  title?: string;
  'aria-hidden'?: boolean;
};

export function Icon({ name, size = 20, color = 'currentColor', strokeWidth = 2, className, style, title }: IconProps & { name: IconName }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={className}
      style={{ flex: 'none', display: 'block', ...style }}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <path d={PATHS[name]} fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="square" strokeLinejoin="miter" strokeMiterlimit={8} />
    </svg>
  );
}

export const AlertCircle = (props: IconProps) => <Icon name="error" {...props} />;
export const AlertTriangle = (props: IconProps) => <Icon name="alert" {...props} />;
export const ArrowLeft = (props: IconProps) => <Icon name="back" {...props} />;
export const Battery = (props: IconProps) => <Icon name="battery" {...props} />;
export const Bell = (props: IconProps) => <Icon name="bell" {...props} />;
export const BookOpen = (props: IconProps) => <Icon name="book" {...props} />;
export const ChartColumn = (props: IconProps) => <Icon name="chart" {...props} />;
export const CheckCircle2 = (props: IconProps) => <Icon name="confirmed" {...props} />;
export const Clock = (props: IconProps) => <Icon name="clock" {...props} />;
export const CloudSun = (props: IconProps) => <Icon name="weather" {...props} />;
export const Compass = (props: IconProps) => <Icon name="compass" {...props} />;
export const Crosshair = (props: IconProps) => <Icon name="crosshair" {...props} />;
export const Download = (props: IconProps) => <Icon name="download" {...props} />;
export const Droplet = (props: IconProps) => <Icon name="water" {...props} />;
export const FileText = (props: IconProps) => <Icon name="doc" {...props} />;
export const FolderOpen = (props: IconProps) => <Icon name="folder" {...props} />;
export const Home = (props: IconProps) => <Icon name="home" {...props} />;
export const Inbox = (props: IconProps) => <Icon name="inbox" {...props} />;
export const Info = (props: IconProps) => <Icon name="info" {...props} />;
export const KeyRound = (props: IconProps) => <Icon name="key" {...props} />;
export const Lock = (props: IconProps) => <Icon name="lock" {...props} />;
export const LogOut = (props: IconProps) => <Icon name="logout" {...props} />;
export const Map = (props: IconProps) => <Icon name="map" {...props} />;
export const MapPin = (props: IconProps) => <Icon name="pin" {...props} />;
export const Menu = (props: IconProps) => <Icon name="menu" {...props} />;
export const Pencil = (props: IconProps) => <Icon name="edit" {...props} />;
export const Plus = (props: IconProps) => <Icon name="plus" {...props} />;
export const RotateCw = (props: IconProps) => <Icon name="refresh" {...props} />;
export const Route = (props: IconProps) => <Icon name="ruta" {...props} />;
export const Search = (props: IconProps) => <Icon name="search" {...props} />;
export const Send = (props: IconProps) => <Icon name="send" {...props} />;
export const Server = (props: IconProps) => <Icon name="server" {...props} />;
export const Settings = (props: IconProps) => <Icon name="gear" {...props} />;
export const ShieldCheck = (props: IconProps) => <Icon name="shield" {...props} />;
export const Signpost = (props: IconProps) => <Icon name="senal" {...props} />;
export const Trash2 = (props: IconProps) => <Icon name="trash" {...props} />;
export const TriangleAlert = (props: IconProps) => <Icon name="alert" {...props} />;
export const UserCheck = (props: IconProps) => <Icon name="userCheck" {...props} />;
export const UserX = (props: IconProps) => <Icon name="userX" {...props} />;
export const Users = (props: IconProps) => <Icon name="team" {...props} />;
export const Wifi = (props: IconProps) => <Icon name="wifi" {...props} />;
export const X = (props: IconProps) => <Icon name="close" {...props} />;

/** Kinds of park points, as the panel and the content pack name them. */
const PLACE_ICON: Record<string, IconName> = {
  kit: 'kit',
  auxilio: 'auxilio',
  riesgo: 'alert',
  acceso: 'acceso',
  mirador: 'mirador',
  referencia: 'referencia',
  senal: 'senal',
  otro: 'diamond',
  ruta: 'ruta',
};

/**
 * Place tile: a small cut square. Help points (kit, aid) are light with an obsidian
 * edge, wayfinding is solid obsidian, risk zones are sulfur.
 */
export function PlaceTile({ kind, size = 22, title }: { kind: string; size?: number; title?: string }) {
  const k = size * 0.26;
  const help = kind === 'kit' || kind === 'auxilio';
  const risk = kind === 'riesgo';
  const fill = risk ? 'var(--sulfur)' : help ? 'var(--jal-light)' : 'var(--obsidian)';
  const ink = risk || help ? 'var(--obsidian)' : 'var(--jal-light)';
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} style={{ flex: 'none', display: 'block' }}>
      <polygon
        points={`0,0 ${size - k},0 ${size},${k} ${size},${size} ${k},${size} 0,${size - k}`}
        fill={fill}
        stroke={help ? 'var(--obsidian)' : 'none'}
        strokeWidth={help ? 1.6 : 0}
      />
      <g transform={`translate(${size * 0.16} ${size * 0.16}) scale(${(size * 0.68) / 24})`}>
        <path d={PATHS[PLACE_ICON[kind] ?? 'diamond']} fill="none" stroke={ink} strokeWidth={help ? 2.8 : 2.4} strokeLinecap="square" strokeLinejoin="miter" />
      </g>
    </svg>
  );
}

/** Small diamond: sulfur for pending, lava for emergency, thermal for confirmed. */
export function Diamond({ size = 12, fill, stroke }: { size?: number; fill: string; stroke?: string }) {
  const h = size / 2;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden style={{ flex: 'none', display: 'block' }}>
      <polygon points={`${h},0.75 ${size - 0.75},${h} ${h},${size - 0.75} 0.75,${h}`} fill={fill} stroke={stroke} strokeWidth={stroke ? 1.5 : 0} />
    </svg>
  );
}
