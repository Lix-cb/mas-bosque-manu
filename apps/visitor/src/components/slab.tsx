import type { ReactNode } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CutButton, CutView } from '@/components/cut';
import { Txt } from '@/components/typography';
import { color, cut, minTouchTarget, screenPadding, space } from '@/constants/theme';

/**
 * The obsidian slab at the foot of a screen. There is one per screen and it holds the
 * action that needs the visitor now. Off the tab bar it also covers the gesture area.
 */
export function Slab({ children, style, inset = false }: { children: ReactNode; style?: StyleProp<ViewStyle>; inset?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <CutView fill={color.slab} corners="top" cut={cut.slab} style={[styles.slab, inset && { paddingBottom: space.md + insets.bottom }, style]}>
      {children}
    </CutView>
  );
}

/** Lava action with a cut corner, for the emergency step itself. */
export function LavaButton({
  label,
  onPress,
  disabled = false,
  accessibilityHint,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  accessibilityHint?: string;
}) {
  return (
    <CutButton
      fill={color.lava}
      pressedFill={color.lavaPressed}
      disabledFill={color.slabRaised}
      cut={cut.action}
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      style={styles.lava}
    >
      <Txt variant="button" style={disabled ? styles.lavaLabelDisabled : styles.lavaLabel}>
        {label}
      </Txt>
    </CutButton>
  );
}

/** Outline action on obsidian. */
export function SlabButton({ label, onPress, accessibilityHint }: { label: string; onPress: () => void; accessibilityHint?: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => [styles.outline, pressed && styles.outlinePressed]}
    >
      <Txt variant="button" style={styles.outlineLabel}>
        {label}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  slab: { paddingTop: space.md + 2, paddingBottom: space.md, paddingHorizontal: screenPadding, gap: 12 },
  lava: { height: 56, minHeight: minTouchTarget, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.md },
  lavaLabel: { color: color.textOnPrimary, fontSize: 17 },
  lavaLabelDisabled: { color: color.onSlabMuted, fontSize: 17 },
  outline: {
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: color.onSlabMuted,
  },
  outlinePressed: { backgroundColor: color.slabRaised },
  outlineLabel: { color: color.onSlab },
});
