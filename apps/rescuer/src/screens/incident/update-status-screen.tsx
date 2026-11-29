import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { ResponseCycle, statusTone } from '@/components/incident-parts';
import { OperationScreen } from '@/components/shell';
import { Button, Notice, Tag, Txt } from '@/components/ui';
import { STATUS_LABEL } from '@/constants/incident-status';
import { useAppState } from '@/hooks/use-app-state';
import { useIncidentDetail } from '@/hooks/use-incident-detail';
import type { IncidentStatus } from '@/types/models';
import { color, resolveFont, space, tabular, typography } from '@/constants/theme';

/**
 * R05 · Update status.
 * - Only the steps the server allows for this account can be selected.
 * - The request says which status it expects to change from, so a stale screen
 *   cannot skip or repeat a step.
 * - Without a server confirmation, the change waits in R08 and the incident keeps
 *   its last confirmed status.
 */
export default function UpdateStatusScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { transition } = useAppState();
  const { detail, error, loaded, reload } = useIncidentDetail(id);
  const [selected, setSelected] = useState<IncidentStatus | null>(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [rejection, setRejection] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);

  if (!detail) {
    return (
      <OperationScreen title="Actualizar estado" back={`/incidente/${id}`}>
        {loaded ? (
          <Notice tone="warning">{error?.message ?? 'No encontramos este incidente.'}</Notice>
        ) : (
          <Txt variant="support">Consultando el incidente…</Txt>
        )}
        <Button label="Volver a las alertas" onPress={() => router.replace('/(tabs)/alertas')} style={styles.action} />
      </OperationScreen>
    );
  }

  // Closing has its own screen (R07).
  const allowed: IncidentStatus[] = detail.allowedTransitions.filter((status) => status !== 'cerrado');
  const choice = selected && allowed.includes(selected) ? selected : (allowed[0] ?? null);

  const save = async () => {
    if (!choice) return;
    setSaving(true);
    setRejection(null);
    try {
      const result = await transition(detail.folio, {
        toStatus: choice,
        expectedStatus: detail.status,
        note: note.trim() || null,
        resolution: null,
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
    <OperationScreen title="Actualizar estado" subtitle={detail.title} back={`/incidente/${detail.folio}`}>
      <View style={styles.head}>
        <Txt variant="display" tone="textPrimary" style={tabular}>
          {detail.folio}
        </Txt>
        <Tag label={STATUS_LABEL[detail.status]} tone={statusTone[detail.status]} />
      </View>
      <Txt variant="support" style={styles.hint}>
        {allowed.length > 0
          ? 'Selecciona la siguiente etapa permitida.'
          : detail.allowedTransitions.includes('cerrado')
            ? 'La siguiente acción es cerrar el incidente.'
            : 'No tienes etapas disponibles para este incidente.'}
      </Txt>

      {rejection ? (
        <Notice tone="danger" style={styles.rejection}>
          {rejection}
        </Notice>
      ) : null}

      <View style={styles.cycle}>
        <ResponseCycle incident={detail} allowed={allowed} selected={choice} onSelect={setSelected} />
      </View>

      <View style={styles.notes}>
        <Txt variant="label" tone="textPrimary">
          Notas de atención (opcional)
        </Txt>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Añade información operativa sin datos innecesarios."
          placeholderTextColor={color.textMuted}
          selectionColor={color.thermal}
          cursorColor={color.slab}
          multiline
          maxLength={1000}
          accessibilityLabel="Notas de atención"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[styles.input, focused && styles.inputFocused]}
        />
      </View>

      <Button
        label={saving ? 'Enviando al servidor…' : 'Guardar actualización'}
        onPress={() => void save()}
        disabled={!choice || saving}
        disabledHint={!choice && !saving ? 'No hay una etapa siguiente disponible para este incidente.' : undefined}
        accessibilityHint="Envía el cambio al servidor; se registra con tu nombre y la hora"
        style={styles.action}
      />
      {detail.allowedTransitions.includes('cerrado') ? (
        <Button label="Cerrar incidente" kind="secondary" onPress={() => router.push(`/incidente/${detail.folio}/cierre`)} style={styles.actionGap} />
      ) : null}
      <Button
        label="Cancelar"
        kind="ghost"
        onPress={() => (router.canGoBack() ? router.back() : router.replace(`/incidente/${id}`))}
        style={styles.actionGap}
      />
    </OperationScreen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  hint: { marginTop: 8 },
  rejection: { marginTop: space.md },
  cycle: { marginTop: space.md },
  notes: { paddingTop: space.md, borderTopWidth: 1, borderTopColor: color.border },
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
  action: { marginTop: space.lg },
  actionGap: { marginTop: 10 },
});
