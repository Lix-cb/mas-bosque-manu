import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { OperationScreen } from '@/components/shell';
import { Button, Card, IconRow, Notice, Txt } from '@/components/ui';
import { formatTime } from '@/constants/format';
import { STATUS_LABEL } from '@/constants/incident-status';
import { useAppState } from '@/hooks/use-app-state';
import type { PendingAction } from '@/types/models';
import { color, space } from '@/constants/theme';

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
        outcome.rejected.length > 0 ? `rechazados: ${outcome.rejected.join('; ')}` : null,
        outcome.stillPending > 0 ? `${outcome.stillPending} siguen sin confirmar` : null,
      ].filter(Boolean);
      setResult({ tone: outcome.rejected.length > 0 ? 'danger' : 'warning', text: parts.join(' · ') });
    } finally {
      setRetrying(false);
    }
  };

  return (
    <OperationScreen title="Sin conexión">
      <Card tone={pending.length > 0 ? 'danger' : 'soft'}>
        <StruckWifi />
        <Txt variant="title" tone={pending.length > 0 ? 'danger' : 'textPrimary'} style={styles.title}>
          {health?.state === 'disponible' ? 'Servidor disponible' : 'Sin conexión al servidor'}
        </Txt>
        <Txt variant="body" style={styles.body}>
          {pending.length > 0 ? 'La central NO ha confirmado estos cambios.' : 'No hay cambios pendientes en este teléfono.'}
        </Txt>
      </Card>

      <Card style={styles.pending}>
        <IconRow
          icon="clock"
          title={`${pending.length} ${pending.length === 1 ? 'cambio pendiente' : 'cambios pendientes'}`}
          detail="Guardado únicamente en el teléfono"
        />
        <Txt variant="bodyStrong" tone="danger" style={styles.pendingWarning}>
          No equivale a una actualización recibida.
        </Txt>
      </Card>

      {pending.length > 0 ? (
        <Card style={styles.list}>
          <Txt variant="bodyStrong" tone="textPrimary">
            Cambios en espera
          </Txt>
          {pending.map((action) => (
            <PendingRow key={action.actionId} action={action} onDiscard={() => void discardPending(action.actionId)} />
          ))}
        </Card>
      ) : null}

      {result ? (
        <Notice tone={result.tone} style={styles.list}>
          {result.text}
        </Notice>
      ) : null}

      <Button
        label={retrying ? 'Reintentando…' : 'Reintentar conexión'}
        onPress={() => void retry()}
        disabled={retrying || pending.length === 0}
        fullWidth={false}
        style={styles.action}
        accessibilityHint="Envía de nuevo los cambios pendientes con su identificador original"
      />
      <Button
        label={lastFolio ? 'Regresar al incidente' : 'Regresar a las alertas'}
        kind="ghost"
        fullWidth={false}
        onPress={() => router.replace(lastFolio ? `/incidente/${lastFolio}` : '/(tabs)/alertas')}
        style={styles.actionGap}
      />

      <Card tone="soft" style={styles.footer}>
        <Txt variant="support" tone="primaryDeep">
          El envío solo se confirma cuando existe acuse del sistema central.
        </Txt>
      </Card>
    </OperationScreen>
  );
}

function PendingRow({ action, onDiscard }: { action: PendingAction; onDiscard: () => void }) {
  const label = action.kind === 'accept' ? 'Aceptar incidente' : action.toStatus ? STATUS_LABEL[action.toStatus] : 'Cambio';
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <Txt variant="support" tone="textPrimary">
          {action.folio} → {label} · {formatTime(action.createdAt)}
        </Txt>
        <Txt variant="caption">
          {action.attempts} {action.attempts === 1 ? 'intento' : 'intentos'}
          {action.lastError ? ` · ${action.lastError}` : ''}
        </Txt>
      </View>
      <Button label="Descartar" kind="ghost" fullWidth={false} onPress={onDiscard} />
    </View>
  );
}

function StruckWifi() {
  return (
    <View>
      <Svg width={46} height={38} viewBox="0 0 36 30">
        <Path d="M3 10a22 22 0 0 1 30 0" stroke={color.danger} strokeWidth={2.4} fill="none" strokeLinecap="round" />
        <Path d="M8.5 16a14 14 0 0 1 19 0" stroke={color.danger} strokeWidth={2.4} fill="none" strokeLinecap="round" />
        <Path d="M14 21.5a6.5 6.5 0 0 1 8 0" stroke={color.danger} strokeWidth={2.4} fill="none" strokeLinecap="round" />
        <Path d="M3 3 L33 27" stroke={color.danger} strokeWidth={2.6} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: 12 },
  body: { marginTop: 8 },
  pending: { marginTop: space.md },
  pendingWarning: { marginTop: 6 },
  list: { marginTop: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  rowText: { flex: 1 },
  action: { marginTop: space.md },
  actionGap: { marginTop: 8 },
  footer: { marginTop: space.md },
});
