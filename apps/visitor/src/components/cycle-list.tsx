import { StyleSheet, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

import { Icon, svgA11y } from '@/components/icon';
import { Txt } from '@/components/typography';
import type { ReportView } from '@/data/report-presentation';
import { color, space } from '@/constants/theme';

/**
 * The three rows of V08. A thermal check means the fact is confirmed (saved on the
 * phone, folio from the server, accepted by a rescuer); an open sulfur diamond means
 * it is not confirmed yet. The rule between marks only turns solid once the step
 * above it is confirmed.
 */
export function CycleList({ cycle }: { cycle: ReportView['cycle'] }) {
  const rows = [
    { title: 'Guardada en este teléfono', ...cycle.device },
    { title: 'Recibida por el servidor', ...cycle.server },
    { title: 'Aceptada por un rescatista', ...cycle.rescuer },
  ];
  return (
    <View style={styles.list}>
      {rows.map((row, index) => (
        <CycleRow key={row.title} {...row} last={index === rows.length - 1} />
      ))}
    </View>
  );
}

function CycleRow({
  title,
  state,
  detail,
  last,
}: {
  title: string;
  state: 'done' | 'pending';
  detail: string;
  last: boolean;
}) {
  const done = state === 'done';
  return (
    <View style={styles.row} accessibilityLabel={`${title}. ${done ? 'Confirmado' : 'Pendiente'}. ${detail}`}>
      <View style={styles.rail}>
        {done ? (
          <View style={styles.doneMark}>
            <Icon name="check" size={16} tint={color.surface} weight={2.4} />
          </View>
        ) : (
          <Svg width={24} height={24} viewBox="0 0 24 24" {...svgA11y()}>
            <Polygon points="12,2 22,12 12,22 2,12" fill={color.warningSurface} stroke={color.sulfurText} strokeWidth={1.75} strokeDasharray="3 2.5" />
          </Svg>
        )}
        {last ? null : <View style={[styles.connector, done ? styles.connectorDone : styles.connectorPending]} />}
      </View>
      <View style={[styles.text, !last && styles.textSpaced]}>
        <Txt variant="bodyStrong" tone={done ? 'textPrimary' : 'textSecondary'}>
          {title}
        </Txt>
        <Txt variant="support" tone={done ? 'textSecondary' : 'warningText'}>
          {detail}
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { paddingVertical: space.xs },
  row: { flexDirection: 'row', gap: 14 },
  rail: { width: 24, alignItems: 'center' },
  doneMark: { width: 24, height: 24, backgroundColor: color.thermal, alignItems: 'center', justifyContent: 'center' },
  connector: { flex: 1, width: 2, marginVertical: 4, minHeight: 18 },
  connectorDone: { backgroundColor: color.thermal },
  connectorPending: { backgroundColor: color.border },
  text: { flex: 1, gap: 2, paddingTop: 1 },
  textSpaced: { paddingBottom: space.md },
});
