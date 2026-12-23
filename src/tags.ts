import type { SQLiteDatabase } from 'expo-sqlite';

import { useFocusQuery } from '@/useFocusQuery';

export type Tag = { id: number; name: string; color: string; uses: number };

const SELECT = `
  SELECT t.id, t.name, t.color,
    (SELECT COUNT(*) FROM transaction_tags WHERE tag_id = t.id) AS uses
  FROM tags t`;

export const getTags = (db: SQLiteDatabase) => db.getAllAsync<Tag>(`${SELECT} ORDER BY t.name COLLATE NOCASE`);

export const getTag = (db: SQLiteDatabase, id: number) => db.getFirstAsync<Tag>(`${SELECT} WHERE t.id = ?`, id);

// La columna name es UNIQUE, pero distingue mayúsculas: «Viaje» y «viaje» serían dos etiquetas distintas.
// Aquí comparamos sin distinguirlas para avisar antes de guardar.
export async function tagNameTaken(db: SQLiteDatabase, name: string, exceptId = 0) {
  const row = await db.getFirstAsync<{ id: number }>(
    'SELECT id FROM tags WHERE name = ? COLLATE NOCASE AND id <> ?',
    name, exceptId,
  );
  return row !== null;
}

export type TagInput = { name: string; color: string };

export async function saveTag(db: SQLiteDatabase, input: TagInput, id?: number) {
  if (id) await db.runAsync('UPDATE tags SET name = ?, color = ? WHERE id = ?', input.name, input.color, id);
  else await db.runAsync('INSERT INTO tags (name, color) VALUES (?, ?)', input.name, input.color);
}

// Los movimientos no se borran: solo pierden esta etiqueta (ON DELETE CASCADE sobre transaction_tags).
export const deleteTag = (db: SQLiteDatabase, id: number) => db.runAsync('DELETE FROM tags WHERE id = ?', id);

export const useTags = () => useFocusQuery(getTags);
