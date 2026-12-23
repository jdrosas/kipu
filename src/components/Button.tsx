import { Pressable, StyleSheet, Text } from 'react-native';

import { radius, useTheme } from '@/theme';

type Props = {
  label: string;
  onPress: () => void;
  // primary: relleno · outline: borde del color principal · danger: borde rojo (acciones destructivas)
  variant?: 'primary' | 'outline' | 'danger';
};

export function Button({ label, onPress, variant = 'primary' }: Props) {
  const c = useTheme();
  const accent = variant === 'danger' ? c.expense : c.primary;
  const filled = variant === 'primary';

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={[styles.button, filled ? { backgroundColor: accent } : { borderWidth: 1, borderColor: accent }]}>
      <Text style={[styles.text, { color: filled ? '#FFFFFF' : accent }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { borderRadius: radius.md, paddingVertical: 14, alignItems: 'center' },
  text: { fontSize: 16, fontWeight: '700' },
});
