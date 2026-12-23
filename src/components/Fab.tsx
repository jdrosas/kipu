import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet } from 'react-native';

import { useTabBarSpace } from '@/tabBarSpace';
import { shadow, space, useTheme } from '@/theme';

const SIZE = 56;
// Espacio que el contenido debe reservar (además del de la barra) para que el botón no tape la última fila.
export const FAB_SPACE = SIZE + space.md * 2;

// Botón flotante «+» en la esquina inferior derecha, por encima de la barra flotante.
// ponytail: solo se monta en pestañas (Inicio y Movimientos), así que siempre se eleva sobre la barra;
// si algún día va en una pantalla sin barra, hará falta un parámetro.
export function Fab({ onPress, label }: { onPress: () => void; label: string }) {
  const c = useTheme();
  const tabSpace = useTabBarSpace();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.fab, shadow.md, { backgroundColor: c.primary, bottom: tabSpace + space.md }]}>
      <Ionicons name="add" size={30} color={c.onPrimary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: space.md,
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
