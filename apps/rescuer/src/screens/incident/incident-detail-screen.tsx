import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { CutButton, CutView } from '@/components/cut';
import { Diamond } from '@/components/icon';
import { ageParts, priorityTone, resolutionText, statusTone } from '@/components/incident-parts';
import { OperationScreen } from '@/components/shell';
import { Button, IconRow, Notice, Tag, Txt } from '@/components/ui';
import { formatDateTime, formatTime } from '@/constants/format';
import { CATEGORY_LABEL, STATUS_LABEL } from '@/constants/incident-status';
import { useAppState } from '@/hooks/use-app-state';
import { useIncidentDetail } from '@/hooks/use-incident-detail';
import type { Incident } from '@/types/models';
import { color, cut, space, tabular } from '@/constants/theme';

/**
 * R03 · Incident detail. "Aceptar incidente" asks the server to assign it to this
 * rescuer; if someone else got it first, the server says who. While it can still be
 * accepted, the head of the screen is the obsidian slab with that action. Links to R04
 * (map), R05 (update status) and R06 (follow-up).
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
        <OperationScreen title="Detalle del incidente" back="/(tabs)/alertas">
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
  const canAccept = Boolean(detail?.canAccept);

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

  const source = incident.source === 'visitante' ? 'App del visitante' : incident.source === 'panel' ? 'Capturado en el panel' : 'Registro de prueba';
  const received = `Recibido el ${formatDateTime(incident.receivedAt)}. ${CATEGORY_LABEL[incident.category]}, ${source.toLocaleLowerCase('es-MX')}.`;
  const gpsLabel = incident.location
    ? `${incident.location.latitude.toFixed(5)}, ${incident.location.longitude.toFixed(5)}${
        incident.location.accuracyM !== null ? `, ±${Math.round(incident.location.accuracyM)} m` : ''
      }. ${incident.location.source === 'gps' ? 'GPS' : 'Última posición conocida'} a las ${formatTime(incident.location.capturedAt)}. La posición puede variar bajo vegetación densa.`
    : 'Sin coordenadas: usa la zona reportada.';
  const assignment = incident.assignee
    ? `${mine ? 'Tú' : incident.assignee.displayName}${incident.assignee.teamName ? `, ${incident.assignee.teamName}` : ''}`
    : 'Sin asignar';

  return (
    <OperationScreen title="Detalle del incidente" back="/(tabs)/alertas">
      {canAccept ? (
        <CutView fill={color.slab} cut={cut.slab} style={styles.slab} accessibilityLabel={`${incident.folio} sin asignar`}>
          <View style={styles.slabHead}>
            <Diamond size={16} fill={color.lava} />
            <Txt variant="label" style={[styles.sulfur, styles.flex, tabular]}>
              {`Sin asignar desde ${ageParts(incident.receivedAt).words}`}
            </Txt>
            <Txt variant="caption" style={styles.onSlabMuted}>
              {`Prioridad ${incident.priority}`}
            </Txt>
          </View>
          <View style={styles.titleBlock}>
            <Txt variant="hero" style={[styles.onSlab, tabular]} accessibilityLabel={`Folio ${incident.folio}`}>
              {incident.folio}
            </Txt>
            <Txt variant="section" style={styles.onSlab}>
              {incident.title}
            </Txt>
            <Txt variant="caption" style={styles.onSlabMuted}>
              {received}
            </Txt>
            {incident.isTest ? (
              <View style={styles.testTag}>
                <Txt variant="caption" style={styles.testTagText}>
                  Prueba local
                </Txt>
              </View>
            ) : null}
          </View>
          <CutButton
            fill={color.lava}
            pressedFill={color.lavaPressed}
            disabledFill={color.slabRaised}
            cut={cut.action}
            onPress={() => setConfirming(true)}
            disabled={busy}
            accessibilityLabel={busy ? 'Aceptando…' : 'Aceptar incidente'}
            accessibilityHint="Pide al servidor que te asigne este incidente"
            style={styles.accept}
          >
            <Txt variant="button" style={styles.acceptLabel}>
              {busy ? 'Aceptando…' : 'Aceptar incidente'}
            </Txt>
          </CutButton>
        </CutView>
      ) : (
        <View style={styles.head}>
          <View style={styles.tags}>
            <Tag label={`Prioridad ${incident.priority}`} tone={priorityTone[incident.priority]} />
            {incident.isTest ? <Tag label="Prueba local" tone="warning" /> : null}
          </View>
          <Txt variant="hero" tone="textPrimary" style={[styles.folio, tabular]}>
            {incident.folio}
          </Txt>
          <Txt variant="section" tone="textPrimary">
            {incident.title}
          </Txt>
          <Txt variant="support" style={styles.subtitle}>
            {received}
          </Txt>
        </View>
      )}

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

      <View style={styles.facts}>
        <IconRow icon="senal" title="Zona reportada" detail={incident.reference?.isManual ? `${incident.zoneLabel}, elegida a mano` : incident.zoneLabel} />
        <IconRow icon="doc" title="Descripción" detail={incident.description ?? 'Sin descripción adjunta'} />
        <IconRow icon="crosshair" title="Ubicación GPS" detail={gpsLabel} />
        <IconRow icon="profile" title="Asignación" detail={assignment} tone={mine ? 'success' : 'info'} />
      </View>

      <View style={styles.statusRow}>
        <Txt variant="support">Estado actual</Txt>
        <Tag label={STATUS_LABEL[incident.status]} tone={statusTone[incident.status]} />
        {resolutionText(incident) ? <Txt variant="support">{resolutionText(incident)}</Txt> : null}
      </View>

      <Button
        label="Ver ubicación en mapa"
        kind={canAccept ? 'secondary' : 'primary'}
        onPress={() => router.push(`/incidente/${incident.folio}/mapa`)}
        style={styles.action}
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
      <Button label="Ver seguimiento" kind="secondary" onPress={() => router.push(`/incidente/${incident.folio}/seguimiento`)} style={styles.actionGap} />
      <Button label="Regresar a las alertas" kind="ghost" onPress={() => router.replace('/(tabs)/alertas')} style={styles.actionGap} />

      <Modal visible={confirming} transparent animationType="fade" onRequestClose={() => setConfirming(false)}>
        <Pressable style={styles.backdrop} accessibilityLabel="Cerrar el diálogo" accessibilityRole="button" onPress={() => setConfirming(false)}>
          <Pressable style={styles.dialog} onPress={() => undefined}>
            <Txt variant="section" tone="textPrimary">
              ¿Aceptar {incident.folio}?
            </Txt>
            <Txt variant="support" style={styles.dialogBody}>
              Quedará asignado a ti y el visitante verá que un rescatista aceptó su solicitud. Si otro rescatista lo
              aceptó antes, el servidor te lo dirá.
            </Txt>
            <Button label="Sí, aceptar" kind="danger" onPress={() => void doAccept()} style={styles.dialogAction} />
            <Button label="Volver" kind="secondary" onPress={() => setConfirming(false)} style={styles.dialogActionGap} />
          </Pressable>
        </Pressable>
      </Modal>
    </OperationScreen>
  );
}

function MissingIncident({ message }: { message?: string }) {
  return (
    <OperationScreen title="Incidente no disponible" back="/(tabs)/alertas">
      <Notice tone="warning">{message ?? 'No encontramos este incidente. Vuelve a la bandeja para elegir otro.'}</Notice>
      <Button label="Volver a las alertas" onPress={() => router.replace('/(tabs)/alertas')} style={styles.action} />
    </OperationScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  onSlab: { color: color.onSlab },
  onSlabMuted: { color: color.onSlabMuted },
  sulfur: { color: color.sulfur },
  slab: { padding: 18, gap: 14 },
  slabHead: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  titleBlock: { gap: 4 },
  testTag: { alignSelf: 'flex-start', marginTop: 4, paddingVertical: 3, paddingHorizontal: 8, backgroundColor: color.sulfur },
  testTagText: { color: color.slab, fontWeight: '600' },
  accept: { height: 56, alignItems: 'center', justifyContent: 'center' },
  acceptLabel: { color: color.textOnPrimary, fontSize: 17 },
  head: { paddingBottom: space.md },
  tags: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  folio: { marginTop: 10 },
  subtitle: { marginTop: 6, color: color.textSecondary },
  notice: { marginTop: space.md },
  facts: { marginTop: space.md, paddingTop: 4, borderTopWidth: 1, borderTopColor: color.border },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: space.sm,
    paddingTop: space.md,
    borderTopWidth: 1,
    borderTopColor: color.border,
    flexWrap: 'wrap',
  },
  action: { marginTop: space.lg },
  actionGap: { marginTop: 12 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(19, 20, 22, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.lg,
  },
  dialog: { width: '100%', maxWidth: 360, backgroundColor: color.surface, padding: space.lg },
  dialogBody: { marginTop: 10 },
  dialogAction: { marginTop: space.lg },
  dialogActionGap: { marginTop: 10 },
});
