import { StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { space, useTheme } from '@/theme';

export default function Inicio() {
  const c = useTheme();
  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: c.background }]}>
      <Text style={[styles.title, { color: c.text }]}>Inicio</Text>
      <Text style={{ color: c.textMuted }}>Aquí irá tu saldo total, tus cuentas y los últimos movimientos.</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: space.md, gap: space.sm },
  title: { fontSize: 28, fontWeight: '700' },
});
