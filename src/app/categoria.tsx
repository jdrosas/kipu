import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { COLOR_PRESETS, withAlpha } from '@/color';
import { AmountField } from '@/components/AmountField';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { ColorPicker } from '@/components/ColorPicker';
import { Field, FormGroup } from '@/components/Field';
import { IconPicker } from '@/components/IconPicker';
import { ListScreen } from '@/components/ListScreen';
import {
  countCategoryMovements,
  deleteCategory,
  getCategory,
  saveCategory,
  type CategoryKind,
} from '@/categories';
import { showAlert } from '@/dialogs';
import { categoryIcons, DEFAULT_CATEGORY_ICON } from '@/icons';
import { space, typography, useTheme } from '@/theme';
import { useKeyboardScroll } from '@/useKeyboardScroll';

export default function Categoria() {
  const c = useTheme();
  const db = useSQLiteContext();
  const { ref: scrollRef, bottomSpace, onInputFocus, onInputBlur } = useKeyboardScroll();
  const { id, kind: kindParam } = useLocalSearchParams<{ id?: string; kind?: string }>();
  const categoryId = id ? Number(id) : undefined;

  // El tipo (gasto/ingreso) llega por parámetro al crear y no se puede cambiar después.
  const [kind, setKind] = useState<CategoryKind>(kindParam === 'income' ? 'income' : 'expense');
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<string>(DEFAULT_CATEGORY_ICON);
  const [color, setColor] = useState(COLOR_PRESETS[0]);
  const [budget, setBudget] = useState(0); // tope mensual en pesos; 0 = sin presupuesto
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!categoryId) return;
    getCategory(db, categoryId).then((k) => {
      if (!k) return router.back();
      setKind(k.kind);
      setName(k.name);
      setIcon(k.icon);
      setColor(k.color);
      setBudget(k.budget ?? 0);
    });
  }, [db, categoryId]);

  const nameError = name.trim() === '' ? 'Escribe un nombre.' : null;

  async function save() {
    setSubmitted(true);
    if (nameError) return;
    try {
      await saveCategory(db, { name: name.trim(), kind, color, icon, budget: kind === 'expense' && budget > 0 ? budget : null }, categoryId);
      router.back();
    } catch {
      showAlert('No se pudo guardar', 'Intenta de nuevo.');
    }
  }

  async function remove() {
    if (!categoryId) return;
    const n = await countCategoryMovements(db, categoryId);
    const effect =
      n === 0
        ? 'Esta acción no se puede deshacer.'
        : `${n === 1 ? '1 movimiento quedará' : `${n} movimientos quedarán`} sin categoría. Los movimientos no se borran.`;
    showAlert(`¿Eliminar «${name}»?`, effect, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteCategory(db, categoryId);
            router.back();
          } catch {
            showAlert('No se pudo eliminar', 'Intenta de nuevo.');
          }
        },
      },
    ]);
  }

  const isExpense = kind === 'expense';
  const kindColor = isExpense ? c.expense : c.income;

  return (
    <ListScreen scrollRef={scrollRef} bottomSpace={bottomSpace} actionLabel="Guardar" onAction={save}>
      <Stack.Screen options={{ title: categoryId ? 'Editar categoría' : 'Nueva categoría' }} />

      {/* El tipo no se puede cambiar aquí: se muestra como una etiqueta, no como un control. */}
      <View style={[styles.kind, { backgroundColor: withAlpha(kindColor, 0.134) }]}>
        <Text style={[typography.caption, { color: kindColor, fontWeight: '700' }]}>
          Categoría de {isExpense ? 'gastos' : 'ingresos'}
        </Text>
      </View>

      <Field
        index={0}
        label="Nombre"
        value={name}
        onChangeText={setName}
        placeholder={isExpense ? 'Ej: Mercado, Gimnasio…' : 'Ej: Freelance, Arriendos…'}
        maxLength={30}
        accessibilityLabel="Nombre de la categoría"
        error={submitted ? nameError : null}
      />

      <FormGroup index={1} label="Símbolo">
        <IconPicker icons={categoryIcons(kind)} value={icon} color={color} onChange={setIcon} />
      </FormGroup>

      <FormGroup index={2} label="Color">
        <ColorPicker value={color} onChange={setColor} onInputFocus={onInputFocus} onInputBlur={onInputBlur} />
      </FormGroup>

      {isExpense && (
        <>
          {/* pickAmount solo devuelve montos > 0, así que el tope siempre es un entero válido; «Quitar» lo deja vacío. */}
          <AmountField index={3} label="Presupuesto mensual (opcional)" amount={budget} color={c.expense} onChange={setBudget} />
          {budget > 0 && (
            <View style={styles.row}>
              <Chip label="Quitar presupuesto" icon="close-outline" selected={false} onPress={() => setBudget(0)} />
            </View>
          )}
        </>
      )}

      {categoryId && <Button label="Eliminar categoría" onPress={remove} variant="danger" />}
    </ListScreen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  kind: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: space.md, paddingVertical: space.xs + 2 },
});
