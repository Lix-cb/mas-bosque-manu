import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/buttons';
import { Notice } from '@/components/feedback';
import { RadioRow } from '@/components/fields';
import { Icon } from '@/components/icon';
import { Screen, TopBar } from '@/components/layout';
import { Segmented } from '@/components/segmented';
import { REFERENCE_CATEGORIES, isReferenceCategory } from '@/constants/reference-categories';
import { Txt } from '@/components/typography';
import { asSentences } from '@/constants/text';
import { useAppState } from '@/hooks/use-app-state';
import type { ReferenceCategory } from '@/types/models';
import { color, space } from '@/constants/theme';

/**
 * V07 · Location unavailable, and V07-a · No saved references.
 * The list comes from the content saved on the phone. Picking a place only attaches
 * a manual label; it never creates GPS coordinates.
 */
export default function LocationReferenceScreen() {
  const params = useLocalSearchParams<{ category?: string }>();
  const { catalog, draft, patchDraft, fix, startFix } = useAppState();
  const [category, setCategory] = useState<ReferenceCategory>(
    isReferenceCategory(params.category) ? params.category : 'rutas',
  );
  const [picked, setPicked] = useState<string | null>(draft.referenceKey);
  const [retrying, setRetrying] = useState(false);

  const options = useMemo(() => catalog.filter((entry) => entry.category === category), [catalog, category]);
  const hasCatalog = catalog.length > 0;

  // After "Reintentar GPS": go back as soon as a position arrives.
  useEffect(() => {
    if (retrying && fix.status === 'listo') router.back();
  }, [fix.status, retrying]);

  const applyReference = () => {
    patchDraft({ referenceKey: picked, referenceIsManual: true });
    router.back();
  };

  const continueWithout = () => {
    patchDraft({ referenceKey: null, referenceIsManual: false });
    router.back();
  };

  const retryGps = () => {
    setRetrying(true);
    startFix();
  };

  const gpsStillFailing = retrying && fix.status === 'fallo';
  const retryLabel = retrying && fix.status === 'buscando' ? 'Buscando GPS…' : 'Reintentar GPS';

  return (
    <Screen>
      <TopBar title="Tu ubicación" backTo="/sos/detalles" />

      <View style={styles.glyph}>
        <Icon name="pinOff" size={40} tint={color.sulfurText} weight={2.2} />
      </View>

      <Txt variant="display" accessibilityRole="header" style={styles.title}>
        No pudimos obtener tu ubicación
      </Txt>

      {options.length > 0 ? (
        <Txt variant="body" style={styles.lead}>
          Si reconoces un lugar, selecciónalo. La referencia es opcional y no sustituye una posición
          GPS.
        </Txt>
      ) : null}

      <Segmented options={REFERENCE_CATEGORIES} value={category} onChange={setCategory} style={styles.segmented} />

      {options.length > 0 ? (
        <View style={styles.options}>
          {options.map((option) => (
            <RadioRow
              key={option.key}
              label={option.name}
              detail={asSentences(option.detail)}
              selected={picked === option.key}
              onPress={() => setPicked(option.key)}
            />
          ))}
        </View>
      ) : (
        <View style={styles.empty}>
          <Icon name="hills" size={28} tint={color.textMuted} />
          <Txt variant="subtitle" style={styles.emptyTitle}>
            {hasCatalog ? 'Sin referencias en esta categoría' : 'Sin referencias guardadas'}
          </Txt>
          <Txt variant="support" style={styles.emptyBody}>
            {hasCatalog
              ? 'Prueba otra categoría. No necesitas una referencia para enviar SOS.'
              : 'Este teléfono no tiene el contenido sin conexión. No necesitas una referencia para intentar enviar SOS.'}
          </Txt>
        </View>
      )}

      {options.length > 0 ? (
        <>
          <Button
            label="Usar esta referencia"
            onPress={applyReference}
            disabled={!picked}
            style={styles.action}
          />
          <Button label={retryLabel} kind="secondary" onPress={retryGps} style={styles.actionGap} />
          <Button label="Continuar sin referencia" kind="ghost" onPress={continueWithout} style={styles.actionGap} />
        </>
      ) : (
        <>
          <Button label="Continuar sin referencia" onPress={continueWithout} style={styles.action} />
          <Button label={retryLabel} kind="secondary" onPress={retryGps} style={styles.actionGap} />
          <Txt variant="support" style={styles.footer}>
            Si el GPS vuelve a fallar, permanecerás aquí. No se inventará una ubicación.
          </Txt>
        </>
      )}

      {gpsStillFailing ? (
        <Notice tone="warning" style={styles.retryNotice}>
          {`El GPS sigue sin posición (${fix.status === 'fallo' ? fix.message : ''}). No se inventará una ubicación.`}
        </Notice>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  glyph: { marginTop: space.sm },
  title: { marginTop: space.md },
  lead: { marginTop: space.sm, color: color.textSecondary },
  segmented: { marginTop: space.md },
  options: { gap: 8, marginTop: 12 },
  empty: { marginTop: 12, paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: color.border },
  emptyTitle: { marginTop: 10 },
  emptyBody: { marginTop: 6 },
  action: { marginTop: space.lg },
  actionGap: { marginTop: 12 },
  footer: { marginTop: 12 },
  retryNotice: { marginTop: space.md },
});
