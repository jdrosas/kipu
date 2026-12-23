import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Account } from '@/accounts';
import { Chip } from '@/components/Chip';
import type { IconName } from '@/icons';
import { useTabBarSpace } from '@/tabBarSpace';
import { space, useTheme } from '@/theme';

type Props = {
  accounts: Account[]; // solo las activas
  selectedId: number | null; // null = Total
  onSelect: (id: number | null) => void;
  onClose: () => void;
};

// Capa a pantalla completa (mismo patrón que FilterSheet) para elegir qué cuenta ve Inicio. Elegir cierra.
export function AccountSelector({ accounts, selectedId, onSelect, onClose }: Props) {
  const c = useTheme();
  const tabSpace = useTabBarSpace();

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose]);

  return (
    <SafeAreaView edges={['top']} style={[StyleSheet.absoluteFill, { backgroundColor: c.background }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: c.text }]}>Cuenta</Text>
        <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Cerrar selector de cuenta">
          <Ionicons name="close" size={26} color={c.text} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={[styles.chips, { paddingBottom: tabSpace + space.md }]}>
        <Chip label="Total" icon="albums-outline" selected={selectedId === null} onPress={() => onSelect(null)} />
        {accounts.map((a) => (
          <Chip
            key={a.id}
            label={a.name}
            icon={a.icon as IconName}
            color={a.color}
            selected={selectedId === a.id}
            onPress={() => onSelect(a.id)}
          />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: space.md },
  title: { fontSize: 28, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingHorizontal: space.md },
});
