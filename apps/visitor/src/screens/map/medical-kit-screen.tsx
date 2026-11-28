import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/buttons';
import { Badge, Notice } from '@/components/feedback';
import { Screen, TopBar } from '@/components/layout';
import { Card } from '@/components/surfaces';
import { Txt } from '@/components/typography';
import { formatDate } from '@/data/report-presentation';
import { useAppState } from '@/hooks/use-app-state';
import { STOCK_LABEL } from '@/services/content-pack';
import { distanceMeters, formatDistance } from '@/services/geo-utils';
import { color, radius, space } from '@/constants/theme';

/**
 * V12 · Medical kit, read from the copy saved on the phone. Position and stock are
 * shown as published by the admin panel, with their validation status.
 */
export default function MedicalKitScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { catalog, packStatus, bestLocation, gps } = useAppState();
  const entry = catalog.find((item) => item.kind === 'kit' && item.id === id);

  if (!entry || !entry.kit) {
    return (
      <Screen>
        <TopBar title="Punto de primeros auxilios" backTo="/(tabs)/mapa" />
        <Txt variant="display" style={styles.title}>
          Información no disponible
        </Txt>
        <Txt variant="body" style={styles.body}>
          {packStatus === 'guardado'
            ? 'No hay una ficha local para este punto. Regresa al mapa para elegir otra referencia.'
            : 'Este teléfono no tiene el contenido sin conexión. Descárgalo para consultar los kits.'}
        </Txt>
        <Button
          label={packStatus === 'guardado' ? 'Volver al mapa' : 'Preparar mapa'}
          onPress={() => router.replace(packStatus === 'guardado' ? '/(tabs)/mapa' : '/mapa-descarga')}
          style={styles.action}
        />
      </Screen>
    );
  }

  const kit = entry.kit;
  const verified = kit.stockStatus === 'verificado';

  return (
    <Screen>
      <TopBar title="Punto de primeros auxilios" backTo="/(tabs)/mapa" />

      <Txt variant="display">{entry.name}</Txt>

      <View style={styles.illustration}>
        <Feather name="plus-square" size={56} color={color.primary} />
        <Txt variant="caption" tone="textSecondary" style={styles.illustrationCaption}>
          Ilustración · No representa el equipo real
        </Txt>
      </View>

      <Txt variant="body" style={styles.body}>
        {entry.description}
      </Txt>

      <Card style={styles.card}>
        <Badge
          label={verified && kit.lastCheckedAt ? `${STOCK_LABEL.verificado} · ${formatDate(kit.lastCheckedAt)}` : STOCK_LABEL[kit.stockStatus]}
          tone={verified ? 'success' : 'warning'}
        />
        {kit.positionLabel ? (
          <Txt variant="support" style={styles.cardGap}>
            {kit.positionLabel}
          </Txt>
        ) : null}
        <Txt variant="support">{distanceLine(entry.lat, entry.lng, gps === 'disponible' ? bestLocation : null)}</Txt>
        {kit.nearbyLabel ? <Txt variant="support">{kit.nearbyLabel}</Txt> : null}
        <Txt variant="support" style={styles.cardGap}>
          {kit.contents}
        </Txt>
      </Card>

      <Notice tone="warning" style={styles.notice}>
        {verified
          ? 'Contenido revisado por el personal, pero puede haberse usado desde entonces. Si hay una emergencia, intenta solicitar ayuda; no dependas de este kit.'
          : 'Stock no confirmado. Si hay una emergencia, intenta solicitar ayuda; no dependas de este kit.'}
      </Notice>

      <Button label="Ver en mapa" onPress={() => router.replace('/(tabs)/mapa')} accessibilityHint="Vuelve al mapa sin conexión" />
      <Button label="Volver al mapa" kind="secondary" onPress={() => router.back()} style={styles.secondary} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: space.sm },
  illustration: {
    marginTop: space.md,
    backgroundColor: color.surfaceSoft,
    borderRadius: radius.md,
    paddingVertical: space.lg,
    alignItems: 'center',
  },
  illustrationCaption: { marginTop: 10 },
  body: { marginTop: space.md, color: color.textSecondary },
  card: { marginTop: space.md },
  cardGap: { marginTop: 10 },
  notice: { marginTop: space.md, marginBottom: space.md },
  action: { marginTop: space.md },
  secondary: { marginTop: 12 },
});

function distanceLine(
  lat: number | null,
  lng: number | null,
  position: { latitude: number; longitude: number } | null,
): string {
  if (lat === null || lng === null) return 'Distancia no calculable: la posición del kit está pendiente de validación.';
  if (!position) return 'Distancia no calculable sin tu posición GPS.';
  const meters = distanceMeters({ lat: position.latitude, lng: position.longitude }, { lat, lng });
  return `A ${formatDistance(meters)} en línea recta de tu posición; el camino real es más largo.`;
}
