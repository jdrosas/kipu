import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { IconName } from '@/icons';
import { radius, space, useTheme } from '@/theme';

function SettingsRow({ icon, label, href }: { icon: IconName; label: string; href: Href }) {
  const c = useTheme();
  return (
    <Pressable
      onPress={() => router.push(href)}
      accessibilityRole="button"
      style={[styles.row, { backgroundColor: c.surface, borderColor: c.border }]}>
      <Ionicons name={icon} size={22} color={c.primary} />
      <Text style={[styles.label, { color: c.text }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={20} color={c.textMuted} />
    </Pressable>
  );
}

export default function Ajustes() {
  const c = useTheme();
  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: c.background }]}>
      <Text style={[styles.title, { color: c.text }]}>Ajustes</Text>
      <SettingsRow icon="wallet-outline" label="Cuentas" href="/cuentas" />
      <SettingsRow icon="apps-outline" label="Categorías" href="/categorias" />
      <SettingsRow icon="pricetags-outline" label="Etiquetas" href="/etiquetas" />
      <SettingsRow icon="repeat-outline" label="Pagos habituales y recordatorios" href="/habituales" />
      <SettingsRow icon="cloud-upload-outline" label="Respaldo" href="/respaldo" />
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
