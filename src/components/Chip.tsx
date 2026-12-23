import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { PressableScale } from '@/components/PressableScale';
import { withAlpha } from '@/color';
import type { IconName } from '@/icons';
import { space, useTheme } from '@/theme';

type Props = {
  label: string;
  selected: boolean;
  onPress: () => void;
  icon?: IconName; // símbolo opcional a la izquierda (cuentas, categorías…)
  color?: string; // color al estar seleccionado; por defecto el principal del tema
  fit?: boolean; // reparte el ancho con sus hermanos (flex:1), texto de una línea que se encoge en vez de cortarse
};

// Botón en forma de píldora para elegir una opción (A favor / Deuda, Gastos / Ingresos, una cuenta…).
// Al (des)seleccionarse, fondo, borde y texto cambian con una transición corta (reanimated respeta «reducir movimiento»).
export function Chip({ label, selected, onPress, icon, color, fit }: Props) {
  const c = useTheme();
  const tint = color ?? c.primary;
  // Sin `color` (el del tema) el texto queda en c.text: el primary claro no siempre llega a 4.5:1 para texto.
  // Con `color` (cuenta/categoría/etiqueta elegidas por el usuario) se mantiene el tono propio.
  const softBg = color ? withAlpha(color, 0.134) : c.primarySoft;
  const on = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    on.set(withTiming(selected ? 1 : 0, { duration: 160 }));
  }, [selected, on]);
  const box = useAnimatedStyle(() => ({
    borderColor: interpolateColor(on.get(), [0, 1], [c.border, tint]),
    backgroundColor: interpolateColor(on.get(), [0, 1], [c.surface, softBg]),
  }));
  const text = useAnimatedStyle(() => ({ color: interpolateColor(on.get(), [0, 1], [c.text, color ? tint : c.text]) }));
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityState={{ selected }} style={[styles.chip, fit && styles.fit, box]}>
      {/* ponytail: el ícono cambia de color sin transición (es un glifo; no vale un componente animado aparte). */}
      {icon && <Ionicons name={icon} size={16} color={selected ? tint : c.textMuted} />}
      <Animated.Text
        style={[styles.label, fit && styles.fitLabel, text]}
        numberOfLines={fit ? 1 : undefined}
        adjustsFontSizeToFit={fit}
        minimumFontScale={fit ? 0.7 : undefined}>
        {label}
      </Animated.Text>
    </PressableScale>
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
    minHeight: 44, // área táctil mínima
  },
  label: { fontWeight: '600' },
  // Fila de varios chips que debe caber siempre (hasta ~320 dp): sin relleno lateral, mismo ancho y alto táctil de 44.
  fit: { flex: 1, justifyContent: 'center', paddingHorizontal: space.xs },
  fitLabel: { fontSize: 13, textAlign: 'center' },
});
