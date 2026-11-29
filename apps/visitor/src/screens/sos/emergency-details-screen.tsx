import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { Button } from '@/components/buttons';
import { Badge, Notice } from '@/components/feedback';
import { FormField, SelectField } from '@/components/fields';
import { Icon } from '@/components/icon';
import { Screen, TopBar } from '@/components/layout';
import { Segmented } from '@/components/segmented';
import { LavaButton, Slab } from '@/components/slab';
import { REFERENCE_CATEGORIES } from '@/constants/reference-categories';
import { Txt } from '@/components/typography';
import { formatTime, timeAgo } from '@/data/report-presentation';
import { useAppState } from '@/hooks/use-app-state';
import type { SosLocation } from '@/services/sos-outbox';
import type { ReferenceCategory } from '@/types/models';
import { color, space, tabular } from '@/constants/theme';

/**
 * V06 · Emergency details, and V06-a · Manual reference without GPS.
 * Optional fields never block the request, and "Enviar alerta" never waits for the
 * GPS: the request is saved with the best position available at that moment.
 */
export default function EmergencyDetailsScreen() {
  const { fix, bestLocation, startFix, requestLocation, locationStatus, draft, patchDraft, catalog, submitSos } =
    useAppState();
  const [category, setCategory] = useState<ReferenceCategory>('rutas');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (fix.status === 'inactivo') startFix();
  }, [fix.status, startFix]);

  const hasPosition = bestLocation !== null;
  const selected = catalog.find((entry) => entry.key === draft.referenceKey) ?? null;
  const selectedLabel = selected ? (draft.referenceIsManual ? `${selected.name} (elegida a mano)` : selected.name) : null;

  const submit = async () => {
    if (sending) return;
    setSending(true);
    try {
      await submitSos();
      router.replace('/sos/estado');
    } finally {
      setSending(false);
    }
  };

  const allowLocation = async () => {
    const status = await requestLocation();
    if (status.permission === 'concedido') startFix();
    else if (!status.canAskAgain) await Linking.openSettings();
  };

  return (
    <Screen
      footer={
        <Slab inset>
          <LavaButton
            label={sending ? 'Guardando…' : 'Enviar alerta'}
            onPress={() => void submit()}
            disabled={sending}
            accessibilityHint="Guarda la solicitud en este teléfono y la envía al servidor del parque. No contacta al 911."
          />
        </Slab>
      }
    >
      <TopBar title="Detalles de emergencia" backTo="/sos/confirmar" />

      <View style={styles.location}>
        <View style={styles.locationHeader}>
          <Icon name="crosshair" size={20} />
          <Txt variant="subtitle" style={styles.locationTitle}>
            Tu ubicación
          </Txt>
          <FixBadge />
        </View>

        {hasPosition && bestLocation ? (
          <PositionLines location={bestLocation} searching={fix.status === 'buscando'} />
        ) : (
          <>
            <Txt variant="support" style={styles.locationLine}>
              {fix.status === 'buscando'
                ? 'Buscando señal GPS. Puedes enviar sin esperar.'
                : 'Sin coordenadas, precisión ni hora del GPS.'}
            </Txt>
            <Txt variant="support">Una referencia elegida a mano no es una posición GPS.</Txt>
          </>
        )}

        {fix.status === 'fallo' && fix.reason === 'sin_permiso' ? (
          <Button label="Permitir ubicación" kind="secondary" onPress={() => void allowLocation()} style={styles.locationAction} />
        ) : null}
        {fix.status === 'fallo' && fix.reason === 'gps_apagado' ? (
          <Button label="Abrir ajustes del teléfono" kind="secondary" onPress={() => void Linking.openSettings()} style={styles.locationAction} />
        ) : null}
        {fix.status === 'fallo' && (fix.reason === 'sin_senal' || fix.reason === 'error') ? (
          <Button label="Reintentar GPS" kind="secondary" onPress={startFix} style={styles.locationAction} />
        ) : null}
        {fix.status === 'fallo' && fix.reason === 'gps_apagado' && locationStatus?.servicesEnabled ? (
          <Button label="Reintentar GPS" kind="ghost" onPress={startFix} style={styles.locationAction} />
        ) : null}
      </View>

      <FormField
        label="Descripción (opcional)"
        value={draft.description}
        onChangeText={(description) => patchDraft({ description })}
        placeholder={hasPosition ? 'Ej. Me lastimé el tobillo' : 'Puedes dejarla vacía'}
        multiline
        style={styles.field}
      />

      <SelectField
        label="Referencia cercana (opcional)"
        valueLabel={selectedLabel}
        placeholder="Selecciona una referencia"
        // The picker opens on the category selected below.
        onPress={() => router.push({ pathname: '/sos/referencia', params: { category } })}
        style={styles.field}
      />

      <Segmented options={REFERENCE_CATEGORIES} value={category} onChange={setCategory} style={styles.segmented} />

      {hasPosition ? null : (
        <Notice tone="warning" style={styles.hint}>
          Las referencias del plano están pendientes de validar. Puedes enviar sin descripción ni referencia.
        </Notice>
      )}
    </Screen>
  );
}

function FixBadge() {
  const { fix } = useAppState();
  if (fix.status === 'listo') return <Badge label="GPS" tone="success" />;
  if (fix.status === 'buscando') return <Badge label="Buscando GPS" tone="info" />;
  if (fix.status === 'fallo') {
    const label =
      fix.reason === 'sin_permiso' ? 'Sin permiso' : fix.reason === 'gps_apagado' ? 'GPS apagado' : 'GPS no disponible';
    return <Badge label={label} tone="warning" />;
  }
  return null;
}

function PositionLines({ location, searching }: { location: SosLocation; searching: boolean }) {
  const fresh = location.source === 'gps';
  const accuracy =
    location.accuracyM !== null ? `Precisión estimada de ±${Math.round(location.accuracyM)} m` : 'Precisión desconocida';
  return (
    <>
      <Txt variant="section" style={[styles.coords, tabular]}>
        {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}
      </Txt>
      <Txt variant="support" style={styles.locationLine}>
        {`${accuracy}, ${fresh ? 'lectura del GPS' : 'última posición conocida'}.`}
      </Txt>
      <Txt variant="support">
        {`Leída a las ${formatTime(location.capturedAt)} (${timeAgo(location.capturedAt)}).`}
        {searching ? ' Buscando una lectura más reciente.' : ''}
      </Txt>
    </>
  );
}

const styles = StyleSheet.create({
  location: { paddingVertical: 14, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.border },
  locationHeader: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  locationTitle: { flexGrow: 1 },
  coords: { marginTop: 10 },
  locationLine: { marginTop: 6 },
  locationAction: { marginTop: 12 },
  field: { marginTop: space.lg },
  segmented: { marginTop: 12 },
  hint: { marginTop: space.md },
});
