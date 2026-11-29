import { StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { color, fonts } from '@/constants/theme';

/** Tab icon on a square jal-deep indicator when the tab is active (Material 3 nav bar). */
export function TabBarIcon({ name, focused }: { name: IconName; focused: boolean }) {
  return (
    <View style={[styles.indicator, focused && styles.indicatorActive]}>
      <Icon name={name} size={22} tint={focused ? color.textPrimary : color.textMuted} weight={focused ? 2.2 : 1.8} />
    </View>
  );
}

/**
 * Custom tab label. The default one sets `numberOfLines={1}`, which turns into
 * `text-overflow: ellipsis` on web and hides the whole word in narrow windows.
 */
export function TabBarLabel({ focused, children }: { focused: boolean; children: string }) {
  return (
    <Text
      allowFontScaling={false}
      style={[styles.label, focused ? styles.labelActive : styles.labelIdle]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  indicator: { width: 58, height: 32, alignItems: 'center', justifyContent: 'center' },
  indicatorActive: { backgroundColor: color.surfaceSoft },
  label: {
    fontSize: 12.5,
    lineHeight: 16,
    textAlign: 'center',
    includeFontPadding: false,
    marginTop: 2,
  },
  labelActive: { fontFamily: fonts.semibold, color: color.textPrimary },
  labelIdle: { fontFamily: fonts.medium, color: color.textMuted },
});
