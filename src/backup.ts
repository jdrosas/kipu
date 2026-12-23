import type { SQLiteDatabase } from 'expo-sqlite';

// Orden de dependencias: cada tabla solo referencia a las que están antes. Al insertar se recorre así,
// y al borrar en orden inverso. Los nombres de tabla son constantes (nunca vienen del archivo).
export const BACKUP_TABLES = ['accounts', 'goals', 'categories', 'tags', 'transactions', 'transaction_tags', 'schedules'] as const;
type Table = (typeof BACKUP_TABLES)[number];

type Value = string | number | null;
type Row = Record<string, Value>;

export type Backup = { app: 'kipu'; schema: number; exportedAt: string; tables: Record<Table, Row[]> };

// Errores con un mensaje pensado para mostrarse tal cual al usuario.
export class BackupError extends Error {}

export async function createBackup(db: SQLiteDatabase, schema: number): Promise<string> {
  const tables = {} as Record<Table, Row[]>;
  // Una sola transacción de lectura: todas las tablas salen del mismo instante, aunque algo cambie mientras tanto.
  await db.withTransactionAsync(async () => {
    for (const t of BACKUP_TABLES) tables[t] = await db.getAllAsync<Row>(`SELECT * FROM ${t}`);
  });
  const backup: Backup = { app: 'kipu', schema, exportedAt: new Date().toISOString(), tables };
  return JSON.stringify(backup);
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isValue = (v: unknown): v is Value => v === null || typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v));

// El archivo viene de afuera: se valida su forma completa antes de tocar la base de datos.
export function parseBackup(text: string, maxSchema: number): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError('El archivo no es un respaldo de Kipu: no se pudo leer.');
  }
  if (!isRecord(data) || data.app !== 'kipu' || !isRecord(data.tables)) {
    throw new BackupError('El archivo no es un respaldo de Kipu.');
  }
  const schema = data.schema;
  if (typeof schema !== 'number' || !Number.isInteger(schema) || schema < 1) {
    throw new BackupError('El respaldo no indica una versión válida.');
  }
  if (schema > maxSchema) {
    throw new BackupError('Este respaldo fue creado con una versión más nueva de Kipu. Actualiza la app e inténtalo de nuevo.');
  }

  const tables = {} as Record<Table, Row[]>;
  for (const t of BACKUP_TABLES) {
    // Una tabla ausente es un respaldo de una versión anterior (v1–v4 no traen `goals`): se toma como vacía.
    const rows = t in data.tables ? data.tables[t] : [];
    if (!Array.isArray(rows)) throw new BackupError(`Al respaldo le falta la sección «${t}».`);
    for (const row of rows) {
      if (!isRecord(row) || !Object.values(row).every(isValue)) {
        throw new BackupError(`El respaldo tiene datos inválidos en «${t}».`);
      }
    }
    tables[t] = rows as Row[];
  }
  return { app: 'kipu', schema, exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : '', tables };
}

// Reemplaza TODOS los datos por los del respaldo, en una sola transacción: si cualquier fila falla
// (monto inválido, cuenta inexistente…) se deshace todo y los datos actuales quedan como estaban.
export async function restoreBackup(db: SQLiteDatabase, backup: Backup) {
  await db.withTransactionAsync(async () => {
    for (const t of [...BACKUP_TABLES].reverse()) await db.runAsync(`DELETE FROM ${t}`);

    for (const t of BACKUP_TABLES) {
      // Solo se insertan las columnas que existen HOY en la tabla. Así un respaldo de una versión anterior
      // (con columnas que ya no existen) funciona, y un nombre de columna malicioso del archivo se ignora.
      const info = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${t})`);
      const columns = new Set(info.map((c) => c.name));

      for (const row of backup.tables[t]) {
        const keys = Object.keys(row).filter((k) => columns.has(k));
        if (keys.length === 0) throw new BackupError(`El respaldo tiene una fila vacía en «${t}».`);
        await db.runAsync(
          `INSERT INTO ${t} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`,
          keys.map((k) => row[k]),
        );
      }
    }

    const broken = await db.getAllAsync('PRAGMA foreign_key_check');
    if (broken.length > 0) throw new BackupError('El respaldo tiene datos que no concuerdan entre sí (referencias rotas).');
  });
}
