import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { router, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { onColor } from '@/color';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { PressableScale } from '@/components/PressableScale';
import type { IconName } from '@/icons';
import { disableLock, enableLock, LOCK_TIMEOUTS, setPrivacy, setTimeoutSeconds, useLock } from '@/lock';
import { useTabBarSpace } from '@/tabBarSpace';
import {
  ACCENTS,
  chooseAccent,
  chooseMode,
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

// Entrada de las secciones: fundido + subida corta, escalonada (+50 ms). Reanimated aplica «reducir movimiento».
const SECTION_IN = Array.from({ length: 3 }, (_, i) => FadeInDown.duration(220).delay(i * 50));

function Section({ title, index, children }: { title: string; index: number; children: ReactNode }) {
  const c = useTheme();
  return (
    <Animated.View entering={SECTION_IN[index]} style={styles.section}>
      <Text accessibilityRole="header" style={[typography.caption, styles.sectionTitle, { color: c.textMuted }]}>
        {title}
      </Text>
      {children}
    </Animated.View>
  );
}

// Ícono en círculo con el color principal suave (el mismo lenguaje que las categorías).
function IconCircle({ icon }: { icon: IconName }) {
  const c = useTheme();
  return (
    <View style={[styles.circle, { backgroundColor: c.primarySoft }]}>
      <Ionicons name={icon} size={20} color={c.primary} />
    </View>
  );
}

function Divider({ inset = false }: { inset?: boolean }) {
  const c = useTheme();
  return <View style={[styles.divider, inset && styles.inset, { backgroundColor: c.border }]} />;
}

function SettingsRow({ icon, label, href }: { icon: IconName; label: string; href: Href }) {
  const c = useTheme();
  return (
    <PressableScale onPress={() => router.push(href)} accessibilityRole="button" style={styles.row}>
      <IconCircle icon={icon} />
      <Text style={[styles.label, { color: c.text }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={20} color={c.textMuted} />
    </PressableScale>
  );
}

// Modo (Sistema / Claro / Oscuro) y color base. Los cambios se aplican al instante y se guardan en settings.
function Appearance() {
  const c = useTheme();
  const db = useSQLiteContext();
  const mode = useThemeMode();
  const accent = useAccent();

  return (
    <Card style={styles.card}>
      <Text style={[typography.caption, styles.cardLabel, { color: c.textMuted }]}>Modo</Text>
      <View style={styles.modes}>
        {MODES.map((m) => (
          <Chip key={m.value} fit label={m.label} selected={mode === m.value} onPress={() => chooseMode(db, m.value)} />
        ))}
      </View>

      <Text style={[typography.caption, styles.cardLabel, { color: c.textMuted }]}>Color</Text>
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
    </Card>
  );
}

function SwitchRow({ icon, label, help, value, onChange }: { icon: IconName; label: string; help: string; value: boolean; onChange: (v: boolean) => void }) {
  const c = useTheme();
  return (
    <View style={styles.switchRow}>
      <IconCircle icon={icon} />
      <View style={styles.switchText}>
        <Text style={[styles.label, { color: c.text }]}>{label}</Text>
        <Text style={[typography.caption, { color: c.textMuted }]}>{help}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityRole="switch"
        accessibilityLabel={label}
        trackColor={{ false: c.border, true: c.primary }}
        thumbColor={value ? c.onPrimary : c.textMuted}
      />
    </View>
  );
}

// Bloqueo con la huella, el rostro o el PIN/patrón del teléfono (ver lock.ts). Activar y desactivar piden autenticación:
// si se cancela, el interruptor vuelve solo a su estado real porque `value` sale del almacén, no de un estado local.
function Security() {
  const c = useTheme();
  const db = useSQLiteContext();
  const lock = useLock();

  return (
    <Card style={styles.card}>
      <SwitchRow
        icon="lock-closed-outline"
        label="Bloquear Kipu"
        help="Usa la huella, el rostro o el PIN/patrón de tu teléfono."
        value={lock.enabled}
        onChange={(v) => (v ? enableLock(db) : disableLock(db))}
      />
      {lock.enabled && (
        <>
          <Divider />
          <Text style={[typography.caption, styles.cardLabel, { color: c.textMuted }]}>Bloquear después de</Text>
          <View accessibilityRole="radiogroup" style={styles.modes}>
            {LOCK_TIMEOUTS.map((t) => (
              <Chip key={t.value} fit label={t.label} selected={lock.timeout === t.value} onPress={() => setTimeoutSeconds(db, t.value)} />
            ))}
          </View>
          <Divider />
          <SwitchRow
            icon="eye-off-outline"
            label="Ocultar contenido en apps recientes"
            help="También bloquea las capturas de pantalla de Kipu."
            value={lock.privacy}
            onChange={(v) => setPrivacy(db, v)}
          />
        </>
      )}
    </Card>
  );
}

// Versión de app.json; si no estuviera disponible, no se muestra el pie.
const VERSION = Constants.expoConfig?.version;

export default function Ajustes() {
  const c = useTheme();
  const tabSpace = useTabBarSpace();
  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: c.background }]}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: tabSpace + space.md }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>Ajustes</Text>
        <Section title="Apariencia" index={0}>
          <Appearance />
        </Section>
        <Section title="Seguridad" index={1}>
          <Security />
        </Section>
        <Section title="General" index={2}>
          <Card style={styles.flush}>
            <SettingsRow icon="wallet-outline" label="Cuentas" href="/cuentas" />
            <Divider inset />
            <SettingsRow icon="apps-outline" label="Categorías" href="/categorias" />
            <Divider inset />
            <SettingsRow icon="pricetags-outline" label="Etiquetas" href="/etiquetas" />
            <Divider inset />
            <SettingsRow icon="repeat-outline" label="Pagos habituales y recordatorios" href="/habituales" />
            <Divider inset />
            <SettingsRow icon="cloud-upload-outline" label="Respaldo" href="/respaldo" />
          </Card>
        </Section>
        {VERSION && <Text style={[typography.caption, styles.version, { color: c.textMuted }]}>Kipu · versión {VERSION}</Text>}
      </ScrollView>
    </SafeAreaView>
  );
}

const CIRCLE = 40;

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: space.md, gap: space.lg },
  title: { ...typography.title },
  section: { gap: space.sm },
  sectionTitle: { fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, paddingHorizontal: space.xs },
  // Tarjeta sin relleno: las filas de navegación llevan el suyo para que toda la fila sea tocable.
  flush: { padding: 0, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, minHeight: 56 },
  circle: { width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2, alignItems: 'center', justifyContent: 'center' },
  divider: { height: StyleSheet.hairlineWidth },
  inset: { marginLeft: space.md * 2 + CIRCLE }, // alineado con el texto, no con el ícono
  label: { flex: 1, ...typography.body, fontWeight: '600' },
  card: { gap: space.sm },
  cardLabel: { fontWeight: '600' },
  modes: { flexDirection: 'row', gap: space.sm, marginBottom: space.sm },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 },
  switchText: { flex: 1, gap: 2 },
  // Una sola línea: los 8 círculos se reparten el ancho y se quedan cuadrados (como en ColorPicker).
  swatches: { flexDirection: 'row', gap: space.sm },
  swatch: { flex: 1, aspectRatio: 1, maxWidth: 44, borderRadius: 999, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  version: { textAlign: 'center' },
});
