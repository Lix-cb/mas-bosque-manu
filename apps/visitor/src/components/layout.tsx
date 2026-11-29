import { router, usePathname } from 'expo-router';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Wordmark } from '@/components/brand';
import { IconButton } from '@/components/buttons';
import { Diamond, Icon } from '@/components/icon';
import { Txt } from '@/components/typography';
import { color, minTouchTarget, screenPadding, space } from '@/constants/theme';

/**
 * Sulfur strip shown above every visitor screen. Requests go to the project's own
 * server, never to emergency services, and the strip says so. Tapping it opens the
 * test settings (`/ajustes`): server address, connection check and saved data.
 */
export function TestModeBar() {
  const pathname = usePathname();
  const label = 'Prueba local. Las solicitudes llegan al servidor del proyecto, no al 911.';
  const content = (
    <>
      <Icon name="alert" size={17} tint={color.slab} />
      <View style={styles.testBarText}>
        <Txt variant="label" style={styles.testBarStrong}>
          Prueba local
        </Txt>
        <Txt variant="label" style={styles.testBarPlain}>
          No contacta al 911
        </Txt>
      </View>
    </>
  );
  // On the test settings themselves the strip stays as a statement, not a link to itself.
  if (pathname === '/ajustes') {
    return (
      <View accessible accessibilityLabel={label} style={styles.testBar}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      onPress={() => router.push('/ajustes')}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Abre los ajustes de la prueba"
      style={({ pressed }) => [styles.testBar, pressed && styles.testBarPressed]}
    >
      {content}
      <Icon name="chevron" size={14} tint={color.slab} />
    </Pressable>
  );
}

/**
 * Header with a back arrow and a title (V02–V14).
 * When there is no history to go back to, it replaces the route with `backTo`.
 */
export function TopBar({
  title,
  backTo,
  showBack = true,
  onBack,
}: {
  title: string;
  backTo?: Parameters<typeof router.replace>[0];
  showBack?: boolean;
  /** Replaces the default "go back" behavior (e.g. return Home after sending an SOS). */
  onBack?: () => void;
}) {
  const goBack = () => {
    if (onBack) onBack();
    else if (router.canGoBack()) router.back();
    else if (backTo) router.replace(backTo);
  };

  return (
    <View style={styles.topBar}>
      {showBack ? (
        <IconButton onPress={goBack} accessibilityLabel="Volver" style={styles.backButton}>
          <Icon name="back" size={24} />
        </IconButton>
      ) : null}
      <Txt variant="section" style={styles.topBarTitle} numberOfLines={2} accessibilityRole="header">
        {title}
      </Txt>
    </View>
  );
}

/** Name of the park system, used at the top of V01 and Home. */
export function BrandHeader() {
  return (
    <View style={styles.brand}>
      <Wordmark />
    </View>
  );
}

/**
 * Screen container: safe area, test strip and vertical scroll on the jal ground.
 */
export function Screen({
  children,
  scroll = true,
  contentStyle,
  footer,
  padded = true,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  footer?: React.ReactNode;
  padded?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const padding = padded ? screenPadding : 0;

  const body = scroll ? (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[
        { paddingHorizontal: padding, paddingBottom: space.xl + (footer ? 0 : insets.bottom) },
        contentStyle,
      ]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.flex, { paddingHorizontal: padding }, contentStyle]}>{children}</View>
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <TestModeBar />
      {body}
      {footer}
    </View>
  );
}

/** Square status tag (GPS and connection): a diamond mark in the tone and a label. */
export function StatusChip({
  label,
  tone,
}: {
  label: string;
  tone: 'success' | 'info' | 'warning';
}) {
  const palette = {
    success: { bg: color.successSurface, fg: color.successText, mark: color.thermal },
    info: { bg: color.surface, fg: color.textPrimary, mark: color.slab },
    warning: { bg: color.warningSurface, fg: color.warningText, mark: color.sulfur },
  }[tone];
  return (
    <View style={[styles.chip, { backgroundColor: palette.bg }]}>
      <Diamond size={9} fill={palette.mark} stroke={tone === 'warning' ? color.sulfurText : undefined} />
      <Txt variant="caption" style={{ color: palette.fg, fontWeight: '600' }}>
        {label}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: color.background },
  testBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: minTouchTarget,
    paddingHorizontal: screenPadding,
    backgroundColor: color.sulfur,
  },
  testBarPressed: { backgroundColor: color.sulfurPressed },
  testBarText: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', columnGap: 10 },
  testBarStrong: { color: color.slab, fontWeight: '700' },
  testBarPlain: { color: color.slab, fontWeight: '500' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    minHeight: 56,
    marginTop: space.xs,
    marginBottom: space.sm,
  },
  backButton: { marginLeft: -12 },
  topBarTitle: { flex: 1 },
  brand: { marginTop: space.md },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 5,
    paddingHorizontal: 9,
  },
});
