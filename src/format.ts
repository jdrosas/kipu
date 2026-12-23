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
