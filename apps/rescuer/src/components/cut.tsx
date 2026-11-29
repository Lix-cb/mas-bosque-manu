import { useState, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type AccessibilityState,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

/**
 * Cut (chamfered) corners, the knapped edge of obsidian. React Native has no cut
 * corners, so the shape is an SVG polygon drawn behind the content from the measured
 * size. Until the first layout the box shows a plain fill, so content never flashes on
 * the wrong ground.
 */
export type Corners = 'flake' | 'top' | 'all';

function polygon(w: number, h: number, c: number, corners: Corners): string {
  const k = Math.min(c, w / 2, h / 2);
  if (corners === 'top') return `${k},0 ${w - k},0 ${w},${k} ${w},${h} 0,${h} 0,${k}`;
  if (corners === 'all') return `${k},0 ${w - k},0 ${w},${k} ${w},${h - k} ${w - k},${h} ${k},${h} 0,${h - k} 0,${k}`;
  // Top-right and bottom-left corners cut, like a flake struck from the core.
  return `0,0 ${w - k},0 ${w},${k} ${w},${h} ${k},${h} 0,${h - k}`;
}

function useSize() {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize((old) => (old.w === width && old.h === height ? old : { w: width, h: height }));
  };
  return [size, onLayout] as const;
}

function Shape({ w, h, cut, corners, fill, stroke }: { w: number; h: number; cut: number; corners: Corners; fill: string; stroke?: string }) {
  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Polygon points={polygon(w, h, cut, corners)} fill={fill} stroke={stroke} strokeWidth={stroke ? 1.5 : 0} />
    </Svg>
  );
}

export function CutView({
  fill,
  stroke,
  cut = 18,
  corners = 'flake',
  style,
  children,
  accessibilityLabel,
  accessibilityRole,
}: {
  fill: string;
  stroke?: string;
  cut?: number;
  corners?: Corners;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  accessibilityLabel?: string;
  accessibilityRole?: 'summary' | 'alert' | 'none';
}) {
  const [size, onLayout] = useSize();
  const measured = size.w > 0;
  return (
    <View
      onLayout={onLayout}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityRole}
      style={[style, { backgroundColor: measured ? 'transparent' : fill }]}
    >
      {measured ? <Shape w={size.w} h={size.h} cut={cut} corners={corners} fill={fill} stroke={stroke} /> : null}
      {children}
    </View>
  );
}

export function CutButton({
  fill,
  pressedFill,
  disabledFill,
  cut = 12,
  corners = 'flake',
  onPress,
  disabled = false,
  style,
  children,
  accessibilityLabel,
  accessibilityHint,
}: {
  fill: string;
  pressedFill?: string;
  disabledFill?: string;
  cut?: number;
  corners?: Corners;
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  accessibilityLabel: string;
  accessibilityHint?: string;
}) {
  const [size, onLayout] = useSize();
  const measured = size.w > 0;
  const state: AccessibilityState = { disabled };
  return (
    <Pressable
      onLayout={onLayout}
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={state}
      style={style}
    >
      {({ pressed }) => {
        const current = disabled ? (disabledFill ?? fill) : pressed && pressedFill ? pressedFill : fill;
        return (
          <>
            {measured ? (
              <Shape w={size.w} h={size.h} cut={cut} corners={corners} fill={current} />
            ) : (
              <View style={[StyleSheet.absoluteFill, { backgroundColor: current }]} />
            )}
            {children}
          </>
        );
      }}
    </Pressable>
  );
}
