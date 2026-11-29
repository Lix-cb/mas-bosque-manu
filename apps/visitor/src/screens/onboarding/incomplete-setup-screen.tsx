import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/buttons';
import { Icon } from '@/components/icon';
import { Screen, TopBar } from '@/components/layout';
import { Txt } from '@/components/typography';
import { useAppState } from '@/hooks/use-app-state';
import { color, space } from '@/constants/theme';

/**
 * V03 · Incomplete setup. Warns about missing permissions or offline content
 * without blocking access to SOS. "Completar configuración" → V02, "Continuar" → V04.
 */
export default function IncompleteSetupScreen() {
  const { gps, packStatus, completeOnboarding } = useAppState();

  const location =
    gps === 'disponible'
      ? { text: 'Ubicación permitida', ok: true }
      : gps === 'apagado'
        ? { text: 'Ubicación permitida, pero el GPS está apagado', ok: false }
        : gps === 'denegado'
          ? { text: 'Ubicación no permitida', ok: false }
          : { text: 'Ubicación pendiente de permiso', ok: false };
  const map = packStatus === 'guardado' ? { text: 'Mapa sin conexión guardado', ok: true } : { text: 'Falta descargar el mapa sin conexión', ok: false };

  const continueAnyway = async () => {
    await completeOnboarding();
    router.replace('/(tabs)/inicio');
  };

  return (
    <Screen>
      <TopBar title="Preparación" backTo="/permisos" />

      <Txt variant="display" accessibilityRole="header">
        Configuración{'\n'}incompleta
      </Txt>

      <View style={styles.checklist}>
        {[location, map].map((item) => (
          <View key={item.text} style={styles.item}>
            <Icon name={item.ok ? 'confirmed' : 'alert'} size={22} tint={item.ok ? color.thermal : color.sulfurText} />
            <Txt variant="bodyStrong" style={styles.itemText}>
              {item.text}
            </Txt>
          </View>
        ))}
      </View>

      <Txt variant="body" style={styles.body}>
        Sin estos recursos tu solicitud puede llegar sin tu ubicación y no podrás consultar
        referencias sin conexión. El envío depende de que tu teléfono alcance el servidor del
        parque.
      </Txt>
      <Txt variant="bodyStrong" style={styles.body}>
        Puedes continuar y usar el SOS sin cuenta.
      </Txt>

      <Button
        label="Completar configuración"
        onPress={() => router.push(packStatus === 'guardado' ? '/permisos' : '/mapa-descarga')}
        style={styles.primaryAction}
      />
      <Button
        label="Continuar de todos modos"
        kind="secondary"
        onPress={() => void continueAnyway()}
        style={styles.secondaryAction}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  checklist: { marginTop: space.lg, borderTopWidth: 1, borderTopColor: color.border },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: color.border,
  },
  itemText: { flex: 1 },
  body: { marginTop: space.md, color: color.textSecondary },
  primaryAction: { marginTop: space.lg },
  secondaryAction: { marginTop: 12 },
});
