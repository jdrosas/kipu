import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { Pressable, SectionList, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Chip } from '@/components/Chip';
import { Fab, FAB_SPACE } from '@/components/Fab';
import { FilterSheet } from '@/components/FilterSheet';
import { TransactionRow } from '@/components/TransactionRow';
import { dayLabel, formatCOP, monthLabel } from '@/format';
import { useTabBarSpace } from '@/tabBarSpace';
import { space, radius, typography, useTheme } from '@/theme';
import {
  getFilterSummary,
  getTransactions,
  hasFilter,
  NO_FILTER,
  panelFilterCount,
  type TxFilter,
  type TxItem,
} from '@/transactions';
import { useFocusQuery } from '@/useFocusQuery';

const PAGE = 50; // se cargan 50 movimientos y, al llegar al final de la lista, 50 más

type Section = { title: string; data: TxItem[] };

// La consulta ya viene ordenada por fecha, así que basta con cortar cuando cambia el día.
function groupByDay(items: TxItem[]): Section[] {
  const sections: Section[] = [];
  for (const t of items) {
    const last = sections[sections.length - 1];
    if (last && last.data[0].date === t.date) last.data.push(t);
    else sections.push({ title: dayLabel(t.date), data: [t] });
  }
  return sections;
}

export default function Movimientos() {
  const c = useTheme();
  const tabSpace = useTabBarSpace();
  const [filter, setFilter] = useState<TxFilter>(NO_FILTER);
  const [limit, setLimit] = useState(PAGE);
  const [panelOpen, setPanelOpen] = useState(false);
  const listRef = useRef<SectionList<TxItem, Section>>(null);

  const query = useCallback((db: SQLiteDatabase) => getTransactions(db, limit, filter), [limit, filter]);
  const items = useFocusQuery(query); // se vuelve a leer al volver del formulario
  const summaryQuery = useCallback((db: SQLiteDatabase) => getFilterSummary(db, filter), [filter]);
  const summary = useFocusQuery(summaryQuery);
  const sections = groupByDay(items ?? []);

  // Cada cambio de filtro vuelve a la primera tanda y sube al inicio de la lista.
  function change(patch: Partial<TxFilter>) {
    setFilter((f) => ({ ...f, ...patch }));
    setLimit(PAGE);
    if (sections.length > 0) listRef.current?.scrollToLocation({ sectionIndex: 0, itemIndex: 0, animated: false });
  }

  // Si llegaron tantos como pedimos, probablemente hay más.
  const loadMore = () => items && items.length >= limit && setLimit((l) => l + PAGE);

  const panelCount = panelFilterCount(filter);
  const filtered = hasFilter(filter);

  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: c.background }]}>
      <Text style={[styles.title, { color: c.text }]}>Movimientos</Text>

      <View style={[styles.search, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Ionicons name="search" size={18} color={c.textMuted} />
        <TextInput
          value={filter.text}
          onChangeText={(text) => change({ text })}
          placeholder="Buscar en los comentarios"
          placeholderTextColor={c.textMuted}
          returnKeyType="search"
          autoCorrect={false}
          maxLength={100}
          accessibilityLabel="Buscar en los comentarios"
          style={[styles.input, { color: c.text }]}
        />
        {filter.text !== '' && (
          <Pressable onPress={() => change({ text: '' })} hitSlop={12} accessibilityRole="button" accessibilityLabel="Borrar búsqueda">
            <Ionicons name="close-circle" size={18} color={c.textMuted} />
          </Pressable>
        )}
      </View>

      <View style={styles.row}>
        <Chip label="Todo" selected={filter.month === null} onPress={() => change({ month: null })} />
        <Chip label="Por mes" selected={filter.month !== null} onPress={() => filter.month === null && change({ month: 0 })} />
        <View style={styles.spacer} />
        <Chip
          label={panelCount > 0 ? `Filtros · ${panelCount}` : 'Filtros'}
          icon="options-outline"
          selected={panelCount > 0}
          onPress={() => setPanelOpen(true)}
        />
      </View>

      {filter.month !== null && (
        <View style={styles.monthNav}>
          <Pressable onPress={() => change({ month: filter.month! - 1 })} hitSlop={12} accessibilityRole="button" accessibilityLabel="Mes anterior">
            <Ionicons name="chevron-back" size={24} color={c.text} />
          </Pressable>
          <Text style={[styles.month, { color: c.text }]}>{monthLabel(filter.month)}</Text>
          <Pressable onPress={() => change({ month: filter.month! + 1 })} hitSlop={12} accessibilityRole="button" accessibilityLabel="Mes siguiente">
            <Ionicons name="chevron-forward" size={24} color={c.text} />
          </Pressable>
        </View>
      )}

      <SectionList
        ref={listRef}
        sections={sections}
        keyExtractor={(t) => String(t.id)}
        renderItem={({ item }) => (
          <TransactionRow item={item} onPress={() => router.push({ pathname: '/movimiento', params: { id: item.id } })} />
        )}
        renderSectionHeader={({ section }) => (
          <Text style={[styles.day, { color: c.textMuted, backgroundColor: c.background }]}>{section.title}</Text>
        )}
        ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        contentContainerStyle={[styles.list, { paddingBottom: tabSpace + FAB_SPACE }]}
        ListHeaderComponent={
          summary ? (
            <View style={styles.summary}>
              <Text style={{ color: c.textMuted }}>
                {summary.count} {summary.count === 1 ? 'movimiento' : 'movimientos'}
              </Text>
              {summary.income > 0 && <Text style={{ color: c.income, fontWeight: '600' }}>+{formatCOP(summary.income)}</Text>}
              {summary.expense > 0 && <Text style={{ color: c.expense, fontWeight: '600' }}>−{formatCOP(summary.expense)}</Text>}
              <View style={styles.spacer} />
              {filtered && (
                <Pressable onPress={() => change(NO_FILTER)} hitSlop={8} accessibilityRole="button">
                  <Text style={{ color: c.primary, fontWeight: '600' }}>Quitar filtros</Text>
                </Pressable>
              )}
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          items ? (
            <Text style={{ color: c.textMuted, textAlign: 'center', marginTop: space.xl }}>
              {filtered
                ? 'Ningún movimiento coincide con los filtros.'
                : 'Aún no tienes movimientos. Toca el botón + para registrar el primero.'}
            </Text>
          ) : undefined
        }
      />

      <Fab label="Nuevo movimiento" onPress={() => router.push('/movimiento')} />

      {panelOpen && (
        <FilterSheet
          initial={filter}
          onClose={() => setPanelOpen(false)}
          onApply={(f) => {
            change(f);
            setPanelOpen(false);
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  title: { ...typography.title, paddingHorizontal: space.md, paddingTop: space.md },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginHorizontal: space.md,
    marginTop: space.sm,
    paddingHorizontal: space.md,
    borderWidth: 1,
    borderRadius: radius.md,
  },
  input: { flex: 1, paddingVertical: 10, fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingTop: space.sm },
  spacer: { flex: 1 },
  monthNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.md, paddingTop: space.sm },
  month: { fontSize: 16, fontWeight: '700', minWidth: 150, textAlign: 'center' },
  summary: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingTop: space.md },
  list: { paddingHorizontal: space.md }, // el paddingBottom (barra flotante + botón +) se calcula en el componente
  day: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', paddingTop: space.md, paddingBottom: space.sm },
});
