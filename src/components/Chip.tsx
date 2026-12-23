import { Pressable, StyleSheet, Text } from 'react-native';

import { space, useTheme } from '@/theme';

// Botón en forma de píldora para elegir una opción (A favor / Deuda, Gastos / Ingresos…).
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const c = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        styles.chip,
        { borderColor: selected ? c.primary : c.border, backgroundColor: selected ? c.primary + '22' : c.surface },
      ]}>
      <Text style={{ color: selected ? c.primary : c.text, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: space.md, paddingVertical: 10 },
});
