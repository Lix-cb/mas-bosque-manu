import { router } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { Notice } from '@/components/feedback';
import { Icon } from '@/components/icon';
import { Screen, TopBar } from '@/components/layout';
import { LavaButton, Slab, SlabButton } from '@/components/slab';
import { Txt } from '@/components/typography';
import { useAppState } from '@/hooks/use-app-state';
import { color, space } from '@/constants/theme';

/**
 * V05 · Confirm emergency. A single confirmation step to avoid accidental requests.
 * Nothing is sent from here; it starts looking for a GPS fix and opens V06.
 */
export default function ConfirmEmergencyScreen() {
  const { startFix } = useAppState();

  // The fix needs a few seconds, so the search starts before the details form.
  useEffect(() => {
    startFix();
  }, [startFix]);

  return (
    <Screen
      footer={
        <Slab inset>
          <LavaButton
            label="Confirmar SOS"
            onPress={() => router.push('/sos/detalles')}
            accessibilityHint="Abre el formulario de detalles de la solicitud"
          />
          <SlabButton label="Cancelar" onPress={() => router.back()} />
        </Slab>
      }
    >
      <TopBar title="Solicitud de ayuda" backTo="/(tabs)/inicio" />

      <View style={styles.mark}>
        <Icon name="alert" size={40} tint={color.lava} weight={2.2} />
      </View>

      <Txt variant="display" accessibilityRole="header" style={styles.title}>
        ¿Necesitas ayuda?
      </Txt>

      <Txt variant="body" style={styles.lead}>
        La aplicación intentará compartir tu ubicación y los detalles que agregues con el servidor
        del parque. La entrega depende de la comunicación disponible.
      </Txt>

      <Notice tone="warning" style={styles.notice}>
        Prueba local: la solicitud llega al servidor del proyecto y a sus rescatistas, no al 911. Si
        tu vida corre peligro, usa también cualquier otro medio disponible.
      </Notice>
    </Screen>
  );
}

const styles = StyleSheet.create({
  mark: { marginTop: space.md },
  title: { marginTop: space.md },
  lead: { marginTop: space.sm, color: color.textSecondary },
  notice: { marginTop: space.lg },
});
