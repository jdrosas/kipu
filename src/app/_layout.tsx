import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';

import { DB_NAME, initializeDatabase } from '@/db';
import { useTheme } from '@/theme';

export default function RootLayout() {
  const c = useTheme();
  return (
    <SQLiteProvider databaseName={DB_NAME} onInit={initializeDatabase}>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerShown: false,
          headerStyle: { backgroundColor: c.surface },
          headerTintColor: c.text,
          contentStyle: { backgroundColor: c.background },
        }}>
        <Stack.Screen name="cuentas" options={{ headerShown: true, title: 'Cuentas' }} />
        <Stack.Screen name="cuenta" options={{ headerShown: true, presentation: 'modal' }} />
      </Stack>
    </SQLiteProvider>
  );
}
