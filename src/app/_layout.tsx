import { Stack } from 'expo-router';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { DB_NAME, initializeDatabase } from '@/db';
import { syncNotifications } from '@/reminders';
import { useTheme } from '@/theme';

// Al abrir la app deja programados los avisos que corresponden hoy (por si cambió la fecha, el teléfono se
// reinició o se importó un respaldo). No dibuja nada.
function NotificationSync() {
  const db = useSQLiteContext();
  useEffect(() => {
    syncNotifications(db);
  }, [db]);
  return null;
}

export default function RootLayout() {
  const c = useTheme();
  return (
    <SQLiteProvider databaseName={DB_NAME} onInit={initializeDatabase}>
      <StatusBar style="auto" />
      <NotificationSync />
      <Stack
        screenOptions={{
          headerShown: false,
          headerStyle: { backgroundColor: c.surface },
          headerTintColor: c.text,
          contentStyle: { backgroundColor: c.background },
        }}>
        <Stack.Screen name="movimiento" options={{ headerShown: true, presentation: 'modal' }} />
        <Stack.Screen name="respaldo" options={{ headerShown: true, title: 'Respaldo' }} />
        <Stack.Screen name="habituales" options={{ headerShown: true, title: 'Pagos habituales' }} />
        <Stack.Screen name="habitual" options={{ headerShown: true, presentation: 'modal' }} />
        <Stack.Screen name="cuentas" options={{ headerShown: true, title: 'Cuentas' }} />
        <Stack.Screen name="cuenta" options={{ headerShown: true, presentation: 'modal' }} />
        <Stack.Screen name="categorias" options={{ headerShown: true, title: 'Categorías' }} />
        <Stack.Screen name="categoria" options={{ headerShown: true, presentation: 'modal' }} />
        <Stack.Screen name="etiquetas" options={{ headerShown: true, title: 'Etiquetas' }} />
        <Stack.Screen name="etiqueta" options={{ headerShown: true, presentation: 'modal' }} />
      </Stack>
    </SQLiteProvider>
  );
}
