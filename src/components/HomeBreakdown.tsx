import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  interpolateColor,
  Keyframe,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';

import { Chip } from '@/components/Chip';
import type { BreakdownSummary } from '@/components/CollapsedBar';
import { Donut } from '@/components/Donut';
import {
  addDaysISO,
  formatCOP,
  formatCompact,
  rangeLabel,
  rangeOf,
  rangeTitle,
  type RangeKind,
} from '@/format';
import type { IconName } from '@/icons';
import { pickRange } from '@/dialogs';
import { getCategoryTotalsRange, toSlices, type Slice } from '@/stats';
import { radius, space, spring, useTheme } from '@/theme';
import { useFocusQuery } from '@/useFocusQuery';

type Kind = 'expense' | 'income';

// Fuera del componente: el lint de React no admite Date.now() dentro de funciones que se definen al renderizar.
const nonce = () => Date.now();
type Custom = { start: string; last: string }; // ambos inclusivos

const KINDS: { value: Kind; label: string }[] = [
  { value: 'expense', label: 'Gastos' },
  { value: 'income', label: 'Ingresos' },
];

// Transición del contenido (título, dona y lista) al cambiar de período o de pestaña: fundido + desplazamiento corto.
// Período posterior (›) entra desde la derecha, anterior (‹) desde la izquierda; cambio de tipo de período, de pestaña
// o rango propio: fundido con ligera escala. Reanimated respeta «reducir movimiento» (aparece sin animar).
const slide = (x: number) =>
  new Keyframe({ from: { opacity: 0, transform: [{ translateX: x }] }, to: { opacity: 1, transform: [{ translateX: 0 }] } }).duration(200);
const ENTER = {
  next: slide(28),
  prev: slide(-28),
  settle: new Keyframe({
    from: { opacity: 0, transform: [{ scale: 0.97 }] },
    to: { opacity: 1, transform: [{ scale: 1 }] },
  }).duration(200),
};
type Dir = keyof typeof ENTER;

const PERIODS: { value: RangeKind; label: string }[] = [
  { value: 'day', label: 'Día' },
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mes' },
  { value: 'year', label: 'Año' },
];

// El color del texto pasa de apagado a primario según qué tan cerca está el subrayado de esta pestaña.
function KindTab({ label, index, selected, progress, onPress }: {
  label: string;
  index: number;
  selected: boolean;
  progress: SharedValue<number>;
  onPress: () => void;
}) {
  const c = useTheme();
  const text = useAnimatedStyle(() => ({
    color: interpolateColor(Math.min(Math.abs(progress.get() - index), 1), [0, 1], [c.primary, c.textMuted]),
  }));
  return (
    <Pressable onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected }} style={styles.tab}>
      <Animated.Text style={[styles.tabText, text]}>{label}</Animated.Text>
    </Pressable>
  );
}

// Gastos/Ingresos por categoría de la cuenta elegida (null = todas), con período navegable.
// El período y la pestaña viven aquí; solo la cuenta se guarda (en Inicio).
// Con `collapse` (progreso 0..1, ligado al scroll de Inicio) la dona se encoge y se desvanece mientras Inicio muestra la franja
// fija con los mismos fragmentos. Aquí solo se informa: `onSummary` (datos de la franja) y `onDonutLayout` (dónde está
// la dona dentro del contenido del scroll, para que Inicio calcule el tramo).
export function HomeBreakdown({ accountId, collapse, onSummary, onDonutLayout }: {
  accountId: number | null;
  collapse: SharedValue<number>;
  onSummary: (s: BreakdownSummary) => void;
  onDonutLayout: (top: number, height: number) => void;
}) {
  const c = useTheme();
  const [kind, setKind] = useState<Kind>('expense');
  const [period, setPeriod] = useState<RangeKind>('month');
  const [offset, setOffset] = useState(0);
  const [custom, setCustom] = useState<Custom | null>(null); // si hay rango propio, manda sobre period/offset
  // Cómo entra el contenido tras el último cambio; null = aún no hubo ninguno (la primera pantalla no anima).
  const [dir, setDir] = useState<Dir | null>(null);

  // Mismo patrón que la barra flotante: `progress` es el índice de la pestaña (fraccionario mientras anima) y arranca en
  // el actual para que el subrayado no "entre" al montar.
  const [tabsWidth, setTabsWidth] = useState(0);
  const progress = useSharedValue(KINDS.findIndex((k) => k.value === kind));
  useEffect(() => {
    progress.set(withSpring(KINDS.findIndex((k) => k.value === kind), spring));
  }, [kind, progress]);
  const indicator = useAnimatedStyle(() => ({ transform: [{ translateX: progress.get() * (tabsWidth / KINDS.length) }] }));

  const { start, end } = custom ? { start: custom.start, end: addDaysISO(custom.last, 1) } : rangeOf(period, offset);
  const query = useCallback((db: SQLiteDatabase) => getCategoryTotalsRange(db, kind, { start, end }, accountId), [kind, start, end, accountId]);
  const rows = useFocusQuery(query);
  // Memoizado: la franja de Inicio se actualiza por efecto y no debe re-dispararse en cada render.
  const { slices, total } = useMemo(() => toSlices(rows ?? []), [rows]);

  const title = custom ? rangeLabel(custom.start, custom.last) : rangeTitle(period, offset);
  const label = kind === 'expense' ? 'Gastos' : 'Ingresos';
  useEffect(() => {
    onSummary({ label, total, title, slices });
  }, [onSummary, label, total, title, slices]);

  // Posición de la dona en coordenadas del contenido del scroll: tarjeta (hija directa del contenido) + cuerpo + dona.
  const geo = useRef({ card: 0, body: 0, donut: 0, height: 0 });
  const report = (patch: Partial<typeof geo.current>) => {
    Object.assign(geo.current, patch);
    const g = geo.current;
    onDonutLayout(g.card + g.body + g.donut, g.height);
  };
  // Escala 1→0.55 desde arriba y fundido; con clamp fuera del tramo no cambia nada (dona intacta en 0).
  const donutStyle = useAnimatedStyle(() => ({
    opacity: interpolate(collapse.get(), [0, 0.7], [1, 0], Extrapolation.CLAMP),
    transform: [{ scale: interpolate(collapse.get(), [0, 1], [1, 0.55], Extrapolation.CLAMP) }],
  }));

  // Cambia la clave del contenido animado: si la clave no cambia (mismo período), no hay transición.
  // ponytail: la clave es el estado actual, no el de los datos; la consulta tarda milisegundos y el contenido arranca
  // en opacidad 0, así que el cambio de filas no se ve. Evita guardar una copia de los datos para animar.
  const viewKey = `${kind}|${custom ? `${custom.start}|${custom.last}` : `${period}|${offset}`}`;

  const pick = (p: RangeKind) => {
    setDir('settle');
    setPeriod(p);
    setOffset(0);
    setCustom(null);
  };
  const go = (delta: number) => {
    setDir(delta > 0 ? 'next' : 'prev');
    setOffset((o) => o + delta);
  };
  const choose = (k: Kind) => {
    setDir('settle');
    setKind(k);
  };

  // Calendario propio de rango (una sola vista). Cancelar deja todo como estaba.
  const pickCustom = async () => {
    const r = await pickRange(custom ? { start: custom.start, end: custom.last } : undefined);
    if (r) {
      setDir('settle');
      setCustom({ start: r.start, last: r.end });
    }
  };

  // Lleva a Movimientos con el mismo (tipo, categoría, rango, cuenta) que suma esta fila. `t` hace que tocar lo mismo dos
  // veces vuelva a aplicar el filtro. `s.key` es el id de la categoría o 'none' (Sin categoría).
  const openMovements = (s: Slice) =>
    router.navigate({
      pathname: '/movimientos',
      params: { kind, categoryId: s.key, start, end, accountId: accountId ?? '', title, t: nonce() },
    });

  const hasData = total > 0;
  const noun = kind === 'expense' ? 'gastos' : 'ingresos';

  return (
    <>
      <View
        accessibilityRole="tablist"
        onLayout={(e) => setTabsWidth(e.nativeEvent.layout.width)}
        style={[styles.tabs, { borderBottomColor: c.border }]}>
        <Animated.View
          pointerEvents="none"
          style={[styles.indicator, { width: tabsWidth / KINDS.length, backgroundColor: c.primary }, indicator]}
        />
        {KINDS.map((k, i) => (
          <KindTab key={k.value} label={k.label} index={i} selected={kind === k.value} progress={progress} onPress={() => choose(k.value)} />
        ))}
      </View>

      <View style={styles.chips}>
        {PERIODS.map((p) => (
          <Chip key={p.value} fit label={p.label} selected={!custom && period === p.value} onPress={() => pick(p.value)} />
        ))}
        <Chip fit label="Período" selected={custom !== null} onPress={pickCustom} />
      </View>

      <View
        onLayout={(e) => report({ card: e.nativeEvent.layout.y })}
        style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
        <View style={styles.nav}>
          {!custom ? (
            <Pressable onPress={() => go(-1)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Período anterior">
              <Ionicons name="chevron-back" size={24} color={c.text} />
            </Pressable>
          ) : (
            <View style={styles.arrowSpace} />
          )}
          <Animated.View key={viewKey} entering={dir ? ENTER[dir] : undefined} style={styles.navTitle}>
            <Text style={[styles.navLabel, { color: c.text }]} accessibilityLiveRegion="polite">
              {title}
            </Text>
          </Animated.View>
          {!custom ? (
            <Pressable onPress={() => go(1)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Período siguiente">
              <Ionicons name="chevron-forward" size={24} color={c.text} />
            </Pressable>
          ) : (
            <View style={styles.arrowSpace} />
          )}
        </View>

        <Animated.View
          key={viewKey}
          entering={dir ? ENTER[dir] : undefined}
          onLayout={(e) => report({ body: e.nativeEvent.layout.y })}
          style={styles.body}>
          <Animated.View
            onLayout={(e) => report({ donut: e.nativeEvent.layout.y, height: e.nativeEvent.layout.height })}
            style={[styles.donut, donutStyle]}>
            <Donut slices={slices.map((s) => ({ color: s.color, value: s.total }))}>
              <Text style={{ color: c.textMuted, fontSize: 13 }}>{label}</Text>
              <Text style={{ color: c.text, fontSize: 24, fontWeight: '700' }} numberOfLines={1} adjustsFontSizeToFit>
                {formatCompact(total)}
              </Text>
            </Donut>
          </Animated.View>

          {rows && !hasData && <Text style={[styles.empty, { color: c.textMuted }]}>Sin movimientos en este período</Text>}

          {slices.map((s) => {
            const cells = (
              <>
                <View style={[styles.circle, { backgroundColor: s.color + '22' }]}>
                  <Ionicons name={s.icon as IconName} size={22} color={s.color} />
                </View>
                <Text style={[styles.name, { color: c.text }]} numberOfLines={1}>
                  {s.name}
                </Text>
                <Text style={{ color: c.textMuted, width: 44, textAlign: 'right' }}>{s.percent < 1 ? '<1' : Math.round(s.percent)}%</Text>
                <Text style={{ color: c.text, fontWeight: '600', minWidth: 96, textAlign: 'right' }}>{formatCOP(s.total)}</Text>
              </>
            );
            const detail = `${formatCOP(s.total)}, ${s.percent < 1 ? 'menos de 1' : Math.round(s.percent)} por ciento de ${noun}`;
            // «Otras (n)» agrupa varias categorías: no hay un único filtro al que llevar, así que no es tocable.
            if (s.key === 'rest') {
              return (
                <View key={s.key} style={styles.row} accessible accessibilityLabel={`${s.name}: ${detail}`}>
                  {cells}
                  <View style={styles.chevron} />
                </View>
              );
            }
            return (
              <Pressable
                key={s.key}
                onPress={() => openMovements(s)}
                accessibilityRole="button"
                accessibilityLabel={`Ver movimientos de ${s.name}`}
                accessibilityHint={detail}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                {cells}
                <Ionicons name="chevron-forward" size={16} color={c.textMuted} style={styles.chevron} />
              </Pressable>
            );
          })}
        </Animated.View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth },
  tab: { flex: 1, alignItems: 'center', paddingVertical: space.sm + 2 },
  tabText: { fontWeight: '700', fontSize: 16 },
  indicator: { position: 'absolute', left: 0, bottom: 0, height: 3 },
  chips: { flexDirection: 'row', gap: space.xs },
  card: { borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, padding: space.md, gap: space.md },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrowSpace: { width: 24 },
  navTitle: { flex: 1 },
  navLabel: { fontSize: 16, fontWeight: '700', textAlign: 'center' },
  body: { gap: space.md },
  donut: { alignItems: 'center', paddingVertical: space.sm, transformOrigin: 'top' },
  empty: { textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  circle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  name: { flex: 1 },
  pressed: { opacity: 0.6 },
  chevron: { width: 16, marginLeft: -space.xs }, // «Otras» lleva un hueco igual para que las columnas queden alineadas
});
