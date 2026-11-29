import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LogoMark } from '@/components/brand';
import { Button } from '@/components/buttons';
import { Badge, Notice } from '@/components/feedback';
import { TestModeBar, TopBar } from '@/components/layout';
import { Card, Divider } from '@/components/surfaces';
import { Txt } from '@/components/typography';
import { STATUS_SHORT, formatDate, formatTime, requestLabel, timeAgo } from '@/data/report-presentation';
import { useAppState } from '@/hooks/use-app-state';
import { automaticServerUrl, isValidServerUrl } from '@/services/server';
import { needsDelivery, type OutboxRecord } from '@/services/sos-outbox';
import { color, minTouchTarget, resolveFont, screenPadding, space, typography } from '@/constants/theme';

/**
 * Test settings, opened from the sulfur strip. Not part of the Figma board: it is
 * where the team sets the laptop address for the field test and checks what is
 * stored on the phone. Nothing here simulates a result.
 */
export default function TestSettingsScreen() {
  const insets = useSafeAreaInsets();
  const app = useAppState();
  const [draftUrl, setDraftUrl] = useState(app.serverUrl);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const pending = app.records.filter(needsDelivery);

  const saveUrl = async () => {
    if (!isValidServerUrl(draftUrl)) {
      setUrlError('Escribe una dirección como http://192.168.1.20:4000');
      return;
    }
    setUrlError(null);
    await app.setServerUrl(draftUrl);
  };

  const applyAutomaticUrl = async () => {
    setDraftUrl(automaticServerUrl());
    setUrlError(null);
    await app.setServerUrl(null);
  };

  const testConnection = async () => {
    setTesting(true);
    try {
      await app.checkServerNow();
    } finally {
      setTesting(false);
    }
  };

  const confirmDeletePack = () =>
    Alert.alert('¿Borrar la copia local?', 'El plano, los kits y los consejos dejarán de estar disponibles sin conexión.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Borrar', style: 'destructive', onPress: () => void app.deletePack() },
    ]);

  const confirmReset = () =>
    Alert.alert(
      '¿Restablecer este teléfono?',
      'Se borran la copia sin conexión, la preparación y las solicitudes cerradas. Las solicitudes sin enviar se conservan.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Restablecer',
          style: 'destructive',
          onPress: () =>
            void app.resetLocalData().then(() => {
              router.replace('/');
            }),
        },
      ],
    );

  const health = app.health;
  const location = app.locationStatus;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <TestModeBar />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: space.xxl + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <TopBar title="Ajustes de la prueba" backTo="/(tabs)/inicio" />

        <Notice tone="info">
          Prueba local: las solicitudes llegan al servidor del proyecto y a sus rescatistas. La
          app no contacta al 911 ni a otros servicios de emergencia.
        </Notice>

        <Section title="Servidor del parque" />
        <Card>
          <Txt variant="bodyStrong">Dirección de la API</Txt>
          <Txt variant="caption" style={styles.hint}>
            {app.serverUrlIsCustom
              ? 'Escrita a mano en este teléfono.'
              : `Automática: ${automaticServerUrl()}, el servidor del proyecto en el puerto 4000.`}
          </Txt>
          <TextInput
            value={draftUrl}
            onChangeText={setDraftUrl}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            placeholder="http://192.168.1.20:4000"
            placeholderTextColor={color.textMuted}
            selectionColor={color.thermal}
            cursorColor={color.slab}
            accessibilityLabel="Dirección del servidor"
            style={styles.input}
          />
          {urlError ? (
            <Txt variant="support" tone="dangerText" style={styles.hint}>
              {urlError}
            </Txt>
          ) : null}
          <View style={styles.row}>
            <Button label="Guardar" onPress={() => void saveUrl()} style={styles.flex} />
            <Button label="Automática" kind="secondary" onPress={() => void applyAutomaticUrl()} style={styles.flex} />
          </View>

          <Divider style={styles.divider} />

          <View style={styles.statusRow}>
            <Txt variant="bodyStrong" style={styles.flex}>
              Estado
            </Txt>
            <Badge
              label={
                !health
                  ? 'Sin comprobar'
                  : health.state === 'disponible'
                    ? `Disponible, ${health.latencyMs} ms`
                    : health.state === 'sin_base_de_datos'
                      ? 'API sin base de datos'
                      : 'Sin conexión'
              }
              tone={health?.state === 'disponible' ? 'success' : 'warning'}
            />
          </View>
          {health ? (
            <Txt variant="caption" style={styles.hint}>
              {health.state === 'disponible'
                ? `La API respondió y puede guardar solicitudes. Comprobado a las ${formatTime(health.checkedAt)}.`
                : `${health.detail} Comprobado a las ${formatTime(health.checkedAt)}.`}
            </Txt>
          ) : null}
          <Button
            label={testing ? 'Probando…' : 'Probar conexión'}
            kind="secondary"
            onPress={() => void testConnection()}
            disabled={testing}
            style={styles.gap}
          />
          <Txt variant="caption" tone="textMuted" style={styles.hint}>
            Si no conecta: el teléfono y la laptop deben estar en la misma red Wi-Fi, la API
            encendida y el puerto 4000 permitido en el firewall de Windows. Prueba abrir
            {` ${app.serverUrl}/api/v1/health `}en el navegador del teléfono.
          </Txt>
        </Card>

        <Section title="Ubicación" />
        <Card>
          <InfoLine
            label="Permiso"
            value={
              location?.permission === 'concedido'
                ? 'Concedido (solo con la app abierta)'
                : location?.permission === 'denegado'
                  ? 'Denegado'
                  : 'Sin preguntar'
            }
          />
          <InfoLine label="GPS del teléfono" value={location?.servicesEnabled ? 'Encendido' : 'Apagado'} />
          <InfoLine
            label="Última lectura"
            value={
              app.bestLocation
                ? `±${Math.round(app.bestLocation.accuracyM ?? 0)} m, ${timeAgo(app.bestLocation.capturedAt)}`
                : app.fix.status === 'buscando'
                  ? 'Buscando…'
                  : app.fix.status === 'fallo'
                    ? app.fix.message
                    : 'Sin lectura'
            }
          />
          <View style={styles.row}>
            <Button
              label="Pedir permiso"
              kind="secondary"
              onPress={() => void app.requestLocation()}
              disabled={location?.permission === 'concedido'}
              style={styles.flex}
            />
            <Button label="Probar GPS" kind="secondary" onPress={app.startFix} style={styles.flex} />
          </View>
          <Button label="Abrir ajustes del teléfono" kind="ghost" onPress={() => void Linking.openSettings()} />
        </Card>

        <Section title="Contenido sin conexión" />
        <Card>
          {app.stored ? (
            <>
              <InfoLine label="Versión" value={app.stored.pack.version.slice(0, 7)} />
              <InfoLine
                label="Guardado"
                value={`El ${formatDate(app.stored.downloadedAt)} a las ${formatTime(app.stored.downloadedAt)} (${timeAgo(app.stored.downloadedAt)})`}
              />
              <InfoLine
                label="Incluye"
                value={`${app.stored.pack.trails.length} rutas, ${app.stored.pack.points.length} puntos y ${app.stored.pack.tips.length} consejos`}
              />
            </>
          ) : (
            <Txt variant="support">No hay una copia guardada en este teléfono.</Txt>
          )}
          <View style={styles.row}>
            <Button
              label={app.download.status === 'descargando' ? 'Descargando…' : app.stored ? 'Actualizar' : 'Descargar'}
              onPress={() => void app.downloadPack()}
              disabled={app.download.status === 'descargando'}
              style={styles.flex}
            />
            {app.stored ? <Button label="Borrar copia" kind="secondary" onPress={confirmDeletePack} style={styles.flex} /> : null}
          </View>
          {app.download.status === 'fallo' ? (
            <Txt variant="support" tone="dangerText" style={styles.hint}>
              {app.download.message}
            </Txt>
          ) : null}
        </Card>

        <Section title="Solicitudes en este teléfono" />
        <Card>
          {app.records.length === 0 ? (
            <Txt variant="support">Todavía no se ha enviado ninguna solicitud desde este teléfono.</Txt>
          ) : (
            app.records.map((record, index) => (
              <RecordLine key={record.clientRequestId} record={record} last={index === app.records.length - 1} />
            ))
          )}
          {pending.length > 0 ? (
            <Button
              label={`Reintentar ${pending.length} ${pending.length === 1 ? 'pendiente' : 'pendientes'}`}
              onPress={() => void Promise.all(pending.map((record) => app.retryDelivery(record.clientRequestId)))}
              style={styles.gap}
            />
          ) : null}
          {app.records.length > pending.length ? (
            <Button label="Quitar solicitudes cerradas" kind="ghost" onPress={() => void app.clearFinished()} />
          ) : null}
        </Card>

        <Button label="Restablecer este teléfono" kind="secondary" onPress={confirmReset} style={styles.reset} />

        <View style={styles.about}>
          <LogoMark size={112} />
          <View style={styles.flex}>
            <Txt variant="bodyStrong">Más Bosque Manu</Txt>
            <Txt variant="caption">
              Proyecto de estudiantes de Ingeniería en Tecnologías Computacionales del Tecnológico de Monterrey.
            </Txt>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function Section({ title }: { title: string }) {
  return (
    <Txt variant="section" style={styles.section}>
      {title}
    </Txt>
  );
}

function InfoLine({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoLine}>
      <Txt variant="support" style={styles.infoLabel}>
        {label}
      </Txt>
      <Txt variant="support" tone="textPrimary" style={styles.flex}>
        {value}
      </Txt>
    </View>
  );
}

function RecordLine({ record, last }: { record: OutboxRecord; last: boolean }) {
  const status = record.report
    ? STATUS_SHORT[record.report.status]
    : record.delivery === 'sin_confirmar'
      ? 'Sin confirmación'
      : record.delivery === 'rechazada'
        ? 'Rechazada'
        : 'Sin enviar';
  return (
    <View style={[styles.record, !last && styles.recordBorder]}>
      <View style={styles.flex}>
        <Txt variant="bodyStrong">{requestLabel(record)}</Txt>
        <Txt variant="caption">
          {`Creada el ${formatDate(record.createdAt)} a las ${formatTime(record.createdAt)}, ${record.attempts} ${record.attempts === 1 ? 'intento' : 'intentos'}`}
        </Txt>
      </View>
      <Badge label={status} tone={record.report ? 'success' : 'warning'} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.background },
  content: { paddingHorizontal: screenPadding },
  section: { marginTop: space.lg, marginBottom: 12 },
  hint: { marginTop: 6 },
  input: {
    marginTop: 10,
    minHeight: minTouchTarget,
    borderWidth: 1.5,
    borderColor: color.border,
    backgroundColor: color.surface,
    paddingHorizontal: 14,
    color: color.textPrimary,
    ...resolveFont(typography.body),
  },
  row: { flexDirection: 'row', gap: space.sm, marginTop: 12 },
  flex: { flex: 1 },
  gap: { marginTop: 12 },
  divider: { marginVertical: 14 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  infoLine: { flexDirection: 'row', gap: space.sm, paddingVertical: 4 },
  infoLabel: { width: 110 },
  record: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 10 },
  recordBorder: { borderBottomWidth: 1, borderBottomColor: color.border },
  reset: { marginTop: space.lg },
  about: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    marginTop: space.xl,
    paddingTop: space.lg,
    borderTopWidth: 1,
    borderTopColor: color.border,
  },
});
