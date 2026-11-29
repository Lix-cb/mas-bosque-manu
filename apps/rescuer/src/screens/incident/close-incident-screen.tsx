import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Icon } from '@/components/icon';
import { OperationScreen } from '@/components/shell';
import { Button, IconRow, Notice, Txt } from '@/components/ui';
import { RESOLUTION_LABEL, STATUS_LABEL } from '@/constants/incident-status';
import { useAppState } from '@/hooks/use-app-state';
import { useIncidentDetail } from '@/hooks/use-incident-detail';
import type { Resolution } from '@/types/models';
import { color, minTouchTarget, resolveFont, space, typography } from '@/constants/theme';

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
  const [focused, setFocused] = useState(false);

  if (!detail) {
    return (
      <OperationScreen title="Cerrar incidente" back={`/incidente/${id}`}>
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
    <OperationScreen title="Cerrar incidente" subtitle={detail.title} back={`/incidente/${detail.folio}/seguimiento`}>
      <View style={styles.head}>
        <Icon name="flag" size={28} tint={color.thermal} weight={2.2} />
        <View style={styles.flex}>
          <Txt variant="section" tone="textPrimary">
            Finalizar atención
          </Txt>
          <Txt variant="support">Cierra el caso solo después de completar el procedimiento.</Txt>
        </View>
      </View>

      <View style={styles.block}>
        <IconRow icon="doc" title="Incidente" detail={`${detail.folio}, ${STATUS_LABEL[detail.status].toLocaleLowerCase('es-MX')}`} />
        <IconRow icon="confirmed" title="Resultado" detail={chosen ? RESOLUTION_LABEL[chosen] : 'Sin resultado disponible'} tone="success" />
      </View>

      {options.length > 1 ? (
        <View style={styles.block}>
          <Txt variant="label" tone="textPrimary">
            Resultado del cierre
          </Txt>
          <View style={styles.options} accessibilityRole="radiogroup">
            {options.map((option) => {
              const selected = chosen === option;
              return (
                <Pressable
                  key={option}
                  onPress={() => setResolution(option)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={RESOLUTION_LABEL[option]}
                  style={({ pressed }) => [styles.option, selected && styles.optionSelected, pressed && styles.pressed]}
                >
                  <View style={[styles.mark, selected && styles.markOn]}>{selected ? <View style={styles.markDot} /> : null}</View>
                  <Txt variant="body" tone="textPrimary" style={[styles.flex, selected && styles.strong]}>
                    {RESOLUTION_LABEL[option]}
                  </Txt>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <View style={styles.block}>
        <Txt variant="label" tone="textPrimary">
          Notas finales (opcional)
        </Txt>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Resumen de acciones realizadas"
          placeholderTextColor={color.textMuted}
          selectionColor={color.thermal}
          cursorColor={color.slab}
          multiline
          maxLength={1000}
          accessibilityLabel="Notas finales"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[styles.input, focused && styles.inputFocused]}
        />
      </View>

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
              ? 'El cierre se habilita cuando el incidente llega a «En sitio» o «Evacuado».'
              : undefined
        }
        style={styles.action}
      />
      <Button label="Cancelar" kind="ghost" onPress={() => router.replace(`/incidente/${detail.folio}/seguimiento`)} style={styles.actionGap} />

      <Modal visible={confirming} transparent animationType="fade" onRequestClose={() => setConfirming(false)}>
        <Pressable style={styles.backdrop} accessibilityLabel="Cerrar el diálogo" accessibilityRole="button" onPress={() => setConfirming(false)}>
          <Pressable style={styles.dialog} onPress={() => undefined}>
            <Txt variant="section" tone="textPrimary">
              ¿Cerrar {detail.folio}?
            </Txt>
            <Txt variant="support" style={styles.dialogBody}>
              El caso pasará a «Cerrado» con el resultado «{chosen ? RESOLUTION_LABEL[chosen] : ''}». El visitante verá que la
              atención terminó.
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
  flex: { flex: 1 },
  strong: { fontWeight: '600' },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingBottom: space.md },
  block: { paddingVertical: space.md, borderTopWidth: 1, borderTopColor: color.border },
  options: { marginTop: 8, gap: 8 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: minTouchTarget + 4,
    borderWidth: 1,
    borderColor: color.divider,
    backgroundColor: color.surface,
    paddingHorizontal: 12,
  },
  optionSelected: { borderColor: color.slab, backgroundColor: color.surfaceSoft },
  mark: { width: 18, height: 18, borderWidth: 1.75, borderColor: color.textSecondary, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '45deg' }] },
  markOn: { borderColor: color.slab },
  markDot: { width: 8, height: 8, backgroundColor: color.slab },
  input: {
    marginTop: 10,
    minHeight: 96,
    textAlignVertical: 'top',
    borderWidth: 1.5,
    borderColor: color.border,
    backgroundColor: color.surface,
    padding: 12,
    color: color.textBody,
    ...resolveFont(typography.body),
  },
  inputFocused: { borderColor: color.slab },
  notice: { marginTop: space.md },
  action: { marginTop: space.lg },
  actionGap: { marginTop: 10 },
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
  pressed: { opacity: 0.85 },
});
