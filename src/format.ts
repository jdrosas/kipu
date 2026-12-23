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
