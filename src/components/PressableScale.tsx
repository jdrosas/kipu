import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { spring } from '@/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const SCALE = 0.97; // escala al mantener pulsado
const DIM = 0.85; // opacidad al mantener pulsado

// El estilo admite también estilos animados (Chip pasa colores animados).
type Props = Omit<PressableProps, 'style'> & { style?: ComponentProps<typeof AnimatedPressable>['style'] };

// Pressable con retroalimentación de pulsación: escala corta + leve opacidad, en el hilo de UI (resorte del tema).
// Respeta la opacidad que ya traiga `style` (filas archivadas, botones deshabilitados) multiplicándola. Reanimated
// aplica «reducir movimiento» por defecto: el resorte salta directo al final (se sigue viendo el cambio, sin animar).
// ponytail: `style` no admite la forma función de Pressable; nadie la necesita ahora que el feedback es este.
export function PressableScale({ style, onPressIn, onPressOut, ...rest }: Props) {
  const press = useSharedValue(0);
  const flat = StyleSheet.flatten(style as StyleProp<ViewStyle>)?.opacity;
  const base = typeof flat === 'number' ? flat : 1;
  const feedback = useAnimatedStyle(() => ({
    opacity: base * (1 - press.get() * (1 - DIM)),
    transform: [{ scale: 1 - press.get() * (1 - SCALE) }],
  }));
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e) => {
        press.set(withSpring(1, spring));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        press.set(withSpring(0, spring));
        onPressOut?.(e);
      }}
      style={[style, feedback]}
    />
  );
}
