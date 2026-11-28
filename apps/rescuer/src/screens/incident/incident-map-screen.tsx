import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { IncidentMap } from '@/components/incident-parts';
import { incidentFocus, incidentPins } from '@/components/incident-pins';
import { BUNDLED_BASEMAP, LeafletMap } from '@/components/map/leaflet-map';
import { OperationScreen } from '@/components/shell';
import { Button, Card, Notice, Txt } from '@/components/ui';
import { formatTime } from '@/constants/format';
import { useAppState } from '@/hooks/use-app-state';
import { useGeo } from '@/hooks/use-geo';
import { useIncidentDetail } from '@/hooks/use-incident-detail';
import { color, iconSize, space } from '@/constants/theme';

/**
 * R04 · Incident map: the base map bundled in the APK (OpenStreetMap data, no network
 * needed) with the forest's paths, the visitor's GPS fix and the validated position of
 * the reference they picked. Without a base map or paths (Expo Go offline) it falls back
 * to the schematic plan. This app does not navigate; coordinates can be opened in
 * the phone's map app.
 */
export default function IncidentMapScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { findIncident } = useAppState();
  const { detail } = useIncidentDetail(id);
  const incident = detail ?? findIncident(id);
  const geo = useGeo();
  const showMap = geo !== null || BUNDLED_BASEMAP;
  const pins = useMemo(() => (incident ? incidentPins(incident) : []), [incident]);
  const focus = useMemo(() => (incident ? incidentFocus(incident) : null), [incident]);

  const target =
    incident?.reference && incident.reference.mapX !== null && incident.reference.mapY !== null
      ? { x: incident.reference.mapX, y: incident.reference.mapY }
      : null;
  const location = incident?.location ?? null;

  const openCoordinates = () => {
    if (!location) return;
    const label = encodeURIComponent(incident?.folio ?? 'Incidente');
    void Linking.openURL(`geo:${location.latitude},${location.longitude}?q=${location.latitude},${location.longitude}(${label})`);
  };

  return (
    <OperationScreen title="Navegación">
      {showMap ? (
        <LeafletMap geo={geo} pins={pins} focus={focus} height={300} fallback={<IncidentMap target={target} />} />
      ) : (
        <IncidentMap target={target} />
      )}

      <Card style={styles.legend}>
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <Feather name="map-pin" size={iconSize.sm} color={color.danger} />
            <Txt variant="bodyStrong" tone="textPrimary">
              {showMap ? 'GPS / referencia' : 'Referencia'}
            </Txt>
          </View>
          <View style={styles.legendItem}>
            <Feather name="corner-down-right" size={iconSize.sm} color={color.primary} />
            <Txt variant="bodyStrong" tone="textPrimary">
              {showMap ? 'Caminos (OpenStreetMap)' : 'Ruta sugerida'}
            </Txt>
          </View>
        </View>
        {incident ? (
          <Txt variant="support" style={styles.legendHint}>
            {incident.folio} · {incident.zoneLabel}
            {showMap
              ? focus
                ? ''
                : ' · sin GPS ni referencia ubicada: confirma la zona por radio'
              : target
                ? ''
                : ' · sin posición en el plano'}
          </Txt>
        ) : null}
      </Card>

      {location ? (
        <Card style={styles.legend}>
          <Txt variant="bodyStrong" tone="textPrimary">
            Coordenadas enviadas por el visitante
          </Txt>
          <Txt variant="support" style={styles.legendHint}>
            {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}
            {location.accuracyM !== null ? ` · ±${Math.round(location.accuracyM)} m` : ''} · leída a las{' '}
            {formatTime(location.capturedAt)}
          </Txt>
          <Button label="Abrir en la app de mapas" kind="secondary" onPress={openCoordinates} style={styles.action} />
        </Card>
      ) : (
        <Notice tone="info" style={styles.notice}>
          El visitante no envió coordenadas GPS. Usa la zona reportada y confirma por radio.
        </Notice>
      )}

      <Notice tone="warning" style={styles.notice}>
        {showMap
          ? `Caminos de OpenStreetMap sin validar; verifica acceso y terreno antes del traslado. ${
              BUNDLED_BASEMAP ? 'Mapa base incluido en la app (Protomaps © OpenStreetMap).' : 'Mapa base: requiere internet.'
            }`
          : 'Ruta ilustrativa; verificar acceso y terreno antes del traslado.'}
      </Notice>

      <Button
        label="Volver al incidente"
        fullWidth={false}
        onPress={() => (router.canGoBack() ? router.back() : router.replace(`/incidente/${id}`))}
        style={styles.action}
      />
    </OperationScreen>
  );
}

const styles = StyleSheet.create({
  legend: { marginTop: space.md },
  legendRow: { flexDirection: 'row', gap: space.lg, flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  legendHint: { marginTop: 10 },
  notice: { marginTop: space.md },
  action: { marginTop: space.md },
});
