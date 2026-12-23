import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { radius, space, useTheme } from '@/theme';

export default function Ajustes() {
  const c = useTheme();
  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: c.background }]}>
      <Text style={[styles.title, { color: c.text }]}>Ajustes</Text>
      <Pressable
        onPress={() => router.push('/cuentas')}
        accessibilityRole="button"
        style={[styles.row, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Ionicons name="wallet-outline" size={22} color={c.primary} />
        <Text style={[styles.label, { color: c.text }]}>Cuentas</Text>
        <Ionicons name="chevron-forward" size={20} color={c.textMuted} />
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: space.md, gap: space.sm },
  title: { fontSize: 28, fontWeight: '700' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  label: { flex: 1, fontSize: 16, fontWeight: '600' },
});
