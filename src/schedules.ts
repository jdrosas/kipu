import type { SQLiteDatabase } from 'expo-sqlite';

import { todayISO } from '@/format';
import { nextDate, type Frequency } from '@/recurrence';

// Un pago habitual (con monto y cuenta) o un recordatorio (sin monto). Ambos viven en la misma tabla:
// si `amount` es null es un recordatorio.
export type Schedule = {
  id: number;
  title: string;
  kind: 'expense' | 'income';
  amount: number | null;
  account_id: number | null;
  category_id: number | null;
  frequency: Frequency;
  next_date: string;
  notify_days_before: number;
  active: number; // 1 = activo, 0 = en pausa (o un «una vez» ya cumplido)
  note: string;
  anchor_day: number;
};

const SELECT = `SELECT id, title, kind, amount, account_id, category_id, frequency, next_date,
  notify_days_before, active, note, anchor_day FROM schedules`;

// Activos primero y, dentro de cada grupo, el que vence antes.
export const getSchedules = (db: SQLiteDatabase) =>
  db.getAllAsync<Schedule>(`${SELECT} ORDER BY active DESC, next_date, id`);

export const getSchedule = (db: SQLiteDatabase, id: number) => db.getFirstAsync<Schedule>(`${SELECT} WHERE id = ?`, id);

export type ScheduleInput = Omit<Schedule, 'id' | 'anchor_day' | 'note'>;

export async function saveSchedule(db: SQLiteDatabase, input: ScheduleInput, id?: number) {
  const anchor = Number(input.next_date.slice(8, 10)); // el día elegido es el que se intenta conservar cada mes
  const values = [
    input.title, input.kind, input.amount, input.account_id, input.category_id, input.frequency,
    input.next_date, input.notify_days_before, input.active, anchor,
  ];
  if (id) {
    await db.runAsync(
      `UPDATE schedules SET title = ?, kind = ?, amount = ?, account_id = ?, category_id = ?, frequency = ?,
         next_date = ?, notify_days_before = ?, active = ?, anchor_day = ? WHERE id = ?`,
      [...values, id],
    );
  } else {
    await db.runAsync(
      `INSERT INTO schedules (title, kind, amount, account_id, category_id, frequency, next_date,
         notify_days_before, active, anchor_day) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      values,
    );
  }
}

export const deleteSchedule = (db: SQLiteDatabase, id: number) => db.runAsync('DELETE FROM schedules WHERE id = ?', id);

export type DueSchedule = Schedule & { account_name: string | null };

// Lo que ya venció (o vence hoy) y sigue activo: es lo que se muestra como «Pendientes» en Inicio.
export const getDueSchedules = (db: SQLiteDatabase) =>
  db.getAllAsync<DueSchedule>(
    `SELECT s.id, s.title, s.kind, s.amount, s.account_id, s.category_id, s.frequency, s.next_date,
       s.notify_days_before, s.active, s.note, s.anchor_day, a.name AS account_name
     FROM schedules s LEFT JOIN accounts a ON a.id = s.account_id
     WHERE s.active = 1 AND s.next_date <= ?
     ORDER BY s.next_date, s.id`,
    todayISO(),
  );

// Da por atendida la fecha actual: pasa a la siguiente, o se desactiva si era de una sola vez.
// Se llama dentro de la misma transacción que guarda el movimiento, para que no quede uno sin el otro.
export async function advanceSchedule(db: SQLiteDatabase, id: number) {
  const s = await getSchedule(db, id);
  if (!s) return;
  if (s.frequency === 'once') await db.runAsync('UPDATE schedules SET active = 0 WHERE id = ?', id);
  else await db.runAsync('UPDATE schedules SET next_date = ? WHERE id = ?', nextDate(s.frequency, s.next_date, s.anchor_day), id);
}
