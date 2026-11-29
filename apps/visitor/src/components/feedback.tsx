import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Diamond, Icon, type IconName } from '@/components/icon';
import { Txt } from '@/components/typography';
import { color, space } from '@/constants/theme';

export type Tone = 'info' | 'success' | 'warning' | 'danger' | 'neutral';

const toneTokens: Record<Tone, { surface: string; border: string; text: string; mark: string }> = {
  info: { surface: color.infoSurface, border: color.infoBorder, text: color.infoText, mark: color.slab },
  success: { surface: color.successSurface, border: color.successBorder, text: color.successText, mark: color.thermal },
  warning: { surface: color.warningSurface, border: color.warningBorder, text: color.warningText, mark: color.sulfur },
  danger: { surface: color.dangerSurface, border: color.dangerBorder, text: color.dangerText, mark: color.lava },
  neutral: { surface: color.neutralSurface, border: color.border, text: color.neutralText, mark: color.textMuted },
};

const toneIcon: Record<Tone, IconName> = {
  info: 'info',
  success: 'confirmed',
  warning: 'alert',
  danger: 'error',
  neutral: 'diamond',
};

/**
 * Inline notice. The icon and the wording carry the meaning too, so the message
 * does not depend on color alone.
 */
export function Notice({
  tone,
  children,
  style,
}: {
  tone: Tone;
  children: string;
  style?: StyleProp<ViewStyle>;
}) {
  const t = toneTokens[tone];
  return (
    <View
      accessibilityRole="alert"
      style={[styles.notice, { backgroundColor: t.surface, borderColor: t.border }, style]}
    >
      <View style={styles.noticeIcon}>
        <Icon name={toneIcon[tone]} size={18} tint={t.text} />
      </View>
      <Txt variant="support" style={[styles.noticeText, { color: t.text }]}>
        {children}
      </Txt>
    </View>
  );
}

/** Square tag with a diamond mark and a label. */
export function Badge({
  label,
  tone = 'neutral',
  style,
}: {
  label: string;
  tone?: Tone;
  style?: StyleProp<ViewStyle>;
}) {
  const t = toneTokens[tone];
  return (
    <View style={[styles.badge, { backgroundColor: t.surface, borderColor: t.border }, style]}>
      <Diamond size={9} fill={t.mark} stroke={tone === 'warning' ? color.sulfurText : undefined} />
      <Txt variant="caption" style={[styles.badgeLabel, { color: t.text }]}>
        {label}
      </Txt>
    </View>
  );
}

/** Progress bar with a numeric label (V14-b). */
export function ProgressBar({ percent, label }: { percent: number; label: string }) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <View>
      <Txt variant="label" style={styles.progressLabel}>
        {label}
      </Txt>
      <View
        accessibilityRole="progressbar"
        accessibilityValue={{ now: clamped, min: 0, max: 100 }}
        style={styles.track}
      >
        <View style={[styles.fill, { width: `${clamped}%` }]} />
      </View>
    </View>
  );
}

/** Static loading placeholder (V13-b). The design asks for no animation here. */
export function SkeletonCard() {
  return (
    <View style={styles.skeletonCard}>
      <View style={[styles.skeletonLine, styles.skeletonAccent, { width: '48%' }]} />
      <View style={[styles.skeletonLine, { width: '100%' }]} />
      <View style={[styles.skeletonLine, { width: '72%' }]} />
    </View>
  );
}

/** A confirmed fact too long for a badge: a check and a line of support text. */
export function CheckLine({ text, style }: { text: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.checkLine, style]}>
      <Icon name="check" size={16} tint={color.thermal} />
      <Txt variant="support" tone="successText" style={styles.checkLineText}>
        {text}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  checkLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  checkLineText: { flex: 1 },
  notice: {
    flexDirection: 'row',
    gap: 10,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  noticeIcon: { marginTop: 1 },
  noticeText: { flex: 1 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    borderWidth: 1,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  badgeLabel: { fontWeight: '600' },
  progressLabel: { marginBottom: space.sm },
  track: {
    height: 8,
    backgroundColor: color.surfaceSoft,
    overflow: 'hidden',
  },
  fill: { height: 8, backgroundColor: color.slab },
  skeletonCard: {
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.divider,
    padding: space.md,
    gap: 10,
  },
  skeletonLine: { height: 10, backgroundColor: color.surfaceSoft },
  skeletonAccent: { backgroundColor: color.border },
});
