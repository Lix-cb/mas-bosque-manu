import { useState, type CSSProperties, type ReactNode } from 'react';

/**
 * Minimal React Native-like primitives for the lab. They default to the same layout
 * rules as React Native (flex column, no shrink, border-box), so a screen written with
 * them maps one to one onto View / Text / Pressable when it moves to the Expo apps.
 * Only properties React Native supports are used inside the screens.
 */

export type Style = CSSProperties;

const VIEW_BASE: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  flexShrink: 0,
  alignItems: 'stretch',
  position: 'relative',
  boxSizing: 'border-box',
  minWidth: 0,
  minHeight: 0,
  margin: 0,
  padding: 0,
  border: '0 solid transparent',
};

/**
 * Drops undefined entries. React writes them as empty strings, which on a <button>
 * brings back the browser's default border instead of keeping the reset.
 */
export function clean(style: Style | undefined): Style {
  if (!style) return {};
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(style)) if (value !== undefined) out[key] = value;
  return out as Style;
}

export function View({
  style,
  children,
  label,
  role,
}: {
  style?: Style;
  children?: ReactNode;
  /** accessibilityLabel */
  label?: string;
  role?: 'region' | 'list' | 'listitem' | 'banner' | 'navigation' | 'img' | 'status' | 'group' | 'tablist';
}) {
  return (
    <div style={{ ...VIEW_BASE, ...clean(style) }} aria-label={label} role={role}>
      {children}
    </div>
  );
}

/** ScrollView with hidden indicators (showsVerticalScrollIndicator={false}). */
export function Scroll({ style, children, label }: { style?: Style; children?: ReactNode; label?: string }) {
  return (
    <div className="lab-scroll-quiet" style={{ ...VIEW_BASE, flex: 1, overflowY: 'auto', overflowX: 'hidden', ...style }} aria-label={label}>
      {children}
    </div>
  );
}

export function Txt({
  style,
  children,
  lines,
  role,
}: {
  style?: Style;
  children?: ReactNode;
  /** numberOfLines */
  lines?: number;
  role?: 'heading';
}) {
  const clamp: CSSProperties = lines
    ? { display: '-webkit-box', WebkitLineClamp: lines, WebkitBoxOrient: 'vertical', overflow: 'hidden' }
    : { display: 'block' };
  return (
    <span style={{ margin: 0, minWidth: 0, ...clamp, ...style }} role={role}>
      {children}
    </span>
  );
}

/** Pressable: a real button with a pressed state, like React Native's style callback. */
export function Press({
  style,
  pressedStyle,
  children,
  label,
  selected,
  disabled = false,
  onPress,
}: {
  style?: Style;
  pressedStyle?: Style;
  children?: ReactNode;
  label?: string;
  selected?: boolean;
  /** Same as Pressable's `disabled`: no press feedback and no action. */
  disabled?: boolean;
  onPress?: () => void;
}) {
  const [pressed, setPressed] = useState(false);
  return (
    <button
      type="button"
      className="rn-press"
      aria-label={label}
      aria-pressed={selected}
      disabled={disabled}
      onClick={disabled ? undefined : onPress}
      onPointerDown={() => setPressed(!disabled)}
      onPointerUp={() => setPressed(false)}
      onPointerLeave={() => setPressed(false)}
      style={{
        ...VIEW_BASE,
        background: 'none',
        font: 'inherit',
        color: 'inherit',
        textAlign: 'inherit',
        cursor: disabled ? 'default' : 'pointer',
        ...clean(style),
        ...(pressed ? clean(pressedStyle) : null),
      }}
    >
      {children}
    </button>
  );
}
