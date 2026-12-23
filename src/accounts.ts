import type Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useState } from 'react';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

// Símbolos que el usuario puede elegir para una cuenta (nombres de Ionicons).
export const ACCOUNT_ICONS = [
  'cash-outline', 'wallet-outline', 'card-outline', 'business-outline', 'briefcase-outline', 'storefront-outline',
  'home-outline', 'car-outline', 'bus-outline', 'bicycle-outline', 'airplane-outline', 'cart-outline',
  'bag-handle-outline', 'gift-outline', 'restaurant-outline', 'cafe-outline', 'heart-outline', 'medkit-outline',
  'school-outline', 'game-controller-outline', 'phone-portrait-outline', 'construct-outline', 'flash-outline', 'paw-outline',
  'people-outline', 'umbrella-outline', 'shield-checkmark-outline', 'trending-up-outline', 'diamond-outline',
] as const satisfies readonly IconName[];

export const DEFAULT_ACCOUNT_ICON: IconName = 'wallet-outline';

export type Account = {
  id: number;
  name: string;
  color: string;
  icon: string;
  initial_balance: number;
  archived: number;
  balance: number;
};

// El saldo se calcula aquí, no se guarda: así nunca se desincroniza de los movimientos.
// Usa los índices idx_tx_account e idx_tx_to_account.
const SELECT_WITH_BALANCE = `
  SELECT a.id, a.name, a.color, a.icon, a.initial_balance, a.archived,
    a.initial_balance
    + COALESCE((SELECT SUM(amount) FROM transactions WHERE account_id = a.id AND kind = 'income'), 0)
    - COALESCE((SELECT SUM(amount) FROM transactions WHERE account_id = a.id AND kind IN ('expense', 'transfer')), 0)
    + COALESCE((SELECT SUM(amount) FROM transactions WHERE to_account_id = a.id AND kind = 'transfer'), 0)
    AS balance
  FROM accounts a`;

export const getAccounts = (db: SQLiteDatabase) =>
  db.getAllAsync<Account>(`${SELECT_WITH_BALANCE} ORDER BY a.archived, a.id`);

export const getAccount = (db: SQLiteDatabase, id: number) =>
  db.getFirstAsync<Account>(`${SELECT_WITH_BALANCE} WHERE a.id = ?`, id);

export type AccountInput = { name: string; icon: string; color: string; initial_balance: number };

export async function saveAccount(db: SQLiteDatabase, input: AccountInput, id?: number) {
  if (id) {
    await db.runAsync(
      'UPDATE accounts SET name = ?, color = ?, icon = ?, initial_balance = ? WHERE id = ?',
      input.name, input.color, input.icon, input.initial_balance, id,
    );
  } else {
    await db.runAsync(
      'INSERT INTO accounts (name, color, icon, initial_balance) VALUES (?, ?, ?, ?)',
      input.name, input.color, input.icon, input.initial_balance,
    );
  }
}

// Se archiva en vez de borrar: los movimientos de la cuenta se conservan.
export const setArchived = (db: SQLiteDatabase, id: number, archived: boolean) =>
  db.runAsync('UPDATE accounts SET archived = ? WHERE id = ?', archived ? 1 : 0, id);

// Devuelve las cuentas y las vuelve a leer cada vez que la pantalla recupera el foco
// (por ejemplo, al volver del formulario). `null` = todavía cargando.
export function useAccounts() {
  const db = useSQLiteContext();
  const [accounts, setAccounts] = useState<Account[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      getAccounts(db).then((a) => alive && setAccounts(a));
      return () => {
        alive = false;
      };
    }, [db]),
  );

  return accounts;
}
