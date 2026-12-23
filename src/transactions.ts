import type { SQLiteDatabase } from 'expo-sqlite';

import { monthRange } from '@/format';
import { advanceSchedule } from '@/schedules';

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

// Rango de fechas [start, end) con end EXCLUSIVO (igual que monthRange/rangeOf). `label` es solo para mostrarlo.
export type TxRange = { start: string; end: string; label: string };

// Filtros de la lista de movimientos. `null` = sin filtrar por ese criterio.
export type TxFilter = {
  text: string; // se busca en el comentario
  month: number | null; // desplazamiento de mes (0 = el actual); null = todo el tiempo
  range: TxRange | null; // rango arbitrario (viene de Inicio); si existe, manda sobre `month`
  kind: TxKind | null;
  accountId: number | null; // en una transferencia coincide tanto la cuenta de origen como la de destino
  categoryId: number | 'none' | null; // 'none' (centinela) = sin categoría, igual que «Sin categoría» en Inicio
  tagId: number | null;
};

export const NO_FILTER: TxFilter = { text: '', month: null, range: null, kind: null, accountId: null, categoryId: null, tagId: null };

// Cuántos criterios del panel «Filtros» están activos (el texto y el mes tienen su propio control en pantalla).
export const panelFilterCount = (f: TxFilter) =>
  [f.kind, f.accountId, f.categoryId, f.tagId].filter((v) => v !== null).length;

export const hasFilter = (f: TxFilter) => f.text.trim() !== '' || f.month !== null || f.range !== null || panelFilterCount(f) > 0;

// Todo va con parámetros (?): lo que escribe el usuario nunca se concatena en el SQL.
function buildWhere(f: TxFilter) {
  const conds: string[] = [];
  const params: (string | number)[] = [];

  // El rango propio manda sobre el mes. Ambos filtran `date` con [start, end), lo que usa el índice idx_tx_date.
  const dates = f.range ?? (f.month !== null ? monthRange(f.month) : null);
  if (dates) {
    conds.push('t.date >= ? AND t.date < ?');
    params.push(dates.start, dates.end);
  }
  const text = f.text.trim();
  if (text) {
    // ponytail: LIKE ignora mayúsculas solo en ASCII (no en ñ/tildes); suficiente para buscar en comentarios
    conds.push("t.note LIKE ? ESCAPE '\\'");
    params.push(`%${text.replace(/[\\%_]/g, '\\$&')}%`); // % y _ escritos por el usuario se buscan tal cual
  }
  if (f.kind) {
    conds.push('t.kind = ?');
    params.push(f.kind);
  }
  if (f.accountId !== null) {
    // El destino solo cuenta en transferencias: un gasto/ingreso nunca coincide por to_account_id (como en Inicio).
    conds.push("(t.account_id = ? OR (t.kind = 'transfer' AND t.to_account_id = ?))");
    params.push(f.accountId, f.accountId);
  }
  if (f.categoryId === 'none') conds.push("t.category_id IS NULL AND t.kind <> 'transfer'");
  else if (f.categoryId !== null) {
    conds.push('t.category_id = ?');
    params.push(f.categoryId);
  }
  if (f.tagId !== null) {
    conds.push('EXISTS (SELECT 1 FROM transaction_tags x WHERE x.transaction_id = t.id AND x.tag_id = ?)');
    params.push(f.tagId);
  }
  return { where: conds.length ? `WHERE ${conds.join(' AND ')}` : '', params };
}

// Cantidad, ingresos y gastos del resultado de un filtro (las transferencias no suman a ingresos ni gastos).
export async function getFilterSummary(db: SQLiteDatabase, filter: TxFilter) {
  const { where, params } = buildWhere(filter);
  const row = await db.getFirstAsync<{ count: number; income: number; expense: number }>(
    `SELECT COUNT(*) AS count,
       COALESCE(SUM(CASE WHEN t.kind = 'income' THEN t.amount END), 0) AS income,
       COALESCE(SUM(CASE WHEN t.kind = 'expense' THEN t.amount END), 0) AS expense
     FROM transactions t ${where}`,
    params,
  );
  return { count: row?.count ?? 0, income: row?.income ?? 0, expense: row?.expense ?? 0 };
}

// Lo más reciente primero. `limit` permite cargar por tandas (usa el índice idx_tx_date).
export async function getTransactions(db: SQLiteDatabase, limit: number, filter: TxFilter = NO_FILTER): Promise<TxItem[]> {
  const { where, params } = buildWhere(filter);
  const rows = await db.getAllAsync<TxRaw>(`${LIST_SQL} ${where} ORDER BY t.date DESC, t.id DESC LIMIT ?`, [...params, limit]);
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
// Si viene de un pago habitual (`scheduleId`), el pago avanza a su siguiente fecha en esa misma transacción.
export async function saveTransaction(db: SQLiteDatabase, input: TxForm, id?: number, scheduleId?: number) {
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
    if (scheduleId) await advanceSchedule(db, scheduleId);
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
