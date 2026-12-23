import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { budgetLevel, useBudgets, type BudgetLevel, type BudgetRow } from '@/budgets';
import { withAlpha } from '@/color';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { PressableScale } from '@/components/PressableScale';
import { ProgressBar } from '@/components/ProgressBar';
import { formatCOP, formatDate, monthLabel, todayISO } from '@/format';
import { monthlyNeeded, useGoals, type Goal } from '@/goals';
import type { IconName } from '@/icons';
import { useTabBarSpace } from '@/tabBarSpace';
import { space, typography, useTheme } from '@/theme';

const TITLE_IN = FadeIn.duration(150); // título del mes al cambiar

// Porcentaje entero sin redondear hacia arriba: 99,6 % se ve 99 %, no 100 %.
const pct = (part: number, whole: number) => Math.floor((Math.max(0, part) * 100) / whole);

// ---------- Presupuestos ----------
function BudgetCard({ row, color }: { row: BudgetRow; color: string }) {
  const c = useTheme();
  const left = row.budget - row.spent;
  const over = left < 0;
  const percent = pct(row.spent, row.budget);
  return (
    <Card
      onPress={() => router.push({ pathname: '/categoria', params: { id: row.id } })}
      accessibilityLabel={`${row.name}: ${formatCOP(row.spent)} de ${formatCOP(row.budget)}, ${percent} por ciento. ${
        over ? `Te pasaste por ${formatCOP(-left)}` : `Te quedan ${formatCOP(left)}`
      }`}
      accessibilityHint="Editar el presupuesto de la categoría"
      style={styles.item}>
      <View style={styles.head}>
        <View style={[styles.circle, { backgroundColor: withAlpha(row.color, 0.134) }]}>
          <Ionicons name={row.icon as IconName} size={22} color={row.color} />
        </View>
        <View style={styles.info}>
          <Text style={[typography.body, styles.name, { color: c.text }]} numberOfLines={1}>
            {row.name}
          </Text>
          <Text style={[typography.caption, styles.nums, { color: c.textMuted }]} numberOfLines={1}>
            {formatCOP(row.spent)} / {formatCOP(row.budget)}
          </Text>
        </View>
        <Text style={[typography.body, styles.percent, { color: over ? c.expense : c.text }]}>{percent}%</Text>
      </View>
      <ProgressBar progress={row.spent / row.budget} color={color} />
      <Text style={[typography.caption, styles.nums, { color: over ? c.expense : c.textMuted }]}>
        {over ? `Te pasaste por ${formatCOP(-left)}` : `Te quedan ${formatCOP(left)}`}
      </Text>
    </Card>
  );
}

function Budgets() {
  const c = useTheme();
  const [offset, setOffset] = useState(0);
  const rows = useBudgets(offset);
  const title = monthLabel(offset);
  const levelColor: Record<BudgetLevel, string> = { ok: c.primary, warn: c.gold, over: c.expense };

  const spent = (rows ?? []).reduce((s, r) => s + r.spent, 0);
  const budget = (rows ?? []).reduce((s, r) => s + r.budget, 0);

  return (
    <>
      <Text accessibilityRole="header" style={[typography.heading, { color: c.text }]}>
        Presupuestos
      </Text>

      {/* ponytail: la píldora de mes repite la de Gráficos/Movimientos; no se extrae porque esas pantallas no se tocan ahora. */}
      <View style={[styles.nav, { backgroundColor: c.surface, borderColor: c.border }]}>
        <PressableScale onPress={() => setOffset(offset - 1)} accessibilityRole="button" accessibilityLabel="Mes anterior" style={styles.arrow}>
          <Ionicons name="chevron-back" size={24} color={c.text} />
        </PressableScale>
        {/* La clave es el mes: al cambiarlo el título entra con un fundido corto. */}
        <Animated.Text
          key={title}
          entering={TITLE_IN}
          numberOfLines={1}
          accessibilityLiveRegion="polite"
          style={[typography.heading, styles.navLabel, { color: c.text }]}>
          {title}
        </Animated.Text>
        <PressableScale onPress={() => setOffset(offset + 1)} accessibilityRole="button" accessibilityLabel="Mes siguiente" style={styles.arrow}>
          <Ionicons name="chevron-forward" size={24} color={c.text} />
        </PressableScale>
      </View>

      {rows &&
        (rows.length === 0 ? (
          <Card>
            <EmptyState icon="wallet-outline" text="Define un tope en una categoría de gasto para ver cuánto llevas este mes." />
            <Button label="Ir a categorías" onPress={() => router.push('/categorias')} variant="outline" />
          </Card>
        ) : (
          <>
            <Card elevated style={styles.summary}>
              <Text style={[typography.caption, styles.upper, { color: c.textMuted }]}>Gastado</Text>
              <Text style={[styles.total, { color: c.text }]} numberOfLines={1} adjustsFontSizeToFit>
                {formatCOP(spent)} de {formatCOP(budget)}
              </Text>
              <ProgressBar
                progress={spent / budget}
                color={levelColor[budgetLevel(spent, budget)]}
                accessibilityLabel="Gastado del total presupuestado"
              />
            </Card>
            {rows.map((r) => (
              <BudgetCard key={r.id} row={r} color={levelColor[budgetLevel(r.spent, r.budget)]} />
            ))}
          </>
        ))}
    </>
  );
}

// ---------- Metas ----------
function GoalCard({ goal: g }: { goal: Goal }) {
  const c = useTheme();
  const done = g.balance >= g.target;
  const percent = pct(g.balance, g.target);
  const monthly = monthlyNeeded(g.target, g.balance, g.due_date, todayISO());
  return (
    <Card
      onPress={() => router.push({ pathname: '/meta', params: { id: g.id } })}
      accessibilityLabel={`Meta ${g.name}, cuenta ${g.account_name}: ${formatCOP(g.balance)} de ${formatCOP(g.target)}, ${percent} por ciento${
        done ? ', cumplida' : ''
      }${g.due_date ? `, para el ${formatDate(g.due_date)}` : ''}${monthly !== null ? `, ahorra ${formatCOP(monthly)} al mes` : ''}`}
      accessibilityHint="Editar la meta"
      style={styles.item}>
      <View style={styles.head}>
        <View style={[styles.circle, { backgroundColor: withAlpha(g.color, 0.134) }]}>
          <Ionicons name={g.icon as IconName} size={22} color={g.color} />
        </View>
        <View style={styles.info}>
          <Text style={[typography.body, styles.name, { color: c.text }]} numberOfLines={1}>
            {g.name}
          </Text>
          <Text style={[typography.caption, { color: c.textMuted }]} numberOfLines={1}>
            {g.account_name}
          </Text>
        </View>
        {done ? (
          <Ionicons name="checkmark-circle" size={24} color={c.income} />
        ) : (
          <Text style={[typography.body, styles.percent, { color: c.text }]}>{percent}%</Text>
        )}
      </View>
      <Text style={[typography.caption, styles.nums, { color: c.textMuted }]} numberOfLines={1}>
        {formatCOP(g.balance)} / {formatCOP(g.target)}
      </Text>
      <ProgressBar progress={g.balance / g.target} color={done ? c.income : g.color} />
      {(done || g.due_date) && (
        <View style={styles.foot}>
          <Text style={[typography.caption, { color: done ? c.income : c.textMuted, fontWeight: done ? '700' : '500' }]}>
            {done ? 'Cumplida' : `Para el ${formatDate(g.due_date!)}`}
          </Text>
          {monthly !== null && (
            <Text style={[typography.caption, styles.nums, { color: c.text, fontWeight: '700' }]}>Ahorra {formatCOP(monthly)}/mes</Text>
          )}
        </View>
      )}
    </Card>
  );
}

function Goals() {
  const c = useTheme();
  const goals = useGoals();
  return (
    <>
      <Text accessibilityRole="header" style={[typography.heading, styles.section, { color: c.text }]}>
        Metas
      </Text>
      {goals &&
        (goals.length === 0 ? (
          <Card>
            <EmptyState icon="flag-outline" text="Crea una meta de ahorro ligada a una cuenta y sigue tu avance." />
          </Card>
        ) : (
          goals.map((g) => <GoalCard key={g.id} goal={g} />)
        ))}
      <Button label="+ Nueva meta" onPress={() => router.push('/meta')} variant="outline" />
    </>
  );
}

export default function Plan() {
  const c = useTheme();
  const tabSpace = useTabBarSpace();
  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: c.background }]}>
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>
        Plan
      </Text>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: tabSpace + space.md }]}>
        <Budgets />
        <Goals />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  title: { ...typography.title, paddingHorizontal: space.md, paddingTop: space.md },
  content: { padding: space.md, gap: space.md },
  section: { marginTop: space.sm },
  upper: { fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  summary: { gap: space.sm },
  total: { ...typography.heading, fontSize: 22, fontVariant: ['tabular-nums'] },
  item: { gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  circle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1, gap: 2 },
  name: { fontWeight: '600' },
  nums: { fontVariant: ['tabular-nums'] },
  percent: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  foot: { flexDirection: 'row', justifyContent: 'space-between', gap: space.sm },
  // Píldora de mes: flechas de 44 px de área táctil a los lados y el título centrado (igual que Gráficos).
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
});
