import type { CSSProperties } from 'react';

/**
 * Proposal C · Caldera. The volcanic materials of La Primavera: pale jal (pumice) for
 * everything calm, one obsidian slab for what needs action, lava for emergency,
 * sulfur for what is new or pending, the turquoise of the hot springs for confirmed
 * and position.
 */
export const C = {
  jal: '#E5E3DE',
  jalLight: '#F1F0EC',
  jalDeep: '#D4D1C9',
  jalLine: '#C4C0B6',
  obsidian: '#131416',
  obsidian2: '#22252A',
  obsidianLine: '#3A3D43',
  ink: '#18191B',
  ink2: '#46484C',
  ink3: '#5A5C60',
  onObsidian: '#ECEBE7',
  onObsidian2: '#ABACA8',
  lava: '#CF3519',
  lavaPressed: '#AD2911',
  lavaText: '#A92911',
  sulfur: '#E8B908',
  sulfurText: '#6E5500',
  sulfurTint: '#F0E3AE',
  thermal: '#0B6B5F',
  thermalBright: '#34C3AD',
};

export const FONT = '"Geologica", "Segoe UI", system-ui, sans-serif';
const SHARP: CSSProperties = { fontVariationSettings: '"SHRP" 100' };
const SOFT: CSSProperties = { fontVariationSettings: '"SHRP" 0' };

/** One family; sharp terminals at display sizes, plain at reading sizes. */
export const T: Record<'display' | 'headline' | 'title' | 'body' | 'label' | 'caption', CSSProperties> = {
  display: { fontFamily: FONT, fontSize: 44, lineHeight: '46px', fontWeight: 800, letterSpacing: '-0.02em', ...SHARP },
  headline: { fontFamily: FONT, fontSize: 28, lineHeight: '33px', fontWeight: 700, letterSpacing: '-0.015em', ...SHARP },
  title: { fontFamily: FONT, fontSize: 19, lineHeight: '25px', fontWeight: 600, ...SOFT },
  body: { fontFamily: FONT, fontSize: 16, lineHeight: '23px', fontWeight: 400, ...SOFT },
  label: { fontFamily: FONT, fontSize: 14, lineHeight: '19px', fontWeight: 600, ...SOFT },
  caption: { fontFamily: FONT, fontSize: 12.5, lineHeight: '17px', fontWeight: 500, ...SOFT },
};

export const NUM: CSSProperties = { fontVariantNumeric: 'tabular-nums' };
export const SHARP_NUM: CSSProperties = { ...SHARP, fontVariantNumeric: 'tabular-nums' };
