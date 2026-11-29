import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/buttons';
import { Notice } from '@/components/feedback';
import { Icon } from '@/components/icon';
import { Screen, TopBar } from '@/components/layout';
import { LavaButton, Slab } from '@/components/slab';
import { Txt } from '@/components/typography';
import { formatDate, formatTime, shortId } from '@/data/report-presentation';
import { useAppState } from '@/hooks/use-app-state';
import { color, space, tabular } from '@/constants/theme';

import { backToHome, shownConfirmations } from './navigation';

/**
 * V09 · Communication error, and V09-a · Retry failed.
 * The request stays on the phone with the same id. A retry only counts as a
 * success when the server answers with a folio; it is also retried automatically
 * when the server comes back into reach while the app is open.
 */
export default function TransmissionErrorScreen() {
  const { activeRecord, retryDelivery, health } = useAppState();
  const [hasRetried, setHasRetried] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const id = activeRecord?.clientRequestId;
  const delivered = activeRecord?.delivery === 'recibida';

  useEffect(() => {
    if (!activeRecord) router.replace('/(tabs)/inicio');
  }, [activeRecord]);

  // Delivered (manually or by the automatic retry): show the confirmation.
  useEffect(() => {
    if (!id || !delivered) return;
    if (shownConfirmations.has(id)) {
      router.replace('/sos/estado');
    } else {
      shownConfirmations.add(id);
      router.replace('/sos/recibida');
    }
  }, [delivered, id]);

  if (!activeRecord) return null;

  const timedOut = activeRecord.delivery === 'sin_confirmar';
  const rejected = activeRecord.delivery === 'rechazada';
  const attempts = `${activeRecord.attempts} ${activeRecord.attempts === 1 ? 'intento' : 'intentos'}`;

  const retry = async () => {
    setRetrying(true);
    try {
      await retryDelivery(activeRecord.clientRequestId);
      setHasRetried(true);
    } finally {
      setRetrying(false);
    }
  };

  return (
    <Screen
      footer={
        rejected ? undefined : (
          <Slab inset>
            <LavaButton
              label={retrying ? 'Reintentando…' : 'Reintentar envío'}
              onPress={() => void retry()}
              disabled={retrying}
              accessibilityHint="Vuelve a enviar la misma solicitud, sin duplicarla"
            />
          </Slab>
        )
      }
    >
      <TopBar title="Estado de emergencia" onBack={backToHome} />

      <View style={styles.glyph}>
        <Icon name="error" size={44} tint={color.lava} weight={2.2} />
      </View>

      <Txt variant="display" accessibilityRole="header" style={styles.title}>
        {rejected ? 'Solicitud rechazada' : 'Alerta pendiente'}
      </Txt>

      {hasRetried && !delivered ? (
        <Notice tone="danger" style={styles.leadNotice}>
          El reintento no se completó. El servidor del parque no ha confirmado la recepción.
        </Notice>
      ) : null}

      <Txt variant="body" style={styles.lead}>
        {rejected
          ? `El servidor rechazó los datos: ${activeRecord.lastFailure?.message ?? 'motivo desconocido'}.`
          : timedOut
            ? 'El servidor no respondió a tiempo: puede o no haber recibido tu alerta. Tu solicitud sigue guardada en este teléfono.'
            : 'No pudimos confirmar el envío de tu alerta. Tu solicitud sigue guardada en este teléfono.'}
      </Txt>

      <View style={styles.record}>
        <Txt variant="subtitle" style={tabular}>
          {hasRetried ? `${shortId(activeRecord)}, mismo identificador` : shortId(activeRecord)}
        </Txt>
        <Txt variant="support" style={[styles.recordLine, tabular]}>
          {`Creada el ${formatDate(activeRecord.createdAt)} a las ${formatTime(activeRecord.createdAt)}`}
        </Txt>
        <Txt variant="support" style={tabular}>
          {`Guardada en este teléfono. ${attempts}, el último a las ${formatTime(activeRecord.lastAttemptAt)}.`}
        </Txt>
        {activeRecord.lastFailure ? <Txt variant="support">Motivo: {activeRecord.lastFailure.message}</Txt> : null}
      </View>

      {hasRetried ? null : (
        <Notice tone="danger" style={styles.notice}>
          {health?.state === 'disponible'
            ? 'El servidor vuelve a estar disponible: puedes reintentar ahora.'
            : 'Sin la confirmación del servidor del parque, no hay garantía de que algún rescatista haya sido avisado. Se reintentará al recuperar la conexión mientras la app esté abierta.'}
        </Notice>
      )}

      <Txt variant="support" style={styles.wifi}>
        Esta versión solo llega al servidor del parque a través de su red Wi-Fi. Fuera de esa red el
        envío seguirá fallando: no asumas que la ayuda va en camino y usa cualquier otro medio
        disponible.
      </Txt>

      <Button label="Ver mapa" kind="secondary" onPress={() => router.push('/(tabs)/mapa')} style={styles.action} />
      <Button label="Ver consejos" kind="secondary" onPress={() => router.push('/(tabs)/consejos')} style={styles.actionGap} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  glyph: { marginTop: space.sm },
  title: { marginTop: space.md },
  leadNotice: { marginTop: 12 },
  lead: { marginTop: 12, color: color.textSecondary },
  record: { marginTop: space.md, paddingVertical: 14, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.border, gap: 2 },
  recordLine: { marginTop: 4 },
  notice: { marginTop: space.md },
  wifi: { marginTop: space.md },
  action: { marginTop: space.lg },
  actionGap: { marginTop: 12 },
});
