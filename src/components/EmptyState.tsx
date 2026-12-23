import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { withAlpha } from '@/color';
import type { IconName } from '@/icons';
import { space, typography, useTheme } from '@/theme';

// Estado vacío: ícono sutil + texto centrado. Va dentro de listas o de pantallas de lista.
export function EmptyState({ icon, text }: { icon: IconName; text: string }) {
  const c = useTheme();
  return (
    <View style={styles.wrap}>
      <View style={[styles.circle, { backgroundColor: withAlpha(c.primary, 0.1) }]}>
        <Ionicons name={icon} size={32} color={c.textMuted} />
      </View>
      <Text style={[typography.body, styles.text, { color: c.textMuted }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: space.md, paddingVertical: space.xl, paddingHorizontal: space.md },
  circle: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  text: { textAlign: 'center' },
});
