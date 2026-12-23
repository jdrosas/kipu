import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { withAlpha } from '@/color';
import { radius } from '@/theme';

type Props = {
  progress: number; // 0 a 1; un valor mayor (gasto por encima del tope) llena la barra y uno inválido se ve vacío
  color: string; // hex #RRGGBB; el fondo es el mismo color atenuado
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

// Barra de progreso hecha con dos vistas (sin reanimated): la usan presupuestos y metas.
export function ProgressBar({ progress, color, accessibilityLabel, style }: Props) {
  const ratio = Number.isFinite(progress) ? Math.min(Math.max(progress, 0), 1) : 0;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(ratio * 100) }}
      style={[styles.track, { backgroundColor: withAlpha(color, 0.2) }, style]}>
      <View style={[styles.fill, { width: `${ratio * 100}%`, backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 8, borderRadius: radius.md, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.md },
});
