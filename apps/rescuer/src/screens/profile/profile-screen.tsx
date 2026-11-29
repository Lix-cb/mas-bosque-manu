import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { LogoMark } from '@/components/brand';
import { ServerSettings } from '@/components/server-settings';
import { OperationScreen } from '@/components/shell';
import { Button, IconRow, Notice, Txt } from '@/components/ui';
import { useAppState } from '@/hooks/use-app-state';
import type { StaffAvailability, Team } from '@/types/models';
import { color, fonts, minTouchTarget, space } from '@/constants/theme';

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
          <Txt variant="support">{profile?.teamName ? `Rescatista del ${profile.teamName}` : 'Rescatista'}</Txt>
          <Txt variant="caption" tone="textMuted">
            {profile?.email}
          </Txt>
        </View>
      </View>

      <View style={styles.section}>
        <Txt variant="section" tone="textPrimary">
          Disponibilidad
        </Txt>
        <Txt variant="support" style={styles.lead}>
          La coordinación ve tu disponibilidad en el panel.
        </Txt>
        <View style={styles.choices} accessibilityRole="radiogroup">
          {AVAILABILITY.map((option) => (
            <Choice
              key={option.value}
              label={saving === option.value ? 'Guardando…' : option.label}
              selected={profile?.availability === option.value}
              onPress={() => void changeAvailability(option.value)}
            />
          ))}
        </View>
        {error ? (
          <Notice tone="warning" style={styles.block}>
            {error}
          </Notice>
        ) : null}
      </View>

      <View style={styles.section}>
        <Txt variant="section" tone="textPrimary">
          Equipos de respuesta
        </Txt>
        {teams.length === 0 ? (
          <Txt variant="support" style={styles.note}>
            Sin datos de equipos. Revisa la conexión con el servidor.
          </Txt>
        ) : (
          teams.map((team) => (
            <IconRow
              key={team.id}
              icon="team"
              title={team.name}
              detail={`${TEAM_STATE[team.availability]}, ${team.members} ${team.members === 1 ? 'integrante' : 'integrantes'}, ${team.openIncidents} ${team.openIncidents === 1 ? 'abierto' : 'abiertos'}`}
              tone={team.availability === 'en_linea' ? 'success' : 'info'}
            />
          ))
        )}
      </View>

      {pending.length > 0 ? (
        <View style={styles.section}>
          <Notice tone="warning">
            {`Hay ${pending.length} ${pending.length === 1 ? 'cambio' : 'cambios'} sin confirmar por el servidor.`}
          </Notice>
          <Button label="Ver cambios pendientes" kind="secondary" onPress={() => router.push('/sin-conexion')} style={styles.blockGap} />
        </View>
      ) : null}

      <View style={styles.section}>
        <Txt variant="section" tone="textPrimary">
          Conexión
        </Txt>
        <ServerSettings />
      </View>

      <Button
        label="Cerrar sesión"
        kind="secondary"
        onPress={() => {
          void signOut().then(() => router.replace('/'));
        }}
        style={styles.block}
      />

      <View style={styles.about}>
        <LogoMark size={96} />
        <View style={styles.identityText}>
          <Txt variant="bodyStrong" tone="textPrimary">
            Más Bosque Manu
          </Txt>
          <Txt variant="caption">Central de rescate. Prueba local del proyecto: sin conexión con el 911.</Txt>
        </View>
      </View>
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
      style={({ pressed }) => [styles.choice, selected ? styles.choiceSelected : styles.choiceIdle, pressed && !selected && styles.choicePressed]}
    >
      <Txt variant="label" style={selected ? styles.choiceLabelSelected : styles.choiceLabel}>
        {label}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: space.sm },
  avatar: {
    width: 56,
    height: 56,
    backgroundColor: color.slab,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: color.onSlab, fontFamily: fonts.sharpBold },
  identityText: { flex: 1, gap: 2 },
  section: { marginTop: space.lg, paddingTop: space.md, borderTopWidth: 1, borderTopColor: color.border },
  lead: { marginTop: 4 },
  note: { marginTop: 10 },
  block: { marginTop: space.md },
  blockGap: { marginTop: 12 },
  choices: { flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap' },
  choice: {
    minHeight: minTouchTarget,
    justifyContent: 'center',
    borderWidth: 1.5,
    paddingHorizontal: 14,
  },
  choiceIdle: { borderColor: color.slab, backgroundColor: 'transparent' },
  choicePressed: { backgroundColor: color.surfaceSoft },
  choiceSelected: { borderColor: color.slab, backgroundColor: color.slab },
  choiceLabel: { color: color.textPrimary },
  choiceLabelSelected: { color: color.onSlab, fontWeight: '700' },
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
