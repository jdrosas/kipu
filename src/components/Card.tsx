import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { PressableScale } from '@/components/PressableScale';
import { radius, shadow, space, useTheme } from '@/theme';

type Props = Pick<ViewProps, 'accessible' | 'accessibilityRole' | 'accessibilityLabel' | 'accessibilityHint' | 'accessibilityState'> & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void; // con onPress es tocable (feedback de pulsación); sin él es una tarjeta estática
  elevated?: boolean; // sombra suave (tarjetas de resumen); las filas de las listas van planas
};

// Tarjeta en capas del lenguaje visual de Inicio: fondo `surface`, borde fino, radio md y relleno md.
export function Card({ children, style, onPress, elevated, ...a11y }: Props) {
  const c = useTheme();
  const base = [styles.card, elevated && shadow.sm, { backgroundColor: c.surface, borderColor: c.border }, style];
  if (onPress) {
    return (
      <PressableScale onPress={onPress} accessibilityRole="button" {...a11y} style={base}>
        {children}
      </PressableScale>
    );
  }
  return (
    <View {...a11y} style={base}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: space.md, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
});
