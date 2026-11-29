import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LogoMark } from '@/components/brand';
import { OperationHeader } from '@/components/shell';
import { ServerSettings } from '@/components/server-settings';
import { Button, Notice, Txt } from '@/components/ui';
import { useAppState } from '@/hooks/use-app-state';
import { ApiError } from '@/services/api';
import { loadLastEmail } from '@/services/storage';
import { color, fonts, minTouchTarget, resolveFont, screenPadding, space, typography } from '@/constants/theme';

/**
 * R01 · Sign in. Credentials are checked by the API; only rescuer accounts can use
 * this app. The session token is kept in the phone's secure storage.
 */
export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { signIn, sessionMessage, health } = useAppState();
  const [user, setUser] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showServer, setShowServer] = useState(false);

  useEffect(() => {
    void loadLastEmail().then((email) => setUser((current) => current || email));
  }, []);

  const enter = async () => {
    if (!user.trim() || !password) {
      setError('Escribe tu correo y tu contraseña.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await signIn(user, password);
      setPassword('');
      router.replace('/(tabs)/alertas');
    } catch (caught) {
      if (caught instanceof ApiError && caught.kind !== 'http') {
        setError(`${caught.message} Revisa la dirección del servidor.`);
        setShowServer(true);
      } else {
        setError(caught instanceof Error ? caught.message : 'No se pudo iniciar sesión.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const unreachable = health !== null && health.state !== 'disponible';
  const logo = Math.min(180, Math.round(width * 0.46));

  return (
    <View style={styles.screen}>
      <OperationHeader title="Acceso del equipo" />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: space.xl + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brand}>
          <LogoMark size={logo} />
          <View style={styles.brandText}>
            <Txt variant="section" tone="textPrimary" style={styles.brandName}>
              Más Bosque Manu
            </Txt>
            <Txt variant="support">Central de rescate de Bosque La Primavera. Ingresa para atender las emergencias registradas.</Txt>
          </View>
        </View>

        {sessionMessage ? (
          <Notice tone="warning" style={styles.block}>
            {sessionMessage}
          </Notice>
        ) : null}

        <View style={styles.form}>
          <Txt variant="section" tone="textPrimary">
            Iniciar sesión
          </Txt>

          <Field
            label="Usuario"
            hint="Correo del personal autorizado"
            value={user}
            onChangeText={setUser}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <Field label="Contraseña" hint="La que te asignó la coordinación" value={password} onChangeText={setPassword} secureTextEntry />

          {error ? (
            <Notice tone="danger" style={styles.block}>
              {error}
            </Notice>
          ) : null}

          <Button
            label={submitting ? 'Verificando…' : 'Ingresar a la central'}
            onPress={() => void enter()}
            disabled={submitting}
            accessibilityHint="Valida tus credenciales con el servidor del parque"
            style={styles.submit}
          />
        </View>

        <Button
          label={showServer ? 'Ocultar servidor' : unreachable ? 'Servidor sin conexión: configurar' : 'Servidor del parque'}
          kind="ghost"
          onPress={() => setShowServer((value) => !value)}
          style={styles.block}
        />
        {showServer ? <ServerSettings /> : null}
      </ScrollView>
    </View>
  );
}

function Field({
  label,
  hint,
  value,
  onChangeText,
  secureTextEntry,
  autoCapitalize,
  keyboardType,
}: {
  label: string;
  hint: string;
  value: string;
  onChangeText: (value: string) => void;
  secureTextEntry?: boolean;
  autoCapitalize?: 'none' | 'sentences';
  keyboardType?: 'default' | 'email-address';
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Txt variant="label" tone="textPrimary">
        {label}
      </Txt>
      <Txt variant="caption" style={styles.fieldHint}>
        {hint}
      </Txt>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={secureTextEntry}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        keyboardType={keyboardType}
        accessibilityLabel={label}
        placeholderTextColor={color.textMuted}
        selectionColor={color.thermal}
        cursorColor={color.slab}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.input, focused && styles.inputFocused]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.background },
  content: { paddingHorizontal: screenPadding, paddingTop: space.sm },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.md, flexWrap: 'wrap' },
  brandText: { flex: 1, minWidth: 150, gap: 4 },
  brandName: { fontFamily: fonts.sharpBold },
  block: { marginTop: space.md },
  form: { marginTop: space.lg, paddingTop: space.md, borderTopWidth: 1, borderTopColor: color.border },
  field: { marginTop: space.md },
  fieldHint: { marginTop: 2 },
  input: {
    marginTop: 8,
    minHeight: minTouchTarget,
    borderWidth: 1.5,
    borderColor: color.border,
    backgroundColor: color.surface,
    paddingHorizontal: 12,
    color: color.textBody,
    ...resolveFont(typography.body),
  },
  inputFocused: { borderColor: color.slab },
  submit: { marginTop: space.lg },
});
