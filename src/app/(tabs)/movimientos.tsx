import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, SectionList, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Chip } from '@/components/Chip';
import { Fab, FAB_SPACE } from '@/components/Fab';
import { FilterSheet } from '@/components/FilterSheet';
import { TransactionRow } from '@/components/TransactionRow';
import { addDaysISO, dayLabel, formatCOP, monthLabel, monthRange, rangeLabel } from '@/format';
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
  type TxKind,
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

const ISO = /^\d{4}-\d{2}-\d{2}$/;

// Parámetros que manda Inicio al tocar una categoría. Todo llega como texto: se valida, nada se da por bueno.
type Incoming = { kind?: string; categoryId?: string; start?: string; end?: string; accountId?: string; title?: string; t?: string };

// ponytail: si el rango es exactamente un mes, se usa el navegador de mes de siempre (offset) y no el chip de rango.
function monthOffsetOf(start: string, end: string) {
  const now = new Date();
  const [y, m] = start.split('-').map(Number);
  const offset = (y - now.getFullYear()) * 12 + (m - 1 - now.getMonth());
  const r = monthRange(offset);
  return r.start === start && r.end === end ? offset : null;
}

// Filtro que reemplaza al actual: tipo, categoría, cuenta y período recibidos; el texto y la etiqueta se limpian.
function filterFromParams(p: Incoming): TxFilter {
  const kind = p.kind === 'expense' || p.kind === 'income' ? (p.kind as TxKind) : null;
  const cat = p.categoryId === 'none' ? 'none' : p.categoryId && Number.isInteger(Number(p.categoryId)) ? Number(p.categoryId) : null;
  const account = p.accountId && Number.isInteger(Number(p.accountId)) ? Number(p.accountId) : null; // vacío = todas
  let month: number | null = null;
  let range: TxFilter['range'] = null;
  if (p.start && p.end && ISO.test(p.start) && ISO.test(p.end) && p.start < p.end) {
    month = monthOffsetOf(p.start, p.end);
    if (month === null) range = { start: p.start, end: p.end, label: p.title || rangeLabel(p.start, addDaysISO(p.end, -1)) };
  }
  return { ...NO_FILTER, kind, categoryId: cat, accountId: account, month, range };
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

  // Llegada desde Inicio: el filtro recibido REEMPLAZA al actual y los parámetros se limpian para no re-aplicarse al
  // volver a la pestaña (la pantalla no se desmonta). `t` distingue dos toques iguales; `lastT` evita repetir si la
  // limpieza tardara en reflejarse.
  const params = useLocalSearchParams<Incoming>();
  const lastT = useRef<string | undefined>(undefined);
  const { t, kind, categoryId, start, end, accountId, title } = params;
  useEffect(() => {
    if (!t || t === lastT.current) return;
    lastT.current = t;
    setFilter(filterFromParams({ kind, categoryId, start, end, accountId, title }));
    setLimit(PAGE);
    listRef.current?.getScrollResponder()?.scrollTo({ y: 0, animated: false }); // scrollToLocation falla con la lista vacía
    router.setParams({ t: undefined, kind: undefined, categoryId: undefined, start: undefined, end: undefined, accountId: undefined, title: undefined });
  }, [t, kind, categoryId, start, end, accountId, title]);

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
        <Chip label="Todo" selected={filter.month === null && !filter.range} onPress={() => change({ month: null, range: null })} />
        <Chip
          label="Por mes"
          selected={filter.month !== null && !filter.range}
          onPress={() => (filter.month === null || filter.range) && change({ month: 0, range: null })}
        />
        <View style={styles.spacer} />
        <Chip
          label={panelCount > 0 ? `Filtros · ${panelCount}` : 'Filtros'}
          icon="options-outline"
          selected={panelCount > 0}
          onPress={() => setPanelOpen(true)}
        />
      </View>

      {filter.range && (
        <View style={styles.monthNav}>
          {/* Quitar el rango vuelve al mes actual */}
          <Pressable
            onPress={() => change({ range: null, month: 0 })}
            accessibilityRole="button"
            accessibilityLabel={`Quitar el período ${filter.range.label}`}
            style={[styles.range, { backgroundColor: c.primarySoft, borderColor: c.primary }]}>
            <Text style={{ color: c.text, fontWeight: '600' }}>{filter.range.label}</Text>
            <Ionicons name="close" size={16} color={c.text} />
          </Pressable>
        </View>
      )}

      {!filter.range && filter.month !== null && (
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
  range: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 44,
    paddingHorizontal: space.md,
    borderWidth: 1,
    borderRadius: 999,
  },
  month: { fontSize: 16, fontWeight: '700', minWidth: 150, textAlign: 'center' },
  summary: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingTop: space.md },
  list: { paddingHorizontal: space.md }, // el paddingBottom (barra flotante + botón +) se calcula en el componente
  day: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', paddingTop: space.md, paddingBottom: space.sm },
});
