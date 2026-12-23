import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { ListScreen } from '@/components/ListScreen';
import { useTags, type Tag } from '@/tags';
import { space, typography, useTheme } from '@/theme';

function TagRow({ tag: t }: { tag: Tag }) {
  const c = useTheme();
  const uses = t.uses === 1 ? '1 movimiento' : `${t.uses} movimientos`;
  return (
    <Card
      onPress={() => router.push({ pathname: '/etiqueta', params: { id: t.id } })}
      accessibilityLabel={`Etiqueta ${t.name}, ${uses}`}
      style={styles.row}>
      <View style={[styles.dot, { backgroundColor: t.color }]} />
      <Text style={[styles.name, { color: c.text }]} numberOfLines={1}>
        {t.name}
      </Text>
      <Text style={[typography.caption, { color: c.textMuted }]}>{uses}</Text>
    </Card>
  );
}

export default function Etiquetas() {
  const tags = useTags() ?? [];

  return (
    <ListScreen actionLabel="Nueva etiqueta" onAction={() => router.push('/etiqueta')}>
      {tags.length === 0 && (
        <EmptyState
          icon="pricetag-outline"
          text="Las etiquetas sirven para agrupar movimientos sin importar su categoría (por ejemplo «Viaje» o «Regalos»). Crea la primera con el botón de abajo."
        />
      )}
      {tags.map((t) => (
        <TagRow key={t.id} tag={t} />
      ))}
    </ListScreen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm + 4, minHeight: 56 },
  dot: { width: 20, height: 20, borderRadius: 10 },
  name: { ...typography.body, flex: 1, fontWeight: '600' },
});
