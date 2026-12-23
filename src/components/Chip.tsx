import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text } from 'react-native';

import type { IconName } from '@/icons';
import { space, useTheme } from '@/theme';

type Props = {
  label: string;
  selected: boolean;
  onPress: () => void;
  icon?: IconName; // símbolo opcional a la izquierda (cuentas, categorías…)
  color?: string; // color al estar seleccionado; por defecto el principal del tema
};

// Botón en forma de píldora para elegir una opción (A favor / Deuda, Gastos / Ingresos, una cuenta…).
export function Chip({ label, selected, onPress, icon, color }: Props) {
  const c = useTheme();
  const tint = color ?? c.primary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        styles.chip,
        { borderColor: selected ? tint : c.border, backgroundColor: selected ? tint + '22' : c.surface },
      ]}>
      {icon && <Ionicons name={icon} size={16} color={selected ? tint : c.textMuted} />}
      <Text style={{ color: selected ? tint : c.text, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + 2,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: space.md,
    paddingVertical: 10,
  },
});
