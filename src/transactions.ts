import type { SQLiteDatabase } from 'expo-sqlite';

import { monthRange } from '@/format';

export type TxKind = 'expense' | 'income' | 'transfer';

export type TxTag = { name: string; color: string };

// Una fila de la lista de movimientos, con los nombres de cuenta/categoría ya unidos.
export type TxItem = {
  id: number;
  kind: TxKind;
  amount: number;
  date: string;
  note: string;
  account_name: string;
  to_account_name: string | null;
  category_name: string | null;
  category_color: string | null;
  category_icon: string | null;
  tags: TxTag[];
};

type TxRaw = Omit<TxItem, 'tags'> & { tags: string | null };

const LIST_SQL = `
  SELECT t.id, t.kind, t.amount, t.date, t.note,
    a.name AS account_name, ta.name AS to_account_name,
    c.name AS category_name, c.color AS category_color, c.icon AS category_icon,
    (SELECT json_group_array(json_object('name', g.name, 'color', g.color))
       FROM transaction_tags tt JOIN tags g ON g.id = tt.tag_id
      WHERE tt.transaction_id = t.id) AS tags
  FROM transactions t
  JOIN accounts a ON a.id = t.account_id
  LEFT JOIN accounts ta ON ta.id = t.to_account_id
  LEFT JOIN categories c ON c.id = t.category_id`;

// Lo más reciente primero. `limit` permite cargar por tandas (usa el índice idx_tx_date).
export async function getTransactions(db: SQLiteDatabase, limit: number): Promise<TxItem[]> {
  const rows = await db.getAllAsync<TxRaw>(`${LIST_SQL} ORDER BY t.date DESC, t.id DESC LIMIT ?`, limit);
  // `tags` lo genera nuestra propia consulta, siempre es un JSON válido.
  return rows.map((r) => ({ ...r, tags: r.tags ? (JSON.parse(r.tags) as TxTag[]) : [] }));
}

// Los datos de un movimiento tal como los edita el formulario.
export type TxForm = {
  kind: TxKind;
  amount: number;
  account_id: number;
  to_account_id: number | null;
  category_id: number | null;
  date: string;
  note: string;
  tag_ids: number[];
};

export async function getTransactionForm(db: SQLiteDatabase, id: number): Promise<TxForm | null> {
  const t = await db.getFirstAsync<Omit<TxForm, 'tag_ids'>>(
    'SELECT kind, amount, account_id, to_account_id, category_id, date, note FROM transactions WHERE id = ?',
    id,
  );
  if (!t) return null;
  const tags = await db.getAllAsync<{ tag_id: number }>('SELECT tag_id FROM transaction_tags WHERE transaction_id = ?', id);
  return { ...t, tag_ids: tags.map((r) => r.tag_id) };
}

// Guarda el movimiento y sus etiquetas en UNA transacción: o se guarda todo o no se guarda nada.
export async function saveTransaction(db: SQLiteDatabase, input: TxForm, id?: number) {
  const isTransfer = input.kind === 'transfer';
  const toAccount = isTransfer ? input.to_account_id : null; // solo las transferencias tienen destino
  const category = isTransfer ? null : input.category_id; // y no tienen categoría

  await db.withTransactionAsync(async () => {
    let txId = id;
    if (id) {
      await db.runAsync(
        'UPDATE transactions SET kind = ?, amount = ?, account_id = ?, to_account_id = ?, category_id = ?, date = ?, note = ? WHERE id = ?',
        input.kind, input.amount, input.account_id, toAccount, category, input.date, input.note, id,
      );
      await db.runAsync('DELETE FROM transaction_tags WHERE transaction_id = ?', id);
    } else {
      const res = await db.runAsync(
        'INSERT INTO transactions (kind, amount, account_id, to_account_id, category_id, date, note) VALUES (?, ?, ?, ?, ?, ?, ?)',
        input.kind, input.amount, input.account_id, toAccount, category, input.date, input.note,
      );
      txId = res.lastInsertRowId;
    }
    for (const tagId of new Set(input.tag_ids)) {
      await db.runAsync('INSERT INTO transaction_tags (transaction_id, tag_id) VALUES (?, ?)', txId!, tagId);
    }
  });
}

// Las etiquetas del movimiento se borran solas (ON DELETE CASCADE).
export const deleteTransaction = (db: SQLiteDatabase, id: number) =>
  db.runAsync('DELETE FROM transactions WHERE id = ?', id);

// Ingresos y gastos de un mes (offset 0 = el actual). Las transferencias NO cuentan: solo mueven dinero entre tus cuentas.
// El rango sobre `date` usa el índice idx_tx_date.
const MONTH_SQL = `
  SELECT
    COALESCE(SUM(CASE WHEN kind = 'income' THEN amount END), 0) AS income,
    COALESCE(SUM(CASE WHEN kind = 'expense' THEN amount END), 0) AS expense
  FROM transactions
  WHERE date >= ? AND date < ?`;

export async function getMonthSummary(db: SQLiteDatabase, offset = 0) {
  const { start, end } = monthRange(offset);
  const row = await db.getFirstAsync<{ income: number; expense: number }>(MONTH_SQL, start, end);
  return { income: row?.income ?? 0, expense: row?.expense ?? 0 };
}

export const getRecentTransactions = (db: SQLiteDatabase) => getTransactions(db, 5);
