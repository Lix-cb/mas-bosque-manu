import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Diamond, Icon } from '@/components/icon';
import { Button, Card, Txt } from '@/components/ui';
import { ageLabel, asSentences, formatDateTime } from '@/constants/format';
import { color, space } from '@/constants/theme';
import { useAppState } from '@/hooks/use-app-state';
import { STOCK_LABEL, kindColor, kindLabel, type ParkReference } from '@/services/content-pack';
import { describeCounts, includesRisk, type PackChange } from '@/services/pack-changes';

const CHANGE_LABEL: Record<PackChange['change'], string> = {
  nuevo: 'Nuevo',
  modificado: 'Actualizado',
  retirado: 'Retirado',
};

/** Order of the kinds in the legend: what matters most in a rescue first. */
const LEGEND_ORDER = ['riesgo', 'kit', 'auxilio', 'acceso', 'senal', 'mirador', 'referencia', 'ruta', 'otro'];

function lowerFirst(text: string): string {
  return text.charAt(0).toLocaleLowerCase('es-MX') + text.slice(1);
}

/** "2 nuevos · 1 retirado" from the service, as a Spanish list: "2 nuevos y 1 retirado". */
function naturalCounts(summary: string): string {
  const parts = summary
    .split('·')
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.length <= 1 ? parts.join('') : `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}`;
}

/**
 * "Mapa actualizado": trails, places, kits, risk zones and signs the admin published,
 * edited or removed since the rescuer last looked. The new copy is already on the
 * phone. The compact form is one ruled row in the inbox; the full one goes on the map.
 */
export function MapUpdateNotice({
  compact = false,
  onShow,
  style,
}: {
  compact?: boolean;
  /** Shows a changed reference on the map; without it there is no "Ver" button. */
  onShow?: (change: PackChange) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { mapUpdate, dismissMapUpdate } = useAppState();
  if (!mapUpdate || mapUpdate.changes.length === 0) return null;

  const risk = includesRisk(mapUpdate);
  const target = onShow ? mapUpdate.changes.find((change) => change.change !== 'retirado' && change.located) : undefined;
  const when = mapUpdate.publishedAt
    ? `publicado por el parque el ${formatDateTime(mapUpdate.publishedAt)}`
    : `recibido ${lowerFirst(ageLabel(mapUpdate.receivedAt))}`;
  const lines = mapUpdate.changes.slice(0, compact ? 1 : 4);
  const more = mapUpdate.changes.length - lines.length;

  if (compact) {
    return (
      <View style={[styles.compact, style]} accessibilityRole="summary">
        <Pressable
          onPress={target && onShow ? () => onShow(target) : undefined}
          disabled={!target || !onShow}
          accessibilityRole="button"
          accessibilityLabel={`Mapa actualizado: ${naturalCounts(describeCounts(mapUpdate))}. Ver en el mapa`}
          style={({ pressed }) => [styles.compactMain, pressed && styles.pressed]}
        >
          <Diamond size={10} fill={color.sulfur} stroke={color.sulfurText} />
          <View style={styles.flex}>
            <Txt variant="label" tone="textPrimary">
              Mapa actualizado
            </Txt>
            <Txt variant="caption" tone="textSecondary">
              {`${naturalCounts(describeCounts(mapUpdate))}, ${when}.`}
            </Txt>
            {risk ? (
              <Txt variant="caption" tone="warning" style={styles.strong}>
                Incluye zonas de riesgo.
              </Txt>
            ) : null}
          </View>
          {target && onShow ? (
            <Txt variant="label" tone="textPrimary" style={styles.link}>
              Ver
            </Txt>
          ) : null}
        </Pressable>
        <Pressable
          onPress={() => void dismissMapUpdate()}
          accessibilityRole="button"
          accessibilityLabel="Entendido, ocultar el aviso"
          accessibilityHint="Oculta este aviso; los puntos siguen en el mapa"
          hitSlop={4}
          style={({ pressed }) => [styles.dismiss, pressed && styles.pressed]}
        >
          <Icon name="close" size={18} tint={color.textSecondary} />
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.block, style]} accessibilityRole="summary">
      <View style={styles.head}>
        <Diamond size={11} fill={color.sulfur} stroke={color.sulfurText} />
        <Txt variant="subtitle" tone="textPrimary" style={styles.flex}>
          Mapa actualizado
        </Txt>
      </View>
      <Txt variant="support" style={styles.line}>
        {`${naturalCounts(describeCounts(mapUpdate))}, ${when}.`}
      </Txt>
      {risk ? (
        <View style={styles.risk}>
          <Icon name="alert" size={18} tint={color.sulfurText} />
          <Txt variant="bodyStrong" tone="warning" style={styles.flex}>
            Incluye zonas de riesgo: tenlas en cuenta al planear el acceso.
          </Txt>
        </View>
      ) : null}
      {lines.map((change) => (
        <View key={change.key} style={styles.item}>
          <View style={[styles.dot, { backgroundColor: kindColor(change.kind) }]} />
          <View style={styles.flex}>
            <Txt variant="body" tone="textBody">
              {change.name}
            </Txt>
            <Txt variant="caption" tone="textMuted">
              {`${CHANGE_LABEL[change.change]}: ${lowerFirst(kindLabel(change.kind))}`}
            </Txt>
          </View>
        </View>
      ))}
      {more > 0 ? (
        <Txt variant="support" style={styles.line}>
          y {more} {more === 1 ? 'cambio más' : 'cambios más'}
        </Txt>
      ) : null}
      <View style={styles.actions}>
        {target && onShow ? (
          <Button label="Ver en el mapa" kind="secondary" fullWidth={false} onPress={() => onShow(target)} />
        ) : null}
        <Button
          label="Entendido"
          kind="ghost"
          fullWidth={false}
          onPress={() => void dismissMapUpdate()}
          accessibilityHint="Oculta este aviso; los puntos siguen en el mapa"
        />
      </View>
    </View>
  );
}

/** Details of a park reference tapped on the map. */
export function ReferenceCard({
  reference,
  onClose,
  style,
}: {
  reference: ParkReference;
  onClose: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const text = reference.description || asSentences(reference.summary);
  return (
    <Card style={style}>
      <View style={styles.head}>
        <View style={[styles.dot, styles.dotLarge, { backgroundColor: kindColor(reference.kind) }]} />
        <Txt variant="subtitle" tone="textPrimary" style={styles.flex}>
          {reference.name}
        </Txt>
      </View>
      <Txt variant="support" style={styles.line}>
        {`${kindLabel(reference.kind)}, referencia del parque`}
      </Txt>
      {reference.lat !== null && reference.lng !== null ? (
        <Txt variant="caption" tone="textMuted" style={styles.coords}>
          {`${reference.lat.toFixed(5)}, ${reference.lng.toFixed(5)}`}
        </Txt>
      ) : null}
      {text ? (
        <Txt variant="body" tone="textBody" style={styles.text}>
          {text}
        </Txt>
      ) : null}
      {reference.kit ? (
        <Txt variant="support" style={styles.line}>
          {`${STOCK_LABEL[reference.kit.stockStatus]}. ${reference.kit.contents}`}
        </Txt>
      ) : null}
      <Button label="Cerrar" kind="secondary" fullWidth={false} onPress={onClose} style={styles.close} />
    </Card>
  );
}

/**
 * Colors of the park references drawn on the map (only the kinds present). The map
 * draws them as round dots, so the legend shows the same round dots.
 */
export function ParkLegend({ references }: { references: ParkReference[] }) {
  const kinds = [...new Set(references.filter((reference) => reference.lat !== null).map((reference) => reference.kind))].sort(
    (a, b) => rank(a) - rank(b),
  );
  if (kinds.length === 0) return null;
  return (
    <View style={styles.legend}>
      {kinds.map((kind) => (
        <View key={kind} style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: kindColor(kind) }]} />
          <Txt variant="support" tone="textBody">
            {kindLabel(kind)}
          </Txt>
        </View>
      ))}
    </View>
  );
}

function rank(kind: string): number {
  const index = LEGEND_ORDER.indexOf(kind);
  return index === -1 ? LEGEND_ORDER.length : index;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  strong: { fontWeight: '600' },
  compact: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: color.border,
  },
  compactMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8 },
  link: { textDecorationLine: 'underline' },
  dismiss: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  pressed: { backgroundColor: color.surfaceSoft },
  block: { paddingVertical: 14, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.border },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  line: { marginTop: 6 },
  coords: { marginTop: 2 },
  text: { marginTop: 8 },
  risk: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 10 },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: 12 },
  close: { marginTop: 12 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 8, marginTop: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1, borderColor: color.surface, marginTop: 5 },
  dotLarge: { width: 14, height: 14, borderRadius: 7, marginTop: 0 },
});
