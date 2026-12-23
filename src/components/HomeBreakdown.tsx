import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Chip } from '@/components/Chip';
import { Donut } from '@/components/Donut';
import {
  addDaysISO,
  formatCOP,
  formatCompact,
  rangeLabel,
  rangeOf,
  rangeTitle,
  toISODate,
  type RangeKind,
} from '@/format';
import type { IconName } from '@/icons';
import { getCategoryTotalsRange, toSlices } from '@/stats';
import { radius, space, useTheme } from '@/theme';
import { useFocusQuery } from '@/useFocusQuery';

type Kind = 'expense' | 'income';
type Custom = { start: string; last: string }; // ambos inclusivos

const KINDS: { value: Kind; label: string }[] = [
  { value: 'expense', label: 'Gastos' },
  { value: 'income', label: 'Ingresos' },
];

const PERIODS: { value: RangeKind; label: string }[] = [
  { value: 'day', label: 'Día' },
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mes' },
  { value: 'year', label: 'Año' },
];

// Gastos/Ingresos por categoría de la cuenta elegida (null = todas), con período navegable.
// El período y la pestaña viven aquí; solo la cuenta se guarda (en Inicio).
export function HomeBreakdown({ accountId }: { accountId: number | null }) {
  const c = useTheme();
  const [kind, setKind] = useState<Kind>('expense');
  const [period, setPeriod] = useState<RangeKind>('month');
  const [offset, setOffset] = useState(0);
  const [custom, setCustom] = useState<Custom | null>(null); // si hay rango propio, manda sobre period/offset

  const { start, end } = custom ? { start: custom.start, end: addDaysISO(custom.last, 1) } : rangeOf(period, offset);
  const query = useCallback((db: SQLiteDatabase) => getCategoryTotalsRange(db, kind, { start, end }, accountId), [kind, start, end, accountId]);
  const rows = useFocusQuery(query);
  const { slices, total } = toSlices(rows ?? []);

  const title = custom ? rangeLabel(custom.start, custom.last) : rangeTitle(period, offset);

  const pick = (p: RangeKind) => {
    setPeriod(p);
    setOffset(0);
    setCustom(null);
  };

  // Dos selectores de fecha seguidos: inicio y luego fin. Cancelar cualquiera deja todo como estaba.
  // ponytail: solo Android (igual que movimiento.tsx).
  const pickCustom = () =>
    DateTimePickerAndroid.open({
      value: new Date(),
      mode: 'date',
      title: 'Desde',
      onValueChange: (_e, from) =>
        DateTimePickerAndroid.open({
          value: from,
          mode: 'date',
          title: 'Hasta',
          onValueChange: (_e2, to) => {
            const a = toISODate(from);
            const b = toISODate(to);
            if (b < a) {
              Alert.alert('Rango inválido', 'La fecha final no puede ser anterior a la inicial.');
              return;
            }
            setCustom({ start: a, last: b });
          },
        }),
    });

  const hasData = total > 0;
  const noun = kind === 'expense' ? 'gastos' : 'ingresos';

  return (
    <>
      <View style={[styles.tabs, { borderBottomColor: c.border }]}>
        {KINDS.map((k) => {
          const on = kind === k.value;
          return (
            <Pressable
              key={k.value}
              onPress={() => setKind(k.value)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={[styles.tab, { borderBottomColor: on ? c.primary : 'transparent' }]}>
              <Text style={{ color: on ? c.primary : c.textMuted, fontWeight: '700', fontSize: 16 }}>{k.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {PERIODS.map((p) => (
          <Chip key={p.value} label={p.label} selected={!custom && period === p.value} onPress={() => pick(p.value)} />
        ))}
        <Chip label="Período" selected={custom !== null} onPress={pickCustom} />
      </ScrollView>

      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
        <View style={styles.nav}>
          {!custom ? (
            <Pressable onPress={() => setOffset((o) => o - 1)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Período anterior">
              <Ionicons name="chevron-back" size={24} color={c.text} />
            </Pressable>
          ) : (
            <View style={styles.arrowSpace} />
          )}
          <Text style={[styles.navLabel, { color: c.text }]} accessibilityLiveRegion="polite">
            {title}
          </Text>
          {!custom ? (
            <Pressable onPress={() => setOffset((o) => o + 1)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Período siguiente">
              <Ionicons name="chevron-forward" size={24} color={c.text} />
            </Pressable>
          ) : (
            <View style={styles.arrowSpace} />
          )}
        </View>

        <View style={styles.donut}>
          <Donut slices={slices.map((s) => ({ color: s.color, value: s.total }))}>
            <Text style={{ color: c.textMuted, fontSize: 13 }}>{kind === 'expense' ? 'Gastos' : 'Ingresos'}</Text>
            <Text style={{ color: c.text, fontSize: 24, fontWeight: '700' }} numberOfLines={1} adjustsFontSizeToFit>
              {formatCompact(total)}
            </Text>
          </Donut>
        </View>

        {rows && !hasData && <Text style={[styles.empty, { color: c.textMuted }]}>Sin movimientos en este período</Text>}

        {slices.map((s) => (
          <View
            key={s.key}
            style={styles.row}
            accessible
            accessibilityLabel={`${s.name}: ${formatCOP(s.total)}, ${s.percent < 1 ? 'menos de 1' : Math.round(s.percent)} por ciento de ${noun}`}>
            <View style={[styles.circle, { backgroundColor: s.color + '22' }]}>
              <Ionicons name={s.icon as IconName} size={22} color={s.color} />
            </View>
            <Text style={[styles.name, { color: c.text }]} numberOfLines={1}>
              {s.name}
            </Text>
            <Text style={{ color: c.textMuted, width: 44, textAlign: 'right' }}>{s.percent < 1 ? '<1' : Math.round(s.percent)}%</Text>
            <Text style={{ color: c.text, fontWeight: '600', minWidth: 96, textAlign: 'right' }}>{formatCOP(s.total)}</Text>
          </View>
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth },
  tab: { flex: 1, alignItems: 'center', paddingVertical: space.sm + 2, borderBottomWidth: 3 },
  chips: { flexDirection: 'row', gap: space.sm },
  card: { borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, padding: space.md, gap: space.md },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrowSpace: { width: 24 },
  navLabel: { fontSize: 16, fontWeight: '700', flex: 1, textAlign: 'center' },
  donut: { alignItems: 'center', paddingVertical: space.sm },
  empty: { textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  circle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  name: { flex: 1 },
});
