import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CutButton, CutView } from '@/components/cut';
import { Diamond, Icon, type IconName } from '@/components/icon';
import { IncidentCard, ageParts, placeLine } from '@/components/incident-parts';
import { MapUpdateNotice } from '@/components/park-references';
import { OperationScreen } from '@/components/shell';
import { Button, Notice, Txt } from '@/components/ui';
import { formatTime } from '@/constants/format';
import { useAppState } from '@/hooks/use-app-state';
import type { PackChange } from '@/services/pack-changes';
import type { Incident, StaffAvailability } from '@/types/models';
import { color, cut, minTouchTarget, screenPadding, space, tabular } from '@/constants/theme';

type Filter = 'activas' | 'todas' | 'cerradas';

const AVAILABILITY: Record<StaffAvailability, string> = {
  en_turno: 'en turno',
  ocupado: 'ocupado',
  fuera_de_turno: 'fuera de turno',
};

const PRIORITY_RANK = { alta: 0, media: 1, baja: 2 } as const;

/** "Ver en el mapa" from the inbox: the Mapa tab opens that park reference. */
function showOnMap(change: PackChange) {
  router.push({ pathname: '/(tabs)/mapa', params: { foco: change.key, n: String(Date.now()) } });
}

/**
 * R02 · Active alerts, and R09 · No alerts.
 * Every alert nobody has taken sits on the obsidian slab, the most urgent in full; the
 * rest are calm rows. The list is what the server returned on the last refresh (every
 * few seconds while the app is open). An empty inbox (R09) is different from a failed
 * refresh: being offline does not mean there are no emergencies.
 */
export default function AlertsScreen() {
  const { incidents, lastSyncAt, syncError, profile, pending } = useAppState();
  const [filter, setFilter] = useState<Filter>('activas');

  const open = useMemo(() => incidents.filter((incident) => incident.status !== 'cerrado'), [incidents]);
  const waiting = useMemo(
    () =>
      open
        .filter((incident) => !incident.assignee)
        .sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.receivedAt.localeCompare(b.receivedAt)),
    [open],
  );
  const visible = useMemo(() => {
    const onSlab = new Set(waiting.map((incident) => incident.folio));
    const base = filter === 'todas' ? incidents : filter === 'cerradas' ? incidents.filter((incident) => incident.status === 'cerrado') : open;
    return base.filter((incident) => !onSlab.has(incident.folio));
  }, [filter, incidents, open, waiting]);

  if (open.length === 0 && lastSyncAt && !syncError && filter === 'activas') return <EmptyInbox />;

  const who = profile ? `${profile.teamName ?? profile.displayName}, ${AVAILABILITY[profile.availability]}. ` : '';
  const subtitle = syncError
    ? `Sin conexión con el servidor. Última consulta a las ${formatTime(lastSyncAt)}`
    : lastSyncAt
      ? `${who}Servidor consultado a las ${formatTime(lastSyncAt)}`
      : 'Consultando al servidor…';

  return (
    <OperationScreen title="Alertas" subtitle={subtitle} subtitleTone={syncError ? 'warning' : 'textMuted'} padded={false}>
      {waiting.length > 0 ? <UnassignedSlab incidents={waiting} /> : null}

      <View style={styles.tabs} accessibilityRole="tablist">
        {(['activas', 'todas', 'cerradas'] as Filter[]).map((option) => {
          const selected = option === filter;
          const label = option === 'activas' ? `Activas ${open.length}` : option === 'todas' ? 'Todas' : 'Cerradas';
          return (
            <Pressable
              key={option}
              onPress={() => setFilter(option)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={`Filtrar: ${option}`}
              style={({ pressed }) => [styles.tab, pressed && styles.tabPressed]}
            >
              <Txt variant="label" tone={selected ? 'textPrimary' : 'textMuted'} style={[selected ? styles.tabOn : styles.tabOff, tabular]}>
                {label}
              </Txt>
              {selected ? <View style={styles.tabBar} /> : null}
            </Pressable>
          );
        })}
      </View>

      {syncError ? (
        <View style={styles.ruled} accessibilityRole="alert">
          <View style={styles.ruledMark}>
            <Diamond size={11} fill={color.sulfur} stroke={color.sulfurText} />
          </View>
          <Txt variant="support" style={styles.flex}>
            {`Lista de las ${formatTime(lastSyncAt)}, sin confirmar. Puede haber alertas nuevas.`}
          </Txt>
        </View>
      ) : null}

      {pending.length > 0 ? (
        <View style={styles.ruledBlock}>
          <View style={styles.ruledLine}>
            <View style={styles.ruledMark}>
              <Diamond size={11} fill={color.sulfur} stroke={color.sulfurText} />
            </View>
            <Txt variant="support" style={styles.flex}>
              {`${pending.length} ${pending.length === 1 ? 'cambio tuyo espera' : 'cambios tuyos esperan'} la confirmación del servidor.`}
            </Txt>
          </View>
          <Button label="Ver cambios pendientes" kind="secondary" onPress={() => router.push('/sin-conexion')} />
        </View>
      ) : null}

      <MapUpdateNotice compact onShow={showOnMap} style={styles.notice} />

      {visible.length === 0 ? (
        <View style={styles.noResults}>
          <Txt variant="subtitle" tone="textPrimary">
            {waiting.length > 0 && filter === 'activas' ? 'Todas las alertas activas están sin asignar' : 'Sin resultados en este filtro'}
          </Txt>
          <Txt variant="support" style={styles.noResultsBody}>
            {waiting.length > 0 && filter === 'activas'
              ? 'Están arriba, en el bloque oscuro.'
              : `No hay incidentes para «${filter}». Las cerradas incluyen los últimos tres días.`}
          </Txt>
          {filter !== 'todas' ? (
            <Button label="Ver todas" kind="secondary" onPress={() => setFilter('todas')} style={styles.noResultsAction} />
          ) : null}
        </View>
      ) : (
        <View accessibilityRole="list">
          {visible.map((incident) => (
            <IncidentCard
              key={incident.folio}
              incident={incident}
              mine={incident.assignee?.id === profile?.id}
              onPress={() => router.push(`/incidente/${incident.folio}`)}
            />
          ))}
        </View>
      )}

      {lastSyncAt && !syncError ? (
        <Txt variant="caption" tone="textMuted" style={styles.footer}>
          {`Lista confirmada por el servidor a las ${formatTime(lastSyncAt)}.`}
        </Txt>
      ) : null}
    </OperationScreen>
  );
}

/** The obsidian slab: every alert nobody has taken, the most urgent one in full. */
function UnassignedSlab({ incidents }: { incidents: Incident[] }) {
  const [first, ...rest] = incidents;
  const age = ageParts(first.receivedAt);
  return (
    <CutView
      fill={color.slab}
      cut={cut.slab}
      style={styles.slab}
      accessibilityLabel={`Alertas sin asignar: ${incidents.length}`}
    >
      <View style={styles.slabHead}>
        <Diamond size={16} fill={color.lava} />
        <View style={styles.slabHeadText}>
          <Txt variant="label" style={[styles.slabWhen, tabular]}>
            {`Sin asignar desde ${age.words}`}
          </Txt>
          <Txt variant="caption" style={styles.onSlabMuted}>
            {`Prioridad ${first.priority}`}
          </Txt>
        </View>
      </View>

      <View style={styles.slabTitle}>
        <Txt variant="hero" style={[styles.onSlab, tabular]} accessibilityLabel={`Folio ${first.folio}`}>
          {first.folio}
        </Txt>
        <Txt variant="section" style={styles.onSlab}>
          {first.title}
        </Txt>
      </View>

      <View style={styles.facts}>
        <Fact icon="senal" text={placeLine(first)} />
        {first.location ? (
          <Fact icon="crosshair" text={first.location.accuracyM !== null ? `GPS ±${Math.round(first.location.accuracyM)} m` : 'Con GPS'} />
        ) : (
          <Fact icon="crosshair" text="Sin GPS" tone="muted" />
        )}
      </View>

      <CutButton
        fill={color.lava}
        pressedFill={color.lavaPressed}
        cut={cut.action}
        onPress={() => router.push(`/incidente/${first.folio}`)}
        accessibilityLabel={`Ver ${first.folio} y aceptarlo`}
        style={styles.accept}
      >
        <Txt variant="button" style={styles.acceptLabel}>
          Ver y aceptar
        </Txt>
        <Icon name="arrow" size={18} tint={color.textOnPrimary} />
      </CutButton>

      {rest.map((incident) => (
        <Pressable
          key={incident.folio}
          onPress={() => router.push(`/incidente/${incident.folio}`)}
          accessibilityRole="button"
          accessibilityLabel={`También sin asignar: ${incident.folio}, ${incident.title}`}
          style={({ pressed }) => [styles.slabRow, pressed && styles.slabRowPressed]}
        >
          <View style={styles.flex}>
            <Txt variant="label" style={[styles.onSlab, tabular]}>
              {incident.folio}
            </Txt>
            <Txt variant="caption" style={styles.onSlabMuted} numberOfLines={1}>
              {incident.title}
            </Txt>
          </View>
          <Txt variant="caption" style={[styles.sulfur, tabular]}>
            {ageParts(incident.receivedAt).words}
          </Txt>
          <Icon name="chevron" size={14} tint={color.onSlabMuted} />
        </Pressable>
      ))}
    </CutView>
  );
}

function Fact({ icon, text, tone = 'ok' }: { icon: IconName; text: string; tone?: 'ok' | 'muted' }) {
  const tint = tone === 'muted' ? color.onSlabMuted : color.thermalBright;
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={15} tint={tint} />
      <Txt variant="caption" style={[styles.onSlabMuted, tabular]}>
        {text}
      </Txt>
    </View>
  );
}

/** R09: empty inbox, confirmed by the server. */
function EmptyInbox() {
  const { refreshIncidents, lastSyncAt } = useAppState();
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await refreshIncidents();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <OperationScreen title="Alertas" subtitle={`Servidor consultado a las ${formatTime(lastSyncAt)}`}>
      <View style={styles.empty}>
        <Icon name="confirmed" size={40} tint={color.thermal} weight={2.2} />
        <Txt variant="section" tone="textPrimary" style={styles.emptyTitle}>
          Todo tranquilo por ahora
        </Txt>
        <Txt variant="body" style={styles.emptyBody}>
          No hay alertas activas para tu equipo. El servidor confirmó la revisión a las {formatTime(lastSyncAt)}.
        </Txt>
      </View>

      <MapUpdateNotice compact onShow={showOnMap} style={styles.emptyMeta} />

      <Button
        label={refreshing ? 'Actualizando…' : 'Actualizar alertas'}
        onPress={() => void refresh()}
        disabled={refreshing}
        accessibilityHint="Vuelve a consultar al servidor"
        style={styles.emptyAction}
      />

      <Notice tone="warning" style={styles.emptyNotice}>
        Sin conexión no significa que no existan emergencias.
      </Notice>
    </OperationScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  onSlab: { color: color.onSlab },
  onSlabMuted: { color: color.onSlabMuted },
  sulfur: { color: color.sulfur },

  slab: { marginHorizontal: screenPadding, marginTop: 2, padding: 18, gap: 12 },
  slabHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  slabHeadText: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10, rowGap: 2 },
  slabWhen: { color: color.sulfur, flexShrink: 1 },
  slabTitle: { gap: 2 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, rowGap: 6 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  accept: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 4 },
  acceptLabel: { color: color.textOnPrimary },
  slabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: minTouchTarget,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: color.slabLine,
  },
  slabRowPressed: { backgroundColor: color.slabRaised },

  tabs: {
    flexDirection: 'row',
    marginTop: 18,
    marginHorizontal: screenPadding,
    borderBottomWidth: 1,
    borderBottomColor: color.border,
  },
  tab: { flex: 1, height: minTouchTarget, alignItems: 'center', justifyContent: 'center' },
  tabPressed: { backgroundColor: color.surfaceSoft },
  tabOn: { fontWeight: '700' },
  tabOff: { fontWeight: '500' },
  tabBar: { position: 'absolute', left: '22%', right: '22%', bottom: -1, height: 3, backgroundColor: color.slab },

  ruled: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: screenPadding,
    borderBottomWidth: 1,
    borderBottomColor: color.border,
  },
  ruledBlock: {
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: screenPadding,
    borderBottomWidth: 1,
    borderBottomColor: color.border,
  },
  ruledLine: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  ruledMark: { marginTop: 4 },
  notice: { marginHorizontal: screenPadding },

  noResults: { paddingVertical: space.md, paddingHorizontal: screenPadding },
  noResultsBody: { marginTop: 6 },
  noResultsAction: { marginTop: space.md },
  footer: { paddingHorizontal: screenPadding, paddingTop: 14 },

  empty: { paddingVertical: space.md },
  emptyTitle: { marginTop: space.md },
  emptyBody: { marginTop: 8, color: color.textSecondary },
  emptyMeta: { marginTop: space.md },
  emptyAction: { marginTop: space.md },
  emptyNotice: { marginTop: space.md },
});
