import { StyleSheet, type StyleProp, type TextStyle } from 'react-native';

/**
 * Caldera: the volcanic materials of Bosque La Primavera. Pale jal (pumice) for
 * everything calm, one obsidian slab for the alert that needs a person now, lava for
 * what nobody has taken yet, sulfur for what is pending, and the turquoise of the hot
 * springs for what is confirmed, assigned to you and positions.
 */
export const color = {
  // Jal: ground, surfaces and rules
  background: '#E5E3DE',
  surface: '#F1F0EC',
  surfaceSoft: '#D4D1C9',
  border: '#C4C0B6',
  divider: '#D4D1C9',

  // Obsidian slab
  slab: '#131416',
  slabRaised: '#22252A',
  slabLine: '#3A3D43',
  onSlab: '#ECEBE7',
  onSlabMuted: '#ABACA8',
  headerNavy: '#131416',
  headerCard: '#22252A',
  textOnDark: '#ECEBE7',
  textOnDarkMuted: '#ABACA8',

  // Ink
  textPrimary: '#18191B',
  textBody: '#18191B',
  textSecondary: '#46484C',
  textMuted: '#5A5C60',
  textOnPrimary: '#FFFFFF',

  // Materials with meaning
  lava: '#CF3519',
  lavaPressed: '#AD2911',
  lavaText: '#A92911',
  sulfur: '#E8B908',
  sulfurPressed: '#D6AA06',
  sulfurText: '#6E5500',
  thermal: '#0B6B5F',
  thermalBright: '#34C3AD',

  // Roles used across the screens
  primary: '#131416',
  primaryDeep: '#18191B',
  primaryPressed: '#2B2E33',
  danger: '#CF3519',
  dangerText: '#A92911',
  dangerSurface: '#F2DCD5',
  dangerBorder: '#DDA595',
  warning: '#6E5500',
  warningSurface: '#F0E3AE',
  warningBorder: '#D9C26A',
  success: '#0B6B5F',
  successSurface: '#D5E0DB',
  successBorder: '#9DBDB4',
  infoSurface: '#F1F0EC',
  infoBorder: '#C4C0B6',
  neutralSurface: '#D4D1C9',

  // Plans and the frame of the offline map while it loads
  mapFill: '#E1DED7',
  mapFillSoft: '#D4D1C9',
  mapTrack: '#131416',
  mapPath: '#F1F0EC',
  mapStart: '#0B6B5F',
  mapEnd: '#CF3519',
} as const;

export type ColorToken = keyof typeof color;

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;

/**
 * Square corners everywhere. Only the obsidian slab, lava actions and map tiles get a
 * cut (chamfered) corner, drawn by `components/cut.tsx`.
 */
export const radius = { sm: 0, md: 0, lg: 0, pill: 0 } as const;
export const cut = { slab: 16, action: 10, small: 8 } as const;
export const iconSize = { sm: 20, md: 24, lg: 32 } as const;

export const screenPadding = 18;
export const controlHeight = 52;
export const minTouchTarget = 48;

/**
 * Geologica (SIL Open Font License), bundled in `assets/fonts` and loaded in the root
 * layout. Android needs one file per style, so each weight is its own family and the
 * sharp-terminal cuts are separate files used for titles and large figures.
 */
export const fonts = {
  regular: 'Geologica-Regular',
  medium: 'Geologica-Medium',
  semibold: 'Geologica-SemiBold',
  bold: 'Geologica-Bold',
  extrabold: 'Geologica-ExtraBold',
  sharpBold: 'Geologica-SharpBold',
  sharpExtrabold: 'Geologica-SharpExtraBold',
} as const;

export const fontFiles = {
  [fonts.regular]: require('../../assets/fonts/Geologica-Regular.ttf'),
  [fonts.medium]: require('../../assets/fonts/Geologica-Medium.ttf'),
  [fonts.semibold]: require('../../assets/fonts/Geologica-SemiBold.ttf'),
  [fonts.bold]: require('../../assets/fonts/Geologica-Bold.ttf'),
  [fonts.extrabold]: require('../../assets/fonts/Geologica-ExtraBold.ttf'),
  [fonts.sharpBold]: require('../../assets/fonts/Geologica-SharpBold.ttf'),
  [fonts.sharpExtrabold]: require('../../assets/fonts/Geologica-SharpExtraBold.ttf'),
};

const SHARP = new Set<string>([fonts.sharpBold, fonts.sharpExtrabold]);

function familyFor(weight: TextStyle['fontWeight'], sharp: boolean): string {
  const value = weight === 'bold' ? 700 : weight === 'normal' || weight === undefined ? 400 : Number(weight);
  if (value >= 800) return sharp ? fonts.sharpExtrabold : fonts.extrabold;
  if (value >= 700) return sharp ? fonts.sharpBold : fonts.bold;
  if (value >= 600) return fonts.semibold;
  if (value >= 500) return fonts.medium;
  return fonts.regular;
}

/**
 * Turns a `fontWeight` in a style into the matching Geologica file. A bundled font has
 * no bold of its own, so leaving `fontWeight` in place would make Android fake it.
 */
export function resolveFont(style: StyleProp<TextStyle>): TextStyle {
  const flat = StyleSheet.flatten(style) ?? {};
  if (flat.fontWeight === undefined) return flat;
  const sharp = SHARP.has(String(flat.fontFamily));
  const { fontWeight, ...rest } = flat;
  return { ...rest, fontFamily: familyFor(fontWeight, sharp) };
}

type Variant =
  | 'hero'
  | 'display'
  | 'title'
  | 'section'
  | 'subtitle'
  | 'body'
  | 'bodyStrong'
  | 'support'
  | 'label'
  | 'caption'
  | 'overline'
  | 'button';

/**
 * Six steps: 44 (folio and large figures), 28 (titles and ages), 19, 16 (body), 14
 * (labels and supporting text) and 12.5 (captions). Sizes are in sp.
 */
export const typography: Record<Variant, TextStyle> = {
  hero: { fontFamily: fonts.sharpExtrabold, fontSize: 44, lineHeight: 48, letterSpacing: -0.9 },
  display: { fontFamily: fonts.sharpBold, fontSize: 28, lineHeight: 33, letterSpacing: -0.4 },
  title: { fontFamily: fonts.sharpBold, fontSize: 28, lineHeight: 33, letterSpacing: -0.4 },
  section: { fontFamily: fonts.semibold, fontSize: 19, lineHeight: 25 },
  subtitle: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 23 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 23 },
  support: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 19 },
  caption: { fontFamily: fonts.medium, fontSize: 12.5, lineHeight: 17 },
  overline: { fontFamily: fonts.semibold, fontSize: 12.5, lineHeight: 17, letterSpacing: 0.2 },
  button: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 20 },
};

/** Tabular figures for ages, times and counts that change in place. */
export const tabular: TextStyle = { fontVariant: ['tabular-nums'] };

/** Flat world: depth comes from the obsidian slab and the jal tones, not from shadows. */
export const elevation = {
  card: {},
} as const;
