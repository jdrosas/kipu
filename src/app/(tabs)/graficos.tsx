import Ionicons from '@expo/vector-icons/Ionicons';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Chip } from '@/components/Chip';
import { Donut } from '@/components/Donut';
import { MonthBars } from '@/components/MonthBars';
import { formatCOP } from '@/format';
import {
  ALL_TIME,
  getCategoryTotals,
  getMonthlyTotals,
  periodLabel,
  toSlices,
  type Period,
} from '@/stats';
import { useTabBarSpace } from '@/tabBarSpace';
import { radius, space, typography, useTheme } from '@/theme';
import { useFocusQuery } from '@/useFocusQuery';

type View_ = 'general' | 'gastos' | 'ingresos';

const VIEWS: { value: View_; label: string }[] = [
  { value: 'general', label: 'General' },
  { value: 'gastos', label: 'Gastos' },
  { value: 'ingresos', label: 'Ingresos' },
];

function Card({ children }: { children: React.ReactNode }) {
  const c = useTheme();
  return <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>{children}</View>;
}

function Empty({ text }: { text: string }) {
  const c = useTheme();
  return <Text style={{ color: c.textMuted, textAlign: 'center', paddingVertical: space.xl }}>{text}</Text>;
}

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
        <Chip label="6 meses" selected={months === 6} onPress={() => { setMonths(6); setPicked(null); }} />
        <Chip label="12 meses" selected={months === 12} onPress={() => { setMonths(12); setPicked(null); }} />
      </View>

      <Card>
        <Text style={[styles.cardTitle, { color: c.textMuted }]}>Últimos {months} meses</Text>
        <View style={styles.totals}>
          <Total label="Ingresos" value={income} color={c.income} />
          <Total label="Gastos" value={expense} color={c.expense} />
          <Total label="Balance" value={income - expense} color={income - expense >= 0 ? c.income : c.expense} signed />
        </View>
      </Card>

      <Card>
        {hasData ? (
          <>
            <Text style={[styles.cardTitle, { color: c.text }]}>{m.label}</Text>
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
          <Empty text="Aún no hay movimientos en este periodo." />
        )}
      </Card>
    </>
  );
}

function Total({ label, value, color, signed = false }: { label: string; value: number; color: string; signed?: boolean }) {
  const c = useTheme();
  return (
    <View style={styles.total}>
      <Text style={{ color: c.textMuted, fontSize: 12 }}>{label}</Text>
      <Text style={{ color, fontWeight: '700', fontSize: 15 }} numberOfLines={1} adjustsFontSizeToFit>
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
      <Text style={{ color: c.textMuted, fontSize: 13 }}>{label}</Text>
    </View>
  );
}

// ---------- Gastos / Ingresos: dona por categoría ----------
function ByCategory({ kind, period, onPeriod }: { kind: 'expense' | 'income'; period: Period; onPeriod: (p: Period) => void }) {
  const c = useTheme();
  const query = useCallback((db: SQLiteDatabase) => getCategoryTotals(db, kind, period), [kind, period]);
  const rows = useFocusQuery(query);
  const { slices, total } = toSlices(rows ?? []);
  const noun = kind === 'expense' ? 'gastos' : 'ingresos';
  const step = (d: number) => onPeriod({ ...period, offset: period.offset + d });

  return (
    <>
      <View style={styles.row}>
        <Chip label="Mes" selected={period.kind === 'month'} onPress={() => onPeriod({ kind: 'month', offset: 0 })} />
        <Chip label="Año" selected={period.kind === 'year'} onPress={() => onPeriod({ kind: 'year', offset: 0 })} />
        <Chip label="Todo" selected={period.kind === 'all'} onPress={() => onPeriod(ALL_TIME)} />
      </View>

      <View style={styles.nav}>
        {period.kind !== 'all' && (
          <Pressable onPress={() => step(-1)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Periodo anterior">
            <Ionicons name="chevron-back" size={24} color={c.text} />
          </Pressable>
        )}
        <Text style={[styles.navLabel, { color: c.text }]}>{periodLabel(period)}</Text>
        {period.kind !== 'all' && (
          <Pressable onPress={() => step(1)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Periodo siguiente">
            <Ionicons name="chevron-forward" size={24} color={c.text} />
          </Pressable>
        )}
      </View>

      {rows && (
        <Card>
          {total === 0 ? (
            <Empty text={`No hay ${noun} en este periodo.`} />
          ) : (
            <>
              <View style={styles.donut}>
                <Donut slices={slices.map((s) => ({ color: s.color, value: s.total }))}>
                  <Text style={{ color: c.textMuted, fontSize: 13 }}>Total {noun}</Text>
                  <Text style={{ color: c.text, fontSize: 20, fontWeight: '700' }} numberOfLines={1} adjustsFontSizeToFit>
                    {formatCOP(total)}
                  </Text>
                </Donut>
              </View>

              {slices.map((s) => (
                <View key={s.key} style={styles.legendRow} accessible accessibilityLabel={`${s.name}: ${formatCOP(s.total)}, ${Math.round(s.percent)} por ciento`}>
                  <View style={[styles.dot, { backgroundColor: s.color }]} />
                  <Text style={[styles.legendName, { color: c.text }]} numberOfLines={1}>{s.name}</Text>
                  <Text style={{ color: c.textMuted, width: 44, textAlign: 'right' }}>{s.percent < 1 ? '<1' : Math.round(s.percent)}%</Text>
                  <Text style={{ color: c.text, fontWeight: '600', minWidth: 96, textAlign: 'right' }}>{formatCOP(s.total)}</Text>
                </View>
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
      <Text style={[styles.title, { color: c.text }]}>Gráficos</Text>
      <View style={[styles.row, styles.tabs]}>
        {VIEWS.map((v) => (
          <Chip key={v.value} label={v.label} selected={view === v.value} onPress={() => setView(v.value)} />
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
  card: { borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, padding: space.md, gap: space.md },
  cardTitle: { fontSize: 14, fontWeight: '700' },
  totals: { flexDirection: 'row', gap: space.md },
  total: { flex: 1 },
  legend: { flexDirection: 'row', gap: space.md, justifyContent: 'center' },
  dotRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.md },
  navLabel: { fontSize: 16, fontWeight: '700', minWidth: 150, textAlign: 'center' },
  donut: { alignItems: 'center', paddingVertical: space.sm },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  legendName: { flex: 1 },
});
