import { useEffect, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { withAlpha } from '@/color';
import { dismissDialog } from '@/dialogs';
import { radius, shadow, space, spring, typography, useTheme } from '@/theme';

export type Close = (after?: () => void) => void;

const LEAVE_MS = 120;
const SLIDE = 360; // hoja inferior: recorrido de la entrada (px); con el fundido basta para que parezca subir desde el borde

type Props = {
  wide?: boolean; // calendario: un poco más ancho para que los 7 días lleguen a 44 px
  bottom?: boolean; // hoja anclada abajo (calculadora): sube desde el borde inferior y respeta la barra de navegación
  onBack: (close: Close) => void; // botón atrás o toque en el fondo
  children: (close: Close) => ReactNode;
};

// Contenedor común de los diálogos propios: un <Modal> transparente (cubre todo, incluida la barra flotante y los
// formularios modales; el botón atrás llega por onRequestClose), fondo oscurecido con fundido y tarjeta con
// fundido + escala con resorte (con `bottom`: hoja pegada abajo que sube con el mismo resorte). Reanimated respeta
// «reducir movimiento» (salta directo al final).
export function DialogShell({ wide, bottom, onBack, children }: Props) {
  const c = useTheme();
  const { bottom: inset } = useSafeAreaInsets();
  const fade = useSharedValue(0);
  const pop = useSharedValue(0);
  useEffect(() => {
    fade.set(withTiming(1, { duration: 160 }));
    pop.set(withSpring(1, spring));
  }, [fade, pop]);

  const backdrop = useAnimatedStyle(() => ({ opacity: fade.get() }));
  const card = useAnimatedStyle(() => ({
    opacity: fade.get(),
    // El resorte rebasa un poco el 1: en la hoja se recorta a 0 para no despegarla del borde inferior.
    transform: bottom ? [{ translateY: Math.max(0, 1 - pop.get()) * SLIDE }] : [{ scale: 0.94 + 0.06 * pop.get() }],
  }));

  // Cierra con un fundido corto y solo entonces saca el diálogo de la cola y ejecuta `after` (como Alert: el onPress
  // corre ya sin el diálogo). Ignora toques repetidos mientras se cierra.
  const closing = useSharedValue(false);
  const close: Close = (after) => {
    if (closing.get()) return;
    closing.set(true);
    fade.set(withTiming(0, { duration: LEAVE_MS }));
    // ponytail: setTimeout y no el callback de la animación; con «reducir movimiento» el callback no es fiable.
    setTimeout(() => {
      dismissDialog();
      after?.();
    }, LEAVE_MS);
  };
  const back = () => onBack(close);

  return (
    <Modal transparent statusBarTranslucent navigationBarTranslucent animationType="none" onRequestClose={back}>
      <View style={[styles.root, bottom && styles.rootBottom]}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha('#000000', 0.5) }, backdrop]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={back} accessibilityLabel="Cerrar" />
        </Animated.View>
        <Animated.View
          style={[
            styles.card,
            shadow.md,
            bottom
              ? [styles.sheet, { paddingBottom: space.md + inset }]
              : { maxWidth: wide ? 380 : 340, padding: wide ? space.md : space.lg },
            { backgroundColor: c.surfaceElevated },
            card,
          ]}>
          {children(close)}
        </Animated.View>
      </View>
    </Modal>
  );
}

// Botón de texto de los diálogos (área táctil de 44 px como mínimo).
export function DialogButton({
  label,
  color,
  bold,
  onPress,
}: {
  label: string;
  color: string;
  bold?: boolean;
  onPress: () => void;
}) {
  const c = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.button, pressed && { backgroundColor: c.primarySoft }]}>
      <Text style={[typography.body, { color, fontWeight: bold ? '700' : '600' }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.sm },
  card: { width: '100%', borderRadius: radius.lg },
  rootBottom: { justifyContent: 'flex-end', paddingHorizontal: 0 },
  // Solo las esquinas superiores redondeadas; en pantallas anchas la hoja se queda en 480 px, centrada.
  sheet: {
    maxWidth: 480,
    alignSelf: 'center',
    padding: space.md,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  button: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
