import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  interpolateColor,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { radius, space, typography, useTheme } from '@/theme';

// Entradas de los bloques de un formulario: los primeros entran escalonados (+30 ms cada uno) con fundido y subida
// corta; los que aparecen después (p. ej. «Hacia la cuenta» al elegir Transferencia) solo con fundido. Creados una vez.
// Reanimated aplica «reducir movimiento» a entering/exiting/layout por defecto.
const STAGGER = Array.from({ length: 7 }, (_, i) => FadeInDown.duration(200).delay(i * 30));
const LATE = FadeIn.duration(160);
const LEAVE = FadeOut.duration(100);
// Al aparecer o desaparecer un bloque, los de abajo se deslizan en vez de saltar.
const SHIFT = LinearTransition.duration(200);

function Block({ index, children }: { index?: number; children: ReactNode }) {
  return (
    <Animated.View
      entering={index === undefined ? LATE : STAGGER[Math.min(index, STAGGER.length - 1)]}
      exiting={LEAVE}
      layout={SHIFT}
      style={styles.block}>
      {children}
    </Animated.View>
  );
}

function ErrorText({ message }: { message: string }) {
  const c = useTheme();
  return (
    <Animated.Text entering={LATE} accessibilityLiveRegion="polite" style={[typography.caption, { color: c.expense }]}>
      {message}
    </Animated.Text>
  );
}

function Label({ children }: { children: string }) {
  const c = useTheme();
  // El campo ya lleva su accessibilityLabel: el rótulo visible no se lee dos veces.
  return (
    <Text importantForAccessibility="no" style={[typography.caption, styles.label, { color: c.textMuted }]}>
      {children}
    </Text>
  );
}

type FieldProps = Omit<TextInputProps, 'style'> & {
  label?: string;
  error?: string | null; // mensaje; con error el borde queda en rojo
  left?: ReactNode; // prefijo dentro del campo ($, lupa…)
  right?: ReactNode; // sufijo dentro del campo (botón de borrar…)
  amount?: boolean; // monto: tamaño grande, cifras tabulares
  color?: string; // color del texto (los montos van según el tipo)
  index?: number; // posición para la entrada escalonada
};

// Campo de texto: fondo surface, borde fino que pasa a `primary` al enfocar con una transición suave, rótulo pequeño
// encima. ponytail: solo el TextInput recibe el toque; el relleno lateral del marco no enfoca.
// Con `onPress` es de solo lectura y tocable (muestra `value` o, vacío, `placeholder`; abre un selector propio).
export function Field({ label, error, left, right, amount, color, index, multiline, onFocus, onBlur, onPress, ...input }: FieldProps) {
  const c = useTheme();
  const idle = error ? c.expense : c.border;
  const focus = useSharedValue(0);
  const frame = useAnimatedStyle(() => ({ borderColor: interpolateColor(focus.get(), [0, 1], [idle, c.primary]) }));
  const text = color ?? c.text;

  if (onPress) {
    return (
      <Block index={index}>
        {label && <Label>{label}</Label>}
        <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={input.accessibilityLabel ?? label}>
          <Animated.View style={[styles.frame, { backgroundColor: c.surface }, frame]}>
            {left}
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={amount ? 1.2 : undefined}
              style={[styles.input, amount && styles.amount, { color: input.value ? text : c.textMuted }]}>
              {input.value || input.placeholder}
            </Text>
            {right}
          </Animated.View>
        </Pressable>
        {error ? <ErrorText message={error} /> : null}
      </Block>
    );
  }

  return (
    <Block index={index}>
      {label && <Label>{label}</Label>}
      <Animated.View style={[styles.frame, { backgroundColor: c.surface }, frame]}>
        {left}
        <TextInput
          {...input}
          multiline={multiline}
          accessibilityLabel={input.accessibilityLabel ?? label}
          placeholderTextColor={c.textMuted}
          maxFontSizeMultiplier={amount ? 1.2 : undefined}
          onFocus={(e) => {
            focus.set(withTiming(1, { duration: 160 }));
            onFocus?.(e);
          }}
          onBlur={(e) => {
            focus.set(withTiming(0, { duration: 160 }));
            onBlur?.(e);
          }}
          style={[styles.input, amount && styles.amount, multiline && styles.multiline, { color: text }]}
        />
        {right}
      </Animated.View>
      {error ? <ErrorText message={error} /> : null}
    </Block>
  );
}

// Grupo de un formulario: rótulo pequeño encima + contenido. `row` pone los hijos (chips) en filas que saltan de línea.
export function FormGroup({ label, error, row, index, children }: {
  label: string;
  error?: string | null;
  row?: boolean;
  index?: number;
  children: ReactNode;
}) {
  return (
    <Block index={index}>
      <Label>{label}</Label>
      {row ? <View style={styles.row}>{children}</View> : children}
      {error ? <ErrorText message={error} /> : null}
    </Block>
  );
}

const styles = StyleSheet.create({
  block: { gap: space.xs + 2 },
  label: { fontWeight: '600', marginLeft: space.xs },
  frame: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, borderWidth: 1, borderRadius: radius.md },
  input: { flex: 1, paddingVertical: 12, fontSize: typography.body.fontSize },
  amount: { ...typography.title, fontWeight: '800', fontVariant: ['tabular-nums'], paddingVertical: space.sm },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
