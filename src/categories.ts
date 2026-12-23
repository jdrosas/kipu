import type { SQLiteDatabase } from 'expo-sqlite';

import { useFocusQuery } from '@/useFocusQuery';

export type CategoryKind = 'expense' | 'income';

// `budget`: tope mensual en pesos (solo gastos); null = sin presupuesto.
export type Category = { id: number; name: string; kind: CategoryKind; color: string; icon: string; budget: number | null };

const SELECT = 'SELECT id, name, kind, color, icon, budget FROM categories';

// Se traen todas (son pocas) y la pantalla filtra por tipo: el cambio Gastos/Ingresos es instantáneo.
export const getCategories = (db: SQLiteDatabase) => db.getAllAsync<Category>(`${SELECT} ORDER BY id`);

export const getCategory = (db: SQLiteDatabase, id: number) =>
  db.getFirstAsync<Category>(`${SELECT} WHERE id = ?`, id);

export type CategoryInput = Omit<Category, 'id'>;

export async function saveCategory(db: SQLiteDatabase, input: CategoryInput, id?: number) {
  if (id) {
    await db.runAsync(
      'UPDATE categories SET name = ?, color = ?, icon = ?, budget = ? WHERE id = ?', // el tipo no se cambia: alteraría el significado de sus movimientos
      input.name, input.color, input.icon, input.budget, id,
    );
  } else {
    await db.runAsync(
      'INSERT INTO categories (name, kind, color, icon, budget) VALUES (?, ?, ?, ?, ?)',
      input.name, input.kind, input.color, input.icon, input.budget,
    );
  }
}

export async function countCategoryMovements(db: SQLiteDatabase, id: number) {
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM transactions WHERE category_id = ?', id);
  return row?.n ?? 0;
}

// Los movimientos y pagos habituales que la usaban NO se borran: la base de datos deja su categoría
// en NULL (ON DELETE SET NULL, definido en la migración v1).
export const deleteCategory = (db: SQLiteDatabase, id: number) => db.runAsync('DELETE FROM categories WHERE id = ?', id);

export const useCategories = () => useFocusQuery(getCategories);
