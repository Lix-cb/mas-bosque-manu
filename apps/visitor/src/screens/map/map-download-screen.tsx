import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Button } from '@/components/buttons';
import { Badge, Notice, ProgressBar } from '@/components/feedback';
import { Screen, TopBar } from '@/components/layout';
import { BUNDLED_BASEMAP } from '@/components/map/leaflet-map';
import { Card } from '@/components/surfaces';
import { Txt } from '@/components/typography';
import { formatDate, formatTime, timeAgo } from '@/data/report-presentation';
import { useAppState } from '@/hooks/use-app-state';
import type { StoredPack } from '@/services/content-pack';
import { color, space } from '@/constants/theme';

const STEP_LABEL = {
  1: 'Paso 1 de 3 · Pidiendo el contenido al servidor',
  2: 'Paso 2 de 3 · Guardando en el teléfono',
  3: 'Paso 3 de 3 · Verificando la copia',
} as const;

const STEP_PERCENT = { 1: 20, 2: 70, 3: 95 } as const;

/**
 * V14 · Map not downloaded, with V14-a (offline), V14-b (downloading), V14-c (failed)
 * and V14-d (saved). The download stores the published trails, places, signs, kits
 * and tips on the phone, and they stay available after restarting the app.
 */
export default function MapDownloadScreen() {
  const { download, packStatus, stored, health, downloadPack, cancelDownload } = useAppState();
  const offline = health !== null && health.state !== 'disponible';

  if (download.status === 'descargando') {
    return <DownloadingBody step={download.step} onCancel={cancelDownload} />;
  }
  if (download.status === 'fallo') {
    return <FailedBody message={download.message} hasPrevious={stored !== null} onRetry={() => void downloadPack()} />;
  }
  if (packStatus === 'guardado' && stored) return <SavedBody stored={stored} />;
  return <MissingBody offline={offline} onDownload={() => void downloadPack()} />;
}

/** V14 (online) and V14-a (offline). */
function MissingBody({ offline, onDownload }: { offline: boolean; onDownload: () => void }) {
  return (
    <Screen>
      <TopBar title="Mapa sin conexión" backTo="/(tabs)/inicio" />

      {offline ? (
        <View style={styles.glyph}>
          <StruckWifi />
        </View>
      ) : (
        <View style={styles.glyphCentered}>
          <RidgeGlyph />
        </View>
      )}

      <Txt variant="display" center={!offline} style={styles.title}>
        Mapa no disponible
      </Txt>

      <Txt variant="body" center={!offline} style={styles.body}>
        {offline
          ? 'No has descargado los recursos del bosque y el servidor del parque no está al alcance. Conéctate a su red antes de entrar para descargarlos.'
          : 'Aún no has descargado los recursos del bosque. Necesitas conexión con el servidor del parque para guardarlos antes de consultarlos sin conexión.'}
      </Txt>

      {offline ? (
        <Badge label="Sin conexión con el servidor" tone="warning" style={styles.badgeLeft} />
      ) : (
        <View style={styles.badgeCentered}>
          <Badge label="Servidor del parque disponible" tone="info" />
        </View>
      )}

      {offline ? null : (
        <Notice tone="warning" style={styles.notice}>
          Se guardará un plano esquemático con referencias pendientes de validación. No es
          cartografía para orientarse.
        </Notice>
      )}

      <Button
        label="Descargar mapa"
        onPress={onDownload}
        disabled={offline}
        disabledHint={offline ? 'La descarga se habilitará cuando el servidor del parque esté al alcance.' : undefined}
        style={styles.action}
      />
      <Button label="Volver al inicio" kind="secondary" onPress={() => router.replace('/(tabs)/inicio')} style={styles.actionGap} />
    </Screen>
  );
}

/** V14-b: download in progress. */
function DownloadingBody({ step, onCancel }: { step: 1 | 2 | 3; onCancel: () => void }) {
  return (
    <Screen>
      <TopBar title="Descargar mapa" backTo="/(tabs)/inicio" />

      <Feather name="download" size={44} color={color.primary} style={styles.glyph} />

      <Txt variant="display" style={styles.title}>
        Guardando recursos del bosque
      </Txt>

      <ProgressBar percent={STEP_PERCENT[step]} label={STEP_LABEL[step]} />

      <Txt variant="body" style={styles.body}>
        El mapa aún no está disponible sin conexión. Espera a que termine la descarga y se
        verifique el guardado.
      </Txt>

      <Button label="Cancelar descarga" kind="secondary" onPress={onCancel} style={styles.action} />
    </Screen>
  );
}

/** V14-c: download failed. */
function FailedBody({ message, hasPrevious, onRetry }: { message: string; hasPrevious: boolean; onRetry: () => void }) {
  return (
    <Screen>
      <TopBar title="Descargar mapa" backTo="/(tabs)/inicio" />

      <Feather name="alert-circle" size={48} color={color.danger} style={styles.glyph} />

      <Txt variant="display" style={styles.title}>
        No pudimos descargar el mapa
      </Txt>

      <Txt variant="body" style={styles.body}>
        {message} Revisa tu conexión con la red del parque y el espacio disponible antes de reintentar.
      </Txt>

      <Notice tone="danger" style={styles.notice}>
        {hasPrevious
          ? 'No se usaron archivos incompletos: sigues teniendo la copia que ya estaba guardada.'
          : 'El mapa no está disponible. No se usarán archivos incompletos.'}
      </Notice>

      <Button label="Reintentar" onPress={onRetry} style={styles.action} />
      <Button label="Volver al inicio" kind="secondary" onPress={() => router.replace('/(tabs)/inicio')} style={styles.actionGap} />
    </Screen>
  );
}

/** V14-d: copy saved. */
function SavedBody({ stored }: { stored: StoredPack }) {
  const { downloadPack, health } = useAppState();
  const [checking, setChecking] = useState(false);
  const online = health?.state === 'disponible';
  const { pack } = stored;
  const kits = pack.points.filter((point) => point.kind === 'kit').length;

  const update = async () => {
    setChecking(true);
    try {
      await downloadPack();
    } finally {
      setChecking(false);
    }
  };

  return (
    <Screen>
      <TopBar title="Mapa sin conexión" backTo="/(tabs)/inicio" />

      <Feather name="check-circle" size={52} color={color.primary} style={styles.glyph} />

      <Txt variant="display" style={styles.title}>
        Mapa guardado
      </Txt>

      <Badge label="Copia guardada en este teléfono" tone="success" style={styles.badgeLeft} />

      <Card style={styles.card}>
        <Txt variant="subtitle">La Primavera · versión {pack.version.slice(0, 7)}</Txt>
        <Txt variant="support" style={styles.cardLine}>
          Guardado el {formatDate(stored.downloadedAt)} a las {formatTime(stored.downloadedAt)} ({timeAgo(stored.downloadedAt)})
        </Txt>
        <Txt variant="support">
          {pack.trails.length} rutas, {pack.points.length - kits} lugares y señales, {kits} kits y {pack.tips.length} consejos.
        </Txt>
        <Txt variant="support">
          {pack.geo
            ? `Incluye los caminos del bosque de OpenStreetMap (sin validar). ${
                BUNDLED_BASEMAP ? 'El mapa base viene incluido en la app y no necesita internet.' : 'El mapa base requiere internet.'
              }`
            : pack.plan.label}
        </Txt>
      </Card>

      <Notice tone="warning" style={styles.notice}>
        Referencias pendientes de validación. Tener mapa o GPS no garantiza que un SOS llegue.
      </Notice>

      <Button label="Abrir mapa" onPress={() => router.replace('/(tabs)/mapa')} />
      <Button
        label={checking ? 'Buscando cambios…' : 'Actualizar ahora'}
        kind="secondary"
        onPress={() => void update()}
        disabled={!online || checking}
        disabledHint={!online ? 'Para actualizar, conéctate a la red del parque.' : undefined}
        style={styles.actionGap}
      />
      <Button label="Volver al inicio" kind="secondary" onPress={() => router.replace('/(tabs)/inicio')} style={styles.actionGap} />
    </Screen>
  );
}

function StruckWifi() {
  return (
    <Svg width={54} height={44} viewBox="0 0 36 30">
      <Path d="M3 10a22 22 0 0 1 30 0" stroke={color.warning} strokeWidth={2.4} fill="none" strokeLinecap="round" />
      <Path d="M8.5 16a14 14 0 0 1 19 0" stroke={color.warning} strokeWidth={2.4} fill="none" strokeLinecap="round" />
      <Path d="M14 21.5a6.5 6.5 0 0 1 8 0" stroke={color.warning} strokeWidth={2.4} fill="none" strokeLinecap="round" />
      <Path d="M2 2 L34 28" stroke={color.warning} strokeWidth={2.6} strokeLinecap="round" />
    </Svg>
  );
}

function RidgeGlyph() {
  return (
    <Svg width={56} height={18} viewBox="0 0 48 14">
      <Path
        d="M2 11 C 12 1, 20 1, 27 7 C 32 10, 40 10, 46 6"
        stroke={color.textSecondary}
        strokeWidth={2.4}
        fill="none"
        strokeLinecap="round"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  glyph: { marginTop: space.sm, marginBottom: space.sm },
  glyphCentered: { alignItems: 'center', marginTop: space.xxl, marginBottom: space.sm },
  title: { marginTop: space.md },
  body: { marginTop: 12, color: color.textSecondary },
  badgeLeft: { marginTop: space.md },
  badgeCentered: { alignItems: 'center', marginTop: space.md },
  notice: { marginTop: space.md },
  card: { marginTop: space.md },
  cardLine: { marginTop: 8 },
  action: { marginTop: space.md },
  actionGap: { marginTop: 12 },
});
