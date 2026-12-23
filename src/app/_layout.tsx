import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';

import { DB_NAME, initializeDatabase } from '@/db';

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName={DB_NAME} onInit={initializeDatabase}>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }} />
    </SQLiteProvider>
  );
}
