import { Image } from 'expo-image';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Txt } from '@/components/typography';
import { fonts } from '@/constants/theme';

const LOGO = {
  ink: require('../../assets/images/brand/logo-mbm.png'),
  light: require('../../assets/images/brand/logo-mbm-light.png'),
};

/**
 * The park's logo: a line drawing of a rider in front of the caldera's hills. It only
 * works large, so it appears on the welcome and settings screens; the bars use the
 * written name instead.
 */
export function LogoMark({
  size = 160,
  ground = 'jal',
  style,
}: {
  size?: number;
  /** "jal" draws it in ink for light grounds, "obsidian" in light lines for the slab. */
  ground?: 'jal' | 'obsidian';
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ width: size, height: size }, style]} accessible accessibilityRole="image" accessibilityLabel="Logotipo de Más Bosque Manu">
      <Image source={ground === 'jal' ? LOGO.ink : LOGO.light} style={styles.fill} contentFit="contain" />
    </View>
  );
}

/** "Más Bosque Manu" set in Geologica with sharp terminals. */
export function Wordmark({ place = true }: { place?: boolean }) {
  return (
    <View style={styles.wordmark} accessibilityRole="header">
      <Txt variant="section" style={styles.name}>
        Más Bosque Manu
      </Txt>
      {place ? (
        <Txt variant="caption" tone="textMuted">
          Bosque La Primavera
        </Txt>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  wordmark: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
  name: { fontFamily: fonts.sharpBold, letterSpacing: -0.2 },
});
