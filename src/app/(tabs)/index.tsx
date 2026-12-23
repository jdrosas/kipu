import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAccounts } from '@/accounts';
import { AccountRow } from '@/components/AccountRow';
import { Fab } from '@/components/Fab';
import { Pending } from '@/components/Pending';
import { TransactionRow } from '@/components/TransactionRow';
import { formatCOP, monthLabel } from '@/format';
import type { IconName } from '@/icons';
import { getDueSchedules } from '@/schedules';
import { radius, space, useTheme } from '@/theme';
import { getMonthSummary, getRecentTransactions } from '@/transactions';
import { useFocusQuery } from '@/useFocusQuery';

function SummaryItem({ label, amount, color, icon }: { label: string; amount: number; color: string; icon: IconName }) {
  const c = useTheme();
  return (
    <View style={styles.summaryItem}>
      <View style={styles.summaryLabel}>
        <Ionicons name={icon} size={18} color={color} />
        <Text style={{ color: c.textMuted, fontSize: 13 }}>{label}</Text>
      </View>
      <Text style={[styles.summaryAmount, { color }]}>{formatCOP(amount)}</Text>
    </View>
  );
}

function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const c = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <Text style={[styles.section, { color: c.text }]}>{title}</Text>
      {action && (
        <Pressable onPress={onAction} accessibilityRole="button" hitSlop={8}>
          <Text style={{ color: c.primary, fontWeight: '600' }}>{action}</Text>
        </Pressable>
      )}
    </View>
  );
}

export default function Inicio() {
  const c = useTheme();
  const accounts = useAccounts();
  const [monthOffset, setMonthOffset] = useState(0); // 0 = este mes, -1 = el anterior…
  const summaryQuery = useCallback((db: SQLiteDatabase) => getMonthSummary(db, monthOffset), [monthOffset]);
  const summary = useFocusQuery(summaryQuery);
  const recent = useFocusQuery(getRecentTransactions);
  // Cambiar `reload` hace que la consulta sea otra función y se vuelva a ejecutar (tras «Omitir» o «Listo»).
  const [reload, setReload] = useState(0);
  const dueQuery = useCallback((db: SQLiteDatabase) => (reload >= 0 ? getDueSchedules(db) : Promise.resolve([])), [reload]);
  const due = useFocusQuery(dueQuery);

  const active = accounts?.filter((a) => a.archived === 0) ?? [];
  const total = active.reduce((sum, a) => sum + a.balance, 0);
  const net = summary ? summary.income - summary.expense : 0;

  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: c.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: c.text }]}>Inicio</Text>

        <View style={[styles.total, { backgroundColor: c.primary }]}>
          <Text style={styles.totalLabel}>Saldo total</Text>
          <Text style={styles.totalAmount} accessibilityLabel={`Saldo total ${formatCOP(total)}`}>
            {formatCOP(total)}
          </Text>
          <Text style={styles.totalLabel}>{active.length === 1 ? '1 cuenta' : `${active.length} cuentas`}</Text>
        </View>

        {due && due.length > 0 && (
          <>
            <SectionHeader title="Pendientes" action="Administrar" onAction={() => router.push('/habituales')} />
            <Pending items={due} onChanged={() => setReload((n) => n + 1)} />
          </>
        )}

        {summary && (
          <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
            <View style={styles.monthRow}>
              <Pressable
                onPress={() => setMonthOffset((o) => o - 1)}
                accessibilityRole="button"
                accessibilityLabel="Mes anterior"
                hitSlop={12}>
                <Ionicons name="chevron-back" size={24} color={c.primary} />
              </Pressable>
              <Text style={[styles.month, { color: c.text }]} accessibilityLiveRegion="polite">
                {monthLabel(monthOffset)}
              </Text>
              <Pressable
                onPress={() => setMonthOffset((o) => o + 1)}
                accessibilityRole="button"
                accessibilityLabel="Mes siguiente"
                hitSlop={12}>
                <Ionicons name="chevron-forward" size={24} color={c.primary} />
              </Pressable>
            </View>
            {monthOffset !== 0 && (
              <Pressable onPress={() => setMonthOffset(0)} accessibilityRole="button" hitSlop={8}>
                <Text style={{ color: c.primary, fontWeight: '600', textAlign: 'center' }}>Volver al mes actual</Text>
              </Pressable>
            )}
            <View style={styles.summaryRow}>
              <SummaryItem label="Ingresos" amount={summary.income} color={c.income} icon="arrow-down-circle-outline" />
              <SummaryItem label="Gastos" amount={summary.expense} color={c.expense} icon="arrow-up-circle-outline" />
            </View>
            <View style={[styles.divider, { backgroundColor: c.border }]} />
            <View style={styles.balanceRow}>
              <Text style={{ color: c.textMuted }}>Balance del mes</Text>
              <Text style={[styles.balance, { color: net < 0 ? c.expense : net > 0 ? c.income : c.text }]}>
                {net > 0 ? '+' : ''}
                {formatCOP(net)}
              </Text>
            </View>
          </View>
        )}

        <SectionHeader title="Mis cuentas" action="Administrar" onAction={() => router.push('/cuentas')} />
        {accounts && active.length === 0 ? (
          <Pressable
            onPress={() => router.push('/cuenta')}
            accessibilityRole="button"
            style={[styles.empty, { borderColor: c.border }]}>
            <Text style={{ color: c.primary, fontWeight: '600' }}>+ Crea tu primera cuenta</Text>
            <Text style={{ color: c.textMuted, textAlign: 'center' }}>Por ejemplo: Efectivo, tu banco o una tarjeta.</Text>
          </Pressable>
        ) : (
          active.map((a) => (
            <AccountRow key={a.id} account={a} onPress={() => router.push({ pathname: '/cuenta', params: { id: a.id } })} />
          ))
        )}

        <SectionHeader title="Últimos movimientos" action="Ver todos" onAction={() => router.navigate('/movimientos')} />
        {recent && recent.length === 0 && (
          <Text style={{ color: c.textMuted }}>Aún no hay movimientos. Registra el primero con el botón +.</Text>
        )}
        {recent?.map((t) => (
          <TransactionRow key={t.id} item={t} onPress={() => router.push({ pathname: '/movimiento', params: { id: t.id } })} />
        ))}
      </ScrollView>

      <Fab label="Nuevo movimiento" onPress={() => router.push('/movimiento')} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: space.md, paddingBottom: 96, gap: space.sm }, // espacio para que el botón + no tape nada
  title: { fontSize: 28, fontWeight: '700' },
  total: { borderRadius: radius.lg, padding: space.lg, gap: space.xs, marginVertical: space.sm },
  totalLabel: { color: '#FFFFFFCC', fontSize: 14 },
  totalAmount: { color: '#FFFFFF', fontSize: 34, fontWeight: '800' },
  card: { borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, padding: space.md, gap: space.md },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  month: { fontSize: 16, fontWeight: '700' },
  summaryRow: { flexDirection: 'row', gap: space.md },
  summaryItem: { flex: 1, gap: space.xs },
  summaryLabel: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  summaryAmount: { fontSize: 20, fontWeight: '800' },
  divider: { height: StyleSheet.hairlineWidth },
  balanceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  balance: { fontSize: 16, fontWeight: '700' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.sm },
  section: { fontSize: 18, fontWeight: '700' },
  empty: {
    alignItems: 'center',
    gap: space.xs,
    padding: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
});
