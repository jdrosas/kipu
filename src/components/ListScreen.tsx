import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { space, useTheme } from '@/theme';

type Props = {
  header?: ReactNode; // fijo arriba, no se desplaza (por ejemplo un selector Gastos/Ingresos)
  children: ReactNode;
  actionLabel: string;
  onAction: () => void;
  // Solo formularios: ref del scroll y espacio inferior que deja useKeyboardScroll (el teclado se dibuja encima).
  scrollRef?: (instance: ScrollViewInstance | null) => void;
  bottomSpace?: number;
};

// Pantalla de lista o formulario: contenido que se desplaza + botón de acción fijo abajo (siempre visible).
export function ListScreen({ header, children, actionLabel, onAction, scrollRef, bottomSpace }: Props) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const form = bottomSpace !== undefined; // los formularios separan más sus bloques que las filas de una lista

  return (
    <View style={styles.screen}>
      {header}
      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, form && styles.form, form && { paddingBottom: bottomSpace }]}>
        {children}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: space.md + insets.bottom, backgroundColor: c.surface, borderTopColor: c.border }]}>
        <Button label={actionLabel} onPress={onAction} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: space.md, gap: space.sm },
  form: { gap: space.md },
  footer: { paddingHorizontal: space.md, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth },
});
