import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/buttons';
import { Badge, CheckLine, Notice } from '@/components/feedback';
import { SearchInput } from '@/components/fields';
import { Icon, PlaceTile } from '@/components/icon';
import { Screen } from '@/components/layout';
import { BUNDLED_BASEMAP, LeafletMap, type MapPin, type MapUser } from '@/components/map/leaflet-map';
import { MockMap, markersFromCatalog, type MapMarker } from '@/components/mock-map';
import { PackUpdateNotice } from '@/components/pack-update-notice';
import { Segmented } from '@/components/segmented';
import { REFERENCE_CATEGORIES } from '@/constants/reference-categories';
import { asSentences, dottedParts } from '@/constants/text';
import { Card } from '@/components/surfaces';
import { Txt } from '@/components/typography';
import { formatDate, formatTime, timeAgo } from '@/data/report-presentation';
import { useAppState } from '@/hooks/use-app-state';
import { lastUpdated, type CatalogEntry, type StoredPack } from '@/services/content-pack';
import { distanceMeters, formatDistance } from '@/services/geo-utils';
import type { ReferenceCategory } from '@/types/models';
import { color, space } from '@/constants/theme';

/**
 * V11 · Offline map, with V11-a (reference sheet), V11-b (no GPS) and V11-c (no results).
 * Everything shown comes from the copy saved on the phone, so it works without a
 * connection.
 *
 * - An empty search result is not a network error.
 * - The plan is schematic: no distances are calculated and no position is drawn.
 * - Without a saved copy, the APK still shows the base map it carries, with the
 *   visitor's position, and links to V14 for the park's references. Expo Go has no
 *   bundled base map, so it only shows the V14 entry point.
 * - After an update from the park, the "Mapa actualizado" notice lists what changed;
 *   "Ver en el mapa" (here or from Home, `?foco=<key>&n=<tap>`) opens that record's sheet.
 */
export default function OfflineMapScreen() {
  const { packStatus, stored, catalog, gps, bestLocation, startFix, checkForContentUpdate, packUpdate } = useAppState();
  const { foco, n } = useLocalSearchParams<{ foco?: string; n?: string }>();
  const gpsReady = gps === 'disponible';

  // Opening the tab pulls content published since the last check (if the server is in
  // reach) and refreshes the position shown on the map.
  useFocusEffect(
    useCallback(() => {
      void checkForContentUpdate();
      if (gpsReady) startFix();
    }, [checkForContentUpdate, gpsReady, startFix]),
  );
  const [category, setCategory] = useState<ReferenceCategory>('rutas');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<MapMarker | null>(null);
  const [mapFocus, setMapFocus] = useState<{ lat: number; lng: number; zoom: number } | null>(null);

  /** Opens the sheet of a catalog entry and centers the map on it. */
  const showEntry = useCallback(
    (key: string) => {
      const entry = catalog.find((item) => item.key === key);
      if (!entry) return;
      setCategory(entry.category);
      setQuery('');
      setSelected({ id: entry.key, kind: 'place', x: 0, y: 0, label: entry.name });
      // Zoom 15 keeps the nearest paths in view, so the point has context.
      if (entry.lat !== null && entry.lng !== null) setMapFocus({ lat: entry.lat, lng: entry.lng, zoom: 15 });
    },
    [catalog],
  );

  // "Ver en el mapa" from the Home notice arrives as ?foco=<key>&n=<tap>; each tap is
  // handled once (React's "adjust state when a prop changes" pattern).
  const focusRequest = foco ? `${foco}|${n ?? ''}` : null;
  const [handledFocus, setHandledFocus] = useState<string | null>(null);
  if (focusRequest && focusRequest !== handledFocus && catalog.length > 0) {
    setHandledFocus(focusRequest);
    showEntry(foco as string);
  }

  const newKeys = useMemo(
    () => new Set((packUpdate?.changes ?? []).filter((change) => change.change === 'nuevo').map((change) => change.key)),
    [packUpdate],
  );

  const results = useMemo(() => {
    const inCategory = catalog.filter((entry) => entry.category === category);
    const needle = normalize(query);
    if (!needle) return inCategory;
    return inCategory.filter((entry) => normalize(entry.name).includes(needle));
  }, [catalog, category, query]);

  const markers = useMemo(() => markersFromCatalog(results), [results]);
  const pins = useMemo(() => pinsFromCatalog(results), [results]);
  const kits = useMemo(() => catalog.filter((entry) => entry.kind === 'kit'), [catalog]);
  const user = useMemo(
    () =>
      gpsReady && bestLocation
        ? { lat: bestLocation.latitude, lng: bestLocation.longitude, accuracy: bestLocation.accuracyM }
        : null,
    [bestLocation, gpsReady],
  );
  const nearestKit = useMemo(() => {
    if (!user) return null;
    const placed = kits.filter((kit) => kit.lat !== null && kit.lng !== null);
    const ranked = placed
      .map((kit) => ({ kit, meters: distanceMeters(user, { lat: kit.lat as number, lng: kit.lng as number }) }))
      .sort((a, b) => a.meters - b.meters);
    return ranked[0] ?? null;
  }, [kits, user]);
  const geo = stored?.pack.geo ?? null;

  const noMatches = query.trim().length > 0 && results.length === 0;
  const sheetEntry = selected ? catalog.find((entry) => entry.key === selected.id) ?? null : null;

  if (packStatus === 'cargando') return <LoadingBody />;
  // No local copy: the bundled base map with the position, or only the V14 entry point.
  if (packStatus !== 'guardado' || !stored) {
    return BUNDLED_BASEMAP ? <BaseMapBody user={user} gpsReady={gpsReady} /> : <NoResourcesBody />;
  }

  return (
    <Screen>
      <Txt variant="display" accessibilityRole="header" style={styles.header}>
        Mapa sin conexión
      </Txt>

      {!gpsReady ? (
        <Notice tone="warning" style={styles.gpsNotice}>
          GPS no disponible. El mapa no muestra tu posición.
        </Notice>
      ) : null}

      <PackUpdateNotice onShow={(change) => showEntry(change.key)} style={styles.updateNotice} />

      {sheetEntry ? null : (
        <SearchInput
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar ruta, lugar o señal"
          label={noMatches ? 'Buscar en datos locales' : undefined}
          style={styles.search}
        />
      )}

      <Segmented
        options={REFERENCE_CATEGORIES}
        value={category}
        onChange={(value) => {
          setCategory(value);
          setSelected(null);
        }}
        style={styles.segmented}
      />

      {noMatches ? (
        <NoMatchesBody onClear={() => setQuery('')} />
      ) : (
        <>
          {geo ? (
            <LeafletMap
              geo={geo}
              pins={pins}
              user={user}
              focus={mapFocus}
              height={280}
              onSelect={(key) => {
                // Kits have their own detail screen (V12); other pins open the sheet.
                const entry = catalog.find((item) => item.key === key);
                if (entry?.kind === 'kit') router.push(`/kit/${entry.id}`);
                else if (entry) setSelected({ id: entry.key, kind: 'place', x: 0, y: 0, label: entry.name });
              }}
              style={styles.map}
            />
          ) : (
            // Copies saved before the map existed: the schematic plan from the design.
            <MockMap
              height={232}
              markers={markers}
              areaLabel="La Primavera"
              selectedMarkerId={selected?.id ?? null}
              onSelectMarker={(marker) => {
                const entry = catalog.find((item) => item.key === marker.id);
                if (entry?.kind === 'kit') router.push(`/kit/${entry.id}`);
                else setSelected(marker);
              }}
              style={styles.map}
            />
          )}

          {sheetEntry ? (
            <Card style={styles.sheet}>
              <View style={styles.sheetHandle} />
              <Txt variant="section" style={styles.sheetTitle}>
                {sheetEntry.name}
              </Txt>
              <View style={styles.sheetMeta}>
                <PlaceTile kind={sheetEntry.kind} size={20} />
                <Txt variant="label">{dottedParts(sheetEntry.badge).join('. ')}</Txt>
              </View>
              <Txt variant="body" style={styles.sheetBody}>
                {sheetEntry.description || asSentences(sheetEntry.detail)}
              </Txt>
              <Button label="Cerrar ficha" kind="secondary" onPress={() => setSelected(null)} style={styles.sheetAction} />
            </Card>
          ) : (
            <>
              <CheckLine text={freshnessLabel(stored)} style={styles.badge} />

              {results.length > 0 ? (
                <View style={styles.list}>
                  {results.map((entry) => (
                    <Pressable
                      key={entry.key}
                      onPress={() =>
                        entry.kind === 'kit'
                          ? router.push(`/kit/${entry.id}`)
                          : setSelected({ id: entry.key, kind: 'place', x: 0, y: 0, label: entry.name })
                      }
                      accessibilityRole="button"
                      accessibilityLabel={entry.name}
                      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                    >
                      <PlaceTile kind={entry.kind} size={22} />
                      <View style={styles.rowText}>
                        <View style={styles.rowHead}>
                          <Txt variant="bodyStrong" style={styles.rowTitle}>
                            {entry.name}
                          </Txt>
                          {newKeys.has(entry.key) ? <Badge label="Nuevo" tone="warning" /> : null}
                        </View>
                        {entry.detail ? <Txt variant="support">{asSentences(entry.detail)}</Txt> : null}
                        {geo && entry.lat === null ? (
                          <Txt variant="caption" tone="textMuted">
                            Sin ubicación en el mapa
                          </Txt>
                        ) : null}
                      </View>
                      <Icon name="chevron" size={14} tint={color.textMuted} />
                    </Pressable>
                  ))}
                </View>
              ) : null}

              {nearestKit ? (
                <Card style={styles.kitCard}>
                  <Txt variant="subtitle">Kit conocido más cercano</Txt>
                  <Txt variant="support" style={styles.kitLine}>
                    {`${nearestKit.kit.name}, a ${formatDistance(nearestKit.meters)} en línea recta`}
                  </Txt>
                  <Txt variant="support">El camino real es más largo. Stock: {kitStock(nearestKit.kit)}.</Txt>
                  <Button
                    label="Abrir kit médico"
                    kind="secondary"
                    onPress={() => router.push(`/kit/${nearestKit.kit.id}`)}
                    style={styles.kitAction}
                  />
                </Card>
              ) : kits.length > 0 ? (
                <Card style={styles.kitCard}>
                  <Txt variant="subtitle">Kit conocido: {kits[0].name.replace(/^Kit médico\s*[—-]\s*/, '')}</Txt>
                  <Txt variant="support" style={styles.kitLine}>
                    {!user
                      ? 'Distancia no calculable sin tu posición.'
                      : 'Distancia no calculable: ningún kit tiene una ubicación validada todavía.'}
                  </Txt>
                  <Txt variant="support">
                    {kits.length > 1
                      ? `${kits.length} kits registrados. No se puede determinar cuál está más cerca.`
                      : 'No se puede determinar si es el más cercano.'}
                  </Txt>
                  <Button
                    label="Abrir kit médico"
                    kind="secondary"
                    onPress={() => router.push(`/kit/${kits[0].id}`)}
                    style={styles.kitAction}
                  />
                </Card>
              ) : null}

              <Txt variant="caption" tone="textMuted" style={styles.footer}>
                {geo
                  ? `Caminos: © OpenStreetMap contributors (ODbL), sin validar por Más Bosque Manu. ${BASE_MAP_SOURCE} No indica una ruta segura ni reemplaza la señalización del bosque.`
                  : `${asSentences(stored.pack.plan.label)}. ${stored.pack.plan.source} No indica una ruta segura ni reemplaza la señalización del bosque.`}
              </Txt>
            </>
          )}
        </>
      )}
    </Screen>
  );
}

const BASE_MAP_SOURCE = BUNDLED_BASEMAP
  ? 'Mapa base: Protomaps © OpenStreetMap contributors (ODbL), incluido en la app; sin validar por Más Bosque Manu.'
  : 'Mapa base de OpenStreetMap, requiere internet.';

// Same colors as the admin panel. The map draws each pin as a dot with a white edge, so
// only its fill can change: help points are lava, risk zones sulfur, wayfinding obsidian.
const PIN_COLOR: Record<CatalogEntry['kind'], string> = {
  kit: color.lava,
  auxilio: color.lava,
  riesgo: color.sulfur,
  senal: color.slab,
  ruta: color.slab,
  mirador: color.slab,
  acceso: color.slab,
  referencia: color.textSecondary,
  otro: color.slab,
};

/** Pins for the entries whose position has been validated (lat/lng set in the admin panel). */
function pinsFromCatalog(entries: CatalogEntry[]): MapPin[] {
  return entries.flatMap((entry) =>
    entry.lat !== null && entry.lng !== null
      ? [{ id: entry.key, lat: entry.lat, lng: entry.lng, label: entry.name, color: PIN_COLOR[entry.kind] ?? color.slab }]
      : [],
  );
}

/** When the park published the saved information, and when this phone downloaded it. */
function freshnessLabel(stored: StoredPack): string {
  const { at, isPublication } = lastUpdated(stored);
  return isPublication
    ? `Actualizado el ${formatDate(at)} a las ${formatTime(at)}, descargado ${timeAgo(stored.downloadedAt)}`
    : `Copia local del ${formatDate(stored.downloadedAt)} a las ${formatTime(stored.downloadedAt)}`;
}

function kitStock(entry: CatalogEntry): string {
  if (!entry.kit) return 'sin datos';
  return entry.kit.stockStatus === 'verificado' ? 'verificado' : entry.kit.stockStatus === 'incompleto' ? 'incompleto' : 'no confirmado';
}

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLocaleLowerCase('es-MX')
    .trim();
}

/** V11-c: the search has no matches. */
function NoMatchesBody({ onClear }: { onClear: () => void }) {
  return (
    <View style={styles.emptyWrapper}>
      <Icon name="cancel" size={30} tint={color.textSecondary} />
      <Txt variant="display" style={styles.emptyTitle}>
        No hay coincidencias
      </Txt>
      <Txt variant="body" style={styles.emptyBody}>
        No encontramos esa referencia en la copia local. Prueba otro nombre o cambia de
        categoría.
      </Txt>
      <Button label="Limpiar búsqueda" kind="secondary" onPress={onClear} style={styles.emptyAction} />
      <Badge label="Copia guardada: no es un fallo de red" tone="success" style={styles.badge} />
    </View>
  );
}

function LoadingBody() {
  return (
    <Screen>
      <Txt variant="display" accessibilityRole="header" style={styles.header}>
        Mapa sin conexión
      </Txt>
      <Badge label="Leyendo la copia guardada en este teléfono" tone="info" />
    </Screen>
  );
}

/** No saved copy, but the APK carries the base map: show it with the visitor's position. */
function BaseMapBody({ user, gpsReady }: { user: MapUser | null; gpsReady: boolean }) {
  return (
    <Screen>
      <Txt variant="display" accessibilityRole="header" style={styles.header}>
        Mapa sin conexión
      </Txt>
      {!gpsReady ? (
        <Notice tone="warning" style={styles.gpsNotice}>
          GPS no disponible. El mapa no muestra tu posición.
        </Notice>
      ) : null}
      <LeafletMap geo={null} user={user} height={320} style={styles.map} />
      <Notice tone="info" style={styles.baseNotice}>
        Mapa base incluido en la app: funciona sin internet y sin el servidor del parque. Las
        rutas, kits y señales del parque se agregan al descargar los recursos.
      </Notice>
      <Button label="Preparar mapa" kind="secondary" onPress={() => router.push('/mapa-descarga')} style={styles.emptyAction} />
      <Txt variant="caption" tone="textMuted" style={styles.footer}>
        {BASE_MAP_SOURCE} No indica una ruta segura ni reemplaza la señalización del bosque.
      </Txt>
    </Screen>
  );
}

/** Shown when there is no saved copy and no bundled base map (Expo Go); links to V14. */
function NoResourcesBody() {
  return (
    <Screen>
      <Txt variant="display" accessibilityRole="header" style={styles.header}>
        Mapa sin conexión
      </Txt>
      <View style={styles.emptyWrapper}>
        <Icon name="map" size={30} tint={color.textSecondary} />
        <Txt variant="display" style={styles.emptyTitle}>
          Mapa no disponible
        </Txt>
        <Txt variant="body" style={styles.emptyBody}>
          Aún no has descargado los recursos del bosque. Necesitas conexión con el servidor
          del parque para guardarlos antes de consultarlos sin conexión.
        </Txt>
        <Button label="Preparar mapa" onPress={() => router.push('/mapa-descarga')} style={styles.emptyAction} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { marginTop: space.md, marginBottom: space.md },
  gpsNotice: { marginBottom: 12 },
  updateNotice: { marginTop: 0, marginBottom: 12 },
  search: { marginBottom: 12 },
  segmented: { marginBottom: space.md },
  map: {},
  badge: { marginTop: 12 },
  list: { marginTop: 12, borderTopWidth: 1, borderTopColor: color.border },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: color.border,
  },
  rowPressed: { backgroundColor: color.surfaceSoft },
  rowText: { flex: 1, gap: 2 },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  rowTitle: { flexShrink: 1 },
  kitCard: { marginTop: 12 },
  kitLine: { marginTop: 8 },
  kitAction: { marginTop: 12 },
  footer: { marginTop: 12 },
  baseNotice: { marginTop: 12 },
  sheet: { marginTop: 12 },
  sheetHandle: {
    width: 40,
    height: 4,
    backgroundColor: color.border,
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetTitle: {},
  sheetMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  sheetBody: { marginTop: 12, color: color.textSecondary },
  sheetAction: { marginTop: space.md },
  emptyWrapper: { marginTop: space.md },
  emptyTitle: { marginTop: 12 },
  emptyBody: { marginTop: 8, color: color.textSecondary },
  emptyAction: { marginTop: space.md },
});
