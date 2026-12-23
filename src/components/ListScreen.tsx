import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { space, useTheme } from '@/theme';

type Props = {
  header?: ReactNode; // fijo arriba, no se desplaza (por ejemplo un selector Gastos/Ingresos)
  children: ReactNode;
  actionLabel: string;
  onAction: () => void;
};

// Pantalla de lista: contenido que se desplaza + botón de acción fijo abajo.
export function ListScreen({ header, children, actionLabel, onAction }: Props) {
  const c = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.screen}>
      {header}
      <ScrollView contentContainerStyle={styles.content}>{children}</ScrollView>
      <View style={[styles.footer, { paddingBottom: space.md + insets.bottom, backgroundColor: c.background }]}>
        <Button label={actionLabel} onPress={onAction} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: space.md, gap: space.sm },
  footer: { paddingHorizontal: space.md, paddingTop: space.sm },
});
