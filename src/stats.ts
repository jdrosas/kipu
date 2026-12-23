import type { SQLiteDatabase } from 'expo-sqlite';

import { monthLabel, monthRange, monthShort, yearRange } from '@/format';

// Las transferencias no cuentan en ningún gráfico: solo mueven dinero entre tus cuentas.

export type MonthTotals = { label: string; short: string; income: number; expense: number };

// Ingresos y gastos de cada uno de los últimos `months` meses (el actual incluido), ya agregados por SQL.
// Los meses sin movimientos salen con 0 para que el gráfico no tenga huecos.
export async function getMonthlyTotals(db: SQLiteDatabase, months: number): Promise<MonthTotals[]> {
  const first = -(months - 1);
  const rows = await db.getAllAsync<{ ym: string; income: number; expense: number }>(
    `SELECT substr(date, 1, 7) AS ym,
       SUM(CASE WHEN kind = 'income' THEN amount ELSE 0 END) AS income,
       SUM(CASE WHEN kind = 'expense' THEN amount ELSE 0 END) AS expense
     FROM transactions
     WHERE kind <> 'transfer' AND date >= ? AND date < ?
     GROUP BY ym`,
    monthRange(first).start,
    monthRange(0).end,
  );
  const byMonth = new Map(rows.map((r) => [r.ym, r]));
  return Array.from({ length: months }, (_, i) => {
    const offset = first + i;
    const found = byMonth.get(monthRange(offset).start.slice(0, 7));
    return { label: monthLabel(offset), short: monthShort(offset), income: found?.income ?? 0, expense: found?.expense ?? 0 };
  });
}

// Periodo de las donas: un mes, un año o todo el tiempo (offset: 0 = actual, -1 = anterior…).
export type Period = { kind: 'month' | 'year' | 'all'; offset: number };

export const ALL_TIME: Period = { kind: 'all', offset: 0 };

function periodRange(p: Period) {
  if (p.kind === 'month') return monthRange(p.offset);
  if (p.kind === 'year') return yearRange(p.offset);
  return null;
}

export function periodLabel(p: Period) {
  if (p.kind === 'month') return monthLabel(p.offset);
  if (p.kind === 'year') return String(yearRange(p.offset).year);
  return 'Todo el tiempo';
}

export type CategoryTotal = { id: number | null; name: string; color: string; icon: string; total: number };

// Total por categoría, de mayor a menor. Lo que no tiene categoría se agrupa como «Sin categoría».
// `range` null = todo el tiempo; `accountId` null = todas las cuentas. Las transferencias nunca entran:
// se filtra por kind (gasto/ingreso) y ellas no tienen categoría.
async function categoryTotals(
  db: SQLiteDatabase,
  kind: 'expense' | 'income',
  range: { start: string; end: string } | null,
  accountId: number | null,
) {
  const params: (string | number)[] = [kind];
  let where = '';
  if (range) {
    where += ' AND t.date >= ? AND t.date < ?';
    params.push(range.start, range.end);
  }
  if (accountId !== null) {
    where += ' AND t.account_id = ?';
    params.push(accountId);
  }
  return db.getAllAsync<CategoryTotal>(
    `SELECT t.category_id AS id, COALESCE(c.name, 'Sin categoría') AS name,
       COALESCE(c.color, '#6B7280') AS color, COALESCE(c.icon, 'ellipsis-horizontal') AS icon, SUM(t.amount) AS total
     FROM transactions t LEFT JOIN categories c ON c.id = t.category_id
     WHERE t.kind = ?${where}
     GROUP BY t.category_id
     ORDER BY total DESC`,
    params,
  );
}

export const getCategoryTotals = (db: SQLiteDatabase, kind: 'expense' | 'income', p: Period) =>
  categoryTotals(db, kind, periodRange(p), null);

// Inicio: rango [start, end) cualquiera, de una cuenta o de todas.
export const getCategoryTotalsRange = (
  db: SQLiteDatabase,
  kind: 'expense' | 'income',
  range: { start: string; end: string },
  accountId: number | null,
) => categoryTotals(db, kind, range, accountId);

export type Slice = { key: string; name: string; color: string; icon: string; total: number; percent: number };

// ponytail: se muestran las `max` mayores y el resto se junta en «Otras»; con 20+ categorías una dona
// de 20 tajadas finas no se lee y la lista de abajo sería interminable.
export function toSlices(rows: CategoryTotal[], max = 8): { slices: Slice[]; total: number } {
  const total = rows.reduce((s, r) => s + r.total, 0);
  const pct = (v: number) => (total > 0 ? (v / total) * 100 : 0);
  const top = rows.slice(0, max).map((r) => ({ key: String(r.id ?? 'none'), name: r.name, color: r.color, icon: r.icon, total: r.total, percent: pct(r.total) }));
  const rest = rows.slice(max);
  if (rest.length > 0) {
    const sum = rest.reduce((s, r) => s + r.total, 0);
    top.push({ key: 'rest', name: `Otras (${rest.length})`, color: '#9CA3AF', icon: 'ellipsis-horizontal', total: sum, percent: pct(sum) });
  }
  return { slices: top, total };
}
