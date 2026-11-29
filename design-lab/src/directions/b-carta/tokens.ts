import type { CSSProperties } from 'react';

/**
 * Proposal B · Carta. Conventions of the INEGI topographic sheets: paper map sheet,
 * ink linework, relief sepia for the chrome, survey cyan for position and links,
 * survey red for emergency, ochre for what is pending.
 */
export const C = {
  white: '#FFFFFF',
  sheet: '#F4F3EE',
  sheetDeep: '#E9E7DF',
  ink: '#1D1D1B',
  ink2: '#46453F',
  ink3: '#66655D',
  rule: '#DAD8CF',
  ruleStrong: '#B3B0A4',
  sepia: '#8F532A',
  sepiaTint: '#F2E8DE',
  cyan: '#0B6A9A',
  cyanTint: '#E2EFF6',
  red: '#C2361C',
  redPressed: '#9F2A14',
  redTint: '#FAE8E3',
  ochre: '#C8890F',
  ochreText: '#7A5205',
  ochreTint: '#FAF0D7',
};

export const SANS = '"Sofia Sans", "Segoe UI", system-ui, sans-serif';
export const COND = '"Sofia Sans Condensed", "Sofia Sans", "Segoe UI", sans-serif';

export const T: Record<'display' | 'headline' | 'title' | 'body' | 'data' | 'caps' | 'caption', CSSProperties> = {
  /** Only for the SOS word. */
  display: { fontFamily: COND, fontSize: 32, lineHeight: '34px', fontWeight: 800, letterSpacing: '0.02em' },
  headline: { fontFamily: COND, fontSize: 26, lineHeight: '30px', fontWeight: 700 },
  title: { fontFamily: COND, fontSize: 19, lineHeight: '24px', fontWeight: 700 },
  body: { fontFamily: SANS, fontSize: 15, lineHeight: '21px', fontWeight: 400 },
  data: { fontFamily: COND, fontSize: 15, lineHeight: '19px', fontWeight: 600, fontVariantNumeric: 'tabular-nums' },
  /** Spaced capitals, the map's own voice for place names and margin headings. */
  caps: { fontFamily: COND, fontSize: 12.5, lineHeight: '16px', fontWeight: 700, letterSpacing: '0.09em', textTransform: 'uppercase' },
  caption: { fontFamily: SANS, fontSize: 12.5, lineHeight: '17px', fontWeight: 500 },
};

export const NUM: CSSProperties = { fontVariantNumeric: 'tabular-nums' };
