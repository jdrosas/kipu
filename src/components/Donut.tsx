import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G } from 'react-native-svg';

import { useTheme } from '@/theme';

type Props = {
  slices: { color: string; value: number }[];
  size?: number;
  stroke?: number;
  // Con `animate` la dona entra con un fundido y un leve crecimiento al montar y cada vez que cambian los datos.
  // Por defecto NO anima: Inicio usa esta misma dona y tiene sus propias transiciones.
  animate?: boolean;
  children?: ReactNode;
};

// Un valor no finito o negativo cuenta como 0: nunca llega NaN/Infinity a una prop numérica del svg (en Android nativo
// react-native-svg lanza al intentar leerla).
const safe = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);

// Entrada de la dona completa (opacidad 0→1 y escala 0.85→1) en el hilo de UI. Es una vista animada normal alrededor del
// svg: no se animan props del svg. Se monta con una clave nueva cuando cambian los datos. withTiming respeta
// «reducir movimiento» (salta al final).
function Intro({ size, children }: { size: number; children: ReactNode }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withTiming(1, { duration: 360, easing: Easing.out(Easing.cubic) }));
  }, [t]);
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(t.get(), [0, 1], [0, 1]),
    transform: [{ scale: interpolate(t.get(), [0, 1], [0.85, 1]) }],
  }));
  return <Animated.View style={[{ width: size, height: size }, style]}>{children}</Animated.View>;
}

// Dona dibujada con círculos: cada tajada es el mismo círculo con un trazo discontinuo (strokeDasharray)
// desplazado donde le toca. Es la forma más simple de hacerla, sin calcular arcos.
export function Donut({ slices, size = 220, stroke = 32, animate = false, children }: Props) {
  const c = useTheme();
  const r = Math.max((size - stroke) / 2, 0);
  const circumference = 2 * Math.PI * r;
  const values = slices.map((s) => safe(s.value));
  const total = values.reduce((s, v) => s + v, 0);
  const gap = slices.length > 1 ? 2 : 0; // separación visible entre tajadas
  // Firma de los datos: mientras no cambie, re-renderizar no repite la entrada.
  const signature = animate ? slices.map((s, i) => `${s.color}:${values[i]}`).join('|') : '';

  let offset = 0;
  const donut = (
    <View style={{ width: size, height: size }}>
      {/* El detalle accesible está en la lista de debajo; el dibujo es solo visual */}
      <Svg width={size} height={size} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.border} strokeWidth={stroke} fill="none" />
          {total > 0 &&
            slices.map((s, i) => {
              const len = (values[i] / total) * circumference;
              const dash = Math.max(len - gap, 0.5);
              const el = (
                <Circle
                  key={i}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  stroke={s.color}
                  strokeWidth={stroke}
                  fill="none"
                  strokeDasharray={`${dash} ${circumference - dash}`}
                  strokeDashoffset={-offset}
                />
              );
              offset += len;
              return el;
            })}
        </G>
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
        {children}
      </View>
    </View>
  );

  return animate ? (
    <Intro key={signature} size={size}>
      {donut}
    </Intro>
  ) : (
    donut
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
});
