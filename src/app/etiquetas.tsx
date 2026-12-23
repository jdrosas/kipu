import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ListScreen } from '@/components/ListScreen';
import { useTags, type Tag } from '@/tags';
import { radius, space, useTheme } from '@/theme';

function TagRow({ tag: t }: { tag: Tag }) {
  const c = useTheme();
  const uses = t.uses === 1 ? '1 movimiento' : `${t.uses} movimientos`;
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/etiqueta', params: { id: t.id } })}
      accessibilityRole="button"
      accessibilityLabel={`Etiqueta ${t.name}, ${uses}`}
      style={[styles.row, { backgroundColor: c.surface, borderColor: c.border }]}>
      <View style={[styles.dot, { backgroundColor: t.color }]} />
      <Text style={[styles.name, { color: c.text }]} numberOfLines={1}>
        {t.name}
      </Text>
      <Text style={{ color: c.textMuted, fontSize: 13 }}>{uses}</Text>
    </Pressable>
  );
}

export default function Etiquetas() {
  const c = useTheme();
  const tags = useTags() ?? [];

  return (
    <ListScreen actionLabel="Nueva etiqueta" onAction={() => router.push('/etiqueta')}>
      {tags.length === 0 && (
        <Text style={{ color: c.textMuted, textAlign: 'center', marginTop: space.lg }}>
          Las etiquetas sirven para agrupar movimientos sin importar su categoría (por ejemplo «Viaje» o «Regalos»).
          Crea la primera con el botón de abajo.
        </Text>
      )}
      {tags.map((t) => (
        <TagRow key={t.id} tag={t} />
      ))}
    </ListScreen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  dot: { width: 20, height: 20, borderRadius: 10 },
  name: { flex: 1, fontSize: 16, fontWeight: '600' },
});
