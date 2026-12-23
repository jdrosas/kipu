import type { SQLiteDatabase } from 'expo-sqlite';

import { useFocusQuery } from '@/useFocusQuery';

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
export const SELECT_WITH_BALANCE = `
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

// `null` = todavía cargando.
export const useAccounts = () => useFocusQuery(getAccounts);
