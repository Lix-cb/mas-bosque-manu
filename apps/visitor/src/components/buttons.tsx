import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { CutButton } from '@/components/cut';
import { Txt } from '@/components/typography';
import { color, controlHeight, cut, minTouchTarget, space } from '@/constants/theme';

type Kind = 'primary' | 'secondary' | 'danger' | 'ghost';

type ButtonProps = {
  label: string;
  onPress?: () => void;
  kind?: Kind;
  disabled?: boolean;
  /** Explains why the button is disabled (pattern used in V14-a). */
  disabledHint?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * 52 dp buttons. Primary is solid obsidian, secondary an obsidian outline, ghost plain
 * text. Danger is lava with a cut corner and is kept for emergency actions only.
 * All corners are square except the lava cut.
 */
export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled = false,
  disabledHint,
  accessibilityHint,
  style,
}: ButtonProps) {
  const labelTone = disabled
    ? styles.labelDisabled
    : kind === 'primary' || kind === 'danger'
      ? styles.labelOnSolid
      : styles.labelOnLight;

  return (
    <View style={style}>
      {kind === 'danger' ? (
        <CutButton
          fill={color.lava}
          pressedFill={color.lavaPressed}
          disabledFill={color.surfaceSoft}
          cut={cut.action}
          onPress={onPress}
          disabled={disabled}
          accessibilityLabel={label}
          accessibilityHint={accessibilityHint}
          style={styles.base}
        >
          <Txt variant="button" style={labelTone}>
            {label}
          </Txt>
        </CutButton>
      ) : (
        <Pressable
          onPress={disabled ? undefined : onPress}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityHint={accessibilityHint}
          accessibilityState={{ disabled }}
          style={({ pressed }) => [
            styles.base,
            kind === 'primary' && styles.primary,
            kind === 'primary' && pressed && styles.primaryPressed,
            kind === 'secondary' && styles.secondary,
            kind === 'secondary' && pressed && styles.lightPressed,
            kind === 'ghost' && styles.ghost,
            kind === 'ghost' && pressed && styles.lightPressed,
            disabled && styles.disabled,
          ]}
        >
          <Txt variant="button" style={[labelTone, kind === 'ghost' && styles.ghostLabel]}>
            {label}
          </Txt>
        </Pressable>
      )}
      {disabled && disabledHint ? (
        <Txt variant="support" tone="warningText" style={styles.hint}>
          {disabledHint}
        </Txt>
      ) : null}
    </View>
  );
}

/** Icon-only button. The accessibility label is required. */
export function IconButton({
  onPress,
  accessibilityLabel,
  children,
  style,
}: {
  onPress?: () => void;
  accessibilityLabel: string;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={4}
      style={({ pressed }) => [styles.iconButton, pressed && styles.lightPressed, style]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    height: controlHeight,
    minHeight: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.md,
  },
  primary: { backgroundColor: color.primary },
  primaryPressed: { backgroundColor: color.primaryPressed },
  secondary: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: color.slab },
  ghost: { backgroundColor: 'transparent' },
  lightPressed: { backgroundColor: color.surfaceSoft },
  disabled: { backgroundColor: color.surfaceSoft, borderWidth: 0 },
  labelOnSolid: { color: color.textOnPrimary },
  labelOnLight: { color: color.textPrimary },
  labelDisabled: { color: color.textMuted },
  ghostLabel: { textDecorationLine: 'underline' },
  hint: { marginTop: space.sm },
  iconButton: {
    minWidth: minTouchTarget,
    minHeight: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
