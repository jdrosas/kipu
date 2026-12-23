import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAccounts } from '@/accounts';
import { AccountRow } from '@/components/AccountRow';
import { Fab } from '@/components/Fab';
import { formatCOP } from '@/format';
import { radius, space, useTheme } from '@/theme';

export default function Inicio() {
  const c = useTheme();
  const accounts = useAccounts();
  const active = accounts?.filter((a) => a.archived === 0) ?? [];
  const total = active.reduce((sum, a) => sum + a.balance, 0);

  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: c.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: c.text }]}>Inicio</Text>

        <View style={[styles.total, { backgroundColor: c.primary }]}>
          <Text style={styles.totalLabel}>Saldo total</Text>
          <Text style={styles.totalAmount} accessibilityLabel={`Saldo total ${formatCOP(total)}`}>
            {formatCOP(total)}
          </Text>
          <Text style={styles.totalLabel}>
            {active.length === 1 ? '1 cuenta' : `${active.length} cuentas`}
          </Text>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={[styles.section, { color: c.text }]}>Mis cuentas</Text>
          <Pressable onPress={() => router.push('/cuentas')} accessibilityRole="button" hitSlop={8}>
            <Text style={{ color: c.primary, fontWeight: '600' }}>Administrar</Text>
          </Pressable>
        </View>

        {accounts && active.length === 0 ? (
          <Pressable
            onPress={() => router.push('/cuenta')}
            accessibilityRole="button"
            style={[styles.empty, { borderColor: c.border }]}>
            <Text style={{ color: c.primary, fontWeight: '600' }}>+ Crea tu primera cuenta</Text>
            <Text style={{ color: c.textMuted, textAlign: 'center' }}>
              Por ejemplo: Efectivo, tu banco o una tarjeta.
            </Text>
          </Pressable>
        ) : (
          active.map((a) => (
            <AccountRow key={a.id} account={a} onPress={() => router.push({ pathname: '/cuenta', params: { id: a.id } })} />
          ))
        )}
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
