import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { CutButton } from '@/components/cut';
import { Diamond, Icon, type IconName } from '@/components/icon';
import { color, controlHeight, cut, minTouchTarget, resolveFont, space, typography, type ColorToken } from '@/constants/theme';

type Variant = keyof typeof typography;

/**
 * Text on the Geologica scale. Supporting text defaults to the secondary color. A
 * `fontWeight` in `style` picks the matching font file, so weights stay real on Android.
 */
export function Txt({
  variant = 'body',
  tone,
  center,
  style,
  ...rest
}: TextProps & {
  variant?: Variant;
  tone?: ColorToken;
  center?: boolean;
  style?: StyleProp<TextStyle>;
}) {
  const fallback = variant === 'support' || variant === 'caption' ? color.textSecondary : color.textBody;
  return (
    <Text
      {...rest}
      style={resolveFont([typography[variant], { color: tone ? color[tone] : fallback }, center && { textAlign: 'center' }, style])}
    />
  );
}

type ButtonKind = 'primary' | 'secondary' | 'danger' | 'ghost';

/**
 * 52 dp buttons with an optional hint that explains why they are disabled. Primary is
 * solid obsidian, secondary an obsidian outline, ghost plain text. Danger is lava with
 * a cut corner, kept for taking an alert and the steps of an emergency.
 */
export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled = false,
  disabledHint,
  accessibilityHint,
  fullWidth = true,
  style,
}: {
  label: string;
  onPress?: () => void;
  kind?: ButtonKind;
  disabled?: boolean;
  disabledHint?: string;
  accessibilityHint?: string;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const labelTone = disabled
    ? styles.buttonLabelDisabled
    : kind === 'primary' || kind === 'danger'
      ? styles.buttonLabelSolid
      : styles.buttonLabelLight;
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
          style={[styles.button, !fullWidth && styles.buttonInline]}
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
            styles.button,
            !fullWidth && styles.buttonInline,
            kind === 'primary' && styles.buttonPrimary,
            kind === 'primary' && pressed && styles.buttonPrimaryPressed,
            kind === 'secondary' && styles.buttonSecondary,
            kind !== 'primary' && pressed && styles.buttonLightPressed,
            disabled && styles.buttonDisabled,
          ]}
        >
          <Txt variant="button" style={[labelTone, kind === 'ghost' && styles.ghostLabel]}>
            {label}
          </Txt>
        </Pressable>
      )}
      {disabled && disabledHint ? (
        <Txt variant="support" tone="warning" style={styles.buttonHint}>
          {disabledHint}
        </Txt>
      ) : null}
    </View>
  );
}

/** Flat jal-light panel with square corners. Tinted tones carry a state. */
export function Card({
  children,
  tone = 'surface',
  style,
}: {
  children: React.ReactNode;
  tone?: 'surface' | 'soft' | 'success' | 'danger' | 'warning';
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[
        styles.card,
        tone === 'surface' && styles.cardSurface,
        tone === 'soft' && styles.cardSoft,
        tone === 'success' && styles.cardSuccess,
        tone === 'danger' && styles.cardDanger,
        tone === 'warning' && styles.cardWarning,
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Row with a faceted icon on a square plate (R03, R05, R06, R07). */
export function IconRow({
  icon,
  title,
  detail,
  tone = 'info',
  style,
}: {
  icon: IconName;
  title: string;
  detail?: string;
  tone?: 'info' | 'success' | 'warning';
  style?: StyleProp<ViewStyle>;
}) {
  const palette = {
    info: { bg: color.surfaceSoft, fg: color.textPrimary },
    success: { bg: color.successSurface, fg: color.success },
    warning: { bg: color.warningSurface, fg: color.warning },
  }[tone];

  return (
    <View style={[styles.iconRow, style]}>
      <View style={[styles.iconBadge, { backgroundColor: palette.bg }]}>
        <Icon name={icon} size={20} tint={palette.fg} />
      </View>
      <View style={styles.iconRowText}>
        <Txt variant="bodyStrong" tone="textPrimary">
          {title}
        </Txt>
        {detail ? (
          <Txt variant="support" style={styles.iconRowDetail}>
            {detail}
          </Txt>
        ) : null}
      </View>
    </View>
  );
}

export type ChipTone = 'danger' | 'warning' | 'info' | 'success' | 'neutral';

const chipPalette: Record<ChipTone, { bg: string; fg: string; border: string; mark: string }> = {
  danger: { bg: color.dangerSurface, fg: color.dangerText, border: color.dangerBorder, mark: color.lava },
  warning: { bg: color.warningSurface, fg: color.warning, border: color.warningBorder, mark: color.sulfur },
  info: { bg: color.surface, fg: color.textPrimary, border: color.border, mark: color.slab },
  success: { bg: color.successSurface, fg: color.success, border: color.successBorder, mark: color.thermal },
  neutral: { bg: color.neutralSurface, fg: color.textSecondary, border: color.border, mark: color.textMuted },
};

/** Square tag with a diamond mark, for priority and status. */
export function Tag({ label, tone, style }: { label: string; tone: ChipTone; style?: StyleProp<ViewStyle> }) {
  const palette = chipPalette[tone];
  const text = label.charAt(0).toLocaleUpperCase('es-MX') + label.slice(1);
  return (
    <View style={[styles.tag, { backgroundColor: palette.bg, borderColor: palette.border }, style]}>
      <Diamond size={8} fill={palette.mark} stroke={tone === 'warning' ? color.sulfurText : undefined} />
      <Txt variant="caption" style={[styles.tagLabel, { color: palette.fg }]}>
        {text}
      </Txt>
    </View>
  );
}

/** Inline notice. Icon and wording carry the meaning, not just the color. */
export function Notice({
  tone,
  children,
  style,
}: {
  tone: 'info' | 'warning' | 'danger' | 'success';
  children: string;
  style?: StyleProp<ViewStyle>;
}) {
  const palette = {
    info: { bg: color.infoSurface, border: color.infoBorder, fg: color.textPrimary, icon: 'info' as const },
    warning: { bg: color.warningSurface, border: color.warningBorder, fg: color.warning, icon: 'alert' as const },
    danger: { bg: color.dangerSurface, border: color.dangerBorder, fg: color.dangerText, icon: 'error' as const },
    success: { bg: color.successSurface, border: color.successBorder, fg: color.success, icon: 'confirmed' as const },
  }[tone];

  return (
    <View accessibilityRole="alert" style={[styles.notice, { backgroundColor: palette.bg, borderColor: palette.border }, style]}>
      <View style={styles.noticeIcon}>
        <Icon name={palette.icon} size={18} tint={palette.fg} />
      </View>
      <Txt variant="support" style={[styles.noticeText, { color: palette.fg }]}>
        {children}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    height: controlHeight,
    minHeight: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.lg,
  },
  buttonInline: { alignSelf: 'flex-start' },
  buttonPrimary: { backgroundColor: color.primary },
  buttonPrimaryPressed: { backgroundColor: color.primaryPressed },
  buttonSecondary: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: color.slab },
  buttonLightPressed: { backgroundColor: color.surfaceSoft },
  buttonDisabled: { backgroundColor: color.surfaceSoft, borderWidth: 0 },
  buttonLabelSolid: { color: color.textOnPrimary },
  buttonLabelLight: { color: color.textPrimary },
  buttonLabelDisabled: { color: color.textMuted },
  ghostLabel: { textDecorationLine: 'underline' },
  buttonHint: { marginTop: space.sm },

  card: { padding: space.md },
  cardSurface: { backgroundColor: color.surface, borderWidth: 1, borderColor: color.divider },
  cardSoft: { backgroundColor: color.surfaceSoft },
  cardSuccess: { backgroundColor: color.successSurface },
  cardDanger: { backgroundColor: color.dangerSurface },
  cardWarning: { backgroundColor: color.warningSurface },

  iconRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 10 },
  iconBadge: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconRowText: { flex: 1, paddingTop: 2 },
  iconRowDetail: { marginTop: 2 },

  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    borderWidth: 1,
    paddingVertical: 3,
    paddingHorizontal: 8,
  },
  tagLabel: { fontWeight: '600' },

  notice: {
    flexDirection: 'row',
    gap: 10,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  noticeIcon: { marginTop: 1 },
  noticeText: { flex: 1 },
});
