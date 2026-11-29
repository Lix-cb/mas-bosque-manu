import type { CSSProperties } from 'react';

/**
 * Proposal A · Señal. Safety signage colours of NOM-003-SEGOB on aluminium white.
 * Colour carries meaning only: red emergency, yellow precaution or not confirmed,
 * green safe or confirmed, blue information. Ink panels hold the chrome.
 */
export const C = {
  white: '#FFFFFF',
  plate: '#F2F2EF',
  ink: '#141517',
  ink2: '#45484D',
  ink3: '#63666B',
  line: '#D6D7D2',
  lineStrong: '#B9BAB5',
  red: '#C8102E',
  redPressed: '#A30C24',
  redTint: '#FBE8EB',
  yellow: '#FFCD00',
  yellowTint: '#FFF4C2',
  green: '#007A33',
  greenTint: '#E2F1E7',
  blue: '#0057B8',
  blueTint: '#E2ECF8',
  onRed: '#FFE9EC',
  onInk: '#C9CBCF',
};

export const FONT = '"Overpass Dot", "Overpass", "Segoe UI", system-ui, sans-serif';

/** One family on a strict six-step scale (sp). */
export const T: Record<'display' | 'headline' | 'title' | 'body' | 'label' | 'caption', CSSProperties> = {
  display: { fontFamily: FONT, fontSize: 40, lineHeight: '42px', fontWeight: 900, letterSpacing: '-0.01em' },
  headline: { fontFamily: FONT, fontSize: 28, lineHeight: '32px', fontWeight: 800, letterSpacing: '-0.01em' },
  title: { fontFamily: FONT, fontSize: 20, lineHeight: '26px', fontWeight: 800 },
  body: { fontFamily: FONT, fontSize: 16, lineHeight: '22px', fontWeight: 400 },
  label: { fontFamily: FONT, fontSize: 14, lineHeight: '18px', fontWeight: 700 },
  caption: { fontFamily: FONT, fontSize: 12, lineHeight: '16px', fontWeight: 600 },
};

export const NUM: CSSProperties = { fontVariantNumeric: 'tabular-nums' };

/** Sign plates have small corners. */
export const RADIUS = 4;
