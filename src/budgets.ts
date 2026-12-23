import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback } from 'react';

import { fromISODate, monthRange, toISODate } from '@/format';
import { useFocusQuery } from '@/useFocusQuery';

// El presupuesto es el tope mensual de la columna categories.budget. Solo cuentan los gastos (las transferencias
// no tienen categoría) y de todas las cuentas; el gasto se deriva de los movimientos, nunca se guarda.

export type BudgetRow = { id: number; name: string; color: string; icon: string; budget: number; spent: number };

// Categorías con tope y lo gastado en [range.start, range.end), de la más gastada (en proporción al tope) a la menos.
export const getBudgets = (db: SQLiteDatabase, range: { start: string; end: string }) =>
  db.getAllAsync<BudgetRow>(
    `SELECT c.id, c.name, c.color, c.icon, c.budget, COALESCE(SUM(t.amount), 0) AS spent
     FROM categories c
     LEFT JOIN transactions t ON t.category_id = c.id AND t.kind = 'expense' AND t.date >= ? AND t.date < ?
     WHERE c.budget IS NOT NULL
     GROUP BY c.id
     ORDER BY COALESCE(SUM(t.amount), 0) * 1.0 / c.budget DESC, c.id`,
    range.start,
    range.end,
  );

// Tope y gasto de una categoría en el mes de `dateISO` (para avisar al guardar un gasto). null = sin presupuesto.
export async function getBudgetStatus(db: SQLiteDatabase, categoryId: number, dateISO: string) {
  const d = fromISODate(dateISO);
  const start = toISODate(new Date(d.getFullYear(), d.getMonth(), 1));
  const end = toISODate(new Date(d.getFullYear(), d.getMonth() + 1, 1));
  const row = await db.getFirstAsync<{ budget: number | null; spent: number }>(
    `SELECT c.budget,
       COALESCE((SELECT SUM(amount) FROM transactions WHERE category_id = c.id AND kind = 'expense' AND date >= ? AND date < ?), 0) AS spent
     FROM categories c WHERE c.id = ?`,
    start,
    end,
    categoryId,
  );
  return row && row.budget !== null ? { budget: row.budget, spent: row.spent } : null;
}

export type BudgetLevel = 'ok' | 'warn' | 'over';

// <80 % ok, de 80 a 100 % (incluido) warn, más del 100 % over. Aritmética entera: sin errores de redondeo en los bordes.
export const budgetLevel = (spent: number, budget: number): BudgetLevel =>
  spent > budget ? 'over' : spent * 100 >= budget * 80 ? 'warn' : 'ok';

// offset: 0 = este mes, -1 = el anterior… `null` = todavía cargando.
export function useBudgets(offset: number) {
  return useFocusQuery(useCallback((db: SQLiteDatabase) => getBudgets(db, monthRange(offset)), [offset]));
}
