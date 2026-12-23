import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAccounts } from '@/accounts';
import { AccountRow } from '@/components/AccountRow';
import { space, radius, useTheme } from '@/theme';

export default function Cuentas() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const accounts = useAccounts() ?? [];
  const active = accounts.filter((a) => a.archived === 0);
  const archived = accounts.filter((a) => a.archived === 1);
  const open = (id: number) => router.push({ pathname: '/cuenta', params: { id } });

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        {active.length === 0 && (
          <Text style={{ color: c.textMuted, textAlign: 'center', marginTop: space.lg }}>
            Aún no tienes cuentas. Crea la primera con el botón de abajo.
          </Text>
        )}
        {active.map((a) => (
          <AccountRow key={a.id} account={a} onPress={() => open(a.id)} />
        ))}

        {archived.length > 0 && (
          <>
            <Text style={[styles.section, { color: c.textMuted }]}>Archivadas</Text>
            {archived.map((a) => (
              <AccountRow key={a.id} account={a} onPress={() => open(a.id)} />
            ))}
          </>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: space.md + insets.bottom, backgroundColor: c.background }]}>
        <Pressable
          onPress={() => router.push('/cuenta')}
          accessibilityRole="button"
          style={[styles.button, { backgroundColor: c.primary }]}>
          <Text style={styles.buttonText}>Nueva cuenta</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: space.md, gap: space.sm },
  section: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', marginTop: space.md },
  footer: { paddingHorizontal: space.md, paddingTop: space.sm },
  button: { borderRadius: radius.md, paddingVertical: 14, alignItems: 'center' },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
