import type { ReactNode } from 'react';
import { Platform, View } from 'react-native';
import Svg, { G, Path, Polygon } from 'react-native-svg';

import { color } from '@/constants/theme';

/**
 * Faceted icons: straight segments only, 2 dp strokes, mitred joins, like knapped
 * obsidian. No curves, so heads are hexagons and round shapes are octagons.
 */
const PATHS = {
  home: 'M3.5 11.5 12 4l8.5 7.5M5.5 10v10.5h13V10M10 20.5v-6h4v6',
  map: 'M3.5 6.5 9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5-5.5 2.5zM9 4v13.5M15 6.5V20',
  book: 'M3 5.5h7l2 1.5 2-1.5h7V19h-7l-2 1.5-2-1.5H3zM12 7v13.5',
  bell: 'M5.5 17h13L17 14.5V10l-5-4.5L7 10v4.5zM10 20h4M12 5.5V3.5',
  clipboard: 'M8 4.5h8l1 2H7zM6.5 6.5H5v14h14v-14h-1.5M8.5 11h7M8.5 15h4.5',
  profile: 'M12 3.5l3 1.75v3.5L12 10.5 9 8.75v-3.5zM4.5 20.5 7 14.5h10l2.5 6',
  search: 'M8 4h5l3 3v5l-3 3H8l-3-3V7zM15.5 15.5 20 20',
  team: 'M9 4l2.6 1.5v3L9 10 6.4 8.5v-3zM3 20l2-5h8l2 5M16.5 6l2 1.2v2.6l-2 1.2M17 14l2.5.5 1.5 5',
  doc: 'M6 3.5h8l4 4v13H6zM14 3.5v4h4M9 12h6M9 16h4',
  gear: 'M10 3h4l1 2.5 2.5 1L20 5.5 21 9l-2 1.8v2.4L21 15l-1 3.5-2.5-1-2.5 1L14 21h-4l-1-2.5-2.5-1L4 18.5 3 15l2-1.8v-2.4L3 9l1-3.5 2.5 1L9 5.5zM12 9.5l2.5 2.5-2.5 2.5L9.5 12z',
  clock: 'M8.5 3.5h7l5 5v7l-5 5h-7l-5-5v-7zM12 7.5V12l3 2',
  pin: 'M12 21 6.5 10 9 4h6l2.5 6zM12 7.5l2 2-2 2-2-2z',
  crosshair: 'M12 6l6 6-6 6-6-6zM12 2.5V6M12 18v3.5M2.5 12H6M18 12h3.5',
  server: 'M4 5h16v6H4zM4 13h16v6H4zM7 8h2M7 16h2',
  layers: 'M12 4 21 9l-9 5-9-5zM3 13.5l9 5 9-5',
  arrow: 'M4 12h15M13.5 6.5 19 12l-5.5 5.5',
  back: 'M20 12H5M10.5 6.5 5 12l5.5 5.5',
  chevron: 'M9 5.5l6.5 6.5L9 18.5',
  chevronDown: 'M5.5 9l6.5 6.5L18.5 9',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  close: 'M6 6l12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  alert: 'M12 3.5 21 19.5H3zM12 9.5v5M12 16.5v1.5',
  info: 'M8.5 3.5h7l5 5v7l-5 5h-7l-5-5v-7zM12 11v5.5M12 7.5V9',
  confirmed: 'M8.5 3.5h7l5 5v7l-5 5h-7l-5-5v-7zM8 12.5l3 3 5.5-6',
  error: 'M8.5 3.5h7l5 5v7l-5 5h-7l-5-5v-7zM12 7.5v5.5M12 15.5V17',
  cancel: 'M8.5 3.5h7l5 5v7l-5 5h-7l-5-5v-7zM9.5 9.5l5 5M14.5 9.5l-5 5',
  diamond: 'M12 4l8 8-8 8-8-8z',
  kit: 'M7 3.5h10l3.5 3.5v10L17 20.5H7L3.5 17V7zM12 8v8M8 12h8',
  senal: 'M12 21V3M12 5h6l2.5 2.5L18 10h-6M12 12.5H6l-2.5 2.5L6 17.5h6',
  acceso: 'M5 20V7l7-3.5L19 7v13M9 20v-7h6v7',
  mirador: 'M2.5 12 12 6l9.5 6-9.5 6zM12 9.5l2.5 2.5-2.5 2.5L9.5 12z',
  auxilio: 'M9 3.5l2.5 1.5v3L9 9.5 6.5 8V5zM3.5 20.5 5.5 15h7l2 5.5M18 9v6M15 12h6',
  referencia: 'M4 20.5h16M7.5 20.5 12 8l4.5 12.5M12 8V3.5',
  ruta: 'M5 20.5 9 14h6l4-6.5M3 20.5h4M19 7.5V3.5',
  download: 'M12 3.5v11M7 10l5 5 5-5M4.5 20h15',
  refresh: 'M20 4.5V10h-5.5M19.5 10 16 5H8l-4 7 4 7h8l3.5-5',
  compass: 'M8.5 3.5h7l5 5v7l-5 5h-7l-5-5v-7zM15 9l-1.8 4.2L9 15l1.8-4.2z',
  navigation: 'M12 3l7.5 17L12 16l-7.5 4z',
  bookmark: 'M6 3.5h12v17l-6-4.5-6 4.5z',
  water: 'M12 3l6 8.5v4L15 20H9l-3-4.5v-4z',
  battery: 'M3 7.5h15.5v9H3zM18.5 10.5H21v3h-2.5M6 10.5v3M9 10.5v3',
  weather: 'M6.5 18.5h11.5l3-3V13l-2.5-2.5H17l-2.5-3.5h-4L8 10H6l-3 3v2.5z',
  folder: 'M3.5 5.5h6l2 2.5h9v11.5h-17z',
  shield: 'M12 3l7.5 3v6.5L16 18l-4 3-4-3-3.5-5.5V6z',
  lock: 'M5.5 10.5h13v10h-13zM8 10.5V7l2-3h4l2 3v3.5M12 14v3',
  flag: 'M5.5 21V3.5M5.5 4h12l-3 4.5 3 4.5h-12',
  corner: 'M5 4v9h14M14.5 8.5 19 13l-4.5 4.5',
  image: 'M3.5 5h17v14h-17zM3.5 16l5-5 4 4 3-3 5 5M15.5 7.5l1.5 1.5-1.5 1.5L14 9z',
  signal: 'M12 10v11M8 21h8M8.5 6.5 12 10l3.5-3.5M5 3l7 7 7-7',
  wifiOff: 'M3 3l18 18M5 9.5 12 5l7 4.5M8 13l4-2.5 4 2.5M11 17h2',
  trash: 'M4.5 6.5h15M9 6.5V4h6v2.5M6.5 6.5l1 14h9l1-14M10 10v7M14 10v7',
  logout: 'M14 4.5H5v15h9M10 12h11M17 8l4 4-4 4',
  edit: 'M4 20l1-5L15.5 4.5l4 4L9 19zM13 7l4 4',
  bluetooth: 'M6.5 7.5l11 9-5.5 4.5V3l5.5 4.5-11 9',
  pinOff: 'M12 21 6.5 10 9 4h6l2.5 6zM3.5 20.5 20.5 3.5',
  hills: 'M2.5 18.5 8.5 9l4 6 3-4 6 7.5z',
} as const;

export type IconName = keyof typeof PATHS;

/**
 * Accessibility props for an SVG: a label when it means something on its own, hidden
 * otherwise. The web build gets the DOM attribute; Android gets its own prop.
 */
export function svgA11y(label?: string) {
  if (label) return { accessible: true, accessibilityLabel: label };
  return Platform.OS === 'web' ? { 'aria-hidden': true } : { importantForAccessibility: 'no-hide-descendants' as const };
}

/**
 * Sized box around a standalone SVG. On the web build a bare <svg> is painted under
 * absolutely placed siblings, such as the cut shape behind a lava button; a View keeps
 * it in paint order. On Android it changes nothing.
 */
function Layer({ size, children }: { size: number; children: ReactNode }) {
  return <View style={{ width: size, height: size }}>{children}</View>;
}

export function Icon({
  name,
  size = 24,
  tint = color.textPrimary,
  weight = 2,
  label,
}: {
  name: IconName;
  size?: number;
  tint?: string;
  weight?: number;
  /** Only for icons that carry meaning on their own; decorative icons stay silent. */
  label?: string;
}) {
  return (
    <Layer size={size}>
      <Svg width={size} height={size} viewBox="0 0 24 24" {...svgA11y(label)}>
        <Path
          d={PATHS[name]}
          fill="none"
          stroke={tint}
          strokeWidth={weight}
          strokeLinecap="square"
          strokeLinejoin="miter"
          strokeMiterlimit={8}
        />
      </Svg>
    </Layer>
  );
}

/** Kinds of park points, as the content pack and the catalog name them. */
export type PlaceKind = 'kit' | 'auxilio' | 'riesgo' | 'acceso' | 'mirador' | 'referencia' | 'senal' | 'otro' | 'ruta';

const PLACE_ICON: Record<PlaceKind, IconName> = {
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

export function placeIcon(kind: string): IconName {
  return PLACE_ICON[kind as PlaceKind] ?? 'diamond';
}

/**
 * Place tile: a small cut square. Help points (kit, aid) are light tiles with an
 * obsidian edge, wayfinding is solid obsidian, risk zones are sulfur, so the three
 * families read apart even at 16 dp.
 */
export function PlaceTileShape({ kind, size, x = 0, y = 0 }: { kind: string; size: number; x?: number; y?: number }) {
  const k = size * 0.26;
  const help = kind === 'kit' || kind === 'auxilio';
  const risk = kind === 'riesgo';
  const fill = risk ? color.sulfur : help ? color.surface : color.slab;
  const ink = risk || help ? color.slab : color.surface;
  const points = `0,0 ${size - k},0 ${size},${k} ${size},${size} ${k},${size} 0,${size - k}`;
  return (
    <G transform={`translate(${x} ${y})`}>
      <Polygon points={points} fill={fill} stroke={help ? color.slab : undefined} strokeWidth={help ? 1.6 : 0} strokeLinejoin="miter" />
      <G transform={`translate(${size * 0.16} ${size * 0.16}) scale(${(size * 0.68) / 24})`}>
        <Path
          d={PATHS[placeIcon(kind)]}
          fill="none"
          stroke={ink}
          strokeWidth={help ? 2.8 : 2.4}
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
      </G>
    </G>
  );
}

/** A place tile on its own, for lists and legends. */
export function PlaceTile({ kind, size = 24 }: { kind: string; size?: number }) {
  return (
    <Layer size={size}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} {...svgA11y()}>
        <PlaceTileShape kind={kind} size={size} />
      </Svg>
    </Layer>
  );
}

/** Small diamond used as a marker for new or pending things (sulfur) and emergencies (lava). */
export function Diamond({ size = 12, fill, stroke }: { size?: number; fill: string; stroke?: string }) {
  const h = size / 2;
  return (
    <Layer size={size}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} {...svgA11y()}>
        <Polygon
          points={`${h},0.75 ${size - 0.75},${h} ${h},${size - 0.75} 0.75,${h}`}
          fill={fill}
          stroke={stroke}
          strokeWidth={stroke ? 1.5 : 0}
        />
      </Svg>
    </Layer>
  );
}
