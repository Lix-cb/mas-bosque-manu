import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Button } from '@/components/buttons';
import { Diamond, Icon, PlaceTile } from '@/components/icon';
import { Txt } from '@/components/typography';
import { fromDotted } from '@/constants/text';
import { formatDate, formatTime, timeAgo } from '@/data/report-presentation';
import { useAppState } from '@/hooks/use-app-state';
import { kindLabel } from '@/services/content-pack';
import { describeCounts, includesRisk, type PackChange } from '@/services/pack-changes';
import { color, space } from '@/constants/theme';

const CHANGE_LABEL: Record<PackChange['change'], string> = {
  nuevo: 'Nuevo',
  modificado: 'Actualizado',
  retirado: 'Retirado',
};

const MAX_LINES = 4;

function publishedLine(publishedAt: string | null): string | null {
  return publishedAt ? `Publicado por el parque el ${formatDate(publishedAt)} a las ${formatTime(publishedAt)}` : null;
}

/**
 * "Mapa actualizado": what the last updates from the park changed (trails, places,
 * kits, risk zones, signs and tips) and when they were published. The new copy is
 * already saved on the phone, so it works offline. The notice stays until the
 * visitor dismisses it. When the server has a version the phone could not save yet,
 * it offers to download it instead.
 */
export function PackUpdateNotice({
  onShow,
  style,
}: {
  /** Shows a changed record on the map; without it the notice has no "Ver" button. */
  onShow?: (change: PackChange) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { packUpdate, availableUpdate, dismissPackUpdate, downloadPack, download, health } = useAppState();

  if (packUpdate && (packUpdate.changes.length > 0 || packUpdate.tips.length > 0)) {
    const risk = includesRisk(packUpdate);
    const lines = packUpdate.changes.slice(0, MAX_LINES);
    const more = packUpdate.changes.length - lines.length;
    const target = onShow ? packUpdate.changes.find((change) => change.change !== 'retirado' && change.located) : undefined;
    const when = publishedLine(packUpdate.publishedAt) ?? `Recibido ${timeAgo(packUpdate.receivedAt)}`;

    return (
      <View style={[styles.block, style]} accessibilityRole="summary">
        <View style={styles.head}>
          <Diamond size={11} fill={color.sulfur} stroke={color.sulfurText} />
          <Txt variant="subtitle" style={styles.title} accessibilityRole="header">
            Mapa actualizado
          </Txt>
        </View>
        <Txt variant="support" style={styles.line}>
          {`${fromDotted(describeCounts(packUpdate))}. ${when}.`}
        </Txt>
        <Txt variant="support">Ya está guardado en este teléfono y funciona sin conexión.</Txt>
        {risk ? (
          <View style={styles.risk}>
            <Icon name="alert" size={18} tint={color.sulfurText} />
            <Txt variant="bodyStrong" tone="warningText" style={styles.riskText}>
              Incluye zonas de riesgo: revísalas antes de salir.
            </Txt>
          </View>
        ) : null}
        <View style={styles.list}>
          {lines.map((change) => (
            <View key={change.key} style={styles.item}>
              <PlaceTile kind={change.type === 'trail' ? 'ruta' : change.kind} size={18} />
              <View style={styles.itemText}>
                <Txt variant="body">{change.name}</Txt>
                <Txt variant="caption" tone="textMuted">
                  {`${CHANGE_LABEL[change.change]}: ${change.type === 'trail' ? 'ruta' : kindLabel(change.kind).toLocaleLowerCase('es-MX')}`}
                </Txt>
              </View>
            </View>
          ))}
          {more > 0 ? (
            <Txt variant="support" style={styles.more}>
              y {more} {more === 1 ? 'cambio más' : 'cambios más'}
            </Txt>
          ) : null}
        </View>
        <View style={styles.actions}>
          {target && onShow ? (
            <Button label="Ver en el mapa" kind="secondary" onPress={() => onShow(target)} style={styles.action} />
          ) : null}
          <Button
            label="Entendido"
            kind={target ? 'ghost' : 'secondary'}
            onPress={() => void dismissPackUpdate()}
            accessibilityHint="Oculta este aviso; los cambios siguen en el mapa"
            style={styles.action}
          />
        </View>
      </View>
    );
  }

  if (availableUpdate) {
    const downloading = download.status === 'descargando';
    const online = health?.state === 'disponible';
    const when = publishedLine(availableUpdate.publishedAt);
    return (
      <View style={[styles.block, style]} accessibilityRole="summary">
        <View style={styles.head}>
          <Icon name="download" size={18} />
          <Txt variant="subtitle" style={styles.title} accessibilityRole="header">
            Actualización del mapa disponible
          </Txt>
        </View>
        <Txt variant="support" style={styles.line}>
          {when ?? 'El parque publicó cambios'}
        </Txt>
        <Txt variant="support">Descárgala antes de entrar para tenerla sin conexión.</Txt>
        <Button
          label={downloading ? 'Descargando…' : 'Descargar ahora'}
          onPress={() => void downloadPack()}
          disabled={downloading || !online}
          disabledHint={!online ? 'Conéctate a la red del parque para descargarla.' : undefined}
          style={styles.download}
        />
      </View>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  block: {
    marginTop: space.md,
    paddingTop: 14,
    paddingBottom: space.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: color.border,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1 },
  line: { marginTop: 6 },
  risk: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 10 },
  riskText: { flex: 1 },
  list: { marginTop: 10 },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 6 },
  itemText: { flex: 1 },
  more: { marginTop: 4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: 12 },
  action: { flexGrow: 1, flexBasis: 140 },
  download: { marginTop: 12 },
});
