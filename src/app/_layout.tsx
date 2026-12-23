import { Stack } from 'expo-router';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';

import { DialogHost } from '@/components/AppDialog';
import { LockScreen } from '@/components/LockScreen';
import { DB_NAME, initializeDatabase } from '@/db';
import { loadLock, useLock } from '@/lock';
import { syncNotifications } from '@/reminders';
import { loadTheme, useTheme } from '@/theme';

// Al abrir la app deja programados los avisos que corresponden hoy (por si cambió la fecha, el teléfono se
// reinició o se importó un respaldo). No dibuja nada.
function NotificationSync() {
  const db = useSQLiteContext();
  useEffect(() => {
    syncNotifications(db);
  }, [db]);
  return null;
}

// Lee modo y color base de settings y los aplica ANTES de dibujar la primera pantalla, para que no se vea
// un instante el tema por defecto. La base ya está abierta aquí, así que la lectura tarda unos milisegundos.
// Con el bloqueo activo la lectura de ajustes también decide si se arranca bloqueada: hasta desbloquear por primera vez
// no se monta nada de la app (`opened`), así no se ve ni un instante el Inicio. LockScreen va al final, por encima de todo.
function ThemeGate({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [ready, setReady] = useState(false);
  const { opened } = useLock();
  useEffect(() => {
    loadTheme(db)
      .then(() => loadLock(db))
      .then(() => setReady(true));
  }, [db]);
  if (!ready) return null;
  return (
    <>
      {opened ? children : null}
      <LockScreen />
    </>
  );
}

// Formularios: se abren desde abajo con la misma animación nativa en todos (en Android «modal» solo no la fija).
const MODAL = { headerShown: true, presentation: 'modal', animation: 'slide_from_bottom' } as const;

export default function RootLayout() {
  const c = useTheme();
  return (
    <SQLiteProvider databaseName={DB_NAME} onInit={initializeDatabase}>
      <ThemeGate>
        <StatusBar style="auto" />
        <NotificationSync />
        <Stack
          screenOptions={{
            headerShown: false,
            headerStyle: { backgroundColor: c.surface },
            headerTintColor: c.text,
            headerTitleStyle: { fontWeight: '700' },
            contentStyle: { backgroundColor: c.background },
          }}>
          <Stack.Screen name="movimiento" options={MODAL} />
          <Stack.Screen name="respaldo" options={{ headerShown: true, title: 'Respaldo' }} />
          <Stack.Screen name="habituales" options={{ headerShown: true, title: 'Pagos habituales' }} />
          <Stack.Screen name="habitual" options={MODAL} />
          <Stack.Screen name="cuentas" options={{ headerShown: true, title: 'Cuentas' }} />
          <Stack.Screen name="cuenta" options={MODAL} />
          <Stack.Screen name="categorias" options={{ headerShown: true, title: 'Categorías' }} />
          <Stack.Screen name="categoria" options={MODAL} />
          <Stack.Screen name="meta" options={MODAL} />
          <Stack.Screen name="etiquetas" options={{ headerShown: true, title: 'Etiquetas' }} />
          <Stack.Screen name="etiqueta" options={MODAL} />
        </Stack>
        <DialogHost />
      </ThemeGate>
    </SQLiteProvider>
  );
}
