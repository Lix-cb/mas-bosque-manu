import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { IncidentMap } from '@/components/incident-parts';
import { incidentFocus, incidentPins, withPlainLabels } from '@/components/incident-pins';
import { BUNDLED_BASEMAP, LeafletMap } from '@/components/map/leaflet-map';
import { ParkLegend, ReferenceCard } from '@/components/park-references';
import { OperationScreen } from '@/components/shell';
import { Button, Notice, Txt } from '@/components/ui';
import { formatTime } from '@/constants/format';
import { useAppState } from '@/hooks/use-app-state';
import { useGeo } from '@/hooks/use-geo';
import { useIncidentDetail } from '@/hooks/use-incident-detail';
import { REFERENCE_PIN_PREFIX, parkReferences, referencePins } from '@/services/content-pack';
import { color, space, tabular } from '@/constants/theme';

/**
 * R04 · Incident map: the base map bundled in the APK (OpenStreetMap data, no network
 * needed) with the forest's paths, the visitor's GPS fix, the validated position of the
 * reference they picked and the park references the admin published (kits, aid points,
 * risk zones, accesses, signs), saved on the phone. Without a base map or paths (Expo
 * Go offline) it falls back to the schematic plan. This app does not navigate;
 * coordinates can be opened in the phone's map app.
 */
export default function IncidentMapScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { findIncident, references } = useAppState();
  const { detail } = useIncidentDetail(id);
  const incident = detail ?? findIncident(id);
  const geo = useGeo();
  const showMap = geo !== null || BUNDLED_BASEMAP;
  const park = useMemo(() => parkReferences(references?.pack), [references]);
  const [selectedRef, setSelectedRef] = useState<string | null>(null);
  const reference = park.find((item) => item.key === selectedRef) ?? null;
  // Park references go first so the incident pins are drawn on top.
  const pins = useMemo(() => [...withPlainLabels(referencePins(park)), ...(incident ? incidentPins(incident) : [])], [incident, park]);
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
    <OperationScreen title="Ubicación" subtitle={incident ? `${incident.folio}, ${incident.zoneLabel}` : undefined} back={`/incidente/${id}`}>
      {showMap ? (
        <LeafletMap
          geo={geo}
          pins={pins}
          focus={focus}
          height={300}
          onSelect={(pinId) => setSelectedRef(pinId.startsWith(REFERENCE_PIN_PREFIX) ? pinId.slice(REFERENCE_PIN_PREFIX.length) : null)}
          fallback={<IncidentMap target={target} />}
        />
      ) : (
        <IncidentMap target={target} />
      )}

      {reference ? <ReferenceCard reference={reference} onClose={() => setSelectedRef(null)} style={styles.legend} /> : null}

      <View style={styles.legend}>
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={styles.incidentDot} />
            <Txt variant="label" tone="textPrimary">
              {showMap ? 'GPS y referencia del incidente' : 'Referencia'}
            </Txt>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.pathSample, !showMap && styles.pathSampleSchematic]} />
            <Txt variant="label" tone="textPrimary">
              {showMap ? 'Caminos (OpenStreetMap)' : 'Ruta sugerida'}
            </Txt>
          </View>
        </View>
        {showMap ? <ParkLegend references={park} /> : null}
        {incident && !showMap && !target ? (
          <Txt variant="support" style={styles.legendHint}>
            {`${incident.folio} no tiene posición en el plano.`}
          </Txt>
        ) : null}
      </View>

      {location ? (
        <View style={styles.legend}>
          <Txt variant="label" tone="textPrimary">
            Coordenadas enviadas por el visitante
          </Txt>
          <Txt variant="section" tone="textPrimary" style={[styles.coords, tabular]}>
            {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}
          </Txt>
          <Txt variant="support" style={tabular}>
            {`${location.accuracyM !== null ? `Precisión de ±${Math.round(location.accuracyM)} m. ` : ''}Leída a las ${formatTime(location.capturedAt)}.`}
          </Txt>
          <Button label="Abrir en la app de mapas" kind="secondary" onPress={openCoordinates} style={styles.action} />
        </View>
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
        onPress={() => (router.canGoBack() ? router.back() : router.replace(`/incidente/${id}`))}
        style={styles.action}
      />
    </OperationScreen>
  );
}

const styles = StyleSheet.create({
  legend: { marginTop: space.md, paddingTop: space.md, borderTopWidth: 1, borderTopColor: color.border },
  legendRow: { flexDirection: 'row', columnGap: space.lg, rowGap: 8, flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  legendHint: { marginTop: 10 },
  // Same marks the map draws: a round lava dot for the incident and the orange paths layer.
  incidentDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 1.5, borderColor: color.surface, backgroundColor: color.lava },
  pathSample: { width: 22, height: 3, backgroundColor: '#C2410C' },
  pathSampleSchematic: { backgroundColor: color.mapTrack },
  coords: { marginTop: 6 },
  notice: { marginTop: space.md },
  action: { marginTop: space.md },
});
