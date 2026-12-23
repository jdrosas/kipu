// Lógica pura del calendario propio (sin React ni Date de zona horaria: todo es AAAA-MM-DD en hora local).
// Meses 0-11, igual que Date.

export const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
export const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']; // la semana empieza en lunes

const pad = (n: number) => String(n).padStart(2, '0');

export const isoOf = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

export const daysInMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate();

// Celdas del mes en filas de 7 (lunes primero): null = hueco antes del día 1 o después del último.
export function monthCells(y: number, m: number): (number | null)[] {
  const lead = (new Date(y, m, 1).getDay() + 6) % 7; // getDay(): domingo = 0 -> 6 huecos antes
  const cells: (number | null)[] = Array(lead).fill(null);
  for (let d = 1; d <= daysInMonth(y, m); d++) cells.push(d);
  while (cells.length % 7) cells.push(null);
  return cells;
}

// Mes desplazado `delta` meses; Date resuelve el cruce de año.
export function shiftMonth(y: number, m: number, delta: number) {
  const d = new Date(y, m + delta, 1);
  return { y: d.getFullYear(), m: d.getMonth() };
}

const parts = (iso: string) => iso.split('-').map(Number) as [number, number, number];

// "2026-12-23" -> "23 de diciembre de 2026" (etiqueta accesible)
export function longDate(iso: string) {
  const [y, m, d] = parts(iso);
  return `${d} de ${MONTHS[m - 1]} de ${y}`;
}

// "2026-12-23" -> "23 dic 2026"
export function shortDate(iso: string) {
  const [y, m, d] = parts(iso);
  return `${d} ${MONTHS_SHORT[m - 1]} ${y}`;
}

// Selección de rango: `end` null = solo se ha tocado la fecha inicial.
export type RangeSel = { start: string; end: string | null };

// Primer toque: inicial. Segundo toque: final (si es anterior a la inicial, pasa a ser la nueva inicial).
// Con el rango ya completo, el siguiente toque empieza de nuevo.
export function tapRange(sel: RangeSel, iso: string): RangeSel {
  if (sel.end || iso < sel.start) return { start: iso, end: null };
  return { start: sel.start, end: iso };
}
