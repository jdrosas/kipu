import { router } from 'expo-router';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { SectionList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Fab } from '@/components/Fab';
import { TransactionRow } from '@/components/TransactionRow';
import { dayLabel } from '@/format';
import { space, useTheme } from '@/theme';
import { getTransactions, type TxItem } from '@/transactions';
import { useFocusQuery } from '@/useFocusQuery';

const PAGE = 50; // se cargan 50 movimientos y, al llegar al final de la lista, 50 más

type Section = { title: string; data: TxItem[] };

// La consulta ya viene ordenada por fecha, así que basta con cortar cuando cambia el día.
function groupByDay(items: TxItem[]): Section[] {
  const sections: Section[] = [];
  for (const t of items) {
    const last = sections[sections.length - 1];
    if (last && last.data[0].date === t.date) last.data.push(t);
    else sections.push({ title: dayLabel(t.date), data: [t] });
  }
  return sections;
}

export default function Movimientos() {
  const c = useTheme();
  const [limit, setLimit] = useState(PAGE);
  const query = useCallback((db: SQLiteDatabase) => getTransactions(db, limit), [limit]);
  const items = useFocusQuery(query); // se vuelve a leer al volver del formulario
  const sections = groupByDay(items ?? []);

  // Si llegaron tantos como pedimos, probablemente hay más.
  const loadMore = () => items && items.length >= limit && setLimit((l) => l + PAGE);

  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: c.background }]}>
      <Text style={[styles.title, { color: c.text }]}>Movimientos</Text>

      <SectionList
        sections={sections}
        keyExtractor={(t) => String(t.id)}
        renderItem={({ item }) => (
          <TransactionRow item={item} onPress={() => router.push({ pathname: '/movimiento', params: { id: item.id } })} />
        )}
        renderSectionHeader={({ section }) => (
          <Text style={[styles.day, { color: c.textMuted, backgroundColor: c.background }]}>{section.title}</Text>
        )}
        ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
        stickySectionHeadersEnabled={false}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          items ? (
            <Text style={{ color: c.textMuted, textAlign: 'center', marginTop: space.xl }}>
              Aún no tienes movimientos. Toca el botón + para registrar el primero.
            </Text>
          ) : undefined
        }
      />

      <Fab label="Nuevo movimiento" onPress={() => router.push('/movimiento')} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  title: { fontSize: 28, fontWeight: '700', paddingHorizontal: space.md, paddingTop: space.md },
  list: { paddingHorizontal: space.md, paddingBottom: 96 }, // espacio para que el botón + no tape el último movimiento
  day: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', paddingTop: space.md, paddingBottom: space.sm },
});
