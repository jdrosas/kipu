import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useCategories, type Category, type CategoryKind } from '@/categories';
import { Chip } from '@/components/Chip';
import { ListScreen } from '@/components/ListScreen';
import type { IconName } from '@/icons';
import { radius, space, useTheme } from '@/theme';

function CategoryRow({ category: k }: { category: Category }) {
  const c = useTheme();
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/categoria', params: { id: k.id } })}
      accessibilityRole="button"
      accessibilityLabel={`Categoría ${k.name}`}
      style={[styles.row, { backgroundColor: c.surface, borderColor: c.border }]}>
      <View style={[styles.badge, { backgroundColor: k.color + '22' }]}>
        {/* k.icon viene de la base de datos como texto; solo se guardan nombres válidos de Ionicons */}
        <Ionicons name={k.icon as IconName} size={22} color={k.color} />
      </View>
      <Text style={[styles.name, { color: c.text }]} numberOfLines={1}>
        {k.name}
      </Text>
      <Ionicons name="chevron-forward" size={20} color={c.textMuted} />
    </Pressable>
  );
}

export default function Categorias() {
  const c = useTheme();
  const categories = useCategories() ?? [];
  const [kind, setKind] = useState<CategoryKind>('expense');
  const list = categories.filter((k) => k.kind === kind);

  return (
    <ListScreen
      header={
        <View style={styles.tabs}>
          <Chip label="Gastos" selected={kind === 'expense'} onPress={() => setKind('expense')} />
          <Chip label="Ingresos" selected={kind === 'income'} onPress={() => setKind('income')} />
        </View>
      }
      actionLabel={kind === 'expense' ? 'Nueva categoría de gastos' : 'Nueva categoría de ingresos'}
      onAction={() => router.push({ pathname: '/categoria', params: { kind } })}>
      {list.length === 0 && (
        <Text style={{ color: c.textMuted, textAlign: 'center', marginTop: space.lg }}>
          No tienes categorías de {kind === 'expense' ? 'gastos' : 'ingresos'}. Crea la primera con el botón de abajo.
        </Text>
      )}
      {list.map((k) => (
        <CategoryRow key={k.id} category={k} />
      ))}
    </ListScreen>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.md, paddingTop: space.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  badge: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  name: { flex: 1, fontSize: 16, fontWeight: '600' },
});
