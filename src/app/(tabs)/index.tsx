import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { space, useTheme } from '@/theme';

export default function Inicio() {
  const c = useTheme();
  const db = useSQLiteContext();
  // TEMPORAL (paso 3): comprueba que la base de datos abre y migra. Se reemplaza en el paso 4.
  const [info, setInfo] = useState('Consultando base de datos…');

  useEffect(() => {
    (async () => {
      const v = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
      const n = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM categories');
      setInfo(`Base de datos lista: esquema v${v?.user_version}, ${n?.n} categorías`);
    })();
  }, [db]);

  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: c.background }]}>
      <Text style={[styles.title, { color: c.text }]}>Inicio</Text>
      <Text style={{ color: c.textMuted }}>Aquí irá tu saldo total, tus cuentas y los últimos movimientos.</Text>
      <Text style={{ color: c.income, fontWeight: '600' }}>{info}</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: space.md, gap: space.sm },
  title: { fontSize: 28, fontWeight: '700' },
});
