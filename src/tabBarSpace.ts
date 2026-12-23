import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { space } from '@/theme';

export const TAB_BAR_HEIGHT = 64;
export const TAB_BAR_GAP = space.sm; // separación entre la barra flotante y el borde inferior (más el inset del sistema)

// Alto que ocupa la barra flotante desde el borde inferior de la pantalla. El contenido de las pestañas pasa por
// debajo de ella: úsalo como paddingBottom (más lo que haga falta, p. ej. FAB_SPACE) para que lo último no quede tapado.
export function useTabBarSpace() {
  const { bottom } = useSafeAreaInsets();
  return TAB_BAR_HEIGHT + TAB_BAR_GAP + bottom;
}
