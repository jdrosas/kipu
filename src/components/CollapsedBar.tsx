import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { withAlpha } from '@/color';
import { formatCompact } from '@/format';
import type { Slice } from '@/stats';
import { shadow, space, typography, useTheme } from '@/theme';

export const BAR_HEIGHT = 60; // alto de la franja fija; Inicio lo usa para calcular dónde empieza la transición

// Lo que Inicio necesita de HomeBreakdown para dibujar la franja: los mismos fragmentos que la dona.
export type BreakdownSummary = { label: string; total: number; title: string; slices: Slice[] };

// Franja fija arriba de Inicio: la dona convertida en barra horizontal. Todo va ligado a `progress` (0 = oculta, 1 = fija)
// con interpolaciones en el hilo de UI: sin estado por fotograma.
export function CollapsedBar({ progress, summary }: { progress: SharedValue<number>; summary: BreakdownSummary | null }) {
  const c = useTheme();
  const { width } = useWindowDimensions();
  const trackWidth = width - space.md * 2;
  const slices = summary?.slices ?? [];
  const hasData = (summary?.total ?? 0) > 0;

  // Franja: aparece mientras la dona se desvanece; la sombra solo cuando ya está del todo fija.
  const strip = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 0.4], [0, 1], Extrapolation.CLAMP),
    shadowOpacity: interpolate(progress.get(), [0.85, 1], [0, 0.08], Extrapolation.CLAMP),
    elevation: interpolate(progress.get(), [0.85, 1], [0, 2], Extrapolation.CLAMP),
  }));
  // La barra se abre desde la izquierda; el contenido interior conserva su ancho completo (solo se recorta).
  const open = useAnimatedStyle(() => ({ width: interpolate(progress.get(), [0.2, 1], [0, trackWidth], Extrapolation.CLAMP) }));

  const top3 = slices
    .slice(0, 3)
    .map((s) => `${s.name} ${s.percent < 1 ? 'menos de 1' : Math.round(s.percent)} por ciento`)
    .join(', ');
  const total = summary ? formatCompact(summary.total) : '';
  const a11y = summary ? `${summary.label}, ${total}${hasData ? `: ${top3}` : ', sin movimientos'}` : undefined;

  return (
    <Animated.View
      pointerEvents="none" // ponytail: no bloquea toques (en 0 está invisible); el contenido debajo queda tocable a través de ella
      accessibilityRole="image"
      accessibilityLabel={a11y}
      importantForAccessibility={summary ? 'yes' : 'no-hide-descendants'}
      style={[
        styles.strip,
        shadow.sm, // opacidad y elevación se sobreescriben con la animación
        { backgroundColor: withAlpha(c.surfaceElevated, 0.94), borderBottomColor: c.border },
        strip,
      ]}>
      <View style={styles.labels}>
        <Text style={[typography.caption, styles.kind, { color: c.text }]} numberOfLines={1}>
          {summary ? `${summary.label} · ${total}` : ''}
        </Text>
        <Text style={[typography.caption, styles.title, { color: c.textMuted }]} numberOfLines={1}>
          {summary?.title}
        </Text>
      </View>
      <Animated.View style={[styles.track, open]}>
        <View style={[styles.segments, { width: trackWidth }]}>
          {hasData ? (
            slices.map((s) => <View key={s.key} style={{ flex: s.total, backgroundColor: s.color }} />)
          ) : (
            <View style={{ flex: 1, backgroundColor: c.border }} />
          )}
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  strip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: BAR_HEIGHT,
    justifyContent: 'center',
    gap: space.sm - 2,
    paddingHorizontal: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  labels: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  kind: { fontWeight: '700', flexShrink: 0 },
  title: { flex: 1, textAlign: 'right' },
  track: { height: 12, borderRadius: 6, overflow: 'hidden' },
  segments: { height: 12, flexDirection: 'row', gap: 2 },
});
