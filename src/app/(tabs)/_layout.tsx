import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';

import { useTheme } from '@/theme';

// `on` = ícono relleno (pestaña activa), `off` = ícono de contorno.
const TABS = [
  { name: 'index', title: 'Inicio', on: 'home', off: 'home-outline' },
  { name: 'movimientos', title: 'Movimientos', on: 'swap-vertical', off: 'swap-vertical-outline' },
  { name: 'graficos', title: 'Gráficos', on: 'pie-chart', off: 'pie-chart-outline' },
  { name: 'ajustes', title: 'Ajustes', on: 'settings', off: 'settings-outline' },
] as const;

export default function TabsLayout() {
  const c = useTheme();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.textMuted,
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.border },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}>
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarIcon: ({ focused }) => (
              <Ionicons name={focused ? t.on : t.off} size={24} color={focused ? c.primary : c.textMuted} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
