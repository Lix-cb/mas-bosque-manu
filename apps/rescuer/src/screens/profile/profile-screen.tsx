import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ServerSettings } from '@/components/server-settings';
import { OperationScreen } from '@/components/shell';
import { Button, Card, IconRow, Notice, Txt } from '@/components/ui';
import { useAppState } from '@/hooks/use-app-state';
import type { StaffAvailability, Team } from '@/types/models';
import { color, minTouchTarget, radius, space } from '@/constants/theme';

const AVAILABILITY: { value: StaffAvailability; label: string }[] = [
  { value: 'en_turno', label: 'En turno' },
  { value: 'ocupado', label: 'Ocupado' },
  { value: 'fuera_de_turno', label: 'Fuera de turno' },
];

const TEAM_STATE: Record<Team['availability'], string> = {
  en_linea: 'En línea',
  ocupado: 'Ocupado',
  inactivo: 'Inactivo',
  gestion: 'Gestión',
};

/**
 * Profile tab (no Figma frame): the signed-in account, its availability (saved on
 * the server and visible in the admin panel), the response teams, the server
 * address and sign-out.
 */
export default function ProfileScreen() {
  const { profile, setAvailability, signOut, pending, authedRequest } = useAppState();
  const [teams, setTeams] = useState<Team[]>([]);
  const [saving, setSaving] = useState<StaffAvailability | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      authedRequest<{ items: Team[] }>('/teams')
        .then((result) => active && setTeams(result.items))
        .catch(() => undefined);
      return () => {
        active = false;
      };
    }, [authedRequest]),
  );

  const changeAvailability = async (value: StaffAvailability) => {
    setSaving(value);
    setError(null);
    try {
      await setAvailability(value);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo guardar la disponibilidad.');
    } finally {
      setSaving(null);
    }
  };

  const initials = (profile?.displayName ?? '?')
    .split(/\s+/)
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toLocaleUpperCase('es-MX');

  return (
    <OperationScreen title="Perfil">
      <Card>
        <View style={styles.identity}>
          <View style={styles.avatar}>
            <Txt variant="section" style={styles.avatarText}>
              {initials}
            </Txt>
          </View>
          <View style={styles.identityText}>
            <Txt variant="section" tone="textPrimary">
              {profile?.displayName}
            </Txt>
            <Txt variant="support">
              Rescatista{profile?.teamName ? ` · ${profile.teamName}` : ''}
            </Txt>
          </View>
        </View>
        <Txt variant="caption" tone="textMuted" style={styles.station}>
          {profile?.email}
        </Txt>
      </Card>

      <Card style={styles.block}>
        <Txt variant="section" tone="textPrimary">
          Disponibilidad
        </Txt>
        <View style={styles.choices}>
          {AVAILABILITY.map((option) => (
            <Choice
              key={option.value}
              label={saving === option.value ? 'Guardando…' : option.label}
              selected={profile?.availability === option.value}
              onPress={() => void changeAvailability(option.value)}
            />
          ))}
        </View>
        <Txt variant="caption" tone="textMuted" style={styles.station}>
          Se guarda en el servidor y la coordinación la ve en el panel.
        </Txt>
        {error ? (
          <Notice tone="warning" style={styles.block}>
            {error}
          </Notice>
        ) : null}
      </Card>

      <Card style={styles.block}>
        <Txt variant="section" tone="textPrimary">
          Equipos de respuesta
        </Txt>
        {teams.length === 0 ? (
          <Txt variant="support" style={styles.station}>
            Sin datos de equipos (revisa la conexión con el servidor).
          </Txt>
        ) : (
          teams.map((team) => (
            <IconRow
              key={team.id}
              icon="users"
              title={team.name}
              detail={`${TEAM_STATE[team.availability]} · ${team.members} ${team.members === 1 ? 'integrante' : 'integrantes'} · ${team.openIncidents} abiertos`}
              tone={team.availability === 'en_linea' ? 'success' : 'info'}
            />
          ))
        )}
      </Card>

      {pending.length > 0 ? (
        <>
          <Notice tone="warning" style={styles.block}>
            {`Hay ${pending.length} ${pending.length === 1 ? 'cambio' : 'cambios'} sin confirmar por el servidor.`}
          </Notice>
          <Button label="Ver cambios pendientes (R08)" kind="secondary" onPress={() => router.push('/sin-conexion')} style={styles.blockGap} />
        </>
      ) : null}

      <Txt variant="section" tone="textPrimary" style={styles.sectionTitle}>
        Conexión
      </Txt>
      <ServerSettings />

      <Button
        label="Cerrar sesión"
        kind="secondary"
        onPress={() => {
          void signOut().then(() => router.replace('/'));
        }}
        style={styles.block}
      />
    </OperationScreen>
  );
}

function Choice({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={({ pressed }) => [styles.choice, selected ? styles.choiceSelected : styles.choiceIdle, pressed && styles.pressed]}
    >
      <Txt variant="support" style={selected ? styles.choiceLabelSelected : undefined}>
        {label}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: color.surfaceSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: color.primary },
  identityText: { flex: 1 },
  station: { marginTop: 10 },
  block: { marginTop: space.md },
  blockGap: { marginTop: 12 },
  sectionTitle: { marginTop: space.lg, marginBottom: 4 },
  choices: { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' },
  choice: {
    minHeight: minTouchTarget - 10,
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  choiceIdle: { borderColor: color.border, backgroundColor: color.surface },
  choiceSelected: { borderColor: color.primary, backgroundColor: color.surfaceSoft },
  choiceLabelSelected: { color: color.primaryDeep, fontWeight: '600' },
  pressed: { opacity: 0.8 },
});
