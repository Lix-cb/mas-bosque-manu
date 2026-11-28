import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { IncidentCard } from '@/components/incident-parts';
import { OperationScreen, ShieldGlyph } from '@/components/shell';
import { Button, Card, Notice, Txt } from '@/components/ui';
import { formatTime } from '@/constants/format';
import { useAppState } from '@/hooks/use-app-state';
import { color, minTouchTarget, radius, space } from '@/constants/theme';

type Filter = 'activas' | 'todas' | 'cerradas';

/**
 * R02 · Active alerts, and R09 · No alerts.
 * The list is what the server returned on the last refresh (every few seconds while
 * the app is open). An empty inbox (R09) is different from a failed refresh: being
 * offline does not mean there are no emergencies.
 */
export default function AlertsScreen() {
  const { incidents, lastSyncAt, syncError, profile, pending } = useAppState();
  const [filter, setFilter] = useState<Filter>('activas');

  const open = useMemo(() => incidents.filter((incident) => incident.status !== 'cerrado'), [incidents]);
  const visible = useMemo(() => {
    if (filter === 'todas') return incidents;
    if (filter === 'cerradas') return incidents.filter((incident) => incident.status === 'cerrado');
    return open;
  }, [filter, incidents, open]);

  const unassigned = open.filter((incident) => !incident.assignee).length;
  const mine = open.filter((incident) => incident.assignee?.id === profile?.id).length;

  if (open.length === 0 && lastSyncAt && !syncError && filter === 'activas') return <EmptyInbox />;

  return (
    <OperationScreen title="Alertas activas">
      <Card tone="soft">
        <View style={styles.countRow}>
          <Txt variant="section" tone="textPrimary">
            {open.length} alertas activas
          </Txt>
          <Txt variant="section" tone="textMuted">
            •
          </Txt>
          <Txt variant="section" tone="textPrimary">
            {unassigned} sin asignar
          </Txt>
        </View>
        <Txt variant="support" style={styles.countHint}>
          {lastSyncAt ? `Última consulta al servidor: ${formatTime(lastSyncAt)}` : 'Consultando al servidor…'}
          {mine > 0 ? ` · ${mine} asignadas a ti` : ''}
        </Txt>
      </Card>

      <View style={styles.filters}>
        {(['activas', 'todas', 'cerradas'] as Filter[]).map((option) => {
          const selected = option === filter;
          return (
            <Pressable
              key={option}
              onPress={() => setFilter(option)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={`Filtrar: ${option}`}
              style={({ pressed }) => [
                styles.filter,
                selected ? styles.filterSelected : styles.filterIdle,
                pressed && styles.pressed,
              ]}
            >
              <Txt variant="bodyStrong" style={selected ? styles.filterLabelSelected : styles.filterLabelIdle}>
                {option[0].toLocaleUpperCase('es-MX') + option.slice(1)}
              </Txt>
            </Pressable>
          );
        })}
      </View>

      {syncError ? (
        <Notice tone="warning" style={styles.syncNotice}>
          {`Sin conexión con el servidor. La lista es la última confirmada${lastSyncAt ? ` (${formatTime(lastSyncAt)})` : ''}; puede haber alertas nuevas.`}
        </Notice>
      ) : null}

      {pending.length > 0 ? (
        <Notice tone="warning" style={styles.syncNotice}>
          {`${pending.length} ${pending.length === 1 ? 'cambio' : 'cambios'} sin confirmar por el servidor.`}
        </Notice>
      ) : null}
      {pending.length > 0 ? (
        <Button label="Ver cambios pendientes" kind="secondary" onPress={() => router.push('/sin-conexion')} style={styles.pendingAction} />
      ) : null}

      {visible.length === 0 ? (
        <Card style={styles.noResults}>
          <Txt variant="subtitle" tone="textPrimary">
            Sin resultados en este filtro
          </Txt>
          <Txt variant="support" style={styles.noResultsBody}>
            No hay incidentes para «{filter}». Las cerradas incluyen los últimos tres días.
          </Txt>
          <Button label="Ver todas" kind="secondary" onPress={() => setFilter('todas')} style={styles.noResultsAction} />
        </Card>
      ) : (
        <View style={styles.list}>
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
    </OperationScreen>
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
    <OperationScreen title="Sin alertas">
      <Card tone="soft" style={styles.emptyCard}>
        <ShieldGlyph size={34} tint={color.primary} />
        <Txt variant="title" tone="textPrimary" style={styles.emptyTitle}>
          Todo tranquilo por ahora
        </Txt>
        <Txt variant="body" style={styles.emptyBody}>
          No hay alertas activas para tu equipo.
        </Txt>
      </Card>

      <Card style={styles.emptyMeta}>
        <Txt variant="bodyStrong" tone="textPrimary">
          Última consulta
        </Txt>
        <Txt variant="support" style={styles.emptyMetaLine}>
          Conectado · revisión confirmada a las {formatTime(lastSyncAt)}
        </Txt>
      </Card>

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
  countRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  countHint: { marginTop: 6 },
  filters: { flexDirection: 'row', gap: space.sm, marginTop: space.md },
  filter: {
    flex: 1,
    minHeight: minTouchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  filterIdle: { backgroundColor: color.surfaceSoft },
  filterSelected: { backgroundColor: color.primary },
  filterLabelIdle: { color: color.primaryDeep },
  filterLabelSelected: { color: color.textOnDark },
  syncNotice: { marginTop: space.md },
  pendingAction: { marginTop: 8 },
  list: { marginTop: space.md, gap: 12 },
  noResults: { marginTop: space.md },
  noResultsBody: { marginTop: 8 },
  noResultsAction: { marginTop: space.md },
  emptyCard: { paddingVertical: space.lg },
  emptyTitle: { marginTop: space.md },
  emptyBody: { marginTop: 8 },
  emptyMeta: { marginTop: space.md },
  emptyMetaLine: { marginTop: 4 },
  emptyAction: { marginTop: space.md },
  emptyNotice: { marginTop: space.md },
  pressed: { opacity: 0.8 },
});
