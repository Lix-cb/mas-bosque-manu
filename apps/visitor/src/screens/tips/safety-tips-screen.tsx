import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/buttons';
import { Badge, CheckLine, Notice, SkeletonCard } from '@/components/feedback';
import { Icon, type IconName } from '@/components/icon';
import { Screen } from '@/components/layout';
import { Card } from '@/components/surfaces';
import { Txt } from '@/components/typography';
import { formatDate, formatTime } from '@/data/report-presentation';
import { useAppState } from '@/hooks/use-app-state';
import type { PackTip } from '@/services/content-pack';
import { color, space } from '@/constants/theme';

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
      <Txt variant="display" accessibilityRole="header" style={styles.header}>
        Consejos de seguridad
      </Txt>

      <CheckLine text={`Guardados en este teléfono el ${formatDate(stored.downloadedAt)} a las ${formatTime(stored.downloadedAt)}`} />

      {highlighted.map((tip) => (
        <Card key={tip.id} tone="soft" style={styles.highlight}>
          <View style={styles.highlightHead}>
            <Icon name={TIP_ICON[tip.icon] ?? 'senal'} size={22} />
            <Txt variant="subtitle" style={styles.highlightTitle}>
              {tip.title}
            </Txt>
          </View>
          <Txt variant="body" style={styles.highlightBody}>
            {tip.body}
          </Txt>
        </Card>
      ))}

      <View style={styles.list}>
        {list.map((tip) => (
          <TipRow key={tip.id} tip={tip} />
        ))}
      </View>

      <Txt variant="caption" tone="textMuted" style={styles.footer}>
        Contenido publicado por la administración del parque, pendiente de validación en campo.
        Disponible sin conexión porque se guardó en este teléfono.
      </Txt>
    </Screen>
  );
}

const TIP_ICON: Record<PackTip['icon'], IconName> = {
  signpost: 'senal',
  water: 'water',
  battery: 'battery',
  weather: 'weather',
  shield: 'shield',
  map: 'map',
  alert: 'alert',
  folder: 'folder',
};

function TipRow({ tip }: { tip: PackTip }) {
  return (
    <View style={styles.tipRow}>
      <Icon name={TIP_ICON[tip.icon] ?? 'senal'} size={24} />
      <View style={styles.tipText}>
        <Txt variant="bodyStrong">{tip.title}</Txt>
        <Txt variant="support" style={styles.tipBody}>
          {tip.body}
        </Txt>
      </View>
    </View>
  );
}

/** V13-a: no local copy of the tips. */
function MissingBody() {
  const { health, download } = useAppState();
  const online = health?.state === 'disponible';
  return (
    <Screen>
      <Txt variant="display" accessibilityRole="header" style={styles.header}>
        Consejos de seguridad
      </Txt>
      <Icon name="doc" size={40} weight={2.2} />
      <Txt variant="section" style={styles.missingTitle}>
        Consejos no disponibles
      </Txt>
      <Txt variant="body" style={styles.missingBody}>
        No hay una copia de las recomendaciones guardada en este teléfono. No podemos mostrar
        artículos sin conexión.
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
      <Txt variant="display" accessibilityRole="header" style={styles.header}>
        Consejos de seguridad
      </Txt>
      <Badge label="Leyendo la copia guardada" tone="info" />
      <Txt variant="body" style={styles.missingBody}>
        Estamos revisando la copia almacenada en este teléfono.
      </Txt>
      <View style={styles.skeletons}>
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { marginTop: space.md, marginBottom: 12 },
  highlight: { marginTop: space.md },
  highlightHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  highlightTitle: { flex: 1 },
  highlightBody: { marginTop: 8, color: color.textSecondary },
  list: { marginTop: space.md, borderTopWidth: 1, borderTopColor: color.border },
  tipRow: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'flex-start',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: color.border,
  },
  tipText: { flex: 1 },
  tipBody: { marginTop: 4 },
  footer: { marginTop: space.md },
  missingTitle: { marginTop: space.md },
  missingBody: { marginTop: 12, color: color.textSecondary },
  missingNotice: { marginTop: space.md },
  missingAction: { marginTop: space.md },
  skeletons: { marginTop: space.md, gap: 12 },
});
