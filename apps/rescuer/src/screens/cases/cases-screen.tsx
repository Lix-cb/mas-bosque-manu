import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Icon } from '@/components/icon';
import { IncidentCard } from '@/components/incident-parts';
import { OperationScreen } from '@/components/shell';
import { Button, Notice, Txt } from '@/components/ui';
import { normalizeText } from '@/constants/format';
import { useAppState } from '@/hooks/use-app-state';
import type { Incident } from '@/types/models';
import { color, minTouchTarget, resolveFont, screenPadding, space, typography } from '@/constants/theme';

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
  const [focused, setFocused] = useState(false);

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
    <OperationScreen title="Casos" subtitle="Todos los incidentes que esta cuenta puede ver" padded={false}>
      <View style={styles.search}>
        <View style={[styles.searchBox, focused && styles.searchBoxFocused]}>
          <Icon name="search" size={20} tint={color.textSecondary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Folio, zona o descripción"
            placeholderTextColor={color.textMuted}
            selectionColor={color.thermal}
            cursorColor={color.slab}
            accessibilityLabel="Buscar casos"
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            style={styles.input}
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} accessibilityRole="button" accessibilityLabel="Limpiar búsqueda" style={styles.clear}>
              <Icon name="close" size={18} tint={color.textSecondary} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={styles.tabs} accessibilityRole="tablist">
        {[
          { mine: false, label: 'Todos los visibles' },
          { mine: true, label: 'Asignados a mí' },
        ].map((tab) => {
          const selected = onlyMine === tab.mine;
          return (
            <Pressable
              key={tab.label}
              onPress={() => setOnlyMine(tab.mine)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={tab.label}
              style={({ pressed }) => [styles.tab, pressed && styles.tabPressed]}
            >
              <Txt variant="label" tone={selected ? 'textPrimary' : 'textMuted'} style={selected ? styles.tabOn : styles.tabOff}>
                {tab.label}
              </Txt>
              {selected ? <View style={styles.tabBar} /> : null}
            </Pressable>
          );
        })}
      </View>

      {error ? (
        <Notice tone="warning" style={styles.notice}>
          {`${error} Se muestran los últimos casos cargados.`}
        </Notice>
      ) : null}

      {results.length === 0 ? (
        <View style={styles.empty}>
          <Txt variant="subtitle" tone="textPrimary">
            Sin coincidencias
          </Txt>
          <Txt variant="support" style={styles.emptyBody}>
            {query.trim() ? `No encontramos «${query.trim()}» en tus casos.` : 'No hay casos para mostrar.'}
          </Txt>
          {query ? <Button label="Limpiar búsqueda" kind="secondary" onPress={() => setQuery('')} style={styles.emptyAction} /> : null}
        </View>
      ) : (
        <View accessibilityRole="list">
          {results.map((incident) => (
            <IncidentCard
              key={incident.folio}
              incident={incident}
              mine={incident.assignee?.id === profile?.id}
              onPress={() => router.push(`/incidente/${incident.folio}/seguimiento`)}
            />
          ))}
        </View>
      )}
    </OperationScreen>
  );
}

const styles = StyleSheet.create({
  search: { paddingHorizontal: screenPadding },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: minTouchTarget,
    borderWidth: 1.5,
    borderColor: color.border,
    backgroundColor: color.surface,
    paddingLeft: 12,
    paddingRight: 2,
  },
  searchBoxFocused: { borderColor: color.slab },
  input: { flex: 1, color: color.textBody, paddingVertical: 10, ...resolveFont(typography.body) },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  tabs: {
    flexDirection: 'row',
    marginTop: 12,
    marginHorizontal: screenPadding,
    borderBottomWidth: 1,
    borderBottomColor: color.border,
  },
  tab: { flex: 1, height: minTouchTarget, alignItems: 'center', justifyContent: 'center' },
  tabPressed: { backgroundColor: color.surfaceSoft },
  tabOn: { fontWeight: '700' },
  tabOff: { fontWeight: '500' },
  tabBar: { position: 'absolute', left: '16%', right: '16%', bottom: -1, height: 3, backgroundColor: color.slab },
  notice: { marginTop: space.md, marginHorizontal: screenPadding },
  empty: { paddingVertical: space.md, paddingHorizontal: screenPadding },
  emptyBody: { marginTop: 8 },
  emptyAction: { marginTop: space.md },
});
