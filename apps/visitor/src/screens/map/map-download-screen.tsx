import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/buttons';
import { Badge, Notice, ProgressBar } from '@/components/feedback';
import { Icon } from '@/components/icon';
import { Screen, TopBar } from '@/components/layout';
import { BUNDLED_BASEMAP } from '@/components/map/leaflet-map';
import { Txt } from '@/components/typography';
import { asSentences } from '@/constants/text';
import { formatDate, formatTime, timeAgo } from '@/data/report-presentation';
import { useAppState } from '@/hooks/use-app-state';
import type { StoredPack } from '@/services/content-pack';
import { color, space, tabular } from '@/constants/theme';

const STEP_LABEL = {
  1: 'Paso 1 de 3: pidiendo el contenido al servidor',
  2: 'Paso 2 de 3: guardando en el teléfono',
  3: 'Paso 3 de 3: verificando la copia',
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

      <View style={styles.glyph}>
        <Icon name={offline ? 'wifiOff' : 'map'} size={40} tint={offline ? color.sulfurText : color.textPrimary} weight={2.2} />
      </View>

      <Txt variant="display" accessibilityRole="header" style={styles.title}>
        Mapa no disponible
      </Txt>

      <Txt variant="body" style={styles.body}>
        {offline
          ? 'No has descargado los recursos del bosque y el servidor del parque no está al alcance. Conéctate a su red antes de entrar para descargarlos.'
          : 'Aún no has descargado los recursos del bosque. Necesitas conexión con el servidor del parque para guardarlos antes de consultarlos sin conexión.'}
      </Txt>

      <Badge
        label={offline ? 'Sin conexión con el servidor' : 'Servidor del parque disponible'}
        tone={offline ? 'warning' : 'success'}
        style={styles.badge}
      />

      {offline ? null : (
        <Notice tone="warning" style={styles.notice}>
          Se guardará un plano con referencias pendientes de validación. No es cartografía para
          orientarse.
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

      <View style={styles.glyph}>
        <Icon name="download" size={40} weight={2.2} />
      </View>

      <Txt variant="display" accessibilityRole="header" style={styles.title}>
        Guardando recursos del bosque
      </Txt>

      <View style={styles.progress}>
        <ProgressBar percent={STEP_PERCENT[step]} label={STEP_LABEL[step]} />
      </View>

      <Txt variant="body" style={styles.body}>
        El mapa aún no está disponible sin conexión. Espera a que termine la descarga y se verifique
        el guardado.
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

      <View style={styles.glyph}>
        <Icon name="error" size={40} tint={color.lava} weight={2.2} />
      </View>

      <Txt variant="display" accessibilityRole="header" style={styles.title}>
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
  const risks = pack.points.filter((point) => point.kind === 'riesgo').length;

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

      <View style={styles.glyph}>
        <Icon name="confirmed" size={40} tint={color.thermal} weight={2.2} />
      </View>

      <Txt variant="display" accessibilityRole="header" style={styles.title}>
        Mapa guardado
      </Txt>

      <Badge label="Copia guardada en este teléfono" tone="success" style={styles.badge} />

      <View style={styles.record}>
        <Txt variant="subtitle" style={tabular}>
          La Primavera, versión {pack.version.slice(0, 7)}
        </Txt>
        {pack.publishedAt ? (
          <Txt variant="support" style={[styles.recordLine, tabular]}>
            Publicado por el parque el {formatDate(pack.publishedAt)} a las {formatTime(pack.publishedAt)}
          </Txt>
        ) : null}
        <Txt variant="support" style={[pack.publishedAt ? undefined : styles.recordLine, tabular]}>
          Guardado el {formatDate(stored.downloadedAt)} a las {formatTime(stored.downloadedAt)} ({timeAgo(stored.downloadedAt)})
        </Txt>
        <Txt variant="support">
          {pack.trails.length} rutas, {pack.points.length - kits - risks} lugares y señales, {kits} kits
          {risks > 0 ? `, ${risks} ${risks === 1 ? 'zona de riesgo' : 'zonas de riesgo'}` : ''} y {pack.tips.length} consejos.
        </Txt>
        <Txt variant="support">
          {pack.geo
            ? `Incluye los caminos del bosque de OpenStreetMap, sin validar. ${
                BUNDLED_BASEMAP ? 'El mapa base viene incluido en la app y no necesita internet.' : 'El mapa base requiere internet.'
              }`
            : asSentences(pack.plan.label)}
        </Txt>
      </View>

      <Notice tone="warning" style={styles.notice}>
        Las referencias están pendientes de validación. Tener el mapa o el GPS no hace que un SOS
        llegue: eso depende de alcanzar el servidor del parque.
      </Notice>

      <Button label="Abrir mapa" onPress={() => router.replace('/(tabs)/mapa')} style={styles.action} />
      <Button
        label={checking ? 'Buscando cambios…' : 'Actualizar ahora'}
        kind="secondary"
        onPress={() => void update()}
        disabled={!online || checking}
        disabledHint={!online ? 'Para actualizar, conéctate a la red del parque.' : undefined}
        style={styles.actionGap}
      />
      <Button label="Volver al inicio" kind="ghost" onPress={() => router.replace('/(tabs)/inicio')} style={styles.actionGap} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  glyph: { marginTop: space.sm },
  title: { marginTop: space.md },
  body: { marginTop: 12, color: color.textSecondary },
  badge: { marginTop: space.md },
  notice: { marginTop: space.md },
  progress: { marginTop: space.lg },
  record: { marginTop: space.md, paddingVertical: 14, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.border, gap: 2 },
  recordLine: { marginTop: 6 },
  action: { marginTop: space.lg },
  actionGap: { marginTop: 12 },
});
