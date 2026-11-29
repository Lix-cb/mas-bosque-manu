import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Txt } from '@/components/typography';
import { color, minTouchTarget } from '@/constants/theme';

export type SegmentOption<T extends string> = { value: T; label: string };

/**
 * Filter tabs (e.g. `Rutas | Lugares | Señales`). The selected tab gets an obsidian
 * bar and a heavier, darker label, so the state is not conveyed by color alone.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.group, style]} accessibilityRole="tablist">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={option.label}
            style={({ pressed }) => [styles.segment, pressed && styles.pressed]}
          >
            <Txt variant="label" style={selected ? styles.labelSelected : styles.labelIdle} numberOfLines={1}>
              {option.label}
            </Txt>
            {selected ? <View style={styles.bar} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: color.border },
  segment: {
    flex: 1,
    minHeight: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  bar: { position: 'absolute', left: '18%', right: '18%', bottom: -1, height: 3, backgroundColor: color.slab },
  labelIdle: { color: color.textMuted, fontWeight: '500' },
  labelSelected: { color: color.textPrimary, fontWeight: '700' },
  pressed: { backgroundColor: color.surfaceSoft },
});
