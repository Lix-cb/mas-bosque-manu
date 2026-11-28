import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, TextInput } from 'react-native';

import { OperationScreen } from '@/components/shell';
import { Button, Card, IconRow, Notice, Txt } from '@/components/ui';
import { RESOLUTION_LABEL, STATUS_LABEL } from '@/constants/incident-status';
import { useAppState } from '@/hooks/use-app-state';
import { useIncidentDetail } from '@/hooks/use-incident-detail';
import type { Resolution } from '@/types/models';
import { color, iconSize, minTouchTarget, radius, space, typography } from '@/constants/theme';

/**
 * R07 · Close incident. Needs an explicit confirmation and is only offered when the
 * server allows it (from "En sitio" or "Evacuado"). The server records who closed
 * it, when and with which result.
 */
export default function CloseIncidentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { transition } = useAppState();
  const { detail, error, loaded, reload } = useIncidentDetail(id);
  const [confirming, setConfirming] = useState(false);
  const [resolution, setResolution] = useState<Resolution | null>(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [rejection, setRejection] = useState<string | null>(null);

  if (!detail) {
    return (
      <OperationScreen title="Cerrar incidente">
        {loaded ? (
          <Notice tone="warning">{error?.message ?? 'No encontramos este incidente.'}</Notice>
        ) : (
          <Txt variant="support">Consultando el incidente…</Txt>
        )}
        <Button label="Volver a las alertas" onPress={() => router.replace('/(tabs)/alertas')} style={styles.action} />
      </OperationScreen>
    );
  }

  const canClose = detail.allowedTransitions.includes('cerrado');
  const options = detail.closeResolutions;
  const chosen = resolution && options.includes(resolution) ? resolution : (options[0] ?? null);

  const confirmClose = async () => {
    setConfirming(false);
    setSaving(true);
    setRejection(null);
    try {
      const result = await transition(detail.folio, {
        toStatus: 'cerrado',
        expectedStatus: detail.status,
        note: note.trim() || null,
        resolution: chosen,
      });
      if (result.ok) router.replace(`/incidente/${detail.folio}/seguimiento`);
      else if (result.reason === 'pendiente') router.replace('/sin-conexion');
      else {
        setRejection(result.message);
        await reload();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <OperationScreen title="Cerrar incidente">
      <Card tone="success">
        <Feather name="flag" size={iconSize.md} color={color.success} />
        <Txt variant="section" tone="success" style={styles.headline}>
          Finalizar atención
        </Txt>
        <Txt variant="support" style={styles.headlineBody}>
          Cierra el caso solo después de completar el procedimiento.
        </Txt>
      </Card>

      <Card style={styles.summary}>
        <IconRow icon="file-text" title="Incidente" detail={`${detail.folio} · ${STATUS_LABEL[detail.status]}`} />
        <IconRow
          icon="check-circle"
          title="Resultado"
          detail={chosen ? RESOLUTION_LABEL[chosen] : 'Sin resultado disponible'}
          tone="success"
        />
      </Card>

      {options.length > 1 ? (
        <Card style={styles.summary}>
          <Txt variant="bodyStrong" tone="textPrimary">
            Resultado del cierre
          </Txt>
          {options.map((option) => (
            <Pressable
              key={option}
              onPress={() => setResolution(option)}
              accessibilityRole="radio"
              accessibilityState={{ selected: chosen === option }}
              style={({ pressed }) => [styles.option, chosen === option && styles.optionSelected, pressed && styles.pressed]}
            >
              <Txt variant="body">{RESOLUTION_LABEL[option]}</Txt>
            </Pressable>
          ))}
        </Card>
      ) : null}

      <Card style={styles.summary}>
        <Txt variant="bodyStrong" tone="textPrimary">
          Notas finales (opcional)
        </Txt>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Resumen de acciones realizadas"
          placeholderTextColor={color.textMuted}
          multiline
          maxLength={1000}
          accessibilityLabel="Notas finales"
          style={styles.input}
        />
      </Card>

      {rejection ? (
        <Notice tone="danger" style={styles.notice}>
          {rejection}
        </Notice>
      ) : null}

      <Notice tone="warning" style={styles.notice}>
        El cierre solo cuenta cuando el servidor lo confirma.
      </Notice>

      <Button
        label={saving ? 'Enviando al servidor…' : 'Confirmar cierre'}
        onPress={() => setConfirming(true)}
        disabled={!canClose || !chosen || saving}
        disabledHint={
          detail.status === 'cerrado'
            ? 'Este incidente ya está cerrado.'
            : !canClose
              ? 'El cierre se habilita cuando el incidente llega a "En sitio" o "Evacuado".'
              : undefined
        }
        fullWidth={false}
        style={styles.action}
      />
      <Button
        label="Cancelar"
        kind="ghost"
        fullWidth={false}
        onPress={() => router.replace(`/incidente/${detail.folio}/seguimiento`)}
        style={styles.actionGap}
      />

      <Modal visible={confirming} transparent animationType="fade" onRequestClose={() => setConfirming(false)}>
        <Pressable style={styles.backdrop} accessibilityLabel="Cerrar el diálogo" accessibilityRole="button" onPress={() => setConfirming(false)}>
          <Pressable style={styles.dialog} onPress={() => undefined}>
            <Txt variant="section" tone="textPrimary">
              ¿Cerrar {detail.folio}?
            </Txt>
            <Txt variant="support" style={styles.dialogBody}>
              El caso pasará a «Cerrado» con el resultado «{chosen ? RESOLUTION_LABEL[chosen] : ''}». El visitante verá que
              la atención terminó.
            </Txt>
            <Button label="Sí, cerrar el caso" onPress={() => void confirmClose()} style={styles.dialogAction} />
            <Button label="Volver" kind="secondary" onPress={() => setConfirming(false)} style={styles.dialogActionGap} />
          </Pressable>
        </Pressable>
      </Modal>
    </OperationScreen>
  );
}

const styles = StyleSheet.create({
  headline: { marginTop: 10 },
  headlineBody: { marginTop: 6 },
  summary: { marginTop: space.md },
  option: {
    minHeight: minTouchTarget,
    justifyContent: 'center',
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: color.border,
    paddingHorizontal: 12,
    marginTop: 8,
  },
  optionSelected: { borderColor: color.primary, backgroundColor: color.surfaceSoft },
  input: {
    marginTop: 10,
    minHeight: 72,
    textAlignVertical: 'top',
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: color.border,
    padding: 12,
    color: color.textBody,
    ...typography.body,
  },
  notice: { marginTop: space.md },
  action: { marginTop: space.md },
  actionGap: { marginTop: 8 },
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
  pressed: { opacity: 0.8 },
});
