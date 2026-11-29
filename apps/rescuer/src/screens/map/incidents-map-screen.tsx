import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { IncidentMap, priorityTone } from '@/components/incident-parts';
import { incidentFocus, incidentPins, withPlainLabels } from '@/components/incident-pins';
import { BUNDLED_BASEMAP, LeafletMap } from '@/components/map/leaflet-map';
import { MapUpdateNotice, ParkLegend, ReferenceCard } from '@/components/park-references';
import { useGeo } from '@/hooks/use-geo';
import { OperationScreen } from '@/components/shell';
import { Button, Notice, Tag, Txt } from '@/components/ui';
import { ageLabel, formatDateTime } from '@/constants/format';
import { useAppState } from '@/hooks/use-app-state';
import { REFERENCE_PIN_PREFIX, lastUpdated, parkReferences, referencePins } from '@/services/content-pack';
import { color, minTouchTarget, space, tabular } from '@/constants/theme';

/**
 * R04 as a tab: the map (the base map bundled in the APK, or the schematic plan without
 * it and without paths) with the open incidents this account can see and the park
 * references the admin published (kits, aid points, risk zones, accesses, signs), kept
 * on the phone for offline use. After an update, "Mapa actualizado" lists the changes;
 * "Ver en el mapa" (here or from the inbox, `?foco=<key>&n=<tap>`) opens the reference.
 */
export default function IncidentsMapScreen() {
  const { incidents, references } = useAppState();
  const { foco, n } = useLocalSearchParams<{ foco?: string; n?: string }>();
  const open = incidents.filter((incident) => incident.status !== 'cerrado');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedRef, setSelectedRef] = useState<string | null>(null);
  const selected = open.find((incident) => incident.folio === selectedId) ?? null;
  const target =
    selected?.reference && selected.reference.mapX !== null && selected.reference.mapY !== null
      ? { x: selected.reference.mapX, y: selected.reference.mapY }
      : null;
  const geo = useGeo();
  const showMap = geo !== null || BUNDLED_BASEMAP;

  const park = useMemo(() => parkReferences(references?.pack), [references]);
  const reference = park.find((item) => item.key === selectedRef) ?? null;
  const pins = useMemo(
    () => [
      ...withPlainLabels(referencePins(park)),
      ...open.flatMap((incident) => incidentPins(incident, incident.folio === selected?.folio)),
    ],
    [open, park, selected?.folio],
  );
  const focus = useMemo(() => {
    if (reference && reference.lat !== null && reference.lng !== null) return { lat: reference.lat, lng: reference.lng, zoom: 15 };
    return selected ? incidentFocus(selected) : null;
  }, [reference, selected]);

  // "Ver en el mapa" from the inbox notice arrives as ?foco=<key>&n=<tap>; each tap is
  // handled once (React's "adjust state when a prop changes" pattern).
  const focusRequest = foco ? `${foco}|${n ?? ''}` : null;
  const [handledFocus, setHandledFocus] = useState<string | null>(null);
  if (focusRequest && focusRequest !== handledFocus && park.length > 0) {
    setHandledFocus(focusRequest);
    setSelectedRef(foco as string);
  }

  const freshness = references ? lastUpdated(references) : null;

  return (
    <OperationScreen title="Mapa" subtitle={`${open.length} ${open.length === 1 ? 'incidente abierto' : 'incidentes abiertos'} y los puntos del parque`}>
      <MapUpdateNotice onShow={(change) => setSelectedRef(change.key)} style={styles.update} />

      {showMap ? (
        <LeafletMap
          geo={geo}
          pins={pins}
          focus={focus}
          height={280}
          onSelect={(pinId) => {
            if (pinId.startsWith(REFERENCE_PIN_PREFIX)) {
              setSelectedRef(pinId.slice(REFERENCE_PIN_PREFIX.length));
            } else {
              setSelectedRef(null);
              setSelectedId(pinId.split(':')[0]);
            }
          }}
          fallback={<IncidentMap height={240} target={target} />}
        />
      ) : (
        <IncidentMap height={240} target={target} />
      )}

      {reference ? <ReferenceCard reference={reference} onClose={() => setSelectedRef(null)} style={styles.reference} /> : null}

      <View style={styles.legend}>
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={styles.incidentDot} />
            <Txt variant="label" tone="textPrimary">
              Incidente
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
        {selected && (showMap ? !focus : !target) ? (
          <Txt variant="support" style={styles.legendHint}>
            {showMap
              ? `${selected.folio} no tiene GPS ni una referencia ubicada en el mapa.`
              : `${selected.folio} no tiene una referencia con posición en el plano.`}
          </Txt>
        ) : null}
        <Txt variant="support" style={styles.legendHint}>
          {freshness && references
            ? `Puntos del parque ${freshness.isPublication ? 'publicados' : 'guardados'} el ${formatDateTime(freshness.at)}, descargados ${ageLabel(references.savedAt).toLocaleLowerCase('es-MX')}. Se ven sin conexión.`
            : 'Los puntos del parque (kits, zonas de riesgo, accesos) se descargan al conectar con el servidor.'}
        </Txt>
      </View>

      <Txt variant="section" tone="textPrimary" style={styles.sectionTitle}>
        Incidentes abiertos
      </Txt>

      {open.length === 0 ? (
        <View style={styles.empty}>
          <Txt variant="subtitle" tone="textPrimary">
            No hay incidentes abiertos
          </Txt>
          <Txt variant="support" style={styles.emptyBody}>
            El servidor no reporta incidentes abiertos visibles para tu cuenta.
          </Txt>
        </View>
      ) : (
        <View style={styles.pins}>
          {open.map((incident) => {
            const isSelected = incident.folio === selected?.folio;
            return (
              <Pressable
                key={incident.folio}
                onPress={() => {
                  setSelectedRef(null);
                  setSelectedId(incident.folio);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`Seleccionar ${incident.folio}`}
                style={({ pressed }) => [styles.pin, isSelected && styles.pinSelected, pressed && styles.pressed]}
              >
                <View style={styles.pinText}>
                  <Txt variant="bodyStrong" tone="textPrimary" style={tabular}>
                    {incident.folio}
                  </Txt>
                  <Txt variant="support">{incident.zoneLabel}</Txt>
                </View>
                <Tag label={`Prioridad ${incident.priority}`} tone={priorityTone[incident.priority]} />
              </Pressable>
            );
          })}
        </View>
      )}

      <Notice tone="warning" style={styles.notice}>
        {showMap
          ? 'Caminos de OpenStreetMap sin validar; verifica acceso y terreno antes del traslado.'
          : 'Ruta ilustrativa; verificar acceso y terreno antes del traslado.'}
      </Notice>

      {selected ? (
        <Button label={`Abrir ${selected.folio}`} onPress={() => router.push(`/incidente/${selected.folio}`)} style={styles.action} />
      ) : null}
    </OperationScreen>
  );
}

const styles = StyleSheet.create({
  update: { marginBottom: space.md },
  reference: { marginTop: space.md },
  legend: { marginTop: space.md, paddingTop: space.md, borderTopWidth: 1, borderTopColor: color.border },
  legendRow: { flexDirection: 'row', columnGap: space.lg, rowGap: 8, flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  legendHint: { marginTop: 10 },
  // Same marks the map draws: a round lava dot for incidents and the orange paths layer.
  incidentDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 1.5, borderColor: color.surface, backgroundColor: color.lava },
  pathSample: { width: 22, height: 3, backgroundColor: '#C2410C' },
  pathSampleSchematic: { backgroundColor: color.mapTrack },
  sectionTitle: { marginTop: space.lg, marginBottom: 8 },
  pins: { borderTopWidth: 1, borderTopColor: color.border },
  pin: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: minTouchTarget + 8,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: color.border,
  },
  pinSelected: { backgroundColor: color.surfaceSoft },
  pinText: { flex: 1, gap: 2 },
  empty: { paddingVertical: space.md },
  emptyBody: { marginTop: 8 },
  notice: { marginTop: space.md },
  action: { marginTop: space.md },
  pressed: { opacity: 0.8 },
});
