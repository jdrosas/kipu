import { StyleSheet, Text } from 'react-native';

import { PressableScale } from '@/components/PressableScale';
import { radius, useTheme } from '@/theme';

type Props = {
  label: string;
  onPress: () => void;
  // primary: relleno · outline: borde del color principal · danger: borde rojo (acciones destructivas)
  variant?: 'primary' | 'outline' | 'danger';
  disabled?: boolean; // mientras hay una operación en curso (por ejemplo, importar un respaldo)
};

export function Button({ label, onPress, variant = 'primary', disabled = false }: Props) {
  const c = useTheme();
  const accent = variant === 'danger' ? c.expense : c.primary;
  const filled = variant === 'primary';

  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={[styles.button, disabled && styles.disabled, filled ? { backgroundColor: accent } : { borderWidth: 1, borderColor: accent }]}>
      <Text style={[styles.text, { color: filled ? c.onPrimary : accent }]} numberOfLines={2}>
        {label}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: { borderRadius: radius.md, minHeight: 48, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.5 },
  text: { fontSize: 16, fontWeight: '700', textAlign: 'center' },
});
