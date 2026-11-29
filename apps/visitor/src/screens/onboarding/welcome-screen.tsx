import { Redirect, router } from 'expo-router';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { LogoMark } from '@/components/brand';
import { Button } from '@/components/buttons';
import { BrandHeader, Screen } from '@/components/layout';
import { Txt } from '@/components/typography';
import { useAppState } from '@/hooks/use-app-state';
import { color, space } from '@/constants/theme';

/**
 * V01 · Welcome. Introduces the app; "Comenzar" goes to V02. Once the visitor has
 * finished the setup, the app opens straight on Home so SOS is one tap away.
 */
export default function WelcomeScreen() {
  const { ready, onboarded } = useAppState();
  const { width } = useWindowDimensions();

  if (!ready) return <Screen>{null}</Screen>;
  if (onboarded) return <Redirect href="/(tabs)/inicio" />;

  const logo = Math.min(220, Math.round(width * 0.56));

  return (
    <Screen>
      <BrandHeader />

      <View style={styles.logo}>
        <LogoMark size={logo} />
      </View>

      <Txt variant="display" accessibilityRole="header">
        Disfruta el bosque.{'\n'}Prepárate para cuidarte.
      </Txt>

      <Txt variant="body" style={styles.lead}>
        Consulta referencias y consejos, y conoce cómo pedir ayuda en una emergencia. Prepara la
        aplicación y el mapa antes de entrar al bosque.
      </Txt>

      <Button label="Comenzar" onPress={() => router.push('/permisos')} style={styles.action} />

      <Txt variant="caption" tone="textMuted" style={styles.footer}>
        Proyecto de estudiantes de Ingeniería en Tecnologías Computacionales del Tecnológico de
        Monterrey.
      </Txt>
    </Screen>
  );
}

const styles = StyleSheet.create({
  logo: { alignItems: 'center', marginTop: space.lg, marginBottom: space.lg },
  lead: { marginTop: space.sm, color: color.textSecondary },
  action: { marginTop: space.lg },
  footer: { marginTop: space.lg },
});
