import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { onColor } from '@/color';
import { Chip } from '@/components/Chip';
import type { IconName } from '@/icons';
import { useTabBarSpace } from '@/tabBarSpace';
import {
  ACCENTS,
  chooseAccent,
  chooseMode,
  radius,
  space,
  type ThemeMode,
  typography,
  useAccent,
  useTheme,
  useThemeMode,
} from '@/theme';

const MODES: { value: ThemeMode; label: string }[] = [
  { value: 'system', label: 'Sistema' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
];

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

// Modo (Sistema / Claro / Oscuro) y color base. Los cambios se aplican al instante y se guardan en settings.
function Appearance() {
  const c = useTheme();
  const db = useSQLiteContext();
  const mode = useThemeMode();
  const accent = useAccent();

  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
      <Text style={[styles.cardLabel, { color: c.textMuted }]}>Modo</Text>
      <View style={styles.modes}>
        {MODES.map((m) => (
          <Chip key={m.value} label={m.label} selected={mode === m.value} onPress={() => chooseMode(db, m.value)} />
        ))}
      </View>

      <Text style={[styles.cardLabel, { color: c.textMuted }]}>Color</Text>
      <View accessibilityRole="radiogroup" style={styles.swatches}>
        {ACCENTS.map((a) => {
          const selected = a.hex === accent;
          return (
            <Pressable
              key={a.hex}
              onPress={() => chooseAccent(db, a.hex)}
              accessibilityRole="radio"
              accessibilityLabel={a.name}
              accessibilityState={{ selected, checked: selected }}
              hitSlop={4}
              style={[styles.swatch, { backgroundColor: a.hex, borderColor: selected ? c.text : 'transparent' }]}>
              {selected && <Ionicons name="checkmark" size={20} color={onColor(a.hex)} />}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function Ajustes() {
  const c = useTheme();
  const tabSpace = useTabBarSpace();
  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: c.background }]}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: tabSpace + space.md }]}>
        <Text style={[styles.title, { color: c.text }]}>Ajustes</Text>
        <Text style={[styles.section, { color: c.text }]}>Apariencia</Text>
        <Appearance />
        <Text style={[styles.section, { color: c.text }]}>General</Text>
        <SettingsRow icon="wallet-outline" label="Cuentas" href="/cuentas" />
        <SettingsRow icon="apps-outline" label="Categorías" href="/categorias" />
        <SettingsRow icon="pricetags-outline" label="Etiquetas" href="/etiquetas" />
        <SettingsRow icon="repeat-outline" label="Pagos habituales y recordatorios" href="/habituales" />
        <SettingsRow icon="cloud-upload-outline" label="Respaldo" href="/respaldo" />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: space.md, gap: space.sm },
  title: { ...typography.title },
  section: { ...typography.heading, marginTop: space.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  label: { flex: 1, fontSize: 16, fontWeight: '600' },
  card: { borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, padding: space.md, gap: space.sm },
  cardLabel: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase' },
  modes: { flexDirection: 'row', gap: space.sm, marginBottom: space.sm },
  // Una sola línea: los 8 círculos se reparten el ancho y se quedan cuadrados (como en ColorPicker).
  swatches: { flexDirection: 'row', gap: space.sm },
  swatch: { flex: 1, aspectRatio: 1, maxWidth: 44, borderRadius: 999, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
