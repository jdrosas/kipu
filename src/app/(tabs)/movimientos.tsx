import { StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { space, useTheme } from '@/theme';

export default function Movimientos() {
  const c = useTheme();
  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: c.background }]}>
      <Text style={[styles.title, { color: c.text }]}>Movimientos</Text>
      <Text style={{ color: c.textMuted }}>Aquí irá la lista de gastos, ingresos y transferencias con sus filtros.</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: space.md, gap: space.sm },
  title: { fontSize: 28, fontWeight: '700' },
});
