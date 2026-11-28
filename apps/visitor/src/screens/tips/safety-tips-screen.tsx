import { Feather } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Button } from '@/components/buttons';
import { Badge, Notice, SkeletonCard } from '@/components/feedback';
import { Screen } from '@/components/layout';
import { Card } from '@/components/surfaces';
import { Txt } from '@/components/typography';
import { formatDate, formatTime } from '@/data/report-presentation';
import { useAppState } from '@/hooks/use-app-state';
import type { PackTip } from '@/services/content-pack';
import { color, iconSize, space } from '@/constants/theme';

/**
 * V13 · Safety tips, V13-a · Tips not saved, V13-b · Loading.
 * Tips are the content published from the admin panel, read from the copy saved on
 * the phone. Published changes arrive with the next update while the server is in
 * reach; drafts never do.
 */
export default function SafetyTipsScreen() {
  const { packStatus, stored, checkForContentUpdate } = useAppState();

  // Opening the tab pulls content published since the last check, if the server is in reach.
  useFocusEffect(
    useCallback(() => {
      void checkForContentUpdate();
    }, [checkForContentUpdate]),
  );

  if (packStatus === 'cargando') return <LoadingBody />;
  if (packStatus !== 'guardado' || !stored) return <MissingBody />;

  const list = stored.pack.tips.filter((tip) => tip.placement === 'lista');
  const highlighted = stored.pack.tips.filter((tip) => tip.placement === 'destacado');

  return (
    <Screen>
      <Txt variant="section" style={styles.header}>
        Consejos de seguridad
      </Txt>

      <Badge
        label={`Guardados en este dispositivo · ${formatDate(stored.downloadedAt)} ${formatTime(stored.downloadedAt)}`}
        tone="success"
      />

      <View style={styles.list}>
        {list.map((tip) => (
          <TipRow key={tip.id} tip={tip} />
        ))}
      </View>

      {highlighted.map((tip) => (
        <Card key={tip.id} tone="soft" style={styles.fallback}>
          <Txt variant="subtitle">{tip.title}</Txt>
          <Txt variant="body" style={styles.fallbackBody}>
            {tip.body}
          </Txt>
        </Card>
      ))}

      <Txt variant="caption" tone="textMuted" style={styles.footer}>
        Contenido publicado por la administración del parque, pendiente de validación en
        campo. Disponible sin conexión porque se guardó en este teléfono.
      </Txt>
    </Screen>
  );
}

function TipRow({ tip }: { tip: PackTip }) {
  return (
    <View style={styles.tipRow}>
      <TipIcon icon={tip.icon} />
      <View style={styles.tipText}>
        <Txt variant="bodyStrong">{tip.title}</Txt>
        <Txt variant="support" style={styles.tipBody}>
          {tip.body}
        </Txt>
      </View>
    </View>
  );
}

const FEATHER_ICON: Partial<Record<PackTip['icon'], React.ComponentProps<typeof Feather>['name']>> = {
  water: 'droplet',
  battery: 'battery',
  weather: 'cloud',
  shield: 'shield',
  map: 'map',
  alert: 'alert-triangle',
  folder: 'folder',
};

function TipIcon({ icon }: { icon: PackTip['icon'] }) {
  const name = FEATHER_ICON[icon];
  if (name) return <Feather name={name} size={iconSize.md} color={color.primary} />;
  // Feather has no trail-sign icon, so it is drawn here.
  return (
    <Svg width={iconSize.md} height={iconSize.md} viewBox="0 0 24 24">
      <Path d="M4 9h12l3 3-3 3H4z" stroke={color.primary} strokeWidth={1.8} strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/** V13-a: no local copy of the tips. */
function MissingBody() {
  const { health, download } = useAppState();
  const online = health?.state === 'disponible';
  return (
    <Screen>
      <Txt variant="section" style={styles.header}>
        Consejos de seguridad
      </Txt>
      <Feather name="file-text" size={44} color={color.textPrimary} style={styles.missingGlyph} />
      <Txt variant="display" style={styles.missingTitle}>
        Consejos no disponibles
      </Txt>
      <Txt variant="body" style={styles.missingBody}>
        No hay una copia de las recomendaciones guardada en este dispositivo. No podemos
        mostrar artículos sin conexión.
      </Txt>
      <Notice tone="info" style={styles.missingNotice}>
        {online
          ? 'El servidor del parque está disponible: descarga el contenido para consultarlo después sin conexión.'
          : 'Conéctate a la red del parque para descargar los consejos junto con el plano.'}
      </Notice>
      <Button
        label={download.status === 'descargando' ? 'Descargando…' : 'Descargar contenido'}
        onPress={() => router.push('/mapa-descarga')}
        style={styles.missingAction}
      />
    </Screen>
  );
}

/** V13-b: reading the copy stored on the phone. */
function LoadingBody() {
  return (
    <Screen>
      <Txt variant="section" style={styles.header}>
        Consejos de seguridad
      </Txt>
      <Badge label="Leyendo recursos locales" tone="info" />
      <Txt variant="display" style={styles.missingTitle}>
        Cargando consejos
      </Txt>
      <Txt variant="body" style={styles.missingBody}>
        Estamos revisando la copia almacenada en este dispositivo.
      </Txt>
      <View style={styles.skeletons}>
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </View>
      <Txt variant="caption" tone="textMuted" style={styles.footer}>
        Si la lectura falla, se muestra contenido no disponible, no una lista vacía de
        consejos.
      </Txt>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { marginTop: space.md, marginBottom: 12 },
  list: { marginTop: space.md, gap: space.md },
  tipRow: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  tipText: { flex: 1 },
  tipBody: { marginTop: 4 },
  fallback: { marginTop: space.lg },
  fallbackBody: { marginTop: 10, color: color.textSecondary },
  footer: { marginTop: 12 },
  missingGlyph: { marginTop: space.sm },
  missingTitle: { marginTop: space.md },
  missingBody: { marginTop: 12, color: color.textSecondary },
  missingNotice: { marginTop: space.md },
  missingAction: { marginTop: space.md },
  skeletons: { marginTop: space.md, gap: 12 },
});
