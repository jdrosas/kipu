import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { COLOR_PRESETS } from '@/color';
import { Button } from '@/components/Button';
import { ColorPicker } from '@/components/ColorPicker';
import { showAlert } from '@/dialogs';
import { deleteTag, getTag, saveTag, tagNameTaken } from '@/tags';
import { radius, space, useTheme } from '@/theme';
import { useKeyboardScroll } from '@/useKeyboardScroll';

export default function Etiqueta() {
  const c = useTheme();
  const db = useSQLiteContext();
  const { ref: scrollRef, bottomSpace, onInputFocus, onInputBlur } = useKeyboardScroll();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const tagId = id ? Number(id) : undefined;

  const [name, setName] = useState('');
  const [color, setColor] = useState(COLOR_PRESETS[2]);
  const [uses, setUses] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!tagId) return;
    getTag(db, tagId).then((t) => {
      if (!t) return router.back();
      setName(t.name);
      setColor(t.color);
      setUses(t.uses);
    });
  }, [db, tagId]);

  async function save() {
    const clean = name.trim();
    if (clean === '') return setError('Escribe un nombre.');
    try {
      if (await tagNameTaken(db, clean, tagId)) return setError('Ya existe una etiqueta con ese nombre.');
      await saveTag(db, { name: clean, color }, tagId);
      router.back();
    } catch {
      showAlert('No se pudo guardar', 'Intenta de nuevo.');
    }
  }

  function remove() {
    if (!tagId) return;
    const effect =
      uses === 0
        ? 'Esta acción no se puede deshacer.'
        : `Se quitará de ${uses === 1 ? '1 movimiento' : `${uses} movimientos`}. Los movimientos no se borran.`;
    showAlert(`¿Eliminar «${name}»?`, effect, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteTag(db, tagId);
            router.back();
          } catch {
            showAlert('No se pudo eliminar', 'Intenta de nuevo.');
          }
        },
      },
    ]);
  }

  return (
    <ScrollView
      ref={scrollRef}
      contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}
      keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: tagId ? 'Editar etiqueta' : 'Nueva etiqueta' }} />

      <Text style={[styles.label, { color: c.textMuted }]}>Nombre</Text>
      <TextInput
        value={name}
        onChangeText={(t) => {
          setName(t);
          setError(null);
        }}
        placeholder="Ej: Viaje, Regalos, Trabajo…"
        placeholderTextColor={c.textMuted}
        maxLength={24}
        accessibilityLabel="Nombre de la etiqueta"
        style={[styles.input, { backgroundColor: c.surface, borderColor: c.border, color: c.text }]}
      />
      {error && <Text style={{ color: c.expense }}>{error}</Text>}

      <Text style={[styles.label, { color: c.textMuted }]}>Color</Text>
      <ColorPicker value={color} onChange={setColor} onInputFocus={onInputFocus} onInputBlur={onInputBlur} />

      <View style={styles.actions}>
        <Button label="Guardar" onPress={save} />
        {tagId && <Button label="Eliminar etiqueta" onPress={remove} variant="danger" />}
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
