import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatCOP } from '@/format';
import type { IconName } from '@/icons';
import { radius, space, useTheme } from '@/theme';
import type { TxItem } from '@/transactions';

export function TransactionRow({ item: t, onPress }: { item: TxItem; onPress: () => void }) {
  const c = useTheme();
  const isTransfer = t.kind === 'transfer';

  // Qué mostrar según el tipo de movimiento
  const title = isTransfer ? 'Transferencia' : (t.category_name ?? 'Sin categoría');
  const subtitle = isTransfer ? `${t.account_name} → ${t.to_account_name}` : t.account_name;
  const tint = isTransfer ? c.primary : (t.category_color ?? c.textMuted);
  // category_icon viene de la base de datos como texto; solo se guardan nombres válidos de Ionicons
  const icon = (isTransfer ? 'swap-horizontal' : (t.category_icon ?? 'ellipsis-horizontal')) as IconName;
  const amountColor = t.kind === 'expense' ? c.expense : t.kind === 'income' ? c.income : c.text;
  const sign = t.kind === 'expense' ? '-' : t.kind === 'income' ? '+' : '';
  const amount = `${sign}${formatCOP(t.amount)}`;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${subtitle}, ${amount}${t.note ? `, ${t.note}` : ''}`}
      style={[styles.row, { backgroundColor: c.surface, borderColor: c.border }]}>
      <View style={[styles.badge, { backgroundColor: tint + '22' }]}>
        <Ionicons name={icon} size={22} color={tint} />
      </View>

      <View style={styles.info}>
        <Text style={[styles.title, { color: c.text }]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={{ color: c.textMuted, fontSize: 13 }} numberOfLines={1}>
          {subtitle}
          {t.note ? ` · ${t.note}` : ''}
        </Text>
        {t.tags.length > 0 && (
          <View style={styles.tags}>
            {t.tags.map((g) => (
              <View key={g.name} style={[styles.tag, { backgroundColor: g.color + '22' }]}>
                <Text style={{ color: g.color, fontSize: 11, fontWeight: '700' }}>{g.name}</Text>
              </View>
            ))}
          </View>
        )}
      </View>

      <Text style={[styles.amount, { color: amountColor }]}>{amount}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  badge: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1, gap: 2 },
  title: { fontSize: 16, fontWeight: '600' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: 2 },
  tag: { borderRadius: 999, paddingHorizontal: space.sm, paddingVertical: 2 },
  amount: { fontSize: 16, fontWeight: '700' },
});
