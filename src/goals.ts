import type { SQLiteDatabase } from 'expo-sqlite';

import { SELECT_WITH_BALANCE } from '@/accounts';
import { fromISODate } from '@/format';
import { useFocusQuery } from '@/useFocusQuery';

// El progreso de una meta es el saldo de su cuenta (se ahorra transfiriendo a ella). Varias metas pueden
// compartir cuenta y entonces comparten saldo.
export type Goal = {
  id: number;
  name: string;
  icon: string;
  color: string;
  account_id: number;
  target: number;
  due_date: string | null; // "AAAA-MM-DD"; null = sin fecha
  balance: number;
  account_name: string;
};

// Con fecha primero (la más próxima arriba), luego las que no tienen.
const SELECT = `
  SELECT g.id, g.name, g.icon, g.color, g.account_id, g.target, g.due_date, a.balance, a.name AS account_name
  FROM goals g JOIN (${SELECT_WITH_BALANCE}) a ON a.id = g.account_id`;

export const getGoals = (db: SQLiteDatabase) =>
  db.getAllAsync<Goal>(`${SELECT} ORDER BY g.due_date IS NULL, g.due_date, g.id`);

export const getGoal = (db: SQLiteDatabase, id: number) => db.getFirstAsync<Goal>(`${SELECT} WHERE g.id = ?`, id);

export type GoalInput = { name: string; icon: string; color: string; account_id: number; target: number; due_date: string | null };

export async function saveGoal(db: SQLiteDatabase, input: GoalInput, id?: number) {
  if (id) {
    await db.runAsync(
      'UPDATE goals SET name = ?, icon = ?, color = ?, account_id = ?, target = ?, due_date = ? WHERE id = ?',
      input.name, input.icon, input.color, input.account_id, input.target, input.due_date, id,
    );
  } else {
    await db.runAsync(
      'INSERT INTO goals (name, icon, color, account_id, target, due_date) VALUES (?, ?, ?, ?, ?, ?)',
      input.name, input.icon, input.color, input.account_id, input.target, input.due_date,
    );
  }
}

// Solo borra la meta: la cuenta y sus movimientos no se tocan.
export const deleteGoal = (db: SQLiteDatabase, id: number) => db.runAsync('DELETE FROM goals WHERE id = ?', id);

// `null` = todavía cargando.
export const useGoals = () => useFocusQuery(getGoals);

// Cuánto ahorrar por mes para llegar a `target` en `dueISO`: lo que falta entre los meses que quedan (mínimo 1,
// así una fecha cercana o vencida pide todo lo que falta). null si no hay fecha o la meta ya se cumplió.
// Un saldo negativo cuenta como 0 de progreso.
export function monthlyNeeded(target: number, balance: number, dueISO: string | null, todayISO: string): number | null {
  const missing = target - Math.max(0, balance);
  if (!dueISO || missing <= 0) return null;
  const due = fromISODate(dueISO);
  const today = fromISODate(todayISO);
  // Meses de calendario de diferencia, y se resta uno si todavía no llega el día del mes (así 20 ene -> 15 abr son 2).
  let months = (due.getFullYear() - today.getFullYear()) * 12 + due.getMonth() - today.getMonth();
  if (due.getDate() < today.getDate()) months -= 1;
  return Math.ceil(missing / Math.max(1, months));
}
