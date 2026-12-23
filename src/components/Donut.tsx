import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';

import { useTheme } from '@/theme';

type Props = { slices: { color: string; value: number }[]; size?: number; stroke?: number; children?: ReactNode };

// Dona dibujada con círculos: cada tajada es el mismo círculo con un trazo discontinuo (strokeDasharray)
// desplazado donde le toca. Es la forma más simple de hacerla, sin calcular arcos.
export function Donut({ slices, size = 220, stroke = 32, children }: Props) {
  const c = useTheme();
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const total = slices.reduce((s, x) => s + x.value, 0);
  const gap = slices.length > 1 ? 2 : 0; // separación visible entre tajadas

  let offset = 0;
  return (
    <View style={{ width: size, height: size }}>
      {/* El detalle accesible está en la lista de debajo; el dibujo es solo visual */}
      <Svg width={size} height={size} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.border} strokeWidth={stroke} fill="none" />
          {total > 0 &&
            slices.map((s, i) => {
              const len = (s.value / total) * circumference;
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
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
});
