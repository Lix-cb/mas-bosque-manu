import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Button, Card, Tag, Txt } from '@/components/ui';
import { formatTime } from '@/constants/format';
import { useAppState } from '@/hooks/use-app-state';
import { automaticServerUrl, isValidServerUrl } from '@/services/server';
import { color, minTouchTarget, resolveFont, space, typography } from '@/constants/theme';

/**
 * Address of the API for the field test (R01 and Perfil). By default it is the
 * project's server on port 4000.
 */
export function ServerSettings() {
  const { serverUrl, serverUrlIsCustom, setServerUrl, health, checkServerNow } = useAppState();
  const [draft, setDraft] = useState(serverUrl);
  const [error, setError] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);

  const save = async () => {
    if (!isValidServerUrl(draft)) {
      setError('Escribe una dirección como http://192.168.1.20:4000');
      return;
    }
    setError(null);
    await setServerUrl(draft);
  };

  const test = async () => {
    setTesting(true);
    try {
      await checkServerNow();
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <Txt variant="bodyStrong" tone="textPrimary" style={styles.flex}>
          Servidor del parque
        </Txt>
        <Tag
          label={
            !health
              ? 'Sin comprobar'
              : health.state === 'disponible'
                ? `Disponible, ${health.latencyMs} ms`
                : health.state === 'sin_base_de_datos'
                  ? 'Sin base de datos'
                  : 'Sin conexión'
          }
          tone={health?.state === 'disponible' ? 'success' : 'warning'}
        />
      </View>
      <Txt variant="caption" style={styles.hint}>
        {serverUrlIsCustom ? 'Dirección escrita en este teléfono.' : `Automática: ${automaticServerUrl()}`}
      </Txt>
      <TextInput
        value={draft}
        onChangeText={setDraft}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        placeholder="http://192.168.1.20:4000"
        placeholderTextColor={color.textMuted}
        selectionColor={color.thermal}
        cursorColor={color.slab}
        accessibilityLabel="Dirección del servidor"
        style={styles.input}
      />
      {error ? (
        <Txt variant="caption" tone="dangerText" style={styles.hint}>
          {error}
        </Txt>
      ) : null}
      {health && health.state !== 'disponible' ? (
        <Txt variant="caption" style={styles.hint}>
          {health.detail} Comprobado a las {formatTime(health.checkedAt)}.
        </Txt>
      ) : null}
      <View style={styles.row}>
        <Button label="Guardar" onPress={() => void save()} fullWidth={false} style={styles.flex} />
        <Button
          label="Automática"
          kind="secondary"
          fullWidth={false}
          onPress={() => {
            setDraft(automaticServerUrl());
            void setServerUrl(null);
          }}
          style={styles.flex}
        />
      </View>
      <Button
        label={testing ? 'Probando…' : 'Probar conexión'}
        kind="secondary"
        onPress={() => void test()}
        disabled={testing}
        style={styles.gap}
      />
      <Txt variant="caption" tone="textMuted" style={styles.hint}>
        El teléfono y el servidor deben estar en la misma red Wi-Fi, con la API encendida y el
        puerto 4000 permitido en el firewall de Windows (red privada).
      </Txt>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
  hint: { marginTop: 6 },
  input: {
    marginTop: 10,
    minHeight: minTouchTarget,
    borderWidth: 1.5,
    borderColor: color.border,
    backgroundColor: color.surface,
    paddingHorizontal: 12,
    color: color.textBody,
    ...resolveFont(typography.body),
  },
  row: { flexDirection: 'row', gap: space.sm, marginTop: 12 },
  gap: { marginTop: 10 },
});
