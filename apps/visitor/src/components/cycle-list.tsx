import { Feather } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Card } from '@/components/surfaces';
import { Txt } from '@/components/typography';
import type { ReportView } from '@/data/report-presentation';
import { color, iconSize, space } from '@/constants/theme';

/**
 * The three rows of V08. A green check means the fact is confirmed (saved on the
 * phone, folio from the server, accepted by a rescuer); the amber arc means it is
 * not confirmed yet.
 */
export function CycleList({ cycle }: { cycle: ReportView['cycle'] }) {
  return (
    <Card>
      <CycleRow title="Guardada en este dispositivo" {...cycle.device} />
      <CycleRow title="Recibida por el servidor" {...cycle.server} />
      <CycleRow title="Aceptada por un rescatista" {...cycle.rescuer} last />
    </Card>
  );
}

function CycleRow({
  title,
  state,
  detail,
  last = false,
}: {
  title: string;
  state: 'done' | 'pending';
  detail: string;
  last?: boolean;
}) {
  return (
    <View
      style={[styles.row, last && styles.rowLast]}
      accessibilityLabel={`${title}. ${state === 'done' ? 'Confirmado' : 'Pendiente'}. ${detail}`}
    >
      {state === 'done' ? (
        <Feather name="check-circle" size={iconSize.md} color={color.primary} />
      ) : (
        <PendingSpiral />
      )}
      <View style={styles.text}>
        <Txt variant="bodyStrong">{title}</Txt>
        <Txt variant="support">{detail}</Txt>
      </View>
    </View>
  );
}

/** Open arc used as the "not confirmed yet" glyph. */
function PendingSpiral() {
  return (
    <Svg width={iconSize.md} height={iconSize.md} viewBox="0 0 24 24">
      <Path
        d="M20 12a8 8 0 1 0-3.2 6.4"
        stroke={color.warning}
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingBottom: space.md,
  },
  rowLast: { paddingBottom: 0 },
  text: { flex: 1, gap: 2 },
});
