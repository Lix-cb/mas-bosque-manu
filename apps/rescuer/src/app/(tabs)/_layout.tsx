import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TabBarIcon, TabBarLabel } from '@/components/tab-bar';
import { color } from '@/constants/theme';
import { useAppState } from '@/hooks/use-app-state';

/** Bottom tab navigator: Alertas, Mapa, Casos and Perfil. */
export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { incidents } = useAppState();
  const unassigned = incidents.some((incident) => incident.status !== 'cerrado' && !incident.assignee);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // Keep the icon above the label. Otherwise React Navigation switches to
        // "beside-icon" in landscape windows, which is the norm on desktop browsers.
        tabBarLabelPosition: 'below-icon',
        tabBarActiveTintColor: color.textPrimary,
        tabBarInactiveTintColor: color.textMuted,
        tabBarStyle: {
          backgroundColor: color.surface,
          borderTopColor: color.border,
          borderTopWidth: 1,
          height: 72 + insets.bottom,
          paddingTop: 8,
          paddingBottom: 8 + insets.bottom,
        },
      }}
    >
      <Tabs.Screen
        name="alertas"
        options={{
          title: 'Alertas',
          tabBarAccessibilityLabel: unassigned ? 'Alertas activas, hay alertas sin asignar' : 'Alertas activas',
          tabBarIcon: ({ focused }) => <TabBarIcon name="bell" focused={focused} alert={unassigned} />,
          tabBarLabel: ({ focused }) => <TabBarLabel focused={focused}>Alertas</TabBarLabel>,
        }}
      />
      <Tabs.Screen
        name="mapa"
        options={{
          title: 'Mapa',
          tabBarAccessibilityLabel: 'Mapa de incidentes',
          tabBarIcon: ({ focused }) => <TabBarIcon name="map" focused={focused} />,
          tabBarLabel: ({ focused }) => <TabBarLabel focused={focused}>Mapa</TabBarLabel>,
        }}
      />
      <Tabs.Screen
        name="casos"
        options={{
          title: 'Casos',
          tabBarAccessibilityLabel: 'Seguimiento de casos',
          tabBarIcon: ({ focused }) => <TabBarIcon name="clipboard" focused={focused} />,
          tabBarLabel: ({ focused }) => <TabBarLabel focused={focused}>Casos</TabBarLabel>,
        }}
      />
      <Tabs.Screen
        name="perfil"
        options={{
          title: 'Perfil',
          tabBarAccessibilityLabel: 'Perfil y sincronización',
          tabBarIcon: ({ focused }) => <TabBarIcon name="profile" focused={focused} />,
          tabBarLabel: ({ focused }) => <TabBarLabel focused={focused}>Perfil</TabBarLabel>,
        }}
      />
    </Tabs>
  );
}
