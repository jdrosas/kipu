import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { SectionList, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, Keyframe } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { EmptyState } from '@/components/EmptyState';
import { Fab, FAB_SPACE } from '@/components/Fab';
import { Field } from '@/components/Field';
import { FilterSheet } from '@/components/FilterSheet';
import { PressableScale } from '@/components/PressableScale';
import { TransactionRow } from '@/components/TransactionRow';
import { addDaysISO, dayLabel, formatCOP, monthLabel, monthRange, rangeLabel } from '@/format';
import type { IconName } from '@/icons';
import { useTabBarSpace } from '@/tabBarSpace';
import { radius, space, typography, useTheme } from '@/theme';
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

// Entrada de las primeras filas: fundido + subida corta, con +30 ms por fila. Reanimated aplica «reducir movimiento».
const ANIMATED_ROWS = 8;
const ENTER_WINDOW = 600; // ms tras abrir la pantalla o cambiar el filtro durante los que las filas nuevas entran animadas
const ROW_IN = Array.from({ length: ANIMATED_ROWS }, (_, i) =>
  new Keyframe({
    from: { opacity: 0, transform: [{ translateY: 12 }] },
    to: { opacity: 1, transform: [{ translateY: 0 }] },
  })
    .duration(220)
    .delay(i * 30),
);
const MONTH_IN = FadeIn.duration(150);

type Section = { title: string; data: TxItem[]; start: number }; // start: posición del primer movimiento en toda la lista

// La consulta ya viene ordenada por fecha, así que basta con cortar cuando cambia el día.
function groupByDay(items: TxItem[]): Section[] {
  const sections: Section[] = [];
  for (const t of items) {
    const last = sections[sections.length - 1];
    if (last && last.data[0].date === t.date) last.data.push(t);
    else sections.push({ title: dayLabel(t.date), data: [t], start: (last ? last.start + last.data.length : 0) });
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

  // Ventana corta en la que las filas que se montan entran animadas: al abrir la pantalla y tras cada cambio de
  // filtro o período. Fuera de ella (paginación, volver a la cima, recargar al volver del formulario) no se anima.
  const [entering, setEntering] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const arm = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setEntering(false), ENTER_WINDOW);
  }, []);
  const burst = useCallback(() => {
    setEntering(true);
    arm();
  }, [arm]);
  useEffect(() => {
    arm();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [arm]);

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
    burst();
    listRef.current?.getScrollResponder()?.scrollTo({ y: 0, animated: false }); // scrollToLocation falla con la lista vacía
    router.setParams({ t: undefined, kind: undefined, categoryId: undefined, start: undefined, end: undefined, accountId: undefined, title: undefined });
  }, [t, kind, categoryId, start, end, accountId, title, burst]);

  // Cada cambio de filtro vuelve a la primera tanda y sube al inicio de la lista.
  function change(patch: Partial<TxFilter>) {
    setFilter((f) => ({ ...f, ...patch }));
    setLimit(PAGE);
    burst();
    if (sections.length > 0) listRef.current?.scrollToLocation({ sectionIndex: 0, itemIndex: 0, animated: false });
  }

  // Si llegaron tantos como pedimos, probablemente hay más.
  const loadMore = () => items && items.length >= limit && setLimit((l) => l + PAGE);

  const panelCount = panelFilterCount(filter);
  const filtered = hasFilter(filter);

  const balance = summary ? summary.income - summary.expense : 0;

  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: c.background }]}>
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>Movimientos</Text>

      <View style={styles.pad}>
        <Field
          left={<Ionicons name="search" size={18} color={c.textMuted} />}
          right={
            filter.text !== '' ? (
              <PressableScale
                onPress={() => change({ text: '' })}
                hitSlop={4}
                accessibilityRole="button"
                accessibilityLabel="Borrar búsqueda"
                style={styles.clear}>
                <Ionicons name="close-circle" size={20} color={c.textMuted} />
              </PressableScale>
            ) : undefined
          }
          value={filter.text}
          onChangeText={(text) => change({ text })}
          placeholder="Buscar en los comentarios"
          returnKeyType="search"
          autoCorrect={false}
          maxLength={100}
          accessibilityLabel="Buscar en los comentarios"
        />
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
        <View style={styles.rangeWrap}>
          {/* Quitar el rango vuelve al mes actual */}
          <PressableScale
            onPress={() => change({ range: null, month: 0 })}
            accessibilityRole="button"
            accessibilityLabel={`Quitar el período ${filter.range.label}`}
            style={[styles.range, { backgroundColor: c.primarySoft, borderColor: c.primary }]}>
            <Text style={[typography.body, styles.rangeText, { color: c.text }]} numberOfLines={1}>
              {filter.range.label}
            </Text>
            <Ionicons name="close" size={18} color={c.text} />
          </PressableScale>
        </View>
      )}

      {!filter.range && filter.month !== null && (
        <View style={[styles.monthNav, { backgroundColor: c.surface, borderColor: c.border }]}>
          <PressableScale
            onPress={() => change({ month: filter.month! - 1 })}
            accessibilityRole="button"
            accessibilityLabel="Mes anterior"
            style={styles.arrow}>
            <Ionicons name="chevron-back" size={24} color={c.text} />
          </PressableScale>
          {/* La clave es el mes: al cambiar de mes el texto entra con un fundido corto. */}
          <Animated.Text
            key={filter.month}
            entering={MONTH_IN}
            numberOfLines={1}
            style={[typography.heading, styles.month, { color: c.text }]}>
            {monthLabel(filter.month)}
          </Animated.Text>
          <PressableScale
            onPress={() => change({ month: filter.month! + 1 })}
            accessibilityRole="button"
            accessibilityLabel="Mes siguiente"
            style={styles.arrow}>
            <Ionicons name="chevron-forward" size={24} color={c.text} />
          </PressableScale>
        </View>
      )}

      <SectionList
        ref={listRef}
        sections={sections}
        keyExtractor={(t) => String(t.id)}
        renderItem={({ item, index, section }) => (
          <EnterRow index={section.start + index} play={entering}>
            <TransactionRow item={item} onPress={() => router.push({ pathname: '/movimiento', params: { id: item.id } })} />
          </EnterRow>
        )}
        renderSectionHeader={({ section }) => (
          <Text style={[typography.caption, styles.day, { color: c.textMuted }]}>{section.title}</Text>
        )}
        ItemSeparatorComponent={Separator}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        contentContainerStyle={[styles.list, { paddingBottom: tabSpace + FAB_SPACE }]}
        ListHeaderComponent={
          summary ? (
            <Card elevated style={styles.summary}>
              <View style={styles.summaryTop}>
                <Text style={[typography.caption, { color: c.textMuted }]}>
                  {summary.count} {summary.count === 1 ? 'movimiento' : 'movimientos'}
                </Text>
                {filtered && (
                  <PressableScale onPress={() => change(NO_FILTER)} hitSlop={6} accessibilityRole="button" style={styles.link}>
                    <Text style={{ color: c.primary, fontWeight: '600' }}>Quitar filtros</Text>
                  </PressableScale>
                )}
              </View>
              <View>
                <Text style={[typography.caption, { color: c.textMuted }]}>Balance</Text>
                <Text
                  style={[styles.balance, { color: balance < 0 ? c.expense : balance > 0 ? c.income : c.text }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit>
                  {balance < 0 ? '−' : balance > 0 ? '+' : ''}
                  {formatCOP(Math.abs(balance))}
                </Text>
              </View>
              <View style={styles.split}>
                <Tile icon="arrow-down-circle" label="Ingresos" color={c.income} value={`+${formatCOP(summary.income)}`} />
                <Tile icon="arrow-up-circle" label="Gastos" color={c.expense} value={`−${formatCOP(summary.expense)}`} />
              </View>
            </Card>
          ) : undefined
        }
        ListEmptyComponent={
          items ? (
            <EmptyState
              icon={filtered ? 'search-outline' : 'receipt-outline'}
              text={
                filtered
                  ? 'Ningún movimiento coincide con los filtros.'
                  : 'Aún no tienes movimientos. Toca el botón + para registrar el primero.'
              }
            />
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

// Entrada escalonada de las primeras filas. `entering` solo se lee al montar la fila, así que no se repite al
// re-renderizar; las filas con índice >= ANIMATED_ROWS o fuera de la ventana de `play` no llevan animación.
// El contenedor se renderiza siempre (con o sin animación) para que la fila no se vuelva a montar al cerrarse la ventana.
function EnterRow({ index, play, children }: { index: number; play: boolean; children: ReactNode }) {
  return <Animated.View entering={play && index < ANIMATED_ROWS ? ROW_IN[index] : undefined}>{children}</Animated.View>;
}

const Separator = () => <View style={styles.separator} />;

// Mini tarjeta de Ingresos / Gastos del resumen (capa interior sobre la tarjeta).
function Tile({ icon, label, color, value }: { icon: IconName; label: string; color: string; value: string }) {
  const c = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: c.surfaceElevated, borderColor: c.border }]}>
      <View style={styles.tileLabel}>
        <Ionicons name={icon} size={16} color={color} />
        <Text style={[typography.caption, { color: c.textMuted }]}>{label}</Text>
      </View>
      <Text style={[styles.tileValue, { color }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  title: { ...typography.title, paddingHorizontal: space.md, paddingTop: space.md },
  pad: { paddingHorizontal: space.md, paddingTop: space.sm },
  clear: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginRight: -space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingTop: space.sm },
  spacer: { flex: 1 },
  // Navegador de mes: píldora con las flechas (44 px de área táctil) a los lados y el mes centrado.
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: space.md,
    marginTop: space.sm,
    padding: space.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
  },
  arrow: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  month: { flex: 1, textAlign: 'center' },
  rangeWrap: { alignItems: 'center', paddingHorizontal: space.md, paddingTop: space.sm },
  range: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 44,
    maxWidth: '100%',
    paddingHorizontal: space.md,
    borderWidth: 1,
    borderRadius: 999,
  },
  rangeText: { fontWeight: '700', flexShrink: 1 },
  list: { paddingHorizontal: space.md }, // el paddingBottom (barra flotante + botón +) se calcula en el componente
  summary: { gap: space.sm, marginTop: space.md },
  summaryTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 },
  link: { paddingVertical: space.sm, paddingLeft: space.sm },
  balance: { ...typography.title, fontWeight: '800', fontVariant: ['tabular-nums'] },
  split: { flexDirection: 'row', gap: space.sm },
  tile: { flex: 1, gap: 2, padding: space.sm + 4, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md },
  tileLabel: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  tileValue: { ...typography.body, fontWeight: '700', fontVariant: ['tabular-nums'] },
  day: { fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, paddingTop: space.md, paddingBottom: space.sm },
  separator: { height: space.sm },
});
