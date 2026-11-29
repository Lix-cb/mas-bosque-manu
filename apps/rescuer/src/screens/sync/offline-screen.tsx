import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { OperationScreen } from '@/components/shell';
import { Button, IconRow, Notice, Txt } from '@/components/ui';
import { formatTime } from '@/constants/format';
import { STATUS_LABEL } from '@/constants/incident-status';
import { useAppState } from '@/hooks/use-app-state';
import type { PendingAction } from '@/types/models';
import { color, space, tabular } from '@/constants/theme';

/**
 * R08 · Offline. Changes the server did not confirm are listed here and kept on the
 * phone. Retrying sends each one with its original id, so the server can never
 * record the same change twice. They are also retried automatically when the
 * server comes back into reach while the app is open.
 */
export default function OfflineScreen() {
  const { pending, retryPending, discardPending, health } = useAppState();
  const [retrying, setRetrying] = useState(false);
  const [result, setResult] = useState<{ tone: 'success' | 'warning' | 'danger'; text: string } | null>(null);
  const lastFolio = pending[pending.length - 1]?.folio;

  const retry = async () => {
    setRetrying(true);
    try {
      const outcome = await retryPending();
      if (outcome.stillPending === 0 && outcome.rejected.length === 0) {
        setResult({ tone: 'success', text: `El servidor confirmó ${outcome.confirmed} ${outcome.confirmed === 1 ? 'cambio' : 'cambios'}.` });
        router.replace('/(tabs)/alertas');
        return;
      }
      const parts = [
        outcome.confirmed > 0 ? `${outcome.confirmed} confirmados` : null,
        outcome.rejected.length > 0 ? `Rechazados: ${outcome.rejected.join('; ')}` : null,
        outcome.stillPending > 0 ? `${outcome.stillPending} siguen sin confirmar` : null,
      ].filter(Boolean);
      setResult({ tone: outcome.rejected.length > 0 ? 'danger' : 'warning', text: `${parts.join('. ')}.` });
    } finally {
      setRetrying(false);
    }
  };

  const online = health?.state === 'disponible';

  return (
    <OperationScreen title={online ? 'Cambios pendientes' : 'Sin conexión'} back="/(tabs)/alertas">
      <View style={styles.head}>
        <Icon
          name={online ? 'confirmed' : 'wifiOff'}
          size={36}
          tint={pending.length > 0 ? color.warning : online ? color.success : color.textSecondary}
          weight={2.2}
        />
        <Txt variant="section" tone={pending.length > 0 ? 'warning' : 'textPrimary'} style={styles.title}>
          {online ? 'Servidor disponible' : 'Sin conexión al servidor'}
        </Txt>
        <Txt variant="body" style={styles.body}>
          {pending.length > 0 ? 'La central no ha confirmado estos cambios.' : 'No hay cambios pendientes en este teléfono.'}
        </Txt>
      </View>

      {pending.length > 0 ? (
        <View style={styles.block}>
          <IconRow
            icon="clock"
            title={`${pending.length} ${pending.length === 1 ? 'cambio pendiente' : 'cambios pendientes'}`}
            detail="Guardado únicamente en el teléfono. No equivale a una actualización recibida."
            tone="warning"
          />
        </View>
      ) : null}

      {pending.length > 0 ? (
        <View style={styles.block}>
          <Txt variant="label" tone="textPrimary">
            Cambios en espera
          </Txt>
          {pending.map((action) => (
            <PendingRow key={action.actionId} action={action} onDiscard={() => void discardPending(action.actionId)} />
          ))}
        </View>
      ) : null}

      {result ? (
        <Notice tone={result.tone} style={styles.notice}>
          {result.text}
        </Notice>
      ) : null}

      {pending.length > 0 ? (
        <Button
          label={retrying ? 'Reintentando…' : 'Reintentar conexión'}
          onPress={() => void retry()}
          disabled={retrying}
          style={styles.action}
          accessibilityHint="Envía de nuevo los cambios pendientes con su identificador original"
        />
      ) : null}
      <Button
        label={lastFolio ? 'Regresar al incidente' : 'Regresar a las alertas'}
        kind={pending.length > 0 ? 'ghost' : 'primary'}
        onPress={() => router.replace(lastFolio ? `/incidente/${lastFolio}` : '/(tabs)/alertas')}
        style={pending.length > 0 ? styles.actionGap : styles.action}
      />
    </OperationScreen>
  );
}

function PendingRow({ action, onDiscard }: { action: PendingAction; onDiscard: () => void }) {
  const label = action.kind === 'accept' ? 'Aceptar incidente' : action.toStatus ? STATUS_LABEL[action.toStatus] : 'Cambio';
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <Txt variant="label" tone="textPrimary" style={tabular}>
          {action.folio}
        </Txt>
        <Txt variant="support" style={tabular}>
          {`${label}, guardado a las ${formatTime(action.createdAt)}`}
        </Txt>
        <Txt variant="caption">
          {`${action.attempts} ${action.attempts === 1 ? 'intento' : 'intentos'}`}
          {action.lastError ? `. ${action.lastError}` : ''}
        </Txt>
      </View>
      <Button label="Descartar" kind="ghost" fullWidth={false} onPress={onDiscard} />
    </View>
  );
}

const styles = StyleSheet.create({
  head: { paddingBottom: space.md },
  title: { marginTop: 12 },
  body: { marginTop: 6 },
  block: { paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: color.border },
  notice: { marginTop: space.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
  },
  rowText: { flex: 1, gap: 1 },
  action: { marginTop: space.lg },
  actionGap: { marginTop: 10 },
});
