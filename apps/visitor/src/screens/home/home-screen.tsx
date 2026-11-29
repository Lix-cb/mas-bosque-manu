import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';

import { Wordmark } from '@/components/brand';
import { Button } from '@/components/buttons';
import { CutButton, CutView } from '@/components/cut';
import { Icon, PlaceTile, type IconName } from '@/components/icon';
import { Screen } from '@/components/layout';
import { MapPreview, type PreviewPlace } from '@/components/map-preview';
import { PackUpdateNotice } from '@/components/pack-update-notice';
import { Txt } from '@/components/typography';
import { STATUS_SHORT, formatDate, formatTime, showOnHome } from '@/data/report-presentation';
import { useAppState } from '@/hooks/use-app-state';
import { lastUpdated, type StoredPack } from '@/services/content-pack';
import { formatDistance } from '@/services/geo-utils';
import { needsDelivery, type OutboxRecord } from '@/services/sos-outbox';
import type { GpsAvailability } from '@/types/models';
import { color, cut, minTouchTarget, screenPadding, space, tabular } from '@/constants/theme';

import { nearest, splitDistance, type Nearby, type Position } from './nearby';

/** Non-breaking spaces and hyphens keep "190 m" and "Señal M-03" on one line. */
const keep = (text: string) => text.replace(/ /g, ' ').replace(/-/g, '‑');

const NO_GPS: Record<Exclude<GpsAvailability, 'disponible'>, string> = {
  apagado: 'El GPS está apagado',
  denegado: 'Sin permiso de ubicación',
  sin_permiso: 'Sin permiso de ubicación',
};

/**
 * V04 · Home. Where the visitor is, in plain words; the nearest kit and risk zone; the
 * saved plan; and, at the foot of the screen, the obsidian slab with the connection
 * state, the latest request and the SOS button. SOS is always on screen: missing GPS,
 * server or offline content changes the words above it but never blocks it.
 */
export default function HomeScreen() {
  const {
    gps,
    health,
    packStatus,
    stored,
    catalog,
    activeRecord,
    retryDelivery,
    onboarded,
    completeOnboarding,
    bestLocation,
    startFix,
    packUpdate,
  } = useAppState();
  const { width } = useWindowDimensions();
  const compact = width < 360;

  // Reaching Home ends the first-run setup: next time the app opens here directly.
  useEffect(() => {
    if (!onboarded) void completeOnboarding();
  }, [completeOnboarding, onboarded]);

  const gpsReady = gps === 'disponible';
  // Coming back to Home refreshes the position, as the map tab does.
  useFocusEffect(
    useCallback(() => {
      if (gpsReady) startFix();
    }, [gpsReady, startFix]),
  );

  const hasMap = packStatus === 'guardado';
  const user: Position | null = useMemo(
    () => (gpsReady && bestLocation ? { lat: bestLocation.latitude, lng: bestLocation.longitude, accuracy: bestLocation.accuracyM } : null),
    [bestLocation, gpsReady],
  );

  const sign = useMemo(() => nearest(catalog, ['senal'], user), [catalog, user]);
  const anyPlace = useMemo(
    () => (sign ? null : nearest(catalog, ['acceso', 'mirador', 'referencia', 'kit', 'auxilio', 'otro'], user)),
    [catalog, sign, user],
  );
  const kit = useMemo(() => nearest(catalog, ['kit'], user), [catalog, user]);
  const risk = useMemo(() => nearest(catalog, ['riesgo'], user), [catalog, user]);
  const riskIsNew = Boolean(risk && packUpdate?.changes.some((change) => change.key === risk.entry.key && change.change === 'nuevo'));

  const places: PreviewPlace[] = useMemo(
    () =>
      catalog.flatMap((entry) =>
        entry.lat !== null && entry.lng !== null && entry.kind !== 'ruta'
          ? [{ key: entry.key, kind: entry.kind, lat: entry.lat, lng: entry.lng }]
          : [],
      ),
    [catalog],
  );
  const frame = useMemo(
    () =>
      user
        ? [user, ...[sign ?? anyPlace, kit, risk].flatMap((n) => (n ? [{ lat: n.entry.lat as number, lng: n.entry.lng as number }] : []))]
        : [],
    [anyPlace, kit, risk, sign, user],
  );

  const lead = headline({ user, gps, hasMap, target: sign ?? anyPlace });
  const facts = [
    kit ? { nearby: kit, label: 'Kit médico', tone: color.textPrimary, onPress: () => router.push(`/kit/${kit.entry.id}`) } : null,
    risk
      ? {
          nearby: risk,
          label: riskIsNew ? 'Zona de riesgo nueva' : 'Zona de riesgo',
          tone: color.sulfurText,
          onPress: () => router.push({ pathname: '/(tabs)/mapa', params: { foco: risk.entry.key, n: String(Date.now()) } }),
        }
      : null,
  ].filter((fact) => fact !== null);

  const showRequest = activeRecord !== null && showOnHome(activeRecord);
  // The plan fills the space down to the slab, never less than its usual height.
  const minMap = compact ? 130 : width >= 420 ? 180 : 156;
  const [mapBox, setMapBox] = useState(0);

  return (
    <Screen
      padded={false}
      contentStyle={styles.scrollContent}
      footer={
        <HelpSlab
          gps={gps}
          user={user}
          usingLastKnown={bestLocation?.source === 'ultima_conocida'}
          health={health?.state ?? null}
          record={showRequest ? activeRecord : null}
          onRetry={() => activeRecord && void retryDelivery(activeRecord.clientRequestId)}
          compact={compact}
        />
      }
    >
      <View style={[styles.pad, styles.brand]}>
        <Wordmark place={!compact} />
      </View>

      <View style={[styles.pad, styles.lead, compact && styles.leadCompact]}>
        <Txt variant="display" accessibilityRole="header">
          {lead.title}
        </Txt>
        {lead.detail ? (
          <Txt variant="caption" tone="textMuted">
            {lead.detail}
          </Txt>
        ) : null}
      </View>

      {facts.length > 0 ? (
        <View style={[styles.facts, compact && styles.factsCompact]}>
          {facts.map((fact, index) => (
            <Fact key={fact.label} {...fact} first={index === 0} />
          ))}
        </View>
      ) : null}

      {hasMap && stored ? (
        <>
          <Pressable
            onPress={() => router.push('/(tabs)/mapa')}
            accessibilityRole="button"
            accessibilityLabel="Abrir el plano sin conexión"
            style={({ pressed }) => [styles.mapCard, pressed && styles.mapCardPressed]}
          >
            <View
              style={[styles.mapFill, { minHeight: minMap }]}
              onLayout={(event) => setMapBox(Math.floor(event.nativeEvent.layout.height))}
            >
              <View style={StyleSheet.absoluteFill}>
                <MapPreview
                  geo={stored.pack.geo ?? null}
                  places={places}
                  frame={frame}
                  position={user}
                  height={Math.max(minMap, mapBox)}
                  accessibilityLabel="Plano guardado en este teléfono con tu posición y los puntos del parque"
                />
              </View>
            </View>
            <View style={styles.mapCaption}>
              <Txt variant="caption" tone="textMuted" style={styles.mapCaptionText}>
                {freshnessLine(stored)}
              </Txt>
              <View style={styles.mapLink}>
                <Txt variant="label">Mapa</Txt>
                <Icon name="chevron" size={14} />
              </View>
            </View>
          </Pressable>
          <PackUpdateNotice
            onShow={(change) =>
              router.push({ pathname: '/(tabs)/mapa', params: { foco: change.key, n: String(Date.now()) } })
            }
            style={[styles.pad, styles.notice]}
          />
        </>
      ) : (
        <View style={[styles.pad, styles.prepare]}>
          <Txt variant="section">Sin plano guardado</Txt>
          <Txt variant="support" style={styles.prepareText}>
            Descarga el plano con la red del parque para consultarlo sin conexión. El SOS funciona sin él.
          </Txt>
          <Button label="Preparar mapa" kind="secondary" onPress={() => router.push('/mapa-descarga')} style={styles.prepareButton} />
        </View>
      )}
    </Screen>
  );
}

function headline({
  user,
  gps,
  hasMap,
  target,
}: {
  user: Position | null;
  gps: GpsAvailability;
  hasMap: boolean;
  target: Nearby | null;
}): { title: string; detail: string | null } {
  if (user && target) {
    const name = target.entry.name;
    const article = target.entry.kind === 'senal' && /^señal/i.test(name) ? 'la ' : '';
    return {
      title: `Estás a ${keep(formatDistance(target.meters))} de ${article}${keep(name)}`,
      detail: `Al ${target.direction}, en línea recta`,
    };
  }
  if (user) {
    return {
      title: 'Tu posición está lista',
      detail: hasMap ? 'Los puntos del plano todavía no tienen ubicación.' : 'Descarga el plano para ver lo que tienes cerca.',
    };
  }
  return {
    title: gps === 'disponible' ? 'Buscando tu posición' : NO_GPS[gps],
    detail: 'Puedes pedir ayuda igual: el SOS funciona sin GPS.',
  };
}

/** "Plano local actualizado el 28/11/2026 a las 10:12. Caminos sin validar." */
function freshnessLine(stored: StoredPack): string {
  const { at, isPublication } = lastUpdated(stored);
  const paths = stored.pack.geo ? ' Caminos sin validar.' : '';
  return `Plano local ${isPublication ? 'actualizado' : 'guardado'} el ${formatDate(at)} a las ${formatTime(at)}.${paths}`;
}

function Fact({
  nearby,
  label,
  tone,
  onPress,
  first,
}: {
  nearby: Nearby;
  label: string;
  tone: string;
  onPress: () => void;
  first: boolean;
}) {
  const { value, unit } = splitDistance(nearby.meters);
  const place = nearby.entry.name.replace(/^Kit médico\s*[—-]\s*/, '');
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${place}, a ${formatDistance(nearby.meters)} al ${nearby.direction}`}
      style={({ pressed }) => [styles.fact, !first && styles.factDivided, pressed && styles.factPressed]}
    >
      <View style={styles.factValue}>
        <Txt variant="hero" style={tabular}>
          {value}
        </Txt>
        <Txt variant="section" tone="textSecondary">
          {unit}
        </Txt>
      </View>
      <View style={styles.factLabel}>
        <PlaceTile kind={nearby.entry.kind} size={16} />
        <Txt variant="label" style={{ color: tone }}>
          {label}
        </Txt>
      </View>
      <Txt variant="caption" tone="textMuted">
        {`${place}, al ${nearby.direction}`}
      </Txt>
    </Pressable>
  );
}

/** The one obsidian slab of the screen: connection state, the latest request and SOS. */
function HelpSlab({
  gps,
  user,
  usingLastKnown,
  health,
  record,
  onRetry,
  compact,
}: {
  gps: GpsAvailability;
  user: Position | null;
  usingLastKnown: boolean;
  health: string | null;
  record: OutboxRecord | null;
  onRetry: () => void;
  compact: boolean;
}) {
  const gpsLine = user
    ? usingLastKnown
      ? 'Última posición conocida'
      : user.accuracy
        ? `GPS ±${Math.round(user.accuracy)} m`
        : 'GPS disponible'
    : gps === 'disponible'
      ? 'Buscando GPS…'
      : NO_GPS[gps];
  const server =
    health === null
      ? { text: 'Comprobando el servidor…', ok: true }
      : health === 'disponible'
        ? { text: 'Servidor del parque disponible', ok: true }
        : health === 'sin_base_de_datos'
          ? { text: 'El servidor no tiene base de datos: el SOS se guardará en este teléfono', ok: false }
          : { text: 'Sin conexión con el servidor: el SOS se guardará en este teléfono', ok: false };

  return (
    <CutView fill={color.slab} corners="top" cut={cut.slab} style={[styles.slab, compact && styles.slabCompact]}>
      <View style={styles.statusRow} accessibilityRole="summary">
        <Status icon="crosshair" ok={Boolean(user)} text={gpsLine} />
        <Status icon={server.ok ? 'server' : 'alert'} ok={server.ok} text={server.text} />
      </View>
      {record ? <RequestRow record={record} onRetry={onRetry} /> : null}
      <CutButton
        fill={color.lava}
        pressedFill={color.lavaPressed}
        cut={cut.action}
        onPress={() => router.push('/sos/confirmar')}
        accessibilityLabel="SOS, solicitar ayuda"
        accessibilityHint="Abre la confirmación de la solicitud de ayuda"
        style={[styles.sos, compact && styles.sosCompact]}
      >
        <Txt variant="hero" style={styles.sosWord}>
          SOS
        </Txt>
        <Txt variant="section" style={styles.sosText}>
          Solicitar ayuda
        </Txt>
      </CutButton>
    </CutView>
  );
}

function Status({ icon, ok, text }: { icon: IconName; ok: boolean; text: string }) {
  return (
    <View style={styles.status}>
      <Icon name={icon} size={15} tint={ok ? color.thermalBright : color.sulfur} />
      <Txt variant="caption" style={[styles.statusText, { color: ok ? color.onSlabMuted : color.sulfur }]}>
        {text}
      </Txt>
    </View>
  );
}

/** Latest request sent from this phone, with its real delivery state. */
function RequestRow({ record, onRetry }: { record: OutboxRecord; onRetry: () => void }) {
  const pending = needsDelivery(record);
  const status = record.report
    ? `${STATUS_SHORT[record.report.status]}. Actualizado a las ${formatTime(record.reportCheckedAt)}`
    : record.delivery === 'rechazada'
      ? 'Rechazada por el servidor'
      : record.delivery === 'sin_confirmar'
        ? 'Enviada, sin confirmación del servidor'
        : 'Guardada en este teléfono, sin enviar. Nadie ha sido avisado.';
  const title = record.report?.folio ? `Tu solicitud ${record.report.folio}` : 'Tu solicitud';

  return (
    <View style={styles.request}>
      <Pressable
        onPress={() => router.push('/sos/estado')}
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${status}`}
        accessibilityHint="Abre el estado de la solicitud"
        style={({ pressed }) => [styles.requestMain, pressed && styles.requestPressed]}
      >
        <View style={styles.requestText}>
          <Txt variant="label" style={styles.onSlab}>
            {title}
          </Txt>
          <Txt variant="caption" style={{ color: pending ? color.sulfur : color.onSlabMuted }}>
            {status}
          </Txt>
        </View>
        <Icon name="chevron" size={14} tint={color.onSlabMuted} />
      </Pressable>
      {pending ? (
        <Pressable
          onPress={onRetry}
          accessibilityRole="button"
          accessibilityLabel="Reintentar envío"
          style={({ pressed }) => [styles.retry, pressed && styles.retryPressed]}
        >
          <Txt variant="label" style={styles.onSlab}>
            Reintentar envío
          </Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: screenPadding },
  brand: { paddingTop: 14 },
  lead: { paddingTop: 26, gap: 6 },
  leadCompact: { paddingTop: 18 },
  facts: {
    flexDirection: 'row',
    marginTop: 22,
    marginHorizontal: screenPadding,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: color.border,
  },
  factsCompact: { marginTop: 16 },
  fact: { flex: 1, gap: 4, paddingVertical: 14, paddingRight: 12 },
  factDivided: { borderLeftWidth: 1, borderLeftColor: color.border, paddingLeft: 14 },
  factPressed: { backgroundColor: color.surfaceSoft },
  factValue: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  factLabel: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  scrollContent: { flexGrow: 1, paddingBottom: 18 },
  mapCard: { flexGrow: 1, marginTop: 18, marginHorizontal: screenPadding, backgroundColor: color.surface },
  mapFill: { flexGrow: 1 },
  mapCardPressed: { backgroundColor: color.surfaceSoft },
  mapCaption: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 9, paddingHorizontal: 12 },
  mapCaptionText: { flex: 1 },
  mapLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  notice: { marginTop: space.md },
  prepare: { marginTop: 22, paddingTop: space.md, borderTopWidth: 1, borderTopColor: color.border },
  prepareText: { marginTop: 6 },
  prepareButton: { marginTop: space.md },
  slab: { paddingTop: space.md, paddingBottom: space.md, paddingHorizontal: screenPadding, gap: 12 },
  slabCompact: { paddingHorizontal: 16 },
  statusRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, rowGap: 6 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  statusText: { flexShrink: 1 },
  request: {
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: color.slabLine,
  },
  requestMain: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: minTouchTarget },
  requestPressed: { backgroundColor: color.slabRaised },
  requestText: { flex: 1, gap: 1 },
  onSlab: { color: color.onSlab },
  retry: {
    height: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: color.onSlabMuted,
  },
  retryPressed: { backgroundColor: color.slabRaised },
  sos: {
    height: 82,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: 18,
  },
  sosCompact: { height: 70 },
  sosWord: { color: color.textOnPrimary },
  sosText: { color: color.textOnPrimary, flexShrink: 1 },
});
