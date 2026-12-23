import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Account } from '@/accounts';
import type { IconName } from '@/icons';
import { formatCOP } from '@/format';
import { radius, space, useTheme } from '@/theme';

export function AccountRow({ account: a, onPress }: { account: Account; onPress?: () => void }) {
  const c = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${a.name}, saldo ${formatCOP(a.balance)}`}
      style={[styles.row, { backgroundColor: c.surface, borderColor: c.border }, a.archived === 1 && styles.archived]}>
      <View style={[styles.badge, { backgroundColor: a.color + '22' }]}>
        {/* a.icon viene de la base de datos como texto; solo se guardan nombres válidos de Ionicons */}
        <Ionicons name={a.icon as IconName} size={22} color={a.color} />
      </View>
      <Text style={[styles.name, { color: c.text }]} numberOfLines={1}>
        {a.name}
      </Text>
      <Text style={[styles.balance, { color: a.balance < 0 ? c.expense : c.text }]}>{formatCOP(a.balance)}</Text>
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
  archived: { opacity: 0.55 },
  badge: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  name: { flex: 1, fontSize: 16, fontWeight: '600' },
  balance: { fontSize: 16, fontWeight: '700' },
});
