import type { CSSProperties, ComponentType } from 'react';

export type ScreenId = 'admin' | 'rescuer' | 'visitor';

export const SCREEN_LABEL: Record<ScreenId, string> = {
  admin: 'Administrador',
  rescuer: 'Rescatista',
  visitor: 'Visitante',
};

export const SCREEN_PLATFORM: Record<ScreenId, string> = {
  admin: 'Web · escritorio y tableta',
  rescuer: 'Android · bandeja de alertas',
  visitor: 'Android · inicio',
};

export type Swatch = { name: string; hex: string; role: string };

/** A visual direction: one design system applied to the three products. */
export type Proposal = {
  id: 'a' | 'b' | 'c';
  letter: 'A' | 'B' | 'C';
  name: string;
  /** One line, shown in the matrix. */
  tagline: string;
  /** Short paragraph for the proposal sheet. */
  concept: string;
  decisions: { title: string; body: string }[];
  palette: Swatch[];
  type: { family: string; specimen: string; style: CSSProperties; detail: string };
  /** Icon sheet for the proposal page. */
  Icons: ComponentType;
  screens: Record<ScreenId, ComponentType>;
};
