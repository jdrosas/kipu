import { router } from 'expo-router';
import { Text } from 'react-native';

import { useAccounts } from '@/accounts';
import { AccountRow } from '@/components/AccountRow';
import { ListScreen } from '@/components/ListScreen';
import { space, useTheme } from '@/theme';

export default function Cuentas() {
  const c = useTheme();
  const accounts = useAccounts() ?? [];
  const active = accounts.filter((a) => a.archived === 0);
  const archived = accounts.filter((a) => a.archived === 1);
  const open = (id: number) => router.push({ pathname: '/cuenta', params: { id } });

  return (
    <ListScreen actionLabel="Nueva cuenta" onAction={() => router.push('/cuenta')}>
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
          <Text style={{ color: c.textMuted, fontSize: 13, fontWeight: '700', textTransform: 'uppercase', marginTop: space.md }}>
            Archivadas
          </Text>
          {archived.map((a) => (
            <AccountRow key={a.id} account={a} onPress={() => open(a.id)} />
          ))}
        </>
      )}
    </ListScreen>
  );
}
