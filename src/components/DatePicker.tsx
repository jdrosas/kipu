import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Keyframe } from 'react-native-reanimated';

import {
  MONTHS,
  MONTHS_SHORT,
  WEEKDAYS,
  daysInMonth,
  isoOf,
  longDate,
  monthCells,
  shiftMonth,
  shortDate,
  tapRange,
  type RangeSel,
} from '@/calendar';
import { DialogButton } from '@/components/DialogShell';
import type { DateRange } from '@/dialogs';
import { todayISO } from '@/format';
import { radius, space, typography, useTheme } from '@/theme';

type Props =
  | { mode: 'single'; initial: string; onDone: (iso: string) => void; onCancel: () => void }
  | { mode: 'range'; initial?: DateRange; onDone: (r: DateRange) => void; onCancel: () => void };

const CELL = 44;
const BODY = 28 + 6 * CELL; // fila de días de la semana + 6 semanas: la altura no cambia de un mes a otro
// Fundido corto al cambiar de mes (reanimated lo salta con «reducir movimiento»).
const FADE = new Keyframe({ from: { opacity: 0 }, to: { opacity: 1 } }).duration(140);

// Filas de 7 celdas (monthCells ya viene completo hasta cerrar la semana).
const weeks = (cells: (number | null)[]) => Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

function NavButton({ icon, label, onPress }: { icon: 'chevron-back' | 'chevron-forward'; label: string; onPress: () => void }) {
  const c = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.nav}>
      <Ionicons name={icon} size={24} color={c.text} />
    </Pressable>
  );
}

// Calendario propio (sin librerías). 'single': tocar un día lo elige y confirma. 'range': se toca la fecha inicial y
// luego la final; con un solo toque + Aplicar queda un rango de un día. Las fechas son 'AAAA-MM-DD' en hora local.
export function DatePickerCard(props: Props) {
  const c = useTheme();
  const today = todayISO();

  const [sel, setSel] = useState<RangeSel>(() => {
    if (props.mode === 'single') return { start: props.initial, end: null };
    if (props.initial) return props.initial;
    const [y, m] = today.split('-').map(Number);
    return { start: isoOf(y, m - 1, 1), end: isoOf(y, m - 1, daysInMonth(y, m - 1)) }; // este mes
  });
  const [cy, cm] = sel.start.split('-').map(Number);
  const [cursor, setCursor] = useState({ y: cy, m: cm - 1 });
  const [monthsView, setMonthsView] = useState(false); // false = días del mes; true = cuadrícula de 12 meses
  const [year, setYear] = useState(cy); // año que se ve en la cuadrícula de meses
  const [moved, setMoved] = useState(false); // sin animación en la primera pantalla

  const move = (delta: number) => {
    setMoved(true);
    setCursor((cur) => shiftMonth(cur.y, cur.m, delta));
  };
  const openMonths = () => {
    setYear(cursor.y);
    setMonthsView(true);
  };

  const lo = sel.start;
  const hi = sel.end ?? sel.start;
  const range = props.mode === 'range' && lo !== hi;

  return (
    <View>
      <View style={styles.header}>
        <NavButton
          icon="chevron-back"
          label={monthsView ? 'Año anterior' : 'Mes anterior'}
          onPress={() => (monthsView ? setYear((y) => y - 1) : move(-1))}
        />
        <Pressable
          onPress={() => (monthsView ? setMonthsView(false) : openMonths())}
          accessibilityRole="button"
          accessibilityLabel={monthsView ? 'Volver al calendario' : 'Elegir mes y año'}
          style={styles.title}>
          <Text style={[typography.heading, { color: c.text }]}>
            {monthsView ? year : `${cap(MONTHS[cursor.m])} ${cursor.y}`}
          </Text>
          <Ionicons name={monthsView ? 'chevron-up' : 'chevron-down'} size={16} color={c.textMuted} />
        </Pressable>
        <NavButton
          icon="chevron-forward"
          label={monthsView ? 'Año siguiente' : 'Mes siguiente'}
          onPress={() => (monthsView ? setYear((y) => y + 1) : move(1))}
        />
      </View>

      <View style={{ height: BODY }}>
        {monthsView ? (
          <View style={styles.months}>
            {MONTHS_SHORT.map((name, m) => {
              const current = year === cursor.y && m === cursor.m;
              const isToday = year === Number(today.slice(0, 4)) && m === Number(today.slice(5, 7)) - 1;
              return (
                <Pressable
                  key={name}
                  onPress={() => {
                    setCursor({ y: year, m });
                    setMonthsView(false);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`${MONTHS[m]} de ${year}`}
                  accessibilityState={{ selected: current }}
                  style={styles.monthCell}>
                  <View
                    style={[
                      styles.monthPill,
                      current && { backgroundColor: c.primary },
                      !current && isToday && { borderWidth: 1.5, borderColor: c.primary },
                    ]}>
                    <Text style={[typography.body, { color: current ? c.onPrimary : c.text, fontWeight: '600' }]}>
                      {cap(name)}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <>
            <View style={styles.week} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              {WEEKDAYS.map((w) => (
                <Text key={w} style={[styles.weekday, typography.caption, { color: c.textMuted }]}>
                  {w}
                </Text>
              ))}
            </View>
            <Animated.View key={`${cursor.y}-${cursor.m}`} entering={moved ? FADE : undefined}>
              {weeks(monthCells(cursor.y, cursor.m)).map((week, w) => (
                <View key={w} style={styles.weekRow}>
                  {week.map((d, i) => {
                    if (d === null) return <View key={i} style={styles.day} />;
                    const iso = isoOf(cursor.y, cursor.m, d);
                    const edge = iso === lo || iso === hi;
                    const inBand = range && iso >= lo && iso <= hi;
                    const isToday = iso === today;
                    return (
                      <Pressable
                        key={i}
                        onPress={() => (props.mode === 'single' ? props.onDone(iso) : setSel((s) => tapRange(s, iso)))}
                        accessibilityRole="button"
                        accessibilityLabel={isToday ? `${longDate(iso)}, hoy` : longDate(iso)}
                        accessibilityState={{ selected: edge || inBand }}
                        style={styles.day}>
                        {inBand && (
                          <View
                            style={[
                              styles.band,
                              { backgroundColor: c.primarySoft, left: iso === lo ? '50%' : 0, right: iso === hi ? '50%' : 0 },
                            ]}
                          />
                        )}
                        <View
                          style={[
                            styles.circle,
                            edge && { backgroundColor: c.primary },
                            !edge && isToday && { borderWidth: 1.5, borderColor: c.primary },
                          ]}>
                          <Text
                            style={[typography.body, { color: edge ? c.onPrimary : c.text, fontWeight: edge ? '700' : '400' }]}>
                            {d}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </Animated.View>
          </>
        )}
      </View>

      {props.mode === 'range' ? (
        <>
          <Text style={[typography.caption, styles.summary, { color: c.textMuted }]} accessibilityLiveRegion="polite">
            Desde: {shortDate(lo)} · Hasta: {sel.end ? shortDate(sel.end) : '—'}
          </Text>
          <View style={styles.actions}>
            <DialogButton label="Cancelar" color={c.textMuted} bold={false} onPress={props.onCancel} />
            {/* ponytail: nunca queda deshabilitado; siempre hay fecha inicial y, sin segundo toque, el rango es de un día. */}
            <DialogButton label="Aplicar" color={c.primary} bold onPress={() => props.onDone({ start: lo, end: hi })} />
          </View>
        </>
      ) : (
        <View style={[styles.actions, { justifyContent: 'space-between' }]}>
          <DialogButton label="Hoy" color={c.primary} bold onPress={() => props.onDone(today)} />
          <DialogButton label="Cancelar" color={c.textMuted} bold={false} onPress={props.onCancel} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  nav: { width: CELL, height: CELL, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, minHeight: CELL, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs },
  week: { flexDirection: 'row', height: 28, alignItems: 'center' },
  weekday: { flex: 1, textAlign: 'center' },
  weekRow: { flexDirection: 'row' },
  day: { flex: 1, height: CELL, alignItems: 'center', justifyContent: 'center' },
  band: { position: 'absolute', top: 4, bottom: 4 },
  circle: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  months: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', paddingTop: 28 },
  monthCell: { width: '33.3333%', height: (6 * CELL) / 4, alignItems: 'center', justifyContent: 'center' },
  monthPill: { minWidth: 72, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  summary: { textAlign: 'center', marginTop: space.sm },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: space.sm, marginTop: space.sm },
});
