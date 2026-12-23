import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { withAlpha } from '@/color';
import { PressableScale } from '@/components/PressableScale';
import { formatCOP } from '@/format';
import { radius, space, typography, useTheme } from '@/theme';
import type { MonthTotals } from '@/stats';

type Props = { data: MonthTotals[]; selected: number; onSelect: (index: number) => void };

const HEIGHT = 150;
const BAR_RADIUS = 4;
const GROW_MS = 380;
const STAGGER_MS = 28; // retraso entre columnas

// Un monto no finito o negativo se dibuja como 0: nunca llega NaN/Infinity a una altura ni a un ancho.
const safe = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);

type ColProps = {
  d: MonthTotals;
  index: number;
  selected: boolean;
  barWidth: number;
  h: (v: number) => number;
  onSelect: (index: number) => void;
};

// Una columna (mes): sus dos barras crecen desde la base al montarse (escala en Y, en el hilo de UI) y la selección
// anima el fondo, la opacidad de las barras y el color de la etiqueta. withTiming respeta «reducir movimiento».
function Column({ d, index, selected, barWidth, h, onSelect }: ColProps) {
  const c = useTheme();
  const grow = useSharedValue(0);
  const sel = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    grow.set(withDelay(index * STAGGER_MS, withTiming(1, { duration: GROW_MS, easing: Easing.out(Easing.cubic) })));
  }, [grow, index]);
  useEffect(() => {
    sel.set(withTiming(selected ? 1 : 0, { duration: 160 }));
  }, [selected, sel]);

  // withAlpha NO es un worklet: llamarlo dentro de useAnimatedStyle lanza en el hilo de UI («Tried to synchronously call a
  // Remote Function»). Se calcula aquí, en JS, y el worklet solo captura el texto.
  const clear = withAlpha(c.primary, 0);
  const col = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(sel.get(), [0, 1], [clear, c.primarySoft]),
  }));
  const bars = useAnimatedStyle(() => ({
    opacity: interpolate(sel.get(), [0, 1], [0.55, 1]), // la elegida a plena opacidad, las demás atenuadas
    transform: [{ scaleY: grow.get() }],
  }));
  const label = useAnimatedStyle(() => ({ color: interpolateColor(sel.get(), [0, 1], [c.textMuted, c.primary]) }));

  const bar = { width: barWidth, borderTopLeftRadius: BAR_RADIUS, borderTopRightRadius: BAR_RADIUS };
  return (
    <PressableScale
      onPress={() => onSelect(index)}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${d.label}: ingresos ${formatCOP(d.income)}, gastos ${formatCOP(d.expense)}`}
      style={[styles.col, col]}>
      <Animated.View style={[styles.bars, bars]}>
        <View style={[bar, { height: h(d.income), backgroundColor: c.income }]} />
        <View style={[bar, { height: h(d.expense), backgroundColor: c.expense }]} />
      </Animated.View>
      <Animated.Text style={[styles.label, { fontWeight: selected ? '700' : '500' }, label]}>{d.short}</Animated.Text>
    </PressableScale>
  );
}

// Barras de ingresos y gastos por mes, hechas con vistas normales (sin librería): son tocables y accesibles.
// Cada mes es una columna; al tocarla se resalta y la pantalla muestra sus cifras.
export function MonthBars({ data, selected, onSelect }: Props) {
  const c = useTheme();
  const max = Math.max(1, ...data.flatMap((d) => [safe(d.income), safe(d.expense)]));
  const barWidth = data.length <= 6 ? 14 : 8;
  const h = (v: number) => (safe(v) > 0 ? Math.max((safe(v) / max) * HEIGHT, 3) : 0); // un monto pequeño no desaparece
  // Firma de los datos: las columnas se remontan (y las barras vuelven a crecer) solo si cambian los datos o la cantidad
  // de meses; seleccionar una barra o re-renderizar con los mismos datos no repite el crecimiento.
  const signature = data.map((d) => `${d.income}:${d.expense}`).join('|');

  return (
    <View>
      <Text style={[styles.max, { color: c.textMuted }]}>Máx. {formatCOP(max)}</Text>
      <View key={signature} style={styles.row}>
        {data.map((d, i) => (
          <Column key={d.label} d={d} index={i} selected={i === selected} barWidth={barWidth} h={h} onSelect={onSelect} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  max: { ...typography.caption, fontVariant: ['tabular-nums'], marginBottom: space.xs },
  row: { flexDirection: 'row', alignItems: 'flex-end' },
  col: { flex: 1, alignItems: 'center', borderRadius: radius.md, paddingTop: space.xs, paddingBottom: space.xs },
  bars: { height: HEIGHT, flexDirection: 'row', alignItems: 'flex-end', gap: 2, transformOrigin: 'bottom' },
  label: { fontSize: 11, marginTop: space.xs },
});
