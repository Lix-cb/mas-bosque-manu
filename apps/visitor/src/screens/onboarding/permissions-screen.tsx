import { router } from 'expo-router';
import { Linking, StyleSheet, View } from 'react-native';

import { Button } from '@/components/buttons';
import { Badge, Notice } from '@/components/feedback';
import { Icon, type IconName } from '@/components/icon';
import { Screen, TopBar } from '@/components/layout';
import { Txt } from '@/components/typography';
import { formatDate } from '@/data/report-presentation';
import { useAppState } from '@/hooks/use-app-state';
import { color, space } from '@/constants/theme';

type BadgeView = { label: string; tone: 'success' | 'warning' | 'neutral' };

/**
 * V02 · Permissions, and V02-a · Location denied.
 * "Conceder permisos" asks Android for foreground location. If the visitor denied
 * it for good, the button opens the system settings instead.
 */
export default function PermissionsScreen() {
  const { locationStatus, requestLocation, packStatus, stored, completeOnboarding } = useAppState();
  const permission = locationStatus?.permission ?? 'sin_preguntar';
  const denied = permission === 'denegado';
  const blocked = denied && locationStatus?.canAskAgain === false;
  const gpsOff = permission === 'concedido' && locationStatus?.servicesEnabled === false;

  const grant = async () => {
    if (blocked) {
      await Linking.openSettings();
      return;
    }
    await requestLocation();
  };

  const onContinue = async () => {
    if (permission === 'concedido' && packStatus === 'guardado') {
      await completeOnboarding();
      router.replace('/(tabs)/inicio');
      return;
    }
    router.push('/preparacion');
  };

  const locationBadge: BadgeView =
    permission === 'concedido'
      ? gpsOff
        ? { label: 'GPS apagado', tone: 'warning' }
        : { label: 'Permitida', tone: 'success' }
      : denied
        ? { label: 'No permitida', tone: 'warning' }
        : { label: 'Pendiente', tone: 'warning' };

  return (
    <Screen>
      <TopBar title="Prepara tu visita" backTo="/" />

      {denied ? <DeniedBody blocked={blocked} /> : <DefaultBody />}

      <View style={styles.permissions}>
        <PermissionRow
          icon="pin"
          title="Ubicación"
          description="Para adjuntar tu posición y su precisión a una solicitud de ayuda. Solo mientras usas la app."
          badge={locationBadge}
        />
        <PermissionRow
          icon="bluetooth"
          title="Bluetooth"
          description="No se usa en esta versión."
          badge={{ label: 'No se usa', tone: 'neutral' }}
        />
        <PermissionRow
          icon="bell"
          title="Notificaciones"
          description="No se usan: el estado de tu solicitud se consulta dentro de la app."
          badge={{ label: 'No se usan', tone: 'neutral' }}
        />
      </View>

      {gpsOff ? (
        <Notice tone="warning" style={styles.notice}>
          La ubicación del teléfono está apagada. Actívala en los ajustes rápidos para adjuntar tu posición.
        </Notice>
      ) : null}

      {packStatus === 'guardado' ? (
        <View style={styles.mapRow}>
          <Icon name="check" size={18} tint={color.thermal} />
          <Txt variant="support" tone="successText">
            Mapa sin conexión guardado el {formatDate(stored?.downloadedAt)}
          </Txt>
        </View>
      ) : (
        <Badge label="Falta descargar el mapa sin conexión" tone="warning" style={styles.notice} />
      )}

      {permission === 'concedido' ? null : (
        <Button
          label={blocked ? 'Abrir ajustes del teléfono' : 'Conceder permisos'}
          onPress={() => void grant()}
          style={styles.primaryAction}
        />
      )}
      <Button
        label="Continuar"
        kind={permission === 'concedido' ? 'primary' : 'secondary'}
        onPress={() => void onContinue()}
        style={permission === 'concedido' ? styles.primaryAction : styles.secondaryAction}
      />
    </Screen>
  );
}

function DefaultBody() {
  return (
    <>
      <Txt variant="display">Tú tienes el control</Txt>
      <Txt variant="body" style={styles.lead}>
        La ubicación permite que tu solicitud lleve tu posición. La entrega depende de que tu
        teléfono alcance el servidor del parque.
      </Txt>
    </>
  );
}

/** V02-a. */
function DeniedBody({ blocked }: { blocked: boolean }) {
  return (
    <>
      <Txt variant="display">Ubicación no permitida</Txt>
      <Notice tone="warning" style={styles.deniedNotice}>
        {blocked
          ? 'Android ya no mostrará la ventana de permiso. Puedes activarlo en los ajustes del teléfono. Mientras tanto puedes usar el SOS sin tu posición.'
          : 'Puedes continuar y usar el SOS. No podremos obtener tu posición mientras el permiso esté denegado.'}
      </Notice>
    </>
  );
}

function PermissionRow({
  icon,
  title,
  description,
  badge,
}: {
  icon: IconName;
  title: string;
  description: string;
  badge: BadgeView;
}) {
  return (
    <View style={styles.row}>
      <Icon name={icon} size={22} tint={badge.tone === 'neutral' ? color.textMuted : color.textPrimary} />
      <View style={styles.rowText}>
        <View style={styles.rowHead}>
          <Txt variant="subtitle" style={styles.rowTitle}>
            {title}
          </Txt>
          <Badge label={badge.label} tone={badge.tone} />
        </View>
        <Txt variant="support" style={styles.rowDescription}>
          {description}
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  lead: { marginTop: space.sm, color: color.textSecondary },
  deniedNotice: { marginTop: space.md },
  permissions: { marginTop: space.lg, borderTopWidth: 1, borderTopColor: color.border },
  row: {
    flexDirection: 'row',
    gap: 14,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: color.border,
  },
  rowText: { flex: 1 },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  rowTitle: { flex: 1 },
  rowDescription: { marginTop: 4 },
  mapRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: space.md },
  notice: { marginTop: space.md },
  primaryAction: { marginTop: space.lg },
  secondaryAction: { marginTop: 12 },
});
