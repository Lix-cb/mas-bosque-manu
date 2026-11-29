import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { color, space } from '@/constants/theme';

/**
 * A flat jal-light panel with square corners and a hairline edge. No shadow: in this
 * world depth comes from the obsidian slab and the jal tones.
 */
export function Card({
  children,
  style,
  tone = 'surface',
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: 'surface' | 'soft' | 'plain';
}) {
  return (
    <View
      style={[
        styles.card,
        tone === 'surface' && styles.cardSurface,
        tone === 'soft' && styles.cardSoft,
        tone === 'plain' && styles.cardPlain,
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** 1 dp rule between rows. */
export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.divider, style]} />;
}

const styles = StyleSheet.create({
  card: { padding: space.md },
  cardSurface: {
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.divider,
  },
  cardSoft: { backgroundColor: color.surfaceSoft },
  cardPlain: { backgroundColor: 'transparent', padding: 0 },
  divider: { height: 1, backgroundColor: color.border },
});
