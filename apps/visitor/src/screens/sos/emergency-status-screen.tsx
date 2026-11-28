import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { Button } from '@/components/buttons';
import { Badge, Notice } from '@/components/feedback';
import { CycleList } from '@/components/cycle-list';
import { Screen, TopBar } from '@/components/layout';
import { Txt } from '@/components/typography';
import { formatDate, formatTime, presentReport, requestLabel, timeAgo } from '@/data/report-presentation';
import { useAppState } from '@/hooks/use-app-state';
import { needsDelivery } from '@/services/sos-outbox';
import { color, space } from '@/constants/theme';

import { backToHome, shownConfirmations, shownErrors } from './navigation';

const FOCUSED_REFRESH_MS = 5_000;

/**
 * V08 · Emergency status. Shows the request saved on this phone and, once the
 * server confirmed it, the status the server reports. Nothing here advances on a
 * timer: every change comes from the server.
 */
export default function EmergencyStatusScreen() {
  const { activeRecord, retryDelivery, refreshReport } = useAppState();
  const [retrying, setRetrying] = useState(false);

  const id = activeRecord?.clientRequestId;
  const delivered = activeRecord?.delivery === 'recibida';

  useEffect(() => {
    if (!activeRecord) router.replace('/(tabs)/inicio');
  }, [activeRecord]);

  // First attempt failed: show V09 once per request; later visits stay here.
  useEffect(() => {
    if (!activeRecord || !id) return;
    if (needsDelivery(activeRecord) && activeRecord.attempts > 0 && !shownErrors.has(id)) {
      shownErrors.add(id);
      router.replace('/sos/error');
    }
  }, [activeRecord, id]);

  // Server confirmed while the visitor watches: show V10 once.
  useEffect(() => {
    if (id && delivered && !shownConfirmations.has(id)) {
      shownConfirmations.add(id);
      router.push('/sos/recibida');
    }
  }, [delivered, id]);

  useFocusEffect(
    useCallback(() => {
      if (!id || !delivered) return undefined;
      void refreshReport(id);
      const timer = setInterval(() => void refreshReport(id), FOCUSED_REFRESH_MS);
      return () => clearInterval(timer);
    }, [delivered, id, refreshReport]),
  );

  if (!activeRecord) return null;

  const view = presentReport(activeRecord);
  const lastCheck = activeRecord.reportCheckedAt ?? activeRecord.lastAttemptAt;

  const retry = async () => {
    setRetrying(true);
    try {
      await retryDelivery(activeRecord.clientRequestId);
    } finally {
      setRetrying(false);
    }
  };

  return (
    <Screen>
      <TopBar title="Estado de emergencia" onBack={backToHome} />

      <Badge label={view.badgeLabel} tone={view.badgeTone} />

      <Txt variant="display" style={styles.title}>
        {view.title}
      </Txt>

      <Txt variant="body" style={styles.meta}>
        {requestLabel(activeRecord)} · Creada el {formatDate(activeRecord.createdAt)}, {formatTime(activeRecord.createdAt)}
      </Txt>
      <Txt variant="body" style={styles.metaLine}>
        {delivered
          ? `Última consulta al servidor: ${formatTime(lastCheck)} (${timeAgo(lastCheck)})`
          : lastCheck
            ? `Último intento de envío: ${formatTime(lastCheck)} · ${activeRecord.attempts} ${activeRecord.attempts === 1 ? 'intento' : 'intentos'}`
            : 'Enviando por primera vez…'}
      </Txt>

      <CycleList cycle={view.cycle} />

      <Notice tone={view.notice.tone} style={styles.notice}>
        {view.notice.text}
      </Notice>

      {needsDelivery(activeRecord) ? (
        <Button
          label={retrying ? 'Reintentando…' : 'Reintentar envío'}
          onPress={() => void retry()}
          disabled={retrying}
          style={styles.retry}
        />
      ) : null}

      <Button label="Ver mapa" kind={needsDelivery(activeRecord) ? 'secondary' : 'primary'} onPress={() => router.push('/(tabs)/mapa')} />
      <Button
        label="Ver consejos"
        kind="secondary"
        onPress={() => router.push('/(tabs)/consejos')}
        style={styles.secondary}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: 12 },
  meta: { marginTop: 12, color: color.textSecondary },
  metaLine: { marginBottom: space.md, color: color.textSecondary },
  notice: { marginTop: space.md, marginBottom: space.md },
  retry: { marginBottom: 12 },
  secondary: { marginTop: 12 },
});
