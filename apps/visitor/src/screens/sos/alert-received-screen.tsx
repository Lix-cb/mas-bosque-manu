import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/buttons';
import { Badge, Notice } from '@/components/feedback';
import { Icon } from '@/components/icon';
import { Screen, TopBar } from '@/components/layout';
import { Txt } from '@/components/typography';
import { formatDate, formatTime } from '@/data/report-presentation';
import { useAppState } from '@/hooks/use-app-state';
import { color, space, tabular } from '@/constants/theme';

import { backToHome } from './navigation';

/**
 * V10 · Alert received. Only shown after the server answered with a folio. The
 * screen says exactly that: received by the server, which is not the same as
 * accepted by a rescuer.
 */
export default function AlertReceivedScreen() {
  const { activeRecord } = useAppState();
  const report = activeRecord?.delivery === 'recibida' ? activeRecord.report : null;

  if (!report) {
    return (
      <Screen>
        <TopBar title="Confirmación" onBack={backToHome} />
        <Notice tone="warning" style={styles.guard}>
          El servidor todavía no ha confirmado esta solicitud. Esta pantalla solo aparece cuando el
          servidor responde con un folio.
        </Notice>
        <Button
          label="Ver estado de la alerta"
          onPress={() => router.replace(activeRecord ? '/sos/estado' : '/(tabs)/inicio')}
          style={styles.guardAction}
        />
      </Screen>
    );
  }

  const accepted = report.acceptedAt !== null;

  return (
    <Screen>
      <TopBar title="Confirmación" onBack={backToHome} />

      <View style={styles.mark}>
        <Icon name="check" size={34} tint={color.surface} weight={2.6} />
      </View>

      <Txt variant="display" accessibilityRole="header" style={styles.title}>
        Alerta recibida
      </Txt>

      <Badge label="Acuse del servidor del parque" tone="success" style={styles.badge} />

      <View style={styles.record}>
        <Txt variant="hero" style={tabular} accessibilityLabel={`Folio ${report.folio}`}>
          {report.folio}
        </Txt>
        <Txt variant="support" style={[styles.recordLine, tabular]}>
          {`Recibida por el servidor el ${formatDate(report.receivedAt)} a las ${formatTime(report.receivedAt)}`}
        </Txt>
        <Txt variant="support" style={tabular}>
          {`Creada a las ${formatTime(activeRecord?.createdAt)}. `}
          {accepted
            ? `Aceptada por ${report.assigneeLabel ?? 'un rescatista'} a las ${formatTime(report.acceptedAt)}.`
            : 'Ningún rescatista la ha aceptado aún.'}
        </Txt>
      </View>

      <Txt variant="body" style={styles.body}>
        Mantén la calma y cuida tu batería. Si es seguro, permanece en un lugar identificable. Evita
        desplazarte hacia zonas de riesgo.
      </Txt>

      <Notice tone="warning" style={styles.notice}>
        {report.isTest
          ? 'Prueba local: el servidor del proyecto recibió tu solicitud. No se contactó al 911. Que el servidor la reciba no significa que alguien ya va en camino.'
          : 'Que el servidor reciba tu solicitud no significa que alguien ya va en camino.'}
      </Notice>

      <Button label="Ver estado" onPress={() => router.replace('/sos/estado')} />
      <Button label="Ver mapa" kind="secondary" onPress={() => router.push('/(tabs)/mapa')} style={styles.secondary} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  guard: { marginTop: space.md },
  guardAction: { marginTop: space.md },
  mark: {
    width: 56,
    height: 56,
    marginTop: space.sm,
    backgroundColor: color.thermal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { marginTop: space.md },
  badge: { marginTop: 12 },
  record: { marginTop: space.md, paddingVertical: 14, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.border },
  recordLine: { marginTop: 6 },
  body: { marginTop: space.md, color: color.textSecondary },
  notice: { marginTop: space.md, marginBottom: space.lg },
  secondary: { marginTop: 12 },
});
