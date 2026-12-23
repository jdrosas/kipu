import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import { COLOR_PRESETS } from '@/color';
import { Button } from '@/components/Button';
import { ColorPicker } from '@/components/ColorPicker';
import { Field, FormGroup } from '@/components/Field';
import { ListScreen } from '@/components/ListScreen';
import { showAlert } from '@/dialogs';
import { deleteTag, getTag, saveTag, tagNameTaken } from '@/tags';
import { useKeyboardScroll } from '@/useKeyboardScroll';

export default function Etiqueta() {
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
    <ListScreen scrollRef={scrollRef} bottomSpace={bottomSpace} actionLabel="Guardar" onAction={save}>
      <Stack.Screen options={{ title: tagId ? 'Editar etiqueta' : 'Nueva etiqueta' }} />

      <Field
        index={0}
        label="Nombre"
        value={name}
        onChangeText={(t) => {
          setName(t);
          setError(null);
        }}
        placeholder="Ej: Viaje, Regalos, Trabajo…"
        maxLength={24}
        accessibilityLabel="Nombre de la etiqueta"
        error={error}
      />

      <FormGroup index={1} label="Color">
        <ColorPicker value={color} onChange={setColor} onInputFocus={onInputFocus} onInputBlur={onInputBlur} />
      </FormGroup>

      {tagId && <Button label="Eliminar etiqueta" onPress={remove} variant="danger" />}
    </ListScreen>
  );
}
