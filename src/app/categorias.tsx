import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useCategories, type Category, type CategoryKind } from '@/categories';
import { withAlpha } from '@/color';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { EmptyState } from '@/components/EmptyState';
import { ListScreen } from '@/components/ListScreen';
import type { IconName } from '@/icons';
import { space, typography, useTheme } from '@/theme';

function CategoryRow({ category: k }: { category: Category }) {
  const c = useTheme();
  return (
    <Card
      onPress={() => router.push({ pathname: '/categoria', params: { id: k.id } })}
      accessibilityLabel={`Categoría ${k.name}`}
      style={styles.row}>
      <View style={[styles.badge, { backgroundColor: withAlpha(k.color, 0.134) }]}>
        {/* k.icon viene de la base de datos como texto; solo se guardan nombres válidos de Ionicons */}
        <Ionicons name={k.icon as IconName} size={22} color={k.color} />
      </View>
      <Text style={[styles.name, { color: c.text }]} numberOfLines={1}>
        {k.name}
      </Text>
      <Ionicons name="chevron-forward" size={20} color={c.textMuted} />
    </Card>
  );
}

export default function Categorias() {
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
        <EmptyState
          icon="pricetags-outline"
          text={`No tienes categorías de ${kind === 'expense' ? 'gastos' : 'ingresos'}. Crea la primera con el botón de abajo.`}
        />
      )}
      {list.map((k) => (
        <CategoryRow key={k.id} category={k} />
      ))}
    </ListScreen>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.md, paddingTop: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm + 4 },
  badge: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  name: { ...typography.body, flex: 1, fontWeight: '600' },
});
