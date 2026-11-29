import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { color, fontFiles } from '@/constants/theme';
import { AppStateProvider } from '@/context/app-state';
import { useAppState } from '@/hooks/use-app-state';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

/**
 * Root of the rescuer app: providers plus the root stack navigator. The splash stays up
 * while the bundled fonts load; if they fail the app opens with the system font.
 */
export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontFiles);
  const ready = fontsLoaded || fontError !== null;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <AppStateProvider>
        <StatusBar style="dark" />
        <RootStack />
      </AppStateProvider>
    </SafeAreaProvider>
  );
}

/**
 * The sign-in screen (R01) is only reachable without a session, and the rest of the
 * app only with one. The real check happens on the server: every request carries the
 * session token, and an expired or disabled account is sent back here.
 */
function RootStack() {
  const { session } = useAppState();

  if (session === 'restaurando') {
    return (
      <View style={styles.restoring} accessibilityLabel="Restaurando la sesión">
        <ActivityIndicator color={color.slab} />
      </View>
    );
  }

  const signedIn = session === 'activa';
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: color.background },
        animation: 'slide_from_right',
      }}
    >
      {/* A session restored when the app opens leaves "/" (sign-in): go to the inbox.
          Without redirectTo the router falls back to "/(tabs)", which has no screen. */}
      <Stack.Protected guard={!signedIn} redirectTo="/(tabs)/alertas">
        <Stack.Screen name="index" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="incidente/[id]/index" />
        <Stack.Screen name="incidente/[id]/mapa" />
        <Stack.Screen name="incidente/[id]/estado" />
        <Stack.Screen name="incidente/[id]/seguimiento" />
        <Stack.Screen name="incidente/[id]/cierre" />
        <Stack.Screen name="sin-conexion" />
      </Stack.Protected>
    </Stack>
  );
}

const styles = StyleSheet.create({
  restoring: { flex: 1, backgroundColor: color.background, alignItems: 'center', justifyContent: 'center' },
});
