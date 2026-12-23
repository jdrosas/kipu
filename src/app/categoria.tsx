import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { COLOR_PRESETS } from '@/color';
import { Button } from '@/components/Button';
import { ColorPicker } from '@/components/ColorPicker';
import { IconPicker } from '@/components/IconPicker';
import {
  countCategoryMovements,
  deleteCategory,
  getCategory,
  saveCategory,
  type CategoryKind,
} from '@/categories';
import { showAlert } from '@/dialogs';
import { categoryIcons, DEFAULT_CATEGORY_ICON } from '@/icons';
import { radius, space, useTheme } from '@/theme';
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
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!categoryId) return;
    getCategory(db, categoryId).then((k) => {
      if (!k) return router.back();
      setKind(k.kind);
      setName(k.name);
      setIcon(k.icon);
      setColor(k.color);
    });
  }, [db, categoryId]);

  const nameError = name.trim() === '' ? 'Escribe un nombre.' : null;

  async function save() {
    setSubmitted(true);
    if (nameError) return;
    try {
      await saveCategory(db, { name: name.trim(), kind, color, icon }, categoryId);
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

  return (
    <ScrollView
      ref={scrollRef}
      contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}
      keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: categoryId ? 'Editar categoría' : 'Nueva categoría' }} />

      <Text style={{ color: isExpense ? c.expense : c.income, fontWeight: '700' }}>
        Categoría de {isExpense ? 'gastos' : 'ingresos'}
      </Text>

      <Text style={[styles.label, { color: c.textMuted }]}>Nombre</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder={isExpense ? 'Ej: Mercado, Gimnasio…' : 'Ej: Freelance, Arriendos…'}
        placeholderTextColor={c.textMuted}
        maxLength={30}
        accessibilityLabel="Nombre de la categoría"
        style={[styles.input, { backgroundColor: c.surface, borderColor: c.border, color: c.text }]}
      />
      {submitted && nameError && <Text style={{ color: c.expense }}>{nameError}</Text>}

      <Text style={[styles.label, { color: c.textMuted }]}>Símbolo</Text>
      <IconPicker icons={categoryIcons(kind)} value={icon} color={color} onChange={setIcon} />

      <Text style={[styles.label, { color: c.textMuted }]}>Color</Text>
      <ColorPicker value={color} onChange={setColor} onInputFocus={onInputFocus} onInputBlur={onInputBlur} />

      <View style={styles.actions}>
        <Button label="Guardar" onPress={save} />
        {categoryId && <Button label="Eliminar categoría" onPress={remove} variant="danger" />}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.md, gap: space.sm },
  label: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', marginTop: space.sm },
  input: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 12, fontSize: 16 },
  actions: { gap: space.sm, marginTop: space.md },
});
