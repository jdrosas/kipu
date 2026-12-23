import { fromISODate, toISODate } from '@/format';

export type Frequency = 'once' | 'weekly' | 'monthly' | 'yearly';

export const FREQUENCIES: { value: Frequency; label: string }[] = [
  { value: 'once', label: 'Una vez' },
  { value: 'weekly', label: 'Cada semana' },
  { value: 'monthly', label: 'Cada mes' },
  { value: 'yearly', label: 'Cada año' },
];

export const frequencyLabel = (f: Frequency) => FREQUENCIES.find((x) => x.value === f)?.label ?? f;

// Con cuántos días de anticipación avisar.
export const NOTIFY_OPTIONS = [
  { value: 0, label: 'El mismo día' },
  { value: 1, label: '1 día antes' },
  { value: 3, label: '3 días antes' },
  { value: 7, label: '7 días antes' },
];

// Siguiente fecha de un pago o recordatorio ('YYYY-MM-DD').
// `anchorDay` es el día del mes original: un pago del 31 cae el 30 en abril, pero vuelve al 31 en mayo.
// (0 = usar el día de la fecha actual, para registros que aún no lo guardaron).
export function nextDate(frequency: Frequency, iso: string, anchorDay = 0): string {
  const d = fromISODate(iso);
  if (frequency === 'once') return iso;
  if (frequency === 'weekly') {
    d.setDate(d.getDate() + 7);
    return toISODate(d);
  }
  const months = frequency === 'monthly' ? 1 : 12;
  const first = new Date(d.getFullYear(), d.getMonth() + months, 1);
  const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  first.setDate(Math.min(anchorDay || d.getDate(), lastDay));
  return toISODate(first);
}

// ponytail: los avisos salen siempre a las 9:00; una hora configurable puede venir después si hace falta.
export const NOTIFY_HOUR = 9;

// Momento exacto del aviso: `daysBefore` días antes de la fecha, a las 9:00 hora local.
export function notifyAt(iso: string, daysBefore: number): Date {
  const d = fromISODate(iso);
  d.setDate(d.getDate() - daysBefore);
  d.setHours(NOTIFY_HOUR, 0, 0, 0);
  return d;
}
