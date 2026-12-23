import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import type { Account } from '@/accounts';
import { withAlpha } from '@/color';
import { Card } from '@/components/Card';
import type { IconName } from '@/icons';
import { formatCOP } from '@/format';
import { space, typography, useTheme } from '@/theme';

export function AccountRow({ account: a, onPress }: { account: Account; onPress?: () => void }) {
  const c = useTheme();
  return (
    <Card
      onPress={onPress}
      accessible
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${a.name}, saldo ${formatCOP(a.balance)}`}
      style={[styles.row, a.archived === 1 && styles.archived]}>
      <View style={[styles.badge, { backgroundColor: withAlpha(a.color, 0.134) }]}>
        {/* a.icon viene de la base de datos como texto; solo se guardan nombres válidos de Ionicons */}
        <Ionicons name={a.icon as IconName} size={22} color={a.color} />
      </View>
      <Text style={[styles.name, { color: c.text }]} numberOfLines={1}>
        {a.name}
      </Text>
      <Text style={[styles.balance, { color: a.balance < 0 ? c.expense : c.text }]} numberOfLines={1}>
        {formatCOP(a.balance)}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm + 4 },
  archived: { opacity: 0.55 },
  badge: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  name: { ...typography.body, flex: 1, fontWeight: '600' },
  balance: { ...typography.body, fontWeight: '700', fontVariant: ['tabular-nums'], flexShrink: 0 },
});
