import { useState, type CSSProperties, type ReactNode } from 'react';

import { clean } from '../../shared/rn';
import { useMeasure } from '../../shared/viewport';

/**
 * Cut (chamfered) corners, the knapped edge of obsidian. React Native has no cut
 * corners, so the shape is an SVG polygon drawn behind the content from the measured
 * size (onLayout in the app). The top-right and bottom-left corners are cut.
 */

type Corners = 'flake' | 'top' | 'all';

function polygon(w: number, h: number, c: number, corners: Corners): string {
  const k = Math.min(c, w / 2, h / 2);
  if (corners === 'top') return `${k},0 ${w - k},0 ${w},${k} ${w},${h} 0,${h} 0,${k}`;
  if (corners === 'all') return `${k},0 ${w - k},0 ${w},${k} ${w},${h - k} ${w - k},${h} ${k},${h} 0,${h - k} 0,${k}`;
  return `0,0 ${w - k},0 ${w},${k} ${w},${h} ${k},${h} 0,${h - k}`;
}

function Shape({ w, h, cut, corners, fill, stroke }: { w: number; h: number; cut: number; corners: Corners; fill: string; stroke?: string }) {
  if (!w || !h) return null;
  return (
    <svg width={w} height={h} style={{ position: 'absolute', inset: 0, display: 'block', pointerEvents: 'none' }} aria-hidden>
      <polygon points={polygon(w, h, cut, corners)} fill={fill} stroke={stroke} strokeWidth={stroke ? 1.5 : 0} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

const BASE: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  position: 'relative',
  boxSizing: 'border-box',
  flexShrink: 0,
  minWidth: 0,
};

export function Cut({
  fill,
  stroke,
  cut = 12,
  corners = 'flake',
  style,
  children,
  label,
  role,
}: {
  fill: string;
  stroke?: string;
  cut?: number;
  corners?: Corners;
  style?: CSSProperties;
  children?: ReactNode;
  label?: string;
  role?: 'region' | 'status';
}) {
  const [ref, size] = useMeasure<HTMLDivElement>();
  return (
    <div ref={ref} style={{ ...BASE, ...clean(style) }} aria-label={label} role={role}>
      <Shape w={size.width} h={size.height} cut={cut} corners={corners} fill={fill} stroke={stroke} />
      <div style={{ ...BASE, flex: 1, flexDirection: (style?.flexDirection as CSSProperties['flexDirection']) ?? 'column', alignItems: style?.alignItems, justifyContent: style?.justifyContent, gap: style?.gap }}>
        {children}
      </div>
    </div>
  );
}

export function CutPress({
  fill,
  pressedFill,
  stroke,
  cut = 8,
  corners = 'flake',
  style,
  children,
  label,
}: {
  fill: string;
  pressedFill?: string;
  stroke?: string;
  cut?: number;
  corners?: Corners;
  style?: CSSProperties;
  children?: ReactNode;
  label: string;
}) {
  const [ref, size] = useMeasure<HTMLButtonElement>();
  const [pressed, setPressed] = useState(false);
  return (
    <button
      ref={ref}
      type="button"
      className="rn-press"
      aria-label={label}
      onPointerDown={() => setPressed(true)}
      onPointerUp={() => setPressed(false)}
      onPointerLeave={() => setPressed(false)}
      style={{ ...BASE, border: 0, padding: 0, background: 'none', cursor: 'pointer', font: 'inherit', color: 'inherit', textAlign: 'inherit', ...clean(style) }}
    >
      <Shape w={size.width} h={size.height} cut={cut} corners={corners} fill={pressed && pressedFill ? pressedFill : fill} stroke={stroke} />
      <span style={{ ...BASE, flex: 1, flexDirection: (style?.flexDirection as CSSProperties['flexDirection']) ?? 'row', alignItems: style?.alignItems ?? 'center', justifyContent: style?.justifyContent ?? 'center', gap: style?.gap }}>
        {children}
      </span>
    </button>
  );
}
