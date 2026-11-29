import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { IncidentTimeline, resolutionText } from '@/components/incident-parts';
import { OperationScreen } from '@/components/shell';
import { Button, Notice, Txt } from '@/components/ui';
import { formatTime } from '@/constants/format';
import { STATUS_LABEL } from '@/constants/incident-status';
import { useIncidentDetail } from '@/hooks/use-incident-detail';
import type { IncidentStatus } from '@/types/models';
import { space, tabular } from '@/constants/theme';

/** R06 · Follow-up: the history recorded by the server. Links to R05, R04 and R07. */
export default function FollowUpScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { detail, error, loaded } = useIncidentDetail(id);

  if (!detail) {
    return (
      <OperationScreen title="Seguimiento" back={`/incidente/${id}`}>
        {loaded ? (
          <Notice tone="warning">{error?.message ?? 'No encontramos este incidente.'}</Notice>
        ) : (
          <Txt variant="support">Consultando el incidente…</Txt>
        )}
        <Button label="Volver a las alertas" onPress={() => router.replace('/(tabs)/alertas')} style={styles.action} />
      </OperationScreen>
    );
  }

  const lastEvent = detail.events[detail.events.length - 1];
  const next = detail.allowedTransitions.find((status) => status !== 'cerrado');
  const canClose = detail.allowedTransitions.includes('cerrado');
  const canUpdate = Boolean(next);
  const resolution = resolutionText(detail);
  const closed = detail.status === 'cerrado';

  return (
    <OperationScreen title="Seguimiento" subtitle={detail.title} back={`/incidente/${detail.folio}`}>
      <View style={styles.head}>
        <Txt variant="display" tone="textPrimary" style={tabular}>
          {detail.folio}
        </Txt>
        <Txt variant="section" tone={closed ? 'textSecondary' : 'success'}>
          {statusHeadline(detail.status)}
        </Txt>
        <Txt variant="support" style={tabular}>
          {`Última actualización confirmada a las ${formatTime(lastEvent?.createdAt ?? detail.updatedAt)}.`}
          {resolution ? ` ${resolution}.` : ''}
        </Txt>
      </View>

      {error && error.kind !== 'http' ? (
        <Notice tone="warning" style={styles.notice}>
          Sin conexión con el servidor: el historial puede no estar al día.
        </Notice>
      ) : null}

      <IncidentTimeline
        events={detail.events}
        nextStep={next ? `Registrar ${STATUS_LABEL[next].toLocaleLowerCase('es-MX')}` : canClose ? 'Cerrar el incidente' : undefined}
        style={styles.timeline}
      />

      <Button
        label="Actualizar estado"
        onPress={() => router.push(`/incidente/${detail.folio}/estado`)}
        disabled={!canUpdate}
        disabledHint={canUpdate ? undefined : closed ? 'El incidente ya está cerrado.' : 'No hay una etapa siguiente para tu cuenta.'}
        style={styles.action}
      />
      <Button label="Ver mapa" kind="secondary" onPress={() => router.push(`/incidente/${detail.folio}/mapa`)} style={styles.actionGap} />
      <Button
        label="Cerrar incidente"
        kind="secondary"
        onPress={() => router.push(`/incidente/${detail.folio}/cierre`)}
        disabled={!canClose}
        disabledHint={canClose ? undefined : 'El cierre se habilita cuando el incidente llega a «En sitio» o «Evacuado».'}
        style={styles.actionGap}
      />
    </OperationScreen>
  );
}

function statusHeadline(status: IncidentStatus): string {
  if (status === 'cerrado') return 'Atención cerrada';
  if (status === 'evacuado') return 'Evacuación registrada';
  if (status === 'nueva') return 'Sin aceptar';
  return 'Atención en progreso';
}

const styles = StyleSheet.create({
  head: { gap: 4, paddingBottom: space.md },
  notice: { marginBottom: space.md },
  timeline: {},
  action: { marginTop: space.lg },
  actionGap: { marginTop: 12 },
});

