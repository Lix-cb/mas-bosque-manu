import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { priorityTone, resolutionText, statusTone } from '@/components/incident-parts';
import { OperationScreen } from '@/components/shell';
import { Button, Card, IconRow, Notice, Tag, Txt } from '@/components/ui';
import { formatDateTime, formatTime } from '@/constants/format';
import { CATEGORY_LABEL, STATUS_LABEL } from '@/constants/incident-status';
import { useAppState } from '@/hooks/use-app-state';
import { useIncidentDetail } from '@/hooks/use-incident-detail';
import type { Incident } from '@/types/models';
import { color, radius, space } from '@/constants/theme';

/**
 * R03 · Incident detail. "Aceptar incidente" asks the server to assign it to this
 * rescuer; if someone else got it first, the server says who. Links to R04 (map),
 * R05 (update status) and R06 (follow-up).
 */
export default function IncidentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile, accept, findIncident, pending } = useAppState();
  const { detail, error, loaded, reload } = useIncidentDetail(id);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'warning' | 'danger'; text: string } | null>(null);

  const cached = findIncident(id);
  const incident: Incident | undefined = detail ?? cached;

  if (!incident) {
    if (!loaded) {
      return (
        <OperationScreen title="Detalle del incidente">
          <Txt variant="support">Consultando el incidente…</Txt>
        </OperationScreen>
      );
    }
    return <MissingIncident message={error?.message} />;
  }

  // Taken by another rescuer after this phone opened it.
  if (error?.code === 'INCIDENT_NOT_VISIBLE') return <MissingIncident message={error.message} />;

  const mine = incident.assignee?.id === profile?.id;
  const canUpdate = Boolean(detail && detail.allowedTransitions.some((status) => status !== 'cerrado'));
  const pendingHere = pending.filter((action) => action.folio === incident.folio);

  const doAccept = async () => {
    setConfirming(false);
    setBusy(true);
    try {
      const result = await accept(incident.folio);
      if (result.ok) {
        setMessage({ tone: 'success', text: `Aceptaste ${incident.folio}. El servidor lo registró a las ${formatTime(result.incident.acceptedAt)}.` });
      } else if (result.reason === 'pendiente') {
        router.push('/sin-conexion');
      } else {
        setMessage({ tone: 'danger', text: result.message });
      }
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const gpsLabel = incident.location
    ? `${incident.location.latitude.toFixed(5)}, ${incident.location.longitude.toFixed(5)}${
        incident.location.accuracyM !== null ? ` · ±${Math.round(incident.location.accuracyM)} m` : ''
      } · ${incident.location.source === 'gps' ? 'GPS' : 'última posición conocida'} ${formatTime(incident.location.capturedAt)}`
    : 'Sin coordenadas: usa la zona reportada';

  return (
    <OperationScreen title="Detalle del incidente">
      <Card tone={PRIORITY_CARD_TONE[incident.priority]}>
        <View style={styles.tags}>
          <Tag label={`Prioridad ${incident.priority}`} tone={priorityTone[incident.priority]} />
          {incident.isTest ? <Tag label="Prueba local" tone="neutral" /> : null}
        </View>
        <Txt variant="title" tone="textPrimary" style={styles.title}>
          {incident.folio} · {incident.title}
        </Txt>
        <Txt variant="support" style={styles.subtitle}>
          Recibido {formatDateTime(incident.receivedAt)} · {CATEGORY_LABEL[incident.category]} ·{' '}
          {incident.source === 'visitante' ? 'App del visitante' : incident.source === 'panel' ? 'Capturado en el panel' : 'Registro de prueba'}
        </Txt>
      </Card>

      {message ? (
        <Notice tone={message.tone} style={styles.notice}>
          {message.text}
        </Notice>
      ) : null}
      {error && error.kind !== 'http' ? (
        <Notice tone="warning" style={styles.notice}>
          Sin conexión con el servidor: se muestra la última información confirmada.
        </Notice>
      ) : null}
      {pendingHere.length > 0 ? (
        <Notice tone="warning" style={styles.notice}>
          {`Hay ${pendingHere.length === 1 ? 'un cambio' : `${pendingHere.length} cambios`} sin confirmar para este incidente.`}
        </Notice>
      ) : null}

      <Card style={styles.facts}>
        <IconRow icon="map-pin" title="Zona reportada" detail={incident.reference?.isManual ? `${incident.zoneLabel} · elegida a mano` : incident.zoneLabel} />
        <IconRow icon="activity" title="Descripción" detail={incident.description ?? 'Sin descripción adjunta'} />
        <IconRow icon="crosshair" title="Ubicación GPS" detail={gpsLabel} />
        <IconRow
          icon="user"
          title="Asignación"
          detail={incident.assignee ? `${mine ? 'Tú' : incident.assignee.displayName}${incident.assignee.teamName ? ` · ${incident.assignee.teamName}` : ''}` : 'Sin asignar'}
          tone={mine ? 'success' : 'info'}
        />
      </Card>

      <Card tone="soft" style={styles.note}>
        <Txt variant="support" tone="primaryDeep">
          La posición puede variar bajo vegetación densa.
        </Txt>
      </Card>

      <View style={styles.statusRow}>
        <Txt variant="support">Estado actual:</Txt>
        <Tag label={STATUS_LABEL[incident.status]} tone={statusTone[incident.status]} />
        {resolutionText(incident) ? <Txt variant="support">{resolutionText(incident)}</Txt> : null}
      </View>

      {detail?.canAccept ? (
        <Button
          label={busy ? 'Aceptando…' : 'Aceptar incidente'}
          onPress={() => setConfirming(true)}
          disabled={busy}
          accessibilityHint="Pide al servidor que te asigne este incidente"
          style={styles.action}
        />
      ) : null}
      <Button
        label="Ver ubicación en mapa"
        kind={detail?.canAccept ? 'secondary' : 'primary'}
        onPress={() => router.push(`/incidente/${incident.folio}/mapa`)}
        style={detail?.canAccept ? styles.actionGap : styles.action}
      />
      <Button
        label="Actualizar estado"
        kind="secondary"
        onPress={() => router.push(`/incidente/${incident.folio}/estado`)}
        disabled={!canUpdate}
        disabledHint={
          canUpdate
            ? undefined
            : incident.status === 'cerrado'
              ? 'Este incidente ya está cerrado.'
              : incident.assignee && !mine
                ? 'Solo el rescatista asignado puede actualizarlo.'
                : 'Acepta el incidente para poder actualizarlo.'
        }
        style={styles.actionGap}
      />
      <Button
        label="Ver seguimiento"
        kind="secondary"
        onPress={() => router.push(`/incidente/${incident.folio}/seguimiento`)}
        style={styles.actionGap}
      />
      <Button label="Regresar a las alertas" kind="ghost" onPress={() => router.replace('/(tabs)/alertas')} style={styles.actionGap} />

      <Modal visible={confirming} transparent animationType="fade" onRequestClose={() => setConfirming(false)}>
        <Pressable style={styles.backdrop} accessibilityLabel="Cerrar el diálogo" accessibilityRole="button" onPress={() => setConfirming(false)}>
          <Pressable style={styles.dialog} onPress={() => undefined}>
            <Txt variant="section" tone="textPrimary">
              ¿Aceptar {incident.folio}?
            </Txt>
            <Txt variant="support" style={styles.dialogBody}>
              Quedará asignado a ti y el visitante verá que un rescatista aceptó su solicitud. Si otro
              rescatista lo aceptó antes, el servidor te lo dirá.
            </Txt>
            <Button label="Sí, aceptar" onPress={() => void doAccept()} style={styles.dialogAction} />
            <Button label="Volver" kind="secondary" onPress={() => setConfirming(false)} style={styles.dialogActionGap} />
          </Pressable>
        </Pressable>
      </Modal>
    </OperationScreen>
  );
}

function MissingIncident({ message }: { message?: string }) {
  return (
    <OperationScreen title="Incidente no disponible">
      <Notice tone="warning">{message ?? 'No encontramos este incidente. Vuelve a la bandeja para elegir otro.'}</Notice>
      <Button label="Volver a las alertas" onPress={() => router.replace('/(tabs)/alertas')} style={styles.action} />
    </OperationScreen>
  );
}

const PRIORITY_CARD_TONE = { alta: 'danger', media: 'warning', baja: 'soft' } as const;

const styles = StyleSheet.create({
  tags: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  title: { marginTop: 12 },
  subtitle: { marginTop: 6, color: color.textSecondary },
  notice: { marginTop: space.md },
  facts: { marginTop: space.md },
  note: { marginTop: space.md },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: space.md, flexWrap: 'wrap' },
  action: { marginTop: space.md },
  actionGap: { marginTop: 12 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 45, 88, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.lg,
  },
  dialog: { width: '100%', maxWidth: 360, backgroundColor: color.surface, borderRadius: radius.lg, padding: space.lg },
  dialogBody: { marginTop: 10 },
  dialogAction: { marginTop: space.lg },
  dialogActionGap: { marginTop: 10 },
});
