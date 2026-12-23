import type { SQLiteDatabase } from 'expo-sqlite';

export const DB_NAME = 'kipu.db';

// Cada elemento es una migración. La posición + 1 es la versión del esquema.
// REGLA: nunca se edita una migración ya publicada; los cambios nuevos se agregan al final.
const MIGRATIONS: string[] = [
  // v1: esquema inicial
  `
  CREATE TABLE accounts (
    id INTEGER PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'bank',
    color TEXT NOT NULL DEFAULT '#4F46E5',
    icon TEXT NOT NULL DEFAULT 'wallet',
    initial_balance INTEGER NOT NULL DEFAULT 0,
    archived INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE categories (
    id INTEGER PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('expense', 'income')),
    color TEXT NOT NULL,
    icon TEXT NOT NULL
  );

  CREATE TABLE tags (
    id INTEGER PRIMARY KEY NOT NULL,
    name TEXT NOT NULL UNIQUE,
    color TEXT NOT NULL DEFAULT '#6B7280'
  );

  CREATE TABLE transactions (
    id INTEGER PRIMARY KEY NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('expense', 'income', 'transfer')),
    amount INTEGER NOT NULL CHECK (amount > 0),
    account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
    to_account_id INTEGER REFERENCES accounts(id) ON DELETE RESTRICT,
    category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    date TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (kind <> 'transfer' OR (to_account_id IS NOT NULL AND to_account_id <> account_id))
  );

  CREATE TABLE transaction_tags (
    transaction_id INTEGER NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
    tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    PRIMARY KEY (transaction_id, tag_id)
  );

  CREATE TABLE schedules (
    id INTEGER PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('expense', 'income')),
    amount INTEGER CHECK (amount IS NULL OR amount > 0),
    account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
    category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    frequency TEXT NOT NULL CHECK (frequency IN ('once', 'weekly', 'monthly', 'yearly')),
    next_date TEXT NOT NULL,
    notify_days_before INTEGER NOT NULL DEFAULT 0,
    notification_id TEXT,
    active INTEGER NOT NULL DEFAULT 1,
    note TEXT NOT NULL DEFAULT ''
  );

  CREATE INDEX idx_tx_date ON transactions(date);
  CREATE INDEX idx_tx_account ON transactions(account_id);
  CREATE INDEX idx_tx_to_account ON transactions(to_account_id);
  CREATE INDEX idx_tx_category ON transactions(category_id);

  INSERT INTO categories (name, kind, color, icon) VALUES
    ('Comida', 'expense', '#F97316', 'restaurant'),
    ('Transporte', 'expense', '#3B82F6', 'bus'),
    ('Hogar', 'expense', '#8B5CF6', 'home'),
    ('Servicios', 'expense', '#EAB308', 'flash'),
    ('Salud', 'expense', '#EF4444', 'medkit'),
    ('Ocio', 'expense', '#EC4899', 'game-controller'),
    ('Compras', 'expense', '#14B8A6', 'bag'),
    ('Educación', 'expense', '#6366F1', 'school'),
    ('Otros gastos', 'expense', '#6B7280', 'ellipsis-horizontal'),
    ('Salario', 'income', '#16A34A', 'cash'),
    ('Inversiones', 'income', '#0EA5E9', 'trending-up'),
    ('Otros ingresos', 'income', '#84CC16', 'add-circle');
  `,

  // v2: el usuario elige un símbolo (columna icon) en vez de un tipo de cuenta
  `
  ALTER TABLE accounts DROP COLUMN type;
  `,

  // v3: día del mes original de un pago habitual. Si es 31, en un mes de 30 días se cobra el 30,
  // pero al mes siguiente vuelve a ser 31 (sin esto el pago se quedaría para siempre en el 30).
  `
  ALTER TABLE schedules ADD COLUMN anchor_day INTEGER NOT NULL DEFAULT 0;
  `,

  // v4: preferencias de la app (hoy: la cuenta que se ve en Inicio). No va en el respaldo: no son datos del usuario.
  `
  CREATE TABLE settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
  `,

  // v5: presupuesto mensual por categoría (tope fijo, igual todos los meses; NULL = sin tope) y metas de ahorro.
  // El progreso de una meta no se guarda: es el saldo de su cuenta. Varias metas pueden compartir cuenta.
  `
  ALTER TABLE categories ADD COLUMN budget INTEGER CHECK (budget IS NULL OR budget > 0);

  CREATE TABLE goals (
    id INTEGER PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    icon TEXT NOT NULL,
    color TEXT NOT NULL,
    account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    target INTEGER NOT NULL CHECK (target > 0),
    due_date TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  `,
];

// Versión actual del esquema: el respaldo la guarda para saber con qué versión de Kipu se creó.
export const SCHEMA_VERSION = MIGRATIONS.length;

// Se ejecuta una vez al abrir la app (SQLiteProvider.onInit): crea o actualiza el esquema.
export async function initializeDatabase(db: SQLiteDatabase) {
  // Estos ajustes son por conexión y van fuera de la transacción.
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;

  // Protege los datos: una app vieja no debe tocar una base creada por una versión más nueva.
  if (current > MIGRATIONS.length) {
    throw new Error(`La base de datos (v${current}) es más nueva que esta app (v${MIGRATIONS.length})`);
  }
  if (current === MIGRATIONS.length) return;

  // Esquema y versión se guardan juntos: si algo falla, no queda nada a medias.
  await db.withTransactionAsync(async () => {
    for (let v = current; v < MIGRATIONS.length; v++) {
      await db.execAsync(MIGRATIONS[v]);
    }
    await db.execAsync(`PRAGMA user_version = ${MIGRATIONS.length}`);
  });
}
