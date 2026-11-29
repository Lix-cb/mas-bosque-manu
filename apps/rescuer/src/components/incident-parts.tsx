import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path, Polygon, Rect } from 'react-native-svg';

import { Diamond, Icon } from '@/components/icon';
import { Txt, type ChipTone } from '@/components/ui';
import { formatTime } from '@/constants/format';
import { RESOLUTION_LABEL, STATUS_DETAIL, STATUS_LABEL } from '@/constants/incident-status';
import type { Incident, IncidentDetail, IncidentEvent, IncidentPriority, IncidentStatus } from '@/types/models';
import { color, screenPadding, space, tabular } from '@/constants/theme';

export const priorityTone: Record<IncidentPriority, ChipTone> = {
  alta: 'danger',
  media: 'neutral',
  baja: 'neutral',
};

/** Priority as one word, for the dense rows where the folio already gives context. */
const PRIORITY_WORD: Record<IncidentPriority, string> = { alta: 'Alta', media: 'Media', baja: 'Baja' };

export const statusTone: Record<IncidentStatus, ChipTone> = {
  nueva: 'info',
  recibido: 'info',
  despachado: 'info',
  en_sitio: 'info',
  evacuado: 'success',
  cerrado: 'neutral',
};

/** Time since the server received it, as a number and its unit, to set the number large. */
export function ageParts(iso: string, now = Date.now()): { value: string; unit: string; words: string } {
  const minutes = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (minutes < 60) return { value: String(minutes), unit: 'min', words: `hace ${minutes} min` };
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return { value: String(hours), unit: 'h', words: `hace ${hours} h` };
  const days = Math.floor(hours / 24);
  return { value: String(days), unit: 'd', words: `hace ${days} ${days === 1 ? 'día' : 'días'}` };
}

/** Where the incident is, in the words the rescuer recognises. */
export function placeLine(incident: Incident): string {
  return incident.reference?.name ?? incident.zoneLabel;
}

/**
 * Inbox row (R02): the age as a large figure, folio and priority, what happened and
 * where, and on the right the status and who has it.
 */
export function IncidentCard({
  incident,
  onPress,
  mine = false,
}: {
  incident: Incident;
  onPress: () => void;
  mine?: boolean;
}) {
  const closed = incident.status === 'cerrado';
  const owner = incident.assignee ? (mine ? 'Asignado a ti' : incident.assignee.teamName ?? incident.assignee.displayName) : 'Sin asignar';
  const age = ageParts(incident.receivedAt);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${incident.folio}, ${incident.title}. Prioridad ${incident.priority}. ${STATUS_LABEL[incident.status]}. ${owner}. Recibido ${age.words}.`}
      accessibilityHint="Abre el detalle del incidente"
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View style={styles.age}>
        <Txt variant="display" tone={closed ? 'textMuted' : 'textPrimary'} style={tabular}>
          {age.value}
        </Txt>
        <Txt variant="caption" tone="textMuted">
          {age.unit}
        </Txt>
      </View>
      <View style={styles.rowText}>
        <View style={styles.rowMeta}>
          <Txt variant="caption" tone="textMuted" style={[styles.strong, tabular]}>
            {incident.folio}
          </Txt>
          <Txt
            variant="caption"
            tone={incident.priority === 'alta' && !closed ? 'dangerText' : 'textMuted'}
            style={styles.strong}
          >
            {PRIORITY_WORD[incident.priority]}
          </Txt>
        </View>
        <Txt variant="bodyStrong" tone={closed ? 'textSecondary' : 'textPrimary'}>
          {incident.title}
        </Txt>
        <Txt variant="caption" tone="textMuted">
          {placeLine(incident)}
        </Txt>
      </View>
      <View style={styles.rowStatus}>
        <Txt variant="label" tone={mine ? 'success' : 'textPrimary'} style={styles.right}>
          {STATUS_LABEL[incident.status]}
        </Txt>
        <Txt
          variant="caption"
          tone={!incident.assignee ? 'dangerText' : mine ? 'success' : 'textMuted'}
          style={[styles.right, !incident.assignee && styles.strong]}
        >
          {owner}
        </Txt>
        {incident.isTest ? (
          <Txt variant="caption" tone="warning" style={[styles.right, styles.strong]}>
            Prueba
          </Txt>
        ) : null}
      </View>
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
    <View style={styles.block}>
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
              ? `Confirmado por el servidor a las ${formatTime(time)}`
              : 'Confirmado por el servidor'
            : selectable
              ? 'Siguiente etapa disponible'
              : status === 'evacuado' && reached.has('en_sitio')
                ? 'Opcional: solo si hubo traslado'
                : `Pendiente de ${STATUS_LABEL[shown[Math.max(index - 1, 0)]].toLocaleLowerCase('es-MX')}`;

          const row = (
            <View style={[styles.cycleRow, isSelected && styles.cycleRowSelected]}>
              <View style={[styles.cycleMark, done && styles.cycleMarkDone, selectable && !done && styles.cycleMarkNext]}>
                {done ? <Icon name="check" size={16} tint={color.surface} weight={2.4} /> : null}
                {selectable && !done ? <Icon name="arrow" size={16} weight={2.2} /> : null}
              </View>
              <View style={styles.cycleText}>
                <Txt variant="bodyStrong" tone={done || selectable ? 'textPrimary' : 'textSecondary'}>
                  {STATUS_LABEL[status]}
                </Txt>
                <Txt variant="support" tone={done ? 'success' : 'textSecondary'}>
                  {detail}
                </Txt>
              </View>
              {selectable ? (
                <View style={[styles.radio, isSelected && styles.radioOn]}>{isSelected ? <View style={styles.radioDot} /> : null}</View>
              ) : null}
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
              style={({ pressed }) => [pressed && styles.rowPressed]}
            >
              {row}
            </Pressable>
          );
        })}
      </View>
    </View>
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
  return base ? `${actor}: ${base}` : actor;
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
    <View style={[styles.block, style]}>
      <Txt variant="section" tone="textPrimary">
        Historial de atención
      </Txt>
      <View style={styles.timeline}>
        {events.map((event, index) => (
          <View key={event.id} style={styles.timelineRow}>
            <View style={styles.timelineRail}>
              <View style={styles.timelineMark}>
                <Icon name="check" size={14} tint={color.surface} weight={2.4} />
              </View>
              {index < events.length - 1 || nextStep ? <View style={styles.timelineLine} /> : null}
            </View>
            <View style={styles.timelineText}>
              <View style={styles.timelineHead}>
                <Txt variant="label" tone="textMuted" style={tabular}>
                  {formatTime(event.createdAt)}
                </Txt>
                <Txt variant="bodyStrong" tone="textPrimary" style={styles.flex}>
                  {eventTitle(event)}
                </Txt>
              </View>
              <Txt variant="support">{eventDetail(event)}</Txt>
            </View>
          </View>
        ))}
        {nextStep ? (
          <View style={styles.timelineRow}>
            <View style={styles.timelineRail}>
              <Diamond size={18} fill={color.warningSurface} stroke={color.sulfurText} />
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
    </View>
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
        <Rect x={0} y={0} width={340} height={260} fill={color.mapFill} />
        <Path d="M10 92 L90 76 L150 120 L214 108 L318 82 L338 96" stroke={color.border} strokeWidth={2} fill="none" />
        <Path d="M26 206 L120 192 L180 214 L250 196 L320 172 L336 176" stroke={color.border} strokeWidth={2} fill="none" />
        <Path
          d={`M44 224 L92 206 L120 168 L160 142 L${end.x - 40} ${end.y + 50} L${end.x} ${end.y + 12}`}
          stroke={color.mapTrack}
          strokeWidth={3}
          strokeDasharray="10 6"
          fill="none"
        />
        <Polygon points="44,214 54,224 44,234 34,224" fill={color.mapStart} />
        <Polygon points={`${end.x},${end.y - 14} ${end.x + 14},${end.y} ${end.x},${end.y + 14} ${end.x - 14},${end.y}`} fill={color.mapEnd} stroke={color.surface} strokeWidth={2} />
      </Svg>
      <View style={styles.mapLabel}>
        <Txt variant="caption" tone="textSecondary">
          Plano esquemático. No usar para navegar.
        </Txt>
      </View>
    </View>
  );
}

function timeOf(events: IncidentEvent[], status: IncidentStatus): string | undefined {
  return events.find((event) => event.toStatus === status)?.createdAt;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  strong: { fontWeight: '600' },
  right: { textAlign: 'right' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
    paddingHorizontal: screenPadding,
    borderBottomWidth: 1,
    borderBottomColor: color.border,
  },
  rowPressed: { backgroundColor: color.surfaceSoft },
  age: { width: 56, alignItems: 'flex-start' },
  rowText: { flex: 1, gap: 2 },
  rowMeta: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 10 },
  rowStatus: { alignItems: 'flex-end', gap: 2, maxWidth: 112 },

  block: { paddingVertical: space.md, borderTopWidth: 1, borderTopColor: color.border },
  cycleList: { marginTop: 8 },
  cycleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8, paddingHorizontal: 6 },
  cycleRowSelected: { backgroundColor: color.surfaceSoft },
  cycleMark: {
    width: 26,
    height: 26,
    borderWidth: 2,
    borderColor: color.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cycleMarkDone: { backgroundColor: color.thermal, borderColor: color.thermal },
  cycleMarkNext: { backgroundColor: color.sulfur, borderColor: color.sulfurText },
  cycleText: { flex: 1 },
  radio: { width: 22, height: 22, borderWidth: 2, borderColor: color.textSecondary, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '45deg' }] },
  radioOn: { borderColor: color.slab },
  radioDot: { width: 10, height: 10, backgroundColor: color.slab },

  timeline: { marginTop: 12 },
  timelineRow: { flexDirection: 'row', alignItems: 'stretch', gap: 12 },
  timelineRail: { width: 22, alignItems: 'center' },
  timelineMark: { width: 22, height: 22, backgroundColor: color.thermal, alignItems: 'center', justifyContent: 'center' },
  timelineLine: { flex: 1, width: 2, backgroundColor: color.thermal, marginVertical: 3, minHeight: 12 },
  timelineText: { flex: 1, paddingBottom: 14 },
  timelineHead: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },

  map: { overflow: 'hidden', backgroundColor: color.mapFill },
  mapLabel: {
    position: 'absolute',
    left: space.sm,
    bottom: space.sm,
    backgroundColor: color.surface,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
});
