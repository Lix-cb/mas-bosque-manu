import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/buttons';
import { Badge, Notice } from '@/components/feedback';
import { BrandHeader, Screen, StatusChip } from '@/components/layout';
import { MockMap, markersFromCatalog } from '@/components/mock-map';
import { Card } from '@/components/surfaces';
import { Txt } from '@/components/typography';
import { STATUS_SHORT, formatDate, formatTime, requestLabel, showOnHome } from '@/data/report-presentation';
import { useAppState } from '@/hooks/use-app-state';
import { needsDelivery, type OutboxRecord } from '@/services/sos-outbox';
import type { GpsAvailability } from '@/types/models';
import { color, minTouchTarget, radius, space } from '@/constants/theme';

const GPS_CHIP: Record<GpsAvailability, { label: string; tone: 'success' | 'warning' }> = {
  disponible: { label: 'GPS disponible', tone: 'success' },
  apagado: { label: 'GPS apagado', tone: 'warning' },
  denegado: { label: 'Ubicación no permitida', tone: 'warning' },
  sin_permiso: { label: 'Ubicación sin permiso', tone: 'warning' },
};

/**
 * V04 · Home, and V04-a · Home without resources.
 * SOS is always reachable: missing GPS, server or offline content changes the
 * layout but never blocks the request. The "Tu solicitud" card is the entry point
 * to follow a request already sent from this phone.
 */
export default function HomeScreen() {
  const { gps, health, packStatus, stored, catalog, activeRecord, retryDelivery, onboarded, completeOnboarding } =
    useAppState();

  // Reaching Home ends the first-run setup: next time the app opens here directly.
  useEffect(() => {
    if (!onboarded) void completeOnboarding();
  }, [completeOnboarding, onboarded]);
  const hasMap = packStatus === 'guardado';
  const gpsReady = gps === 'disponible';
  const online = health?.state === 'disponible';
  const degraded = !hasMap || !gpsReady || !online;

  const markers = useMemo(
    () => markersFromCatalog(catalog.filter((entry) => entry.kind === 'kit' || entry.kind === 'senal')),
    [catalog],
  );

  const serverChip = !health
    ? { label: 'Comprobando servidor…', tone: 'info' as const }
    : health.state === 'disponible'
      ? { label: 'Servidor del parque disponible', tone: 'info' as const }
      : health.state === 'sin_base_de_datos'
        ? { label: 'Servidor sin base de datos · tu SOS se guardará', tone: 'warning' as const }
        : { label: 'Sin conexión con el servidor · tu SOS se guardará', tone: 'warning' as const };

  const showRequest = activeRecord !== null && showOnHome(activeRecord);

  return (
    <Screen>
      {degraded ? (
        <Txt variant="section" style={styles.plainHeader}>
          Inicio
        </Txt>
      ) : (
        <BrandHeader />
      )}

      <Txt variant="display" style={styles.title}>
        {degraded ? 'Solicitar ayuda' : '¿Cómo podemos\nayudarte?'}
      </Txt>

      <View style={styles.chips}>
        <StatusChip label={GPS_CHIP[gps].label} tone={GPS_CHIP[gps].tone} />
        <StatusChip label={serverChip.label} tone={serverChip.tone} />
      </View>

      {showRequest && activeRecord ? (
        <RequestCard record={activeRecord} onRetry={() => void retryDelivery(activeRecord.clientRequestId)} />
      ) : null}

      {degraded ? <SosBlock /> : <SosCircle />}

      {hasMap ? (
        <>
          <MockMap height={132} markers={markers} areaLabel="La Primavera" style={styles.map} />
          <Pressable
            onPress={() => router.push('/(tabs)/mapa')}
            accessibilityRole="button"
            accessibilityLabel="Plano local guardado"
            accessibilityHint="Abre el plano sin conexión"
            style={({ pressed }) => [styles.mapLink, pressed && styles.pressed]}
          >
            <Txt variant="body" tone="textSecondary" style={styles.mapLinkText}>
              Plano local · guardado el {formatDate(stored?.downloadedAt)}
            </Txt>
            <Feather name="arrow-right" size={20} color={color.primary} />
          </Pressable>
          <Txt variant="support" style={styles.tipLine}>
            Permanece en rutas señalizadas y cuida la batería de tu teléfono.
          </Txt>
        </>
      ) : (
        <>
          <Notice tone="warning" style={styles.map}>
            Sin contenido guardado. No hay vista previa del plano.
          </Notice>
          <Button
            label="Preparar mapa"
            kind="secondary"
            onPress={() => router.push('/mapa-descarga')}
            style={styles.prepareButton}
          />
          <Txt variant="support" style={styles.tipLine}>
            Puedes preparar una solicitud. Si el servidor no está al alcance, quedará guardada en
            este teléfono y nadie habrá sido avisado todavía.
          </Txt>
        </>
      )}
    </Screen>
  );
}

/** Latest request sent from this phone, with its real delivery state. */
function RequestCard({ record, onRetry }: { record: OutboxRecord; onRetry: () => void }) {
  const pending = needsDelivery(record);
  const status = record.report
    ? `${STATUS_SHORT[record.report.status]} · actualizado ${formatTime(record.reportCheckedAt)}`
    : record.delivery === 'rechazada'
      ? 'Rechazada por el servidor'
      : record.delivery === 'sin_confirmar'
        ? 'Enviada, sin confirmación del servidor'
        : 'Guardada en este teléfono, sin enviar';

  return (
    <Card style={styles.requestCard}>
      <View style={styles.requestHead}>
        <Txt variant="subtitle" style={styles.requestTitle}>
          Tu solicitud · {requestLabel(record)}
        </Txt>
        <Badge label={pending ? 'Pendiente' : record.report ? 'En el servidor' : 'Sin enviar'} tone={pending ? 'warning' : 'success'} />
      </View>
      <Txt variant="support" style={styles.requestLine}>
        {status}
      </Txt>
      <View style={styles.requestActions}>
        <Button label="Ver estado" kind="secondary" onPress={() => router.push('/sos/estado')} style={styles.requestAction} />
        {pending ? <Button label="Reintentar envío" onPress={onRetry} style={styles.requestAction} /> : null}
      </View>
    </Card>
  );
}

/** Round SOS button (V04). */
function SosCircle() {
  return (
    <View style={styles.sosWrapper}>
      <Pressable
        onPress={() => router.push('/sos/confirmar')}
        accessibilityRole="button"
        accessibilityLabel="SOS, solicitar ayuda"
        accessibilityHint="Abre la confirmación de la solicitud de ayuda"
        style={({ pressed }) => [styles.sosCircle, pressed && styles.pressed]}
      >
        <Txt variant="display" style={styles.sosLabel}>
          SOS
        </Txt>
      </Pressable>
      <Txt variant="section" style={styles.sosCaption}>
        Solicitar ayuda
      </Txt>
      <Txt variant="support" center>
        Sin registro · Envío no garantizado
      </Txt>
    </View>
  );
}

/** Rectangular SOS button (V04-a). Same destination, different layout. */
function SosBlock() {
  return (
    <Pressable
      onPress={() => router.push('/sos/confirmar')}
      accessibilityRole="button"
      accessibilityLabel="SOS, solicitar ayuda"
      accessibilityHint="Abre la confirmación de la solicitud de ayuda"
      style={({ pressed }) => [styles.sosBlock, pressed && styles.pressed]}
    >
      <Txt variant="display" style={styles.sosBlockLabel}>
        SOS
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  plainHeader: { marginTop: space.md },
  title: { marginTop: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: 12 },
  requestCard: { marginTop: space.md },
  requestHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  requestTitle: { flex: 1 },
  requestLine: { marginTop: 6 },
  requestActions: { flexDirection: 'row', gap: space.sm, marginTop: 12 },
  requestAction: { flex: 1 },
  sosWrapper: { alignItems: 'center', marginTop: space.lg },
  sosCircle: {
    width: 172,
    height: 172,
    borderRadius: 86,
    backgroundColor: color.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sosLabel: { color: color.textOnPrimary, fontSize: 40, lineHeight: 46, letterSpacing: 1 },
  sosCaption: { marginTop: space.md },
  sosBlock: {
    marginTop: space.lg,
    height: 140,
    borderRadius: radius.lg,
    backgroundColor: color.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sosBlockLabel: { color: color.textOnPrimary, fontSize: 40, lineHeight: 46, letterSpacing: 1 },
  map: { marginTop: space.lg },
  mapLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: minTouchTarget,
    marginTop: 12,
  },
  mapLinkText: { flex: 1 },
  prepareButton: { marginTop: 12 },
  tipLine: { marginTop: space.sm },
  pressed: { opacity: 0.8 },
});
