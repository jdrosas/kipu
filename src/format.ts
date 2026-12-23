const cop = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

const plain = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });

// 1250000 -> "1.250.000" (sin el símbolo $; sirve para campos de texto).
export const formatNumber = (n: number) => plain.format(n);

// 1250000 -> "$ 1.250.000". Los montos se guardan como enteros en pesos.
export const formatCOP = (n: number) => cop.format(n);

const pad = (n: number) => String(n).padStart(2, '0');

// Las fechas de los movimientos se guardan como texto "AAAA-MM-DD" en hora local (ordenan bien como texto).
export const toISODate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const fromISODate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

const dateFmt = new Intl.DateTimeFormat('es-CO', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

// "2026-12-18" -> "vie, 18 dic 2026"
export const formatDate = (iso: string) => dateFmt.format(fromISODate(iso));

export const todayISO = () => toISODate(new Date());

export const yesterdayISO = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return toISODate(d);
};

// "Hoy", "Ayer" o la fecha completa.
export function dayLabel(iso: string) {
  if (iso === todayISO()) return 'Hoy';
  if (iso === yesterdayISO()) return 'Ayer';
  return formatDate(iso);
}

// Mes desplazado `offset` meses del actual (0 = este mes, -1 = el anterior, 1 = el siguiente).
// Date se encarga de pasar de un año a otro por nosotros.
const monthStart = (offset: number) => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() + offset, 1);
};

// Rango para consultar: [start, end) con end = primer día del mes siguiente.
export const monthRange = (offset = 0) => ({
  start: toISODate(monthStart(offset)),
  end: toISODate(monthStart(offset + 1)),
});

const monthFmt = new Intl.DateTimeFormat('es-CO', { month: 'long' });

// "Diciembre 2026"
export function monthLabel(offset = 0) {
  const d = monthStart(offset);
  const month = monthFmt.format(d);
  return `${month[0].toUpperCase()}${month.slice(1)} ${d.getFullYear()}`;
}

const monthShortFmt = new Intl.DateTimeFormat('es-CO', { month: 'short' });

// "Dic" (mes abreviado, para ejes de gráficos)
export function monthShort(offset = 0) {
  const s = monthShortFmt.format(monthStart(offset)).replace('.', '');
  return `${s[0].toUpperCase()}${s.slice(1)}`;
}

// Año desplazado `offset` años del actual: rango [start, end) igual que monthRange.
export function yearRange(offset = 0) {
  const year = new Date().getFullYear() + offset;
  return { year, start: `${year}-01-01`, end: `${year + 1}-01-01` };
}

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

// "2026-12-31" + 1 -> "2027-01-01"
export const addDaysISO = (iso: string, n: number) => toISODate(addDays(fromISODate(iso), n));

// Día desplazado `offset` días del actual: [start, end) igual que monthRange.
export function dayRange(offset = 0) {
  const d = addDays(new Date(), offset);
  return { start: toISODate(d), end: toISODate(addDays(d, 1)) };
}

// Semana (de lunes a domingo) desplazada `offset` semanas de la actual: [start, end).
const weekStart = (offset: number) => {
  const now = new Date();
  return addDays(now, -((now.getDay() + 6) % 7) + offset * 7); // getDay(): domingo = 0 -> 6 días desde el lunes
};
export function weekRange(offset = 0) {
  const s = weekStart(offset);
  return { start: toISODate(s), end: toISODate(addDays(s, 7)) };
}

// "21 – 27 dic 2026"; si cruza de mes o año, cada extremo lleva lo suyo: "28 dic 2026 – 3 ene 2027".
// `last` es inclusivo (el último día que se ve).
export function rangeLabel(start: string, last: string) {
  const a = fromISODate(start);
  const b = fromISODate(last);
  // ponytail: día y mes por separado; Intl con ambos a la vez mete «de» («27 de dic») y varía según el motor.
  const dm = (d: Date) => `${d.getDate()} ${monthShortFmt.format(d).replace('.', '')}`;
  if (a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()) {
    if (a.getDate() === b.getDate()) return `${dm(a)} ${a.getFullYear()}`;
    return `${a.getDate()} – ${dm(b)} ${b.getFullYear()}`;
  }
  const sameYear = a.getFullYear() === b.getFullYear();
  return `${dm(a)}${sameYear ? '' : ` ${a.getFullYear()}`} – ${dm(b)} ${b.getFullYear()}`;
}

export type RangeKind = 'day' | 'week' | 'month' | 'year';

export function rangeOf(kind: RangeKind, offset: number) {
  if (kind === 'day') return dayRange(offset);
  if (kind === 'week') return weekRange(offset);
  if (kind === 'month') return monthRange(offset);
  return yearRange(offset);
}

// Título del período: "mié, 23 dic 2026", "21 – 27 dic 2026", "Diciembre 2026" o "2026".
export function rangeTitle(kind: RangeKind, offset: number) {
  if (kind === 'day') return formatDate(dayRange(offset).start);
  if (kind === 'week') {
    const s = weekStart(offset);
    return rangeLabel(toISODate(s), toISODate(addDays(s, 6)));
  }
  if (kind === 'month') return monthLabel(offset);
  return String(yearRange(offset).year);
}

const compactFmt = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });

// 49500000 -> "49,5 M"; por debajo del millón se muestra completo ("$ 850.000").
// ponytail: a mano y no con notation:'compact' porque no sé si Hermes lo soporta en el teléfono.
export const formatCompact = (n: number) => (Math.abs(n) >= 1_000_000 ? `${compactFmt.format(n / 1_000_000)} M` : formatCOP(n));
