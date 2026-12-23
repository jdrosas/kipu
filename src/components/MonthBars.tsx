import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatCOP } from '@/format';
import { space, useTheme } from '@/theme';
import type { MonthTotals } from '@/stats';

type Props = { data: MonthTotals[]; selected: number; onSelect: (index: number) => void };

const HEIGHT = 150;

// Barras de ingresos y gastos por mes, hechas con vistas normales (sin librería): son tocables y accesibles.
// Cada mes es una columna; al tocarla se resalta y la pantalla muestra sus cifras.
export function MonthBars({ data, selected, onSelect }: Props) {
  const c = useTheme();
  const max = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]));
  const barWidth = data.length <= 6 ? 14 : 8;
  const h = (v: number) => (v > 0 ? Math.max((v / max) * HEIGHT, 3) : 0); // un monto pequeño no desaparece

  return (
    <View>
      <Text style={[styles.max, { color: c.textMuted }]}>Máx. {formatCOP(max)}</Text>
      <View style={styles.row}>
        {data.map((d, i) => (
          <Pressable
            key={d.label}
            onPress={() => onSelect(i)}
            accessibilityRole="button"
            accessibilityState={{ selected: i === selected }}
            accessibilityLabel={`${d.label}: ingresos ${formatCOP(d.income)}, gastos ${formatCOP(d.expense)}`}
            style={[styles.col, i === selected && { backgroundColor: c.primary + '1A' }]}>
            <View style={styles.bars}>
              <View style={{ width: barWidth, height: h(d.income), backgroundColor: c.income, borderTopLeftRadius: 3, borderTopRightRadius: 3 }} />
              <View style={{ width: barWidth, height: h(d.expense), backgroundColor: c.expense, borderTopLeftRadius: 3, borderTopRightRadius: 3 }} />
            </View>
            <Text style={[styles.label, { color: i === selected ? c.primary : c.textMuted, fontWeight: i === selected ? '700' : '500' }]}>
              {d.short}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  max: { fontSize: 12, marginBottom: space.xs },
  row: { flexDirection: 'row', alignItems: 'flex-end' },
  col: { flex: 1, alignItems: 'center', borderRadius: 8, paddingTop: space.xs, paddingBottom: space.xs },
  bars: { height: HEIGHT, flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  label: { fontSize: 11, marginTop: space.xs },
});
