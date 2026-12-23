import Ionicons from '@expo/vector-icons/Ionicons';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, Keyframe } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { withAlpha } from '@/color';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Donut } from '@/components/Donut';
import { EmptyState } from '@/components/EmptyState';
import { MonthBars } from '@/components/MonthBars';
import { PressableScale } from '@/components/PressableScale';
import { formatCOP } from '@/format';
import type { IconName } from '@/icons';
import {
  ALL_TIME,
  getCategoryTotals,
  getMonthlyTotals,
  periodLabel,
  toSlices,
  type Period,
  type Slice,
} from '@/stats';
import { useTabBarSpace } from '@/tabBarSpace';
import { space, typography, useTheme } from '@/theme';
import { useFocusQuery } from '@/useFocusQuery';

type View_ = 'general' | 'gastos' | 'ingresos';

const VIEWS: { value: View_; label: string }[] = [
  { value: 'general', label: 'General' },
  { value: 'gastos', label: 'Gastos' },
  { value: 'ingresos', label: 'Ingresos' },
];

// Entrada de las primeras filas de la lista de categorías: fundido + subida corta, +30 ms por fila (mismo criterio que
// Movimientos). Reanimated aplica «reducir movimiento».
// ponytail: se repite aquí en vez de compartirlo con movimientos.tsx; son 8 líneas y esa pantalla no se toca en esta tanda.
const ANIMATED_ROWS = 8;
const ROW_IN = Array.from({ length: ANIMATED_ROWS }, (_, i) =>
  new Keyframe({
    from: { opacity: 0, transform: [{ translateY: 12 }] },
    to: { opacity: 1, transform: [{ translateY: 0 }] },
  })
    .duration(220)
    .delay(i * 30),
);
const TITLE_IN = FadeIn.duration(150); // título del período / del mes al cambiar

// ---------- General: ingresos contra gastos, mes a mes ----------
function General() {
  const c = useTheme();
  const [months, setMonths] = useState(6);
  const [picked, setPicked] = useState<number | null>(null); // null = el último mes (el actual)
  const query = useCallback((db: SQLiteDatabase) => getMonthlyTotals(db, months), [months]);
  const data = useFocusQuery(query);

  if (!data) return null;
  const selected = picked ?? data.length - 1;
  const m = data[Math.min(selected, data.length - 1)];
  const income = data.reduce((s, d) => s + d.income, 0);
  const expense = data.reduce((s, d) => s + d.expense, 0);
  const hasData = income > 0 || expense > 0;

  return (
    <>
      <View style={styles.row}>
        <Chip fit label="6 meses" selected={months === 6} onPress={() => { setMonths(6); setPicked(null); }} />
        <Chip fit label="12 meses" selected={months === 12} onPress={() => { setMonths(12); setPicked(null); }} />
      </View>

      <Card elevated style={styles.card}>
        <Text style={[typography.caption, styles.upper, { color: c.textMuted }]}>Últimos {months} meses</Text>
        <View style={styles.totals}>
          <Total label="Ingresos" value={income} color={c.income} />
          <Total label="Gastos" value={expense} color={c.expense} />
          <Total label="Balance" value={income - expense} color={income - expense >= 0 ? c.income : c.expense} signed />
        </View>
      </Card>

      <Card style={styles.card}>
        {hasData ? (
          <>
            {/* La clave es el mes: al elegir otro, el título entra con un fundido corto. */}
            <Animated.Text key={m.label} entering={TITLE_IN} numberOfLines={1} style={[typography.heading, { color: c.text }]}>
              {m.label}
            </Animated.Text>
            <View style={styles.totals}>
              <Total label="Ingresos" value={m.income} color={c.income} />
              <Total label="Gastos" value={m.expense} color={c.expense} />
            </View>
            <MonthBars data={data} selected={selected} onSelect={setPicked} />
            <View style={styles.legend}>
              <Dot color={c.income} label="Ingresos" />
              <Dot color={c.expense} label="Gastos" />
            </View>
          </>
        ) : (
          <EmptyState icon="bar-chart-outline" text="Aún no hay movimientos en este periodo." />
        )}
      </Card>
    </>
  );
}

function Total({ label, value, color, signed = false }: { label: string; value: number; color: string; signed?: boolean }) {
  const c = useTheme();
  return (
    <View style={styles.total}>
      <Text style={[typography.caption, { color: c.textMuted }]}>{label}</Text>
      <Text style={[styles.totalValue, { color }]} numberOfLines={1} adjustsFontSizeToFit>
        {signed && value > 0 ? '+' : ''}
        {formatCOP(value)}
      </Text>
    </View>
  );
}

function Dot({ color, label }: { color: string; label: string }) {
  const c = useTheme();
  return (
    <View style={styles.dotRow}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[typography.caption, { color: c.textMuted }]}>{label}</Text>
    </View>
  );
}

// Fila de la lista de categorías: mismo círculo con ícono de Inicio, nombre truncado con el porcentaje debajo y el monto a la derecha.
function CategoryRow({ s, index, noun }: { s: Slice; index: number; noun: string }) {
  const c = useTheme();
  const pct = s.percent < 1 ? '<1' : String(Math.round(s.percent));
  return (
    // `entering` solo se lee al montar: re-renderizar con los mismos datos no repite la animación.
    <Animated.View
      entering={index < ANIMATED_ROWS ? ROW_IN[index] : undefined}
      accessible
      accessibilityLabel={`${s.name}: ${formatCOP(s.total)}, ${s.percent < 1 ? 'menos de 1' : Math.round(s.percent)} por ciento de ${noun}`}
      style={styles.catRow}>
      <View style={[styles.circle, { backgroundColor: withAlpha(s.color, 0.134) }]}>
        <Ionicons name={s.icon as IconName} size={22} color={s.color} />
      </View>
      <View style={styles.catInfo}>
        <Text style={[typography.body, styles.catName, { color: c.text }]} numberOfLines={1}>
          {s.name}
        </Text>
        <Text style={[typography.caption, styles.nums, { color: c.textMuted }]}>{pct}%</Text>
      </View>
      <Text style={[typography.body, styles.catAmount, { color: c.text }]} numberOfLines={1}>
        {formatCOP(s.total)}
      </Text>
    </Animated.View>
  );
}

// ---------- Gastos / Ingresos: dona por categoría ----------
function ByCategory({ kind, period, onPeriod }: { kind: 'expense' | 'income'; period: Period; onPeriod: (p: Period) => void }) {
  const c = useTheme();
  const query = useCallback((db: SQLiteDatabase) => getCategoryTotals(db, kind, period), [kind, period]);
  const rows = useFocusQuery(query);
  const { slices, total } = useMemo(() => toSlices(rows ?? []), [rows]);
  const noun = kind === 'expense' ? 'gastos' : 'ingresos';
  const step = (d: number) => onPeriod({ ...period, offset: period.offset + d });
  const title = periodLabel(period);
  // Firma de los datos: las filas se remontan (y vuelven a entrar) solo si cambian; recargar al volver a la pestaña con
  // los mismos datos no re-anima.
  const signature = slices.map((s) => `${s.key}:${s.total}`).join('|');

  return (
    <>
      <View style={styles.row}>
        <Chip fit label="Mes" selected={period.kind === 'month'} onPress={() => onPeriod({ kind: 'month', offset: 0 })} />
        <Chip fit label="Año" selected={period.kind === 'year'} onPress={() => onPeriod({ kind: 'year', offset: 0 })} />
        <Chip fit label="Todo" selected={period.kind === 'all'} onPress={() => onPeriod(ALL_TIME)} />
      </View>

      {/* ponytail: la píldora de período repite el estilo de Movimientos; no se extrae porque esa pantalla no se toca ahora. */}
      <View style={[styles.nav, { backgroundColor: c.surface, borderColor: c.border }]}>
        {period.kind !== 'all' ? (
          <PressableScale onPress={() => step(-1)} accessibilityRole="button" accessibilityLabel="Periodo anterior" style={styles.arrow}>
            <Ionicons name="chevron-back" size={24} color={c.text} />
          </PressableScale>
        ) : (
          <View style={styles.arrow} />
        )}
        {/* La clave es el período: al cambiarlo el título entra con un fundido corto. */}
        <Animated.Text
          key={title}
          entering={TITLE_IN}
          numberOfLines={1}
          accessibilityLiveRegion="polite"
          style={[typography.heading, styles.navLabel, { color: c.text }]}>
          {title}
        </Animated.Text>
        {period.kind !== 'all' ? (
          <PressableScale onPress={() => step(1)} accessibilityRole="button" accessibilityLabel="Periodo siguiente" style={styles.arrow}>
            <Ionicons name="chevron-forward" size={24} color={c.text} />
          </PressableScale>
        ) : (
          <View style={styles.arrow} />
        )}
      </View>

      {rows && (
        <Card elevated style={styles.card}>
          {total === 0 ? (
            <EmptyState icon="pie-chart-outline" text={`No hay ${noun} en este periodo.`} />
          ) : (
            <>
              <View style={styles.donut}>
                <Donut animate slices={slices.map((s) => ({ color: s.color, value: s.total }))}>
                  <Text style={[typography.caption, { color: c.textMuted }]}>Total {noun}</Text>
                  <Text style={[styles.donutTotal, { color: c.text }]} numberOfLines={1} adjustsFontSizeToFit>
                    {formatCOP(total)}
                  </Text>
                </Donut>
              </View>

              {slices.map((s, i) => (
                <CategoryRow key={`${signature}#${s.key}`} s={s} index={i} noun={noun} />
              ))}
            </>
          )}
        </Card>
      )}
    </>
  );
}

export default function Graficos() {
  const c = useTheme();
  const tabSpace = useTabBarSpace();
  const [view, setView] = useState<View_>('general');
  const [period, setPeriod] = useState<Period>({ kind: 'month', offset: 0 });

  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: c.background }]}>
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>Gráficos</Text>
      <View style={[styles.row, styles.tabs]}>
        {VIEWS.map((v) => (
          <Chip key={v.value} fit label={v.label} selected={view === v.value} onPress={() => setView(v.value)} />
        ))}
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: tabSpace + space.md }]}>
        {view === 'general' ? (
          <General />
        ) : (
          <ByCategory kind={view === 'gastos' ? 'expense' : 'income'} period={period} onPeriod={setPeriod} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  title: { ...typography.title, paddingHorizontal: space.md, paddingTop: space.md },
  tabs: { paddingHorizontal: space.md, paddingTop: space.sm },
  content: { padding: space.md, gap: space.md },
  row: { flexDirection: 'row', gap: space.sm },
  card: { gap: space.md },
  upper: { fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  totals: { flexDirection: 'row', gap: space.md },
  total: { flex: 1 },
  totalValue: { ...typography.body, fontWeight: '700', fontVariant: ['tabular-nums'] },
  legend: { flexDirection: 'row', gap: space.md, justifyContent: 'center' },
  dotRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  // Píldora de período: flechas de 44 px de área táctil a los lados y el título centrado (igual que Movimientos).
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: space.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
  },
  arrow: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  navLabel: { flex: 1, textAlign: 'center' },
  donut: { alignItems: 'center', paddingVertical: space.sm },
  donutTotal: { ...typography.heading, fontSize: 22, fontVariant: ['tabular-nums'], maxWidth: 140 },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  circle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  catInfo: { flex: 1, gap: 2 },
  catName: { fontWeight: '600' },
  nums: { fontVariant: ['tabular-nums'] },
  // Monto pegado a la derecha, sin partirse ni encogerse; cifras tabulares para que las columnas se lean parejas.
  catAmount: { fontWeight: '700', fontVariant: ['tabular-nums'], flexShrink: 0, textAlign: 'right' },
});
