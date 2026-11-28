import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { IncidentMap, priorityTone } from '@/components/incident-parts';
import { incidentFocus, incidentPins } from '@/components/incident-pins';
import { BUNDLED_BASEMAP, LeafletMap } from '@/components/map/leaflet-map';
import { useGeo } from '@/hooks/use-geo';
import { OperationScreen } from '@/components/shell';
import { Button, Card, Notice, Tag, Txt } from '@/components/ui';
import { useAppState } from '@/hooks/use-app-state';
import { color, iconSize, radius, space } from '@/constants/theme';

/**
 * R04 as a tab: the map (the base map bundled in the APK, or the schematic plan without
 * it and without paths) plus a picker for the open incidents this account can see.
 */
export default function IncidentsMapScreen() {
  const { incidents } = useAppState();
  const open = incidents.filter((incident) => incident.status !== 'cerrado');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = open.find((incident) => incident.folio === selectedId) ?? open[0] ?? null;
  const target =
    selected?.reference && selected.reference.mapX !== null && selected.reference.mapY !== null
      ? { x: selected.reference.mapX, y: selected.reference.mapY }
      : null;
  const geo = useGeo();
  const showMap = geo !== null || BUNDLED_BASEMAP;
  const pins = useMemo(
    () => open.flatMap((incident) => incidentPins(incident, incident.folio === selected?.folio)),
    [open, selected?.folio],
  );
  const focus = useMemo(() => (selected ? incidentFocus(selected) : null), [selected]);

  return (
    <OperationScreen title="Mapa de incidentes">
      {showMap ? (
        <LeafletMap
          geo={geo}
          pins={pins}
          focus={focus}
          height={280}
          onSelect={(pinId) => setSelectedId(pinId.split(':')[0])}
          fallback={<IncidentMap height={240} target={target} />}
        />
      ) : (
        <IncidentMap height={240} target={target} />
      )}

      <Card style={styles.legend}>
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <Feather name="map-pin" size={iconSize.sm} color={color.danger} />
            <Txt variant="bodyStrong" tone="textPrimary">
              Incidente seleccionado
            </Txt>
          </View>
          <View style={styles.legendItem}>
            <Feather name="corner-down-right" size={iconSize.sm} color={color.primary} />
            <Txt variant="bodyStrong" tone="textPrimary">
              Ruta sugerida
            </Txt>
          </View>
        </View>
        {selected && (showMap ? !focus : !target) ? (
          <Txt variant="support" style={styles.legendHint}>
            {showMap
              ? `${selected.folio} no tiene GPS ni una referencia ubicada en el mapa.`
              : `${selected.folio} no tiene una referencia con posición en el plano.`}
          </Txt>
        ) : null}
      </Card>

      <Txt variant="section" tone="textPrimary" style={styles.sectionTitle}>
        Incidentes abiertos
      </Txt>

      {open.length === 0 ? (
        <Card>
          <Txt variant="subtitle" tone="textPrimary">
            No hay incidentes abiertos
          </Txt>
          <Txt variant="support" style={styles.emptyBody}>
            El servidor no reporta incidentes abiertos visibles para tu cuenta.
          </Txt>
        </Card>
      ) : (
        <View style={styles.pins}>
          {open.map((incident) => {
            const isSelected = incident.folio === selected?.folio;
            return (
              <Pressable
                key={incident.folio}
                onPress={() => setSelectedId(incident.folio)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`Seleccionar ${incident.folio}`}
                style={({ pressed }) => [styles.pin, isSelected && styles.pinSelected, pressed && styles.pressed]}
              >
                <Txt variant="bodyStrong" tone="textPrimary">
                  {incident.folio}
                </Txt>
                <Txt variant="support" style={styles.pinSummary}>
                  {incident.zoneLabel}
                </Txt>
                <Tag label={incident.priority} tone={priorityTone[incident.priority]} style={styles.pinTag} />
              </Pressable>
            );
          })}
        </View>
      )}

      <Notice tone="warning" style={styles.notice}>
        Ruta ilustrativa; verificar acceso y terreno antes del traslado.
      </Notice>

      {selected ? (
        <Button label={`Abrir ${selected.folio}`} onPress={() => router.push(`/incidente/${selected.folio}`)} style={styles.action} />
      ) : null}
    </OperationScreen>
  );
}

const styles = StyleSheet.create({
  legend: { marginTop: space.md },
  legendRow: { flexDirection: 'row', gap: space.lg, flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  legendHint: { marginTop: 10 },
  sectionTitle: { marginTop: space.lg, marginBottom: 12 },
  pins: { gap: 12 },
  pin: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
    padding: space.md,
  },
  pinSelected: { borderColor: color.primary, backgroundColor: color.surfaceSoft },
  pinSummary: { marginTop: 4 },
  pinTag: { marginTop: 10 },
  emptyBody: { marginTop: 8 },
  notice: { marginTop: space.md },
  action: { marginTop: space.md },
  pressed: { opacity: 0.8 },
});
