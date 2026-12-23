import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { withAlpha } from '@/color';
import { Card } from '@/components/Card';
import { formatCOP } from '@/format';
import type { IconName } from '@/icons';
import { space, typography, useTheme } from '@/theme';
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
    <Card
      onPress={onPress}
      accessibilityLabel={`${title}, ${subtitle}, ${amount}${t.note ? `, ${t.note}` : ''}`}
      style={styles.row}>
      <View style={[styles.badge, { backgroundColor: withAlpha(tint, 0.134) }]}>
        <Ionicons name={icon} size={22} color={tint} />
      </View>

      <View style={styles.info}>
        <Text style={[styles.title, { color: c.text }]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[typography.caption, { color: c.textMuted }]} numberOfLines={1}>
          {subtitle}
          {t.note ? ` · ${t.note}` : ''}
        </Text>
        {t.tags.length > 0 && (
          <View style={styles.tags}>
            {t.tags.map((g) => (
              <View key={g.name} style={[styles.tag, { backgroundColor: withAlpha(g.color, 0.134) }]}>
                <Text style={{ color: g.color, fontSize: 11, fontWeight: '700' }} numberOfLines={1}>
                  {g.name}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>

      <Text style={[styles.amount, { color: amountColor }]} numberOfLines={1}>
        {amount}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm + 4 },
  badge: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1, gap: 2 },
  title: { ...typography.body, fontWeight: '600' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: 2 },
  tag: { borderRadius: 999, paddingHorizontal: space.sm, paddingVertical: 2, maxWidth: '100%' },
  // Monto pegado a la derecha, sin partirse ni encogerse; cifras tabulares para que las columnas se lean parejas.
  amount: { ...typography.body, fontWeight: '700', fontVariant: ['tabular-nums'], flexShrink: 0, textAlign: 'right' },
});
