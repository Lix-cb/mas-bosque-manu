import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Linking, StyleSheet, View } from 'react-native';

import { Button } from '@/components/buttons';
import { Badge, Notice } from '@/components/feedback';
import { Screen, TopBar } from '@/components/layout';
import { Card } from '@/components/surfaces';
import { Txt } from '@/components/typography';
import { formatDate } from '@/data/report-presentation';
import { useAppState } from '@/hooks/use-app-state';
import { color, iconSize, space } from '@/constants/theme';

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
        ? { label: 'No permitido', tone: 'warning' }
        : { label: 'Pendiente', tone: 'warning' };

  return (
    <Screen>
      <TopBar title="Prepara tu visita" backTo="/" />

      {denied ? <DeniedBody blocked={blocked} /> : <DefaultBody />}

      <View style={styles.permissions}>
        <PermissionCard
          icon="map-pin"
          title="Ubicación"
          description="Para adjuntar tu posición y su precisión a una solicitud de ayuda. Solo mientras usas la app."
          badge={locationBadge}
        />
        <PermissionCard
          icon="bluetooth"
          title="Bluetooth"
          description="No se usa en esta versión. Se pedirá solo si el canal de comunicación lo requiere."
          badge={{ label: 'No se usa', tone: 'neutral' }}
        />
        <PermissionCard
          icon="bell"
          title="Notificaciones"
          description="No se usan en esta versión: el estado de tu solicitud se consulta dentro de la app."
          badge={{ label: 'No se usan', tone: 'neutral' }}
        />
      </View>

      {gpsOff ? (
        <Notice tone="warning" style={styles.mapBadge}>
          La ubicación del teléfono está apagada. Actívala en los ajustes rápidos para adjuntar tu posición.
        </Notice>
      ) : null}

      {packStatus === 'guardado' ? (
        <View style={styles.mapRow}>
          <Feather name="check" size={16} color={color.primary} />
          <Txt variant="support" tone="successText">
            Contenido sin conexión guardado · {formatDate(stored?.downloadedAt)}
          </Txt>
        </View>
      ) : (
        <Badge label="Contenido sin conexión sin descargar" tone="warning" style={styles.mapBadge} />
      )}

      <Button
        label={blocked ? 'Abrir ajustes del teléfono' : 'Conceder permisos'}
        onPress={() => void grant()}
        disabled={permission === 'concedido'}
        disabledHint={permission === 'concedido' ? 'El permiso de ubicación ya está concedido.' : undefined}
        style={styles.primaryAction}
      />
      <Button label="Continuar" kind="secondary" onPress={() => void onContinue()} style={styles.secondaryAction} />
    </Screen>
  );
}

function DefaultBody() {
  return (
    <>
      <Txt variant="display">Tú tienes el control</Txt>
      <Txt variant="body" style={styles.lead}>
        Estos recursos ayudan a preparar una solicitud. No garantizan su entrega.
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
          : 'Puedes continuar y acceder al SOS. No podremos obtener tu posición mientras el permiso esté denegado.'}
      </Notice>
    </>
  );
}

function PermissionCard({
  icon,
  title,
  description,
  badge,
}: {
  icon: React.ComponentProps<typeof Feather>['name'];
  title: string;
  description: string;
  badge: BadgeView;
}) {
  return (
    <Card>
      <View style={styles.permissionHeader}>
        <Feather name={icon} size={iconSize.sm} color={color.primary} />
        <Txt variant="subtitle" style={styles.permissionTitle}>
          {title}
        </Txt>
        <Badge label={badge.label} tone={badge.tone} />
      </View>
      <Txt variant="support" style={styles.permissionDescription}>
        {description}
      </Txt>
    </Card>
  );
}

const styles = StyleSheet.create({
  lead: { marginTop: space.sm, color: color.textSecondary },
  deniedNotice: { marginTop: space.md },
  permissions: { gap: 12, marginTop: space.md },
  permissionHeader: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  permissionTitle: { flex: 1 },
  permissionDescription: { marginTop: space.sm },
  mapRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: space.md },
  mapBadge: { marginTop: space.md },
  primaryAction: { marginTop: space.md },
  secondaryAction: { marginTop: 12 },
});
