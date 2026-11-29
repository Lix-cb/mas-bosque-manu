import { router, type Href } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Txt } from '@/components/ui';
import { color, minTouchTarget, screenPadding, space, type ColorToken } from '@/constants/theme';

/**
 * App bar used in R01–R09: the screen title, an optional status line and the sulfur
 * «Prueba local» tag, on the same jal ground as the screen. Screens opened from another
 * one pass `back` to get the arrow; the system Back gesture works everywhere.
 */
export function OperationHeader({
  title,
  subtitle,
  subtitleTone = 'textMuted',
  back,
}: {
  title: string;
  subtitle?: string;
  subtitleTone?: ColorToken;
  /** Where to go when there is no history to return to. */
  back?: Href;
}) {
  const insets = useSafeAreaInsets();
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else if (back) router.replace(back);
  };
  return (
    <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
      {back ? (
        <Pressable
          onPress={goBack}
          accessibilityRole="button"
          accessibilityLabel="Volver"
          hitSlop={4}
          style={({ pressed }) => [styles.back, pressed && styles.backPressed]}
        >
          <Icon name="back" size={24} />
        </Pressable>
      ) : null}
      <View style={styles.titleBlock}>
        <Txt variant={back ? 'section' : 'display'} tone="textPrimary" accessibilityRole="header" numberOfLines={2} style={back ? styles.pushedTitle : undefined}>
          {title}
        </Txt>
        {subtitle ? (
          <Txt variant="caption" tone={subtitleTone}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      <View style={styles.testTag} accessibilityLabel="Prueba local: incidentes del sistema del proyecto, sin conexión al 911">
        <Txt variant="caption" style={styles.testTagText}>
          Prueba local
        </Txt>
      </View>
    </View>
  );
}

/** Screen container with the app bar and a scroll view. */
export function OperationScreen({
  title,
  subtitle,
  subtitleTone,
  back,
  children,
  contentStyle,
  padded = true,
}: {
  title: string;
  subtitle?: string;
  subtitleTone?: ColorToken;
  back?: Href;
  children: React.ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  /** False lets a block run edge to edge (the inbox rows). */
  padded?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.screen}>
      <OperationHeader title={title} subtitle={subtitle} subtitleTone={subtitleTone} back={back} />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[padded && styles.content, { paddingBottom: space.xl + insets.bottom }, contentStyle]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: color.background },
  content: { paddingHorizontal: screenPadding, paddingTop: space.xs },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: screenPadding,
    paddingBottom: 12,
    backgroundColor: color.background,
  },
  back: {
    width: minTouchTarget,
    height: minTouchTarget,
    marginLeft: -12,
    marginTop: -6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backPressed: { backgroundColor: color.surfaceSoft },
  titleBlock: { flex: 1, gap: 2 },
  // Screens opened from another one: a Material top app bar title; the content leads.
  pushedTitle: { marginTop: 5, fontWeight: '700' },
  testTag: { marginTop: 6, paddingVertical: 4, paddingHorizontal: 9, backgroundColor: color.sulfur },
  testTagText: { color: color.slab, fontWeight: '600' },
});
