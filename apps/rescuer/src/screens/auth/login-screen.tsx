import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { OperationHeader, ShieldGlyph } from '@/components/shell';
import { ServerSettings } from '@/components/server-settings';
import { Button, Card, Notice, Txt } from '@/components/ui';
import { useAppState } from '@/hooks/use-app-state';
import { ApiError } from '@/services/api';
import { loadLastEmail } from '@/services/storage';
import { color, iconSize, minTouchTarget, radius, screenPadding, space, typography } from '@/constants/theme';

/**
 * R01 · Sign in. Credentials are checked by the API; only rescuer accounts can use
 * this app. The session token is kept in the phone's secure storage.
 */
export default function LoginScreen() {
  const insets = useSafeAreaInsets();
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

  return (
    <View style={styles.screen}>
      <OperationHeader title="Acceso del equipo" showActions={false} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: space.xl + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Card tone="soft" style={styles.intro}>
          <View style={styles.introHead}>
            <ShieldGlyph size={24} tint={color.primary} />
            <Txt variant="section" tone="textPrimary">
              Acceso seguro al sistema
            </Txt>
          </View>
          <Txt variant="support" style={styles.introBody}>
            Ingresa para consultar y atender emergencias registradas.
          </Txt>
        </Card>

        {sessionMessage ? (
          <Notice tone="warning" style={styles.block}>
            {sessionMessage}
          </Notice>
        ) : null}

        <Card style={styles.form}>
          <Txt variant="title" tone="textPrimary">
            Iniciar sesión
          </Txt>

          <Field
            icon="user"
            label="Usuario"
            hint="Correo del personal autorizado"
            value={user}
            onChangeText={setUser}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <Field
            icon="lock"
            label="Contraseña"
            hint="La que te asignó la coordinación"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />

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
        </Card>

        <Card tone="soft" style={styles.restricted}>
          <View style={styles.restrictedHead}>
            <ShieldGlyph size={20} tint={color.primary} />
            <Txt variant="bodyStrong" tone="textPrimary">
              Acceso restringido
            </Txt>
          </View>
          <Txt variant="caption" style={styles.restrictedBody}>
            Solo personal de emergencias. Las cuentas desactivadas pierden el acceso de inmediato.
          </Txt>
        </Card>

        <Button
          label={showServer ? 'Ocultar servidor' : unreachable ? 'Servidor sin conexión · Configurar' : 'Servidor del parque'}
          kind="ghost"
          onPress={() => setShowServer((value) => !value)}
          style={styles.block}
        />
        {showServer ? <ServerSettings /> : null}

        <Txt variant="overline" tone="textMuted" style={styles.footer}>
          MÁS BOSQUE MANU · PRUEBA LOCAL
        </Txt>
      </ScrollView>
    </View>
  );
}

function Field({
  icon,
  label,
  hint,
  value,
  onChangeText,
  secureTextEntry,
  autoCapitalize,
  keyboardType,
}: {
  icon: React.ComponentProps<typeof Feather>['name'];
  label: string;
  hint: string;
  value: string;
  onChangeText: (value: string) => void;
  secureTextEntry?: boolean;
  autoCapitalize?: 'none' | 'sentences';
  keyboardType?: 'default' | 'email-address';
}) {
  return (
    <View style={styles.field}>
      <View style={styles.fieldIcon}>
        <Feather name={icon} size={iconSize.sm} color={color.primary} />
      </View>
      <View style={styles.fieldBody}>
        <Txt variant="bodyStrong" tone="textPrimary">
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
          style={styles.input}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.background },
  content: { paddingHorizontal: screenPadding, paddingTop: space.lg },
  intro: {},
  introHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  introBody: { marginTop: 10 },
  block: { marginTop: space.md },
  form: { marginTop: space.lg },
  field: { flexDirection: 'row', gap: 12, marginTop: space.md },
  fieldIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: color.surfaceSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldBody: { flex: 1 },
  fieldHint: { marginTop: 2 },
  input: {
    marginTop: 8,
    minHeight: minTouchTarget,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: color.border,
    paddingHorizontal: 12,
    color: color.textBody,
    ...typography.body,
  },
  submit: { marginTop: space.lg },
  restricted: { marginTop: space.lg },
  restrictedHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  restrictedBody: { marginTop: 6 },
  footer: { marginTop: space.xl },
});
