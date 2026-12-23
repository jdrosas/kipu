import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';

import { FloatingTabBar } from '@/components/FloatingTabBar';
import { useTheme } from '@/theme';

// `on` = ícono relleno (pestaña activa), `off` = ícono de contorno.
const TABS = [
  { name: 'index', title: 'Inicio', on: 'home', off: 'home-outline' },
  { name: 'movimientos', title: 'Movimientos', on: 'swap-vertical', off: 'swap-vertical-outline' },
  { name: 'graficos', title: 'Gráficos', on: 'pie-chart', off: 'pie-chart-outline' },
  { name: 'plan', title: 'Plan', on: 'flag', off: 'flag-outline' },
  { name: 'ajustes', title: 'Ajustes', on: 'settings', off: 'settings-outline' },
] as const;

export default function TabsLayout() {
  const c = useTheme();

  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.background } }}>
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarIcon: ({ focused, size }) => (
              <Ionicons name={focused ? t.on : t.off} size={size} color={focused ? c.primary : c.textMuted} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
