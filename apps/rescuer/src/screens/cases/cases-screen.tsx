import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { statusTone } from '@/components/incident-parts';
import { OperationScreen } from '@/components/shell';
import { Button, Card, Notice, Tag, Txt } from '@/components/ui';
import { formatDateTime, normalizeText } from '@/constants/format';
import { STATUS_LABEL } from '@/constants/incident-status';
import { useAppState } from '@/hooks/use-app-state';
import type { Incident } from '@/types/models';
import { color, minTouchTarget, radius, space, typography } from '@/constants/theme';

/**
 * Cases tab (no Figma frame): every incident this account can see, including older
 * closed ones, with a search that ignores case and accents. Links to R06.
 */
export default function CasesScreen() {
  const { authedRequest, profile } = useAppState();
  const [cases, setCases] = useState<Incident[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [onlyMine, setOnlyMine] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      authedRequest<{ items: Incident[] }>('/incidents?order=recientes&limit=300')
        .then((result) => {
          if (!active) return;
          setCases(result.items);
          setError(null);
        })
        .catch((caught: unknown) => {
          if (active) setError(caught instanceof Error ? caught.message : 'No se pudieron cargar los casos.');
        });
      return () => {
        active = false;
      };
    }, [authedRequest]),
  );

  const results = useMemo(() => {
    const needle = normalizeText(query);
    return cases.filter((incident) => {
      if (onlyMine && incident.assignee?.id !== profile?.id) return false;
      if (!needle) return true;
      return [incident.folio, incident.summary, incident.title, incident.zoneLabel]
        .map(normalizeText)
        .some((field) => field.includes(needle));
    });
  }, [cases, onlyMine, profile?.id, query]);

  return (
    <OperationScreen title="Casos">
      <Card>
        <Txt variant="bodyStrong" tone="textPrimary">
          Buscar casos
        </Txt>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Folio, zona o descripción"
          placeholderTextColor={color.textMuted}
          accessibilityLabel="Buscar casos"
          style={styles.input}
        />
        <View style={styles.toggles}>
          <Pressable
            onPress={() => setOnlyMine(false)}
            accessibilityRole="radio"
            accessibilityState={{ selected: !onlyMine }}
            style={[styles.toggle, !onlyMine && styles.toggleSelected]}
          >
            <Txt variant="support" style={!onlyMine ? styles.toggleLabelSelected : undefined}>
              Todos los visibles
            </Txt>
          </Pressable>
          <Pressable
            onPress={() => setOnlyMine(true)}
            accessibilityRole="radio"
            accessibilityState={{ selected: onlyMine }}
            style={[styles.toggle, onlyMine && styles.toggleSelected]}
          >
            <Txt variant="support" style={onlyMine ? styles.toggleLabelSelected : undefined}>
              Asignados a mí
            </Txt>
          </Pressable>
        </View>
      </Card>

      {error ? (
        <Notice tone="warning" style={styles.empty}>
          {`${error} Se muestran los últimos casos cargados.`}
        </Notice>
      ) : null}

      {results.length === 0 ? (
        <Card style={styles.empty}>
          <Txt variant="subtitle" tone="textPrimary">
            Sin coincidencias
          </Txt>
          <Txt variant="support" style={styles.emptyBody}>
            {query.trim() ? `No encontramos «${query.trim()}» en tus casos.` : 'No hay casos para mostrar.'}
          </Txt>
          {query ? <Button label="Limpiar búsqueda" kind="secondary" onPress={() => setQuery('')} style={styles.emptyAction} /> : null}
        </Card>
      ) : (
        <View style={styles.list}>
          {results.map((incident) => (
            <Pressable
              key={incident.folio}
              onPress={() => router.push(`/incidente/${incident.folio}/seguimiento`)}
              accessibilityRole="button"
              accessibilityLabel={`${incident.folio}, ${incident.summary}`}
              accessibilityHint="Abre el seguimiento del caso"
              style={({ pressed }) => [pressed && styles.pressed]}
            >
              <Card>
                <View style={styles.rowHead}>
                  <Txt variant="subtitle" tone="textPrimary" style={styles.rowId}>
                    {incident.folio}
                  </Txt>
                  <Tag label={STATUS_LABEL[incident.status]} tone={statusTone[incident.status]} />
                </View>
                <Txt variant="support" style={styles.rowSummary}>
                  {incident.summary}
                </Txt>
                <Txt variant="caption" tone="textMuted" style={styles.rowMeta}>
                  Recibido {formatDateTime(incident.receivedAt)} · {incident.assignee ? incident.assignee.displayName : 'Sin asignar'}
                </Txt>
              </Card>
            </Pressable>
          ))}
        </View>
      )}
    </OperationScreen>
  );
}

const styles = StyleSheet.create({
  input: {
    marginTop: 10,
    minHeight: minTouchTarget,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: color.border,
    paddingHorizontal: 12,
    color: color.textBody,
    ...typography.body,
  },
  toggles: { flexDirection: 'row', gap: 8, marginTop: 12 },
  toggle: {
    minHeight: minTouchTarget - 10,
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.border,
    paddingHorizontal: 14,
  },
  toggleSelected: { borderColor: color.primary, backgroundColor: color.surfaceSoft },
  toggleLabelSelected: { color: color.primaryDeep, fontWeight: '600' },
  list: { marginTop: space.md, gap: 12 },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowId: { flex: 1 },
  rowSummary: { marginTop: 8 },
  rowMeta: { marginTop: 8 },
  empty: { marginTop: space.md },
  emptyBody: { marginTop: 8 },
  emptyAction: { marginTop: space.md },
  pressed: { opacity: 0.8 },
});
