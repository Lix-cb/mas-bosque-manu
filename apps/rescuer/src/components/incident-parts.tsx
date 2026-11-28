import { Feather } from '@expo/vector-icons';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { Card, Tag, Txt, type ChipTone } from '@/components/ui';
import { ageLabel, formatTime } from '@/constants/format';
import { RESOLUTION_LABEL, STATUS_DETAIL, STATUS_LABEL } from '@/constants/incident-status';
import type { Incident, IncidentDetail, IncidentEvent, IncidentPriority, IncidentStatus } from '@/types/models';
import { color, iconSize, radius, space } from '@/constants/theme';

export const priorityTone: Record<IncidentPriority, ChipTone> = {
  alta: 'danger',
  media: 'warning',
  baja: 'info',
};

export const statusTone: Record<IncidentStatus, ChipTone> = {
  nueva: 'info',
  recibido: 'info',
  despachado: 'warning',
  en_sitio: 'warning',
  evacuado: 'success',
  cerrado: 'neutral',
};

/** Inbox card (R02). */
export function IncidentCard({
  incident,
  onPress,
  mine = false,
}: {
  incident: Incident;
  onPress: () => void;
  mine?: boolean;
}) {
  const isNew = incident.status === 'nueva';
  const badgeLabel = isNew ? 'Nueva' : incident.status === 'cerrado' ? 'Cerrado' : incident.priority;
  const badgeTone = isNew ? 'info' : incident.status === 'cerrado' ? 'neutral' : priorityTone[incident.priority];
  const owner = incident.assignee
    ? mine
      ? 'Asignado a ti'
      : `Asignado a ${incident.assignee.displayName}`
    : 'Sin asignar';

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${incident.folio}. ${incident.summary}. Prioridad ${incident.priority}. ${owner}.`}
      accessibilityHint="Abre el detalle del incidente"
      style={({ pressed }) => [pressed && styles.pressed]}
    >
      <Card>
        <View style={styles.cardHead}>
          <Feather name="alert-triangle" size={iconSize.md} color={incident.status === 'cerrado' ? color.textMuted : color.danger} />
          <Txt variant="section" tone="textPrimary" style={styles.cardId}>
            {incident.folio}
          </Txt>
          <Tag label={badgeLabel} tone={badgeTone} />
        </View>

        <Txt variant="body" style={styles.cardSummary}>
          {incident.summary}
        </Txt>
        <Txt variant="caption" style={styles.cardOwner}>
          {STATUS_LABEL[incident.status]} · {owner}
          {incident.isTest ? ' · Prueba' : ''}
        </Txt>

        <View style={styles.cardFoot}>
          <Feather name="map-pin" size={15} color={color.textSecondary} />
          <Txt variant="support" tone="primary">
            {ageLabel(incident.receivedAt)}
          </Txt>
          <Txt variant="support" tone="textMuted">
            ·
          </Txt>
          <Txt variant="support" tone="primary">
            Ver detalle →
          </Txt>
        </View>
      </Card>
    </Pressable>
  );
}

/** Response cycle list in R05. Only the steps the server allows can be selected. */
export function ResponseCycle({
  incident,
  allowed,
  selected,
  onSelect,
}: {
  incident: IncidentDetail;
  allowed: IncidentStatus[];
  selected: IncidentStatus | null;
  onSelect: (status: IncidentStatus) => void;
}) {
  const shown: IncidentStatus[] = ['recibido', 'despachado', 'en_sitio', 'evacuado'];
  const reached = new Set(incident.events.map((event) => event.toStatus).filter(Boolean));

  return (
    <Card>
      <Txt variant="section" tone="textPrimary">
        Ciclo de respuesta
      </Txt>
      <View style={styles.cycleList}>
        {shown.map((status, index) => {
          const done = reached.has(status);
          const selectable = allowed.includes(status);
          const isSelected = selected === status;
          const time = timeOf(incident.events, status);
          const detail = done
            ? time
              ? `Confirmado por el servidor · ${formatTime(time)}`
              : 'Confirmado por el servidor'
            : selectable
              ? 'Siguiente etapa disponible'
              : status === 'evacuado' && reached.has('en_sitio')
                ? 'Opcional: solo si hubo traslado'
                : `Pendiente de ${STATUS_LABEL[shown[Math.max(index - 1, 0)]].toLocaleLowerCase('es-MX')}`;

          const row = (
            <View style={[styles.cycleRow, isSelected && styles.cycleRowSelected]}>
              <View style={[styles.cycleIcon, done && styles.cycleIconDone, selectable && styles.cycleIconNext]}>
                <Feather
                  name={done ? 'check-circle' : selectable ? 'corner-down-right' : 'map-pin'}
                  size={iconSize.sm}
                  color={done || selectable ? color.primary : color.textMuted}
                />
              </View>
              <View style={styles.cycleText}>
                <Txt variant="bodyStrong" tone="textPrimary">
                  {STATUS_LABEL[status]}
                </Txt>
                <Txt variant="support">{detail}</Txt>
              </View>
            </View>
          );

          if (!selectable) return <View key={status}>{row}</View>;

          return (
            <Pressable
              key={status}
              onPress={() => onSelect(status)}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`Marcar como ${STATUS_LABEL[status]}`}
              style={({ pressed }) => [pressed && styles.pressed]}
            >
              {row}
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

function eventTitle(event: IncidentEvent): string {
  if (event.type === 'creado') return 'Recibido por el servidor';
  if (event.type === 'aceptado') return 'Aceptado';
  if (event.type === 'asignado') return 'Asignado por la coordinación';
  if (event.type === 'cierre') return 'Cerrado';
  return event.toStatus ? STATUS_LABEL[event.toStatus] : 'Nota';
}

function eventDetail(event: IncidentEvent): string {
  const actor =
    event.actor.displayName ??
    (event.actor.type === 'visitante' ? 'App del visitante' : event.actor.type === 'sistema' ? 'Sistema' : 'Personal');
  const base = event.note ?? (event.toStatus ? STATUS_DETAIL[event.toStatus] : '');
  return base ? `${actor} · ${base}` : actor;
}

/** Incident history (R06), exactly as recorded by the server. */
export function IncidentTimeline({
  events,
  nextStep,
  style,
}: {
  events: IncidentEvent[];
  nextStep?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Card style={style}>
      <Txt variant="section" tone="textPrimary">
        Historial de atención
      </Txt>
      <View style={styles.timeline}>
        {events.map((event) => (
          <View key={event.id} style={styles.timelineRow}>
            <View style={styles.timelineIcon}>
              <Feather name="check-circle" size={iconSize.sm} color={color.primary} />
            </View>
            <View style={styles.timelineText}>
              <Txt variant="bodyStrong" tone="textPrimary">
                {formatTime(event.createdAt)} · {eventTitle(event)}
              </Txt>
              <Txt variant="support">{eventDetail(event)}</Txt>
            </View>
          </View>
        ))}
        {nextStep ? (
          <View style={styles.timelineRow}>
            <View style={styles.timelineIcon}>
              <Feather name="circle" size={iconSize.sm} color={color.textMuted} />
            </View>
            <View style={styles.timelineText}>
              <Txt variant="bodyStrong" tone="textPrimary">
                Siguiente paso
              </Txt>
              <Txt variant="support">{nextStep}</Txt>
            </View>
          </View>
        ) : null}
      </View>
    </Card>
  );
}

export function resolutionText(incident: Incident): string | null {
  return incident.resolution ? RESOLUTION_LABEL[incident.resolution] : null;
}

/**
 * Schematic plan for R04: a suggested path from the start point to the incident.
 * The incident marker sits on the plan position of the reference the visitor
 * picked, when there is one. It is an illustration, not cartography or navigation.
 */
export function IncidentMap({
  height = 260,
  target,
  style,
}: {
  height?: number;
  /** Plan position (0-1) of the incident reference. */
  target?: { x: number; y: number } | null;
  style?: StyleProp<ViewStyle>;
}) {
  const end = target ? { x: 20 + target.x * 300, y: 20 + target.y * 220 } : { x: 288, y: 62 };
  return (
    <View
      style={[styles.map, { height }, style]}
      accessible
      accessibilityRole="image"
      accessibilityLabel="Plano esquemático con la ruta sugerida hacia la referencia del incidente"
    >
      <Svg width="100%" height="100%" viewBox="0 0 340 260" preserveAspectRatio="xMidYMid slice">
        <Path d="M0 0 H340 V104 C 250 128, 140 76, 0 112 Z" fill={color.mapFillSoft} opacity={0.6} />
        <Path d="M0 164 C 110 140, 230 190, 340 158 V260 H0 Z" fill={color.mapFillSoft} opacity={0.5} />
        <Path
          d="M10 92 C 90 70, 150 128, 214 108 S 318 76, 338 96"
          stroke={color.mapPath}
          strokeWidth={5}
          strokeDasharray="12 10"
          fill="none"
          strokeLinecap="round"
        />
        <Path
          d="M26 206 C 120 190, 180 220, 250 196 S 320 168, 336 176"
          stroke={color.mapPath}
          strokeWidth={5}
          strokeDasharray="12 10"
          fill="none"
          strokeLinecap="round"
        />
        <Path
          d={`M44 224 C 92 206, 120 160, 160 142 S ${end.x - 40} ${end.y + 50}, ${end.x} ${end.y + 18}`}
          stroke={color.mapTrack}
          strokeWidth={5}
          fill="none"
          strokeLinecap="round"
        />
        <Circle cx={44} cy={224} r={9} fill={color.mapStart} />
        <Circle cx={44} cy={224} r={13} stroke={color.mapPath} strokeWidth={3} fill="none" />
        <Path
          d={`M${end.x} ${end.y - 18} c-7 0-12 5-12 12 0 9 12 22 12 22s12-13 12-22c0-7-5-12-12-12Z`}
          fill={color.mapEnd}
        />
        <Circle cx={end.x} cy={end.y - 6} r={4.4} fill={color.mapPath} />
      </Svg>
      <View style={styles.mapLabel}>
        <Txt variant="caption" tone="textSecondary">
          Plano esquemático · No usar para navegar
        </Txt>
      </View>
    </View>
  );
}

function timeOf(events: IncidentEvent[], status: IncidentStatus): string | undefined {
  return events.find((event) => event.toStatus === status)?.createdAt;
}

const styles = StyleSheet.create({
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardId: { flex: 1 },
  cardSummary: { marginTop: 12 },
  cardOwner: { marginTop: 6 },
  cardFoot: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },

  cycleList: { marginTop: 12 },
  cycleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 6, borderRadius: radius.sm },
  cycleRowSelected: { backgroundColor: color.surfaceSoft },
  cycleIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: color.neutralSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cycleIconDone: { backgroundColor: color.surfaceSoft },
  cycleIconNext: { backgroundColor: color.surfaceSoft },
  cycleText: { flex: 1 },

  timeline: { marginTop: 12, gap: space.sm },
  timelineRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  timelineIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: color.surfaceSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineText: { flex: 1, paddingTop: 4 },

  map: { borderRadius: radius.md, overflow: 'hidden', backgroundColor: color.mapFill },
  mapLabel: {
    position: 'absolute',
    left: space.sm,
    bottom: space.sm,
    backgroundColor: color.surface,
    borderRadius: radius.sm,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  pressed: { opacity: 0.8 },
});
