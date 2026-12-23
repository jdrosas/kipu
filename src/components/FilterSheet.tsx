import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAccounts } from '@/accounts';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { FormGroup } from '@/components/Field';
import { PressableScale } from '@/components/PressableScale';
import { useCategories } from '@/categories';
import type { IconName } from '@/icons';
import { useTags } from '@/tags';
import { useTabBarSpace } from '@/tabBarSpace';
import { space, typography, useTheme } from '@/theme';
import { NO_FILTER, type TxFilter, type TxKind } from '@/transactions';

type Props = { initial: TxFilter; onApply: (f: TxFilter) => void; onClose: () => void };

const KINDS: { value: TxKind | null; label: string }[] = [
  { value: null, label: 'Todos' },
  { value: 'expense', label: 'Gastos' },
  { value: 'income', label: 'Ingresos' },
  { value: 'transfer', label: 'Transferencias' },
];

// Entra y sale con un fundido corto (reanimated aplica «reducir movimiento»). Al ser la raíz del componente, el
// fundido de salida corre aunque Movimientos lo desmonte de inmediato.
const ENTER = FadeIn.duration(160);
const EXIT = FadeOut.duration(120);

// Capa que cubre la pantalla de Movimientos (sin ventana nueva: abre al instante). Trabaja sobre un borrador:
// nada cambia en la lista hasta pulsar «Ver resultados».
export function FilterSheet({ initial, onApply, onClose }: Props) {
  const c = useTheme();
  const tabSpace = useTabBarSpace();
  const { top } = useSafeAreaInsets();
  const [draft, setDraft] = useState(initial);
  const accounts = useAccounts();
  const categories = useCategories();
  const tags = useTags();

  // El botón «atrás» de Android cierra el panel en vez de salir de la pantalla.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose]);

  const set = (patch: Partial<TxFilter>) => setDraft((d) => ({ ...d, ...patch }));

  // Al cambiar el tipo se descarta la categoría si ya no corresponde (p. ej. una de gasto al elegir ingresos).
  function pickKind(kind: TxKind | null) {
    setDraft((d) => {
      const cat = typeof d.categoryId === 'number' ? categories?.find((k) => k.id === d.categoryId) : undefined;
      const stale = kind === 'transfer' || (cat !== undefined && kind !== null && cat.kind !== kind);
      return { ...d, kind, categoryId: stale ? null : d.categoryId };
    });
  }

  const visibleCategories = (categories ?? []).filter((k) => !draft.kind || k.kind === draft.kind);

  return (
    <Animated.View entering={ENTER} exiting={EXIT} style={[StyleSheet.absoluteFill, { paddingTop: top, backgroundColor: c.background }]}>
      <View style={styles.header}>
        <Text style={[typography.title, { color: c.text }]}>Filtros</Text>
        <PressableScale onPress={onClose} accessibilityRole="button" accessibilityLabel="Cerrar filtros" style={styles.close}>
          <Ionicons name="close" size={26} color={c.text} />
        </PressableScale>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <FormGroup row index={0} label="Tipo">
          {KINDS.map((k) => (
            <Chip key={k.label} label={k.label} selected={draft.kind === k.value} onPress={() => pickKind(k.value)} />
          ))}
        </FormGroup>

        <FormGroup row index={1} label="Cuenta">
          <Chip label="Todas" selected={draft.accountId === null} onPress={() => set({ accountId: null })} />
          {accounts?.map((a) => (
            <Chip
              key={a.id}
              label={a.name}
              icon={a.icon as IconName}
              color={a.color}
              selected={draft.accountId === a.id}
              onPress={() => set({ accountId: a.id })}
            />
          ))}
        </FormGroup>

        {draft.kind !== 'transfer' && (
          <FormGroup row index={2} label="Categoría">
            <Chip label="Todas" selected={draft.categoryId === null} onPress={() => set({ categoryId: null })} />
            <Chip label="Sin categoría" selected={draft.categoryId === 'none'} onPress={() => set({ categoryId: 'none' })} />
            {visibleCategories.map((k) => (
              <Chip
                key={k.id}
                label={k.name}
                icon={k.icon as IconName}
                color={k.color}
                selected={draft.categoryId === k.id}
                onPress={() => set({ categoryId: k.id })}
              />
            ))}
          </FormGroup>
        )}

        {tags && tags.length > 0 && (
          <FormGroup row index={3} label="Etiqueta">
            <Chip label="Todas" selected={draft.tagId === null} onPress={() => set({ tagId: null })} />
            {tags.map((t) => (
              <Chip key={t.id} label={t.name} color={t.color} selected={draft.tagId === t.id} onPress={() => set({ tagId: t.id })} />
            ))}
          </FormGroup>
        )}
      </ScrollView>

      {/* La barra flotante de las pestañas queda por encima de esta capa: el pie se sube para no quedar tapado. */}
      <View style={[styles.footer, { backgroundColor: c.surface, borderTopColor: c.border, paddingBottom: space.md + tabSpace }]}>
        <View style={styles.half}>
          {/* «Limpiar» solo quita los criterios de este panel; el texto, el mes y el rango se manejan en la pantalla */}
          <Button
            label="Limpiar"
            variant="outline"
            onPress={() => setDraft({ ...NO_FILTER, text: draft.text, month: draft.month, range: draft.range })}
          />
        </View>
        <View style={styles.half}>
          <Button label="Ver resultados" onPress={() => onApply(draft)} />
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: space.sm, paddingHorizontal: space.md },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: space.md, paddingBottom: space.lg, gap: space.lg },
  footer: { flexDirection: 'row', gap: space.sm, padding: space.md, borderTopWidth: StyleSheet.hairlineWidth },
  half: { flex: 1 },
});
