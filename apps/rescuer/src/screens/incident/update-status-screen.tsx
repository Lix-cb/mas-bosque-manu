import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';

import { ResponseCycle, statusTone } from '@/components/incident-parts';
import { OperationScreen } from '@/components/shell';
import { Button, Card, Notice, Tag, Txt } from '@/components/ui';
import { STATUS_LABEL } from '@/constants/incident-status';
import { useAppState } from '@/hooks/use-app-state';
import { useIncidentDetail } from '@/hooks/use-incident-detail';
import type { IncidentStatus } from '@/types/models';
import { color, radius, space, typography } from '@/constants/theme';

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

  if (!detail) {
    return (
      <OperationScreen title="Actualizar estado">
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
    <OperationScreen title="Actualizar estado">
      <Card tone="soft">
        <Txt variant="section" tone="textPrimary">
          {detail.folio}
        </Txt>
        <Tag label={STATUS_LABEL[detail.status]} tone={statusTone[detail.status]} style={styles.tag} />
        <Txt variant="support" style={styles.hint}>
          {allowed.length > 0
            ? 'Selecciona la siguiente etapa permitida.'
            : detail.allowedTransitions.includes('cerrado')
              ? 'La siguiente acción es cerrar el incidente.'
              : 'No tienes etapas disponibles para este incidente.'}
        </Txt>
      </Card>

      {rejection ? (
        <Notice tone="danger" style={styles.cycle}>
          {rejection}
        </Notice>
      ) : null}

      <ResponseCycle incident={detail} allowed={allowed} selected={choice} onSelect={setSelected} />

      <Card style={styles.notes}>
        <Txt variant="bodyStrong" tone="textPrimary">
          Notas de atención (opcional)
        </Txt>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Añade información operativa sin datos innecesarios."
          placeholderTextColor={color.textMuted}
          multiline
          maxLength={1000}
          accessibilityLabel="Notas de atención"
          style={styles.input}
        />
      </Card>

      <Button
        label={saving ? 'Enviando al servidor…' : 'Guardar actualización'}
        onPress={() => void save()}
        fullWidth={false}
        disabled={!choice || saving}
        disabledHint={!choice && !saving ? 'No hay una etapa siguiente disponible para este incidente.' : undefined}
        accessibilityHint="Envía el cambio al servidor; se registra con tu nombre y la hora"
        style={styles.action}
      />
      {detail.allowedTransitions.includes('cerrado') ? (
        <Button
          label="Cerrar incidente"
          kind="secondary"
          fullWidth={false}
          onPress={() => router.push(`/incidente/${detail.folio}/cierre`)}
          style={styles.actionGap}
        />
      ) : null}
      <Button
        label="Cancelar"
        kind="ghost"
        onPress={() => (router.canGoBack() ? router.back() : router.replace(`/incidente/${id}`))}
        fullWidth={false}
        style={styles.actionGap}
      />
    </OperationScreen>
  );
}

const styles = StyleSheet.create({
  tag: { marginTop: 10 },
  hint: { marginTop: 10 },
  cycle: { marginTop: space.md, marginBottom: space.md },
  notes: { marginTop: space.md },
  input: {
    marginTop: 10,
    minHeight: 84,
    textAlignVertical: 'top',
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: color.border,
    padding: 12,
    color: color.textBody,
    ...typography.body,
  },
  action: { marginTop: space.md },
  actionGap: { marginTop: 8 },
});
